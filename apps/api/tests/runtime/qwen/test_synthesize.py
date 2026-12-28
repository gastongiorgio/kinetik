"""Pruebas aisladas del runtime de narracion."""

import base64
import hashlib
import importlib.util
import json
import math
import struct
import subprocess
import sys
import unittest
import wave

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch


SCRIPT = (
    Path(__file__).resolve().parents[3]
    / "runtime"
    / "qwen"
    / "synthesize.py"
)

spec = importlib.util.spec_from_file_location("synthesize", SCRIPT)
runtime = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runtime)

REFERENCE = b"isolated-test-reference"


def request(**changes):
    data = {
        "text": "Texto de prueba.",
        "transcript": "Referencia de prueba.",
        "referenceBase64": base64.b64encode(REFERENCE).decode("ascii"),
        "checksum": hashlib.sha256(REFERENCE).hexdigest(),
    }

    data.update(changes)

    return json.dumps(data).encode("utf-8")


def generate_tone(text, transcript, reference, destination):
    rate = 24000

    samples = [
        int(8000 * math.sin(2 * math.pi * 440 * i / rate))
        for i in range(rate)
    ]

    with wave.open(str(destination), "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(rate)
        audio.writeframes(struct.pack(f"<{rate}h", *samples))


class RequestTests(unittest.TestCase):
    def test_valid_request(self):
        text, transcript, reference = runtime.parse_request(request())

        self.assertEqual(text, "Texto de prueba.")
        self.assertEqual(transcript, "Referencia de prueba.")
        self.assertEqual(reference, REFERENCE)

    def test_invalid_json(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_JSON"):
            runtime.parse_request(b"{")

    def test_empty_request(self):
        with self.assertRaises(runtime.RuntimeFailure):
            runtime.parse_request(b"")

    def test_rejects_extra_paths(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_REQUEST"):
            runtime.parse_request(request(outputPath="../outside.wav"))

    def test_rejects_empty_text(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_TEXT"):
            runtime.parse_request(request(text="   "))

    def test_rejects_long_text(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_TEXT"):
            runtime.parse_request(request(text="a" * 10001))

    def test_rejects_empty_transcript(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_TEXT"):
            runtime.parse_request(request(transcript=""))

    def test_rejects_invalid_base64(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_REFERENCE"):
            runtime.parse_request(request(referenceBase64="!invalid!"))

    def test_rejects_invalid_checksum(self):
        with self.assertRaisesRegex(runtime.RuntimeFailure, "INVALID_CHECKSUM"):
            runtime.parse_request(request(checksum="abc"))

    def test_rejects_altered_reference(self):
        with self.assertRaisesRegex(
            runtime.RuntimeFailure, "REFERENCE_INTEGRITY_FAILED"
        ):
            runtime.parse_request(request(checksum="0" * 64))

    def test_rejects_invalid_audio(self):
        with self.assertRaises(runtime.RuntimeFailure):
            runtime.decode_reference(REFERENCE)


class RuntimeTests(unittest.TestCase):
    def test_describe_without_synthesis(self):
        from io import StringIO

        with patch.object(sys, "argv", [str(SCRIPT), "--describe"]), \
                patch.object(runtime, "version", return_value="0.1.1"), \
                patch.object(runtime, "synthesize") as synth, \
                patch.object(sys, "stdout", new_callable=StringIO) as output:
            self.assertEqual(runtime.main(), 0)
            synth.assert_not_called()
            self.assertEqual(json.loads(output.getvalue()), {
                "ok": True, "engine": runtime.describe_engine()
            })

    def setUp(self):
        self.workspace = TemporaryDirectory()
        self.directory = Path(self.workspace.name)

    def tearDown(self):
        self.workspace.cleanup()

    def test_normalizes_and_inspects_audio(self):
        result = runtime.synthesize(
            request(), self.directory, generator=generate_tone
        )

        output = self.directory / "narration.wav"
        audio = result["audio"]

        self.assertTrue(output.is_file())
        self.assertEqual(audio["metadata"]["format"], "WAV")
        self.assertEqual(audio["metadata"]["sampleRate"], 24000)
        self.assertEqual(audio["metadata"]["channels"], 1)
        self.assertEqual(audio["metadata"]["audioCodec"], "pcm_s16le")

        self.assertAlmostEqual(
            audio["metadata"]["durationMs"], 1000, delta=20
        )

        self.assertEqual(audio["sizeBytes"], output.stat().st_size)

        self.assertEqual(
            audio["checksum"],
            hashlib.sha256(output.read_bytes()).hexdigest(),
        )

        self.assertEqual(
            result["engine"]["modelRevision"], runtime.MODEL_REVISION
        )

        self.assertEqual(list(self.directory.iterdir()), [output])

    def test_preserves_existing_output(self):
        output = self.directory / "narration.wav"
        output.write_bytes(b"original")

        with self.assertRaisesRegex(
            runtime.RuntimeFailure, "OUTPUT_ALREADY_EXISTS"
        ):
            runtime.synthesize(
                request(), self.directory, generator=generate_tone
            )

        self.assertEqual(output.read_bytes(), b"original")

    def test_rejects_invalid_wav(self):
        output = self.directory / "invalid.wav"
        output.write_bytes(b"invalid")

        with self.assertRaises(runtime.RuntimeFailure):
            runtime.inspect_audio(output)

    def test_missing_ffmpeg_cleans_temporary_files(self):
        with patch.object(runtime.shutil, "which", return_value=None):
            with self.assertRaisesRegex(
                runtime.RuntimeFailure, "FFMPEG_NOT_FOUND"
            ):
                runtime.synthesize(
                    request(), self.directory, generator=generate_tone
                )

        self.assertEqual(list(self.directory.iterdir()), [])

    def test_rejects_invalid_input_before_loading_model(self):
        result = subprocess.run(
            [sys.executable, "-I", "-B", str(SCRIPT)],
            input=b"{}",
            capture_output=True,
            cwd=self.directory,
            timeout=15,
        )

        self.assertNotEqual(result.returncode, 0)

        self.assertEqual(
            json.loads(result.stdout),
            {"ok": False, "error": "INVALID_REQUEST"},
        )

        self.assertEqual(list(self.directory.iterdir()), [])

    def test_does_not_expose_input_in_error_response(self):
        result = subprocess.run(
            [sys.executable, "-I", "-B", str(SCRIPT)],
            input=request(text="PRIVATE_TEST_CONTENT", checksum="invalid"),
            capture_output=True,
            cwd=self.directory,
            timeout=15,
        )

        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn(b"PRIVATE_TEST_CONTENT", result.stdout)
        self.assertNotIn(b"PRIVATE_TEST_CONTENT", result.stderr)


if __name__ == "__main__":
    unittest.main()
