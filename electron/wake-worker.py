"""Offline openWakeWord inference. Audio never leaves this process or touches disk.
Requires a locally trained Hey/Hello DEKAI ONNX model and sounddevice/openwakeword.
stdout is bounded JSON-lines status, never audio or arbitrary transcripts.
"""
import argparse
import json
import queue
import sys
import time


def emit(kind, **fields):
    print(json.dumps({"type": kind, **fields}), flush=True)


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True, action="append")
    parser.add_argument("--device", default=None)
    args = parser.parse_args()
    try:
        import numpy as np
        import sounddevice as sd
        from openwakeword.model import Model
        detector = Model(wakeword_models=args.model, inference_framework="onnx")
        audio = queue.Queue(maxsize=20)

        def callback(data, frames, timing, status):
            try:
                audio.put_nowait(np.frombuffer(bytes(data), dtype=np.int16))
            except queue.Full:
                pass

        last_wake = 0
        with sd.RawInputStream(samplerate=16000, blocksize=1280, channels=1,
                               dtype="int16", device=args.device, callback=callback):
            emit("ready")
            while True:
                scores = detector.predict(audio.get(timeout=10))
                if max(scores.values(), default=0) >= 0.65 and time.monotonic() - last_wake > 5:
                    last_wake = time.monotonic()
                    emit("wake")
                    detector.reset()
    except Exception:
        emit("error", error="Local wake listener could not start. Check the model, Python dependencies and microphone access.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(run())