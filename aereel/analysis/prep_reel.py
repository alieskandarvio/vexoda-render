#!/usr/bin/env python3
"""AE Music release reel: the 15 s of the song and what the plate reads from it.

    python3 analysis/prep_reel.py <song.wav> <start_s> [dur_s=15]

Writes, in the project:
  audio/mix.wav     the part of the song, faded in and out, at -14 LUFS (48 kHz)
  data/audio.json   envelopes the engine samples (rms, low, mid, high) at 100 fps
  data/bars.json    the player's sound bars: N bands per frame at 60 fps, 0..1
  data/lyrics.json  empty (this reel has no voiceover)

Light work only (15 s of audio): no video is made here.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 48000


def run(args):
    return subprocess.run(args, check=True, capture_output=True, text=True)


def cut(src: str, start: float, dur: float, out: Path):
    fade = f"afade=t=in:st=0:d=0.12,afade=t=out:st={dur - 1.6:.3f}:d=1.6"
    inp = ["-y", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", src]
    base = ["nice", "-n", "19", "ffmpeg", "-v", "error"] + inp
    # pass 1: measure (loudnorm prints its numbers at the info level)
    r = subprocess.run(["nice", "-n", "19", "ffmpeg", "-hide_banner", "-nostats", "-v", "info"] + inp
                       + ["-af", f"{fade},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True, check=True)
    txt = r.stderr
    m = json.loads(txt[txt.rindex("{"): txt.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
          f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    run(base + ["-af", f"{fade},{ln}", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(out)])


def read_wav(p: Path) -> np.ndarray:
    with wave.open(str(p)) as w:
        n, ch = w.getnframes(), w.getnchannels()
        x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    return x.reshape(-1, ch).mean(axis=1)


def stft_mag(x: np.ndarray, hop: int, win: int = 2048) -> np.ndarray:
    pad = np.concatenate([np.zeros(win // 2, np.float32), x, np.zeros(win, np.float32)])
    frames = (len(x) + hop - 1) // hop
    w = np.hanning(win).astype(np.float32)
    out = np.empty((frames, win // 2 + 1), np.float32)
    for i in range(frames):
        seg = pad[i * hop: i * hop + win]
        if len(seg) < win:
            seg = np.pad(seg, (0, win - len(seg)))
        out[i] = np.abs(np.fft.rfft(seg * w))
    return out


def norm(v: np.ndarray, q=98) -> np.ndarray:
    top = np.percentile(v, q) or 1.0
    return np.clip(v / top, 0, 1)


def smooth(v: np.ndarray, fps: int, attack=0.02, release=0.14) -> np.ndarray:
    a = 1 - np.exp(-1 / (attack * fps))
    r = 1 - np.exp(-1 / (release * fps))
    out = np.empty_like(v)
    s = 0.0
    for i, x in enumerate(v):
        s += (x - s) * (a if x > s else r)
        out[i] = s
    return out


def main():
    src, start = sys.argv[1], float(sys.argv[2])
    dur = float(sys.argv[3]) if len(sys.argv) > 3 else 15.0
    mix = ROOT / "audio" / "mix.wav"
    cut(src, start, dur, mix)
    x = read_wav(mix)
    freqs = np.fft.rfftfreq(2048, 1 / SR)

    # ---- envelopes for the engine (100 fps)
    S = stft_mag(x, SR // 100)
    band = lambda lo, hi: S[:, (freqs >= lo) & (freqs < hi)].mean(axis=1)
    feats = {
        "rms": norm(np.sqrt((S ** 2).mean(axis=1))),
        "low": norm(band(30, 150)),
        "mid": norm(band(150, 2000)),
        "high": norm(band(2000, 12000)),
    }
    n100 = len(feats["rms"])
    zeros = [0.0] * n100
    audio = {
        "duration": round(dur, 3), "bpm": 0, "fps": 100, "beats": [], "downbeats": [],
        "sections": [{"name": "all", "start": 0, "end": round(dur, 3)}],
        **{k: [round(float(v), 4) for v in a] for k, a in feats.items()},
        "vocal": zeros, "drums": zeros, "bass": zeros, "other": zeros,
        "onsets": {"kick": [], "snare": [], "hat": [], "vocal": []},
    }
    (ROOT / "data" / "audio.json").write_text(json.dumps(audio))

    # ---- the player's bars (60 fps). 15 log-spaced bands, bass first; the plate mirrors them (bass in the middle).
    # Each band is scaled to its own range in dB (its 20th..99.5th percentile), so every bar moves, and the song's
    # loudness rides on top, so a quiet part stays low.
    fps, nb = 60, 15
    S60 = stft_mag(x, SR // fps)
    edges = np.geomspace(50, 10000, nb + 1)
    loud = norm(np.sqrt((S60 ** 2).mean(axis=1)), 99)
    bars = []
    for b in range(nb):
        m = (freqs >= edges[b]) & (freqs < edges[b + 1])
        v = S60[:, m].mean(axis=1) if m.any() else np.zeros(len(S60), np.float32)
        db = 20 * np.log10(v + 1e-6)
        lo, hi = np.percentile(db, 20), np.percentile(db, 99.5)
        v = np.clip((db - lo) / max(hi - lo, 1e-3), 0, 1) ** 1.25
        bars.append(smooth(v * (0.3 + 0.7 * loud), fps, 0.015, 0.12))
    B = np.stack(bars, axis=1)
    (ROOT / "data" / "bars.json").write_text(json.dumps({"fps": fps, "n": nb, "frames": [[round(float(v), 3) for v in row] for row in B]}))
    (ROOT / "data" / "lyrics.json").write_text(json.dumps({"source": "none", "lines": []}))
    print(f"mix {dur:.2f} s from {start:.2f} s · audio.json {n100} frames · bars.json {len(B)} x {nb}")


if __name__ == "__main__":
    main()
