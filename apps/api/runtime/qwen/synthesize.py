"""Runtime local de sintesis de voz de Kinetik."""

import base64
import binascii
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import wave

from contextlib import redirect_stdout
from importlib.metadata import version
from pathlib import Path
from tempfile import TemporaryDirectory


MODEL_ID = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
MODEL_REVISION = "5d83992436eae1d760afd27aff78a71d676296fc"

THREADS = 8
SEED = 42
SAMPLE_RATE = 24000

NORMALIZATION = "loudnorm=I=-16:TP=-1.5:LRA=7"

MAX_REQUEST_BYTES = 16 * 1024 * 1024
MAX_REFERENCE_BYTES = 10 * 1024 * 1024


class RuntimeFailure(Exception):
    """Error controlado del motor de sintesis."""


def configure_environment():
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"


def validate_text(value):
    if not isinstance(value, str):
        raise RuntimeFailure("INVALID_TEXT")

    value = value.strip()

    if not value or len(value) > 10000 or "\x00" in value:
        raise RuntimeFailure("INVALID_TEXT")

    return value


def parse_request(raw):
    if not raw or len(raw) > MAX_REQUEST_BYTES:
        raise RuntimeFailure("INVALID_REQUEST_SIZE")

    try:
        request = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeError, RecursionError) as error:
        raise RuntimeFailure("INVALID_JSON") from error

    fields = {"text", "transcript", "referenceBase64", "checksum"}

    if not isinstance(request, dict) or set(request) != fields:
        raise RuntimeFailure("INVALID_REQUEST")

    text = validate_text(request["text"])
    transcript = validate_text(request["transcript"])

    checksum = request["checksum"]

    if not isinstance(checksum, str) or not re.fullmatch(
        r"[a-fA-F0-9]{64}", checksum
    ):
        raise RuntimeFailure("INVALID_CHECKSUM")

    encoded = request["referenceBase64"]

    if not isinstance(encoded, str):
        raise RuntimeFailure("INVALID_REFERENCE")

    try:
        reference = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as error:
        raise RuntimeFailure("INVALID_REFERENCE") from error

    if not reference or len(reference) > MAX_REFERENCE_BYTES:
        raise RuntimeFailure("INVALID_REFERENCE_SIZE")

    if hashlib.sha256(reference).hexdigest() != checksum.lower():
        raise RuntimeFailure("REFERENCE_INTEGRITY_FAILED")

    return text, transcript, reference


def decode_reference(reference):
    import numpy as np
    import soundfile as sf

    try:
        with sf.SoundFile(io.BytesIO(reference)) as source:
            if source.format != "MP3":
                raise RuntimeFailure("INVALID_REFERENCE_FORMAT")

            if source.channels not in (1, 2):
                raise RuntimeFailure("INVALID_REFERENCE_CHANNELS")

            sample_rate = source.samplerate

            if not 8000 <= sample_rate <= 96000:
                raise RuntimeFailure("INVALID_REFERENCE_SAMPLE_RATE")

            samples = source.read(
                frames=sample_rate * 60 + 1,
                dtype="float32",
                always_2d=True,
            )
    except (sf.LibsndfileError, ValueError) as error:
        raise RuntimeFailure("REFERENCE_DECODE_FAILED") from error

    if (
        len(samples) == 0
        or len(samples) > sample_rate * 60
        or not np.isfinite(samples).all()
    ):
        raise RuntimeFailure("INVALID_REFERENCE_AUDIO")

    return samples.mean(axis=1), sample_rate


def generate_audio(text, transcript, reference, destination):
    import numpy as np
    import soundfile as sf
    import torch

    from huggingface_hub import snapshot_download
    from qwen_tts import Qwen3TTSModel

    reference_audio = decode_reference(reference)

    torch.set_num_threads(THREADS)

    try:
        model_path = snapshot_download(
            repo_id=MODEL_ID,
            revision=MODEL_REVISION,
            local_files_only=True,
        )

        model = Qwen3TTSModel.from_pretrained(
            model_path,
            device_map="cpu",
            dtype=torch.float32,
            attn_implementation="sdpa",
            local_files_only=True,
        )
    except Exception as error:
        raise RuntimeFailure("MODEL_LOAD_FAILED") from error

    torch.manual_seed(SEED)

    try:
        with torch.inference_mode():
            recordings, sample_rate = model.generate_voice_clone(
                text=text,
                language="Spanish",
                ref_audio=reference_audio,
                ref_text=transcript,
                x_vector_only_mode=False,
            )
    except Exception as error:
        raise RuntimeFailure("SYNTHESIS_FAILED") from error

    if len(recordings) != 1 or sample_rate <= 0:
        raise RuntimeFailure("INVALID_GENERATED_AUDIO")

    audio = np.asarray(recordings[0])

    if (
        audio.ndim != 1
        or audio.size == 0
        or not np.isfinite(audio).all()
        or not np.any(audio)
    ):
        raise RuntimeFailure("INVALID_GENERATED_AUDIO")

    sf.write(
        str(destination),
        audio,
        sample_rate,
        format="WAV",
        subtype="PCM_16",
    )


def normalize_audio(source, destination):
    executable = shutil.which("ffmpeg")

    if not executable:
        raise RuntimeFailure("FFMPEG_NOT_FOUND")

    try:
        subprocess.run(
            [
                executable,
                "-nostdin",
                "-hide_banner",
                "-loglevel",
                "error",
                "-n",
                "-i",
                str(source),
                "-af",
                NORMALIZATION,
                "-ar",
                str(SAMPLE_RATE),
                "-ac",
                "1",
                "-c:a",
                "pcm_s16le",
                str(destination),
            ],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
            timeout=120,
        )
    except subprocess.TimeoutExpired as error:
        raise RuntimeFailure("NORMALIZATION_TIMEOUT") from error
    except (OSError, subprocess.CalledProcessError) as error:
        raise RuntimeFailure("NORMALIZATION_FAILED") from error


def inspect_audio(path):
    try:
        with wave.open(str(path), "rb") as audio:
            frames = audio.getnframes()
            rate = audio.getframerate()
            channels = audio.getnchannels()

            if (
                frames <= 0
                or rate != SAMPLE_RATE
                or channels != 1
                or audio.getsampwidth() != 2
                or audio.getcomptype() != "NONE"
            ):
                raise RuntimeFailure("INVALID_OUTPUT_AUDIO")

            remaining = frames

            while remaining:
                count = min(remaining, 65536)
                chunk = audio.readframes(count)

                if len(chunk) != count * 2:
                    raise RuntimeFailure("TRUNCATED_OUTPUT_AUDIO")

                remaining -= count

    except (wave.Error, EOFError, OSError) as error:
        raise RuntimeFailure("INVALID_OUTPUT_AUDIO") from error

    duration_ms = round(frames * 1000 / rate)

    if duration_ms <= 0:
        raise RuntimeFailure("INVALID_OUTPUT_DURATION")

    with path.open("rb") as stream:
        checksum = hashlib.file_digest(stream, "sha256").hexdigest()

    return {
        "checksum": checksum,
        "sizeBytes": path.stat().st_size,
        "metadata": {
            "mediaType": "AUDIO",
            "format": "WAV",
            "durationMs": duration_ms,
            "audioCodec": "pcm_s16le",
            "sampleRate": rate,
            "channels": channels,
        },
    }


def describe_engine():
    return {
        "id": "qwen3-tts",
        "version": version("qwen-tts"),
        "model": MODEL_ID,
        "modelRevision": MODEL_REVISION,
        "parameters": {
            "device": "cpu",
            "precision": "float32",
            "attention": "sdpa",
            "threads": THREADS,
            "seed": SEED,
            "language": "Spanish",
            "normalization": NORMALIZATION,
            "sampleRate": SAMPLE_RATE,
        },
    }


def synthesize(raw, directory, generator=generate_audio):
    text, transcript, reference = parse_request(raw)

    output = directory / "narration.wav"

    if output.exists() or output.is_symlink():
        raise RuntimeFailure("OUTPUT_ALREADY_EXISTS")

    with TemporaryDirectory(dir=directory) as temporary:
        temporary = Path(temporary)

        original = temporary / "raw.wav"
        normalized = temporary / "normalized.wav"

        generator(text, transcript, reference, original)

        normalize_audio(original, normalized)

        audio = inspect_audio(normalized)

        engine = describe_engine()

        try:
            os.link(normalized, output)
        except FileExistsError as error:
            raise RuntimeFailure("OUTPUT_ALREADY_EXISTS") from error
        except OSError as error:
            raise RuntimeFailure("OUTPUT_WRITE_FAILED") from error

    return {"engine": engine, "audio": audio}


def main():
    configure_environment()

    try:
        if sys.argv[1:] == ["--describe"]:
            result = {"engine": describe_engine()}
        else:
            raw = sys.stdin.buffer.read(MAX_REQUEST_BYTES + 1)
            with redirect_stdout(sys.stderr):
                result = synthesize(raw, Path.cwd())

        response = {"ok": True, **result}
        exit_code = 0

    except RuntimeFailure as error:
        response = {"ok": False, "error": str(error)}
        exit_code = 1

    except Exception:
        response = {"ok": False, "error": "RUNTIME_FAILURE"}
        exit_code = 1

    print(json.dumps(response, separators=(",", ":")), flush=True)

    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
