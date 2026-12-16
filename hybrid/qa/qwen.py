"""Optional benchmark, Python 3.12 with sherpa-onnx==2.0.4 and NumPy."""
import hashlib
import io
import json
import re
import sys
import time
import wave
from pathlib import Path
import numpy as np
import sherpa_onnx

fixtures, folder, *human = map(Path, sys.argv[1:])
samples = []
continuous = []


def read(file, sha):
    raw = file.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == sha.lower()
    with wave.open(io.BytesIO(raw)) as wav:
        assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (16000, 1, 2)
        return np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2").astype("float32") / 32768


def norm(text):
    return re.findall(r"[^\W_]+", text.lower().replace("ё", "е"))


def errors(a, b):
    row = list(range(len(b)+1))
    for x in a:
        new = [row[0]+1]
        for j, y in enumerate(b):
            new.append(min(new[-1]+1, row[j+1]+1, row[j]+(x != y)))
        row = new
    return row[-1]


for label in ("manifest", "holdout"):
    for row in json.loads((fixtures / (label + ".json")).read_text(encoding="utf-8"))["files"]:
        pcm = read(fixtures / row["file"], row["sha256"])
        for seg in row["segments"]:
            samples.append((label, seg["text"], np.pad(pcm[seg["start"]:seg["end"]], 9600)))
        continuous.append(("continuous", " ".join(x["text"] for x in row["segments"]), pcm))
if human:
    for row in json.loads(human[0].read_text(encoding="utf-8-sig"))["evidence"]:
        samples.append((row["lang"], row["text"], read(human[1] / (str(int(row["id"])) + ".wav"), row["pcmWavSha256"])))
start = time.perf_counter()
model = sherpa_onnx.OfflineRecognizer.from_qwen3_asr(
    conv_frontend=str(folder / "conv_frontend.onnx"), encoder=str(folder / "encoder.int8.onnx"),
    decoder=str(folder / "decoder.int8.onnx"), tokenizer=str(folder / "tokenizer"), num_threads=6)
print("Load ms", round((time.perf_counter()-start)*1000), flush=True)
results = {}
for group, ref, audio in samples + continuous:
    start = time.perf_counter()
    stream = model.create_stream()
    stream.accept_waveform(16000, audio)
    model.decode_stream(stream)
    text = stream.result.text
    ms = round(1000*(time.perf_counter()-start))
    a, b = norm(ref), norm(text)
    results.setdefault(group, []).append([ms, errors(a, b), int(a == b), min(a.count("не"), b.count("не")), max(0, b.count("не")-a.count("не")), int(not b)])
    if group not in ("rus", "ukr"):
        print(group, ms, text.encode("unicode_escape").decode("ascii"), flush=True)
for group, rows in results.items():
    print(group, len(rows), np.median(np.array(rows)[:, 0]), np.sum(rows, axis=0).tolist())
