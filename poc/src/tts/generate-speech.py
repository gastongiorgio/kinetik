import os

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"

import argparse
import hashlib
import json
import shutil
import subprocess

from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

import psutil
import soundfile as sf
import torch

from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel


ROOT_DIR = Path(__file__).resolve().parents[3]

MODEL_ID = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
MODEL_REVISION = "5d83992436eae1d760afd27aff78a71d676296fc"

THREADS = 8
SEED = 42
SAMPLE_RATE = 24000

NORMALIZATION_FILTER = "loudnorm=I=-16:TP=-1.5:LRA=7"


def parse_arguments():
    parser = argparse.ArgumentParser(
        description="Kinetik offline speech generation"
    )

    parser.add_argument("--profile", required=True, type=Path)
    parser.add_argument("--text-file", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--no-normalize", action="store_true")

    return parser.parse_args()


def load_profile(path):
    with path.open(encoding="utf-8-sig") as file:
        return json.load(file)


def validate_reference(profile):
    reference = profile["reference"]
    audio_path = ROOT_DIR / reference["path"]

    if not audio_path.is_file():
        raise FileNotFoundError(audio_path)

    actual_hash = hashlib.sha256(
        audio_path.read_bytes()
    ).hexdigest()

    expected_hash = reference["sha256"].lower()

    if actual_hash != expected_hash:
        raise ValueError("Voice reference SHA256 mismatch")

    return audio_path


def load_model():
    model_path = snapshot_download(
        MODEL_ID,
        revision=MODEL_REVISION,
        local_files_only=True,
    )

    return Qwen3TTSModel.from_pretrained(
        model_path,
        device_map="cpu",
        dtype=torch.float32,
        attn_implementation="sdpa",
        local_files_only=True,
    )


def normalize_audio(source, destination):
    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel", "error",
            "-n",
            "-i", str(source),
            "-af", NORMALIZATION_FILTER,
            "-ar", str(SAMPLE_RATE),
            "-ac", "1",
            "-c:a", "pcm_s16le",
            str(destination),
        ],
        check=True,
    )


def main():
    args = parse_arguments()

    profile = load_profile(args.profile)
    reference_audio = validate_reference(profile)

    text = args.text_file.read_text(
        encoding="utf-8-sig"
    ).strip()

    if not text:
        raise ValueError("Narration text cannot be empty")

    output = args.output.resolve()

    if output.suffix.lower() != ".wav":
        raise ValueError("Output must be a WAV file")

    if output.exists():
        raise FileExistsError(output)

    if not args.no_normalize and not shutil.which("ffmpeg"):
        raise RuntimeError("FFmpeg is not available")

    output.parent.mkdir(parents=True, exist_ok=True)

    if profile["provenance"]["commercialUseStatus"] != "verified":
        print("Warning: reference for private evaluation only.")

    torch.set_num_threads(THREADS)
    process = psutil.Process()

    print(f"Voice: {profile['name']}", flush=True)
    print("Loading Qwen3-TTS offline...", flush=True)

    start = perf_counter()
    model = load_model()
    loading_time = perf_counter() - start

    torch.manual_seed(SEED)

    print("Generating speech...", flush=True)

    start = perf_counter()

    wavs, sample_rate = model.generate_voice_clone(
        text=text,
        language=profile["language"],
        ref_audio=str(reference_audio),
        ref_text=profile["reference"]["transcript"],
        x_vector_only_mode=False,
    )

    generation_time = perf_counter() - start
    duration = len(wavs[0]) / sample_rate

    with TemporaryDirectory(dir=output.parent) as temp:
        raw_audio = Path(temp) / "raw.wav"

        sf.write(str(raw_audio), wavs[0], sample_rate)

        if args.no_normalize:
            final_audio = raw_audio
        else:
            final_audio = Path(temp) / "normalized.wav"
            normalize_audio(raw_audio, final_audio)

        if output.exists():
            raise FileExistsError(output)

        final_audio.rename(output)

    memory = process.memory_info()
    peak_memory = getattr(memory, "peak_wset", None)

    print(f"Model loading: {loading_time:.2f} s")
    print(f"Generation time: {generation_time:.2f} s")
    print(f"Audio duration: {duration:.2f} s")
    print(f"RTF: {generation_time / duration:.2f}")
    print(f"RAM: {memory.rss / 1024**3:.2f} GiB")

    if peak_memory is not None:
        print(f"Peak working set: {peak_memory / 1024**3:.2f} GiB")

    print(f"Output: {output}")
    print("Speech generation completed.")


if __name__ == "__main__":
    main()
