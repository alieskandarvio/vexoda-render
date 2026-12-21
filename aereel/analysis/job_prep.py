#!/usr/bin/env python3
"""One automatic release reel: what the AE Music server sent → the project's files. Runs on GitHub only.

    python3 analysis/job_prep.py <job dir>

<job dir> holds what the server sent:
  song.<ext>   the release's song, as the artist uploaded it
  cover.<ext>  the release's cover
  meta.json    {"title", "artist", "startMs": null | int, "durationMs": 15000}

Writes into the project:
  app/public/reel/meta.json, app/public/reel/cover.jpg   what the plate reads
  audio/mix.wav, data/{audio,bars,lyrics}.json           (prep_reel.py)
and <job dir>/out.json {"startMs", "hitMs", "songMs"} for the server.

The part of the song: the artist's own preview start when there is one, otherwise the song's first big hit
(the chorus coming in): the moment the loudness rises the most and stays up, 1.2 s into the reel, where
«OUT NOW» lands. Never prints the title or the artist: the repo and its logs are public.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
HIT_AT = 1.2  # s into the reel where «OUT NOW» lands
FPS = 20      # loudness frames per second
SR = 16000    # decode rate for the analysis


def decode(src: Path) -> np.ndarray:
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32)


def loudness(x: np.ndarray) -> np.ndarray:
    """dB of 200 ms windows every 50 ms."""
    hop, win = SR // FPS, SR // 5
    n = max(1, (len(x) - win) // hop)
    c = np.concatenate([[0.0], np.cumsum(x.astype(np.float64) ** 2)])
    i = np.arange(n) * hop
    e = (c[np.minimum(i + win, len(x))] - c[i]) / win
    return 10 * np.log10(e + 1e-10)


def moving_mean(v: np.ndarray, k: int) -> np.ndarray:
    if k <= 1 or len(v) <= k:
        return v
    c = np.concatenate([[0.0], np.cumsum(v)])
    m = (c[k:] - c[:-k]) / k
    pad = k // 2
    return np.concatenate([np.full(pad, m[0]), m, np.full(len(v) - len(m) - pad, m[-1])])


def onset_near(db: np.ndarray, j: int, reach: float = 0.6) -> float:
    """The steepest rise of the raw loudness within ±reach s of frame j, in s."""
    a, b = max(2, j - int(reach * FPS)), min(len(db) - 3, j + int(reach * FPS))
    if b <= a:
        return j / FPS
    rise = db[a + 2:b + 2] - db[a - 2:b - 2]
    return (a + int(np.argmax(rise))) / FPS


def find_hit(db: np.ndarray, dur: float) -> float:
    """The song's first big hit, in s: the loudness 3 s after minus 3 s before, plus how loud it is after."""
    total = len(db) / FPS
    lvl = moving_mean(db, int(0.5 * FPS))
    k = int(3 * FPS)
    if len(lvl) <= 2 * k + 1:
        return min(HIT_AT, total)
    c = np.concatenate([[0.0], np.cumsum(lvl)])
    i = np.arange(k, len(lvl) - k)
    pre = (c[i] - c[i - k]) / k
    post = (c[i + k] - c[i]) / k
    score = (post - pre) + 0.35 * (post - np.median(lvl))
    t = i / FPS
    ok = (t >= max(6.0, 0.08 * total)) & (t <= min(0.75 * total, total - dur - 1))
    if not ok.any():
        ok = t <= max(total - dur, 0) + HIT_AT
    if not ok.any():
        return HIT_AT
    j = int(i[ok][np.argmax(score[ok])])
    return onset_near(db, j)


def hit_in_part(db: np.ndarray, start: float, dur: float) -> float:
    """Where a strong hit falls in the artist's own part (s into the reel), else the usual place."""
    a, b = int((start + 0.3) * FPS), int(min(start + 4.0, start + dur - 2) * FPS)
    if a < 2 or b - a < 3 or b + 2 >= len(db):
        return HIT_AT
    rise = db[a + 2:b + 2] - db[a - 2:b - 2]
    j = int(np.argmax(rise))
    return (a + j) / FPS - start if rise[j] >= 6 else HIT_AT


def main():
    job = Path(sys.argv[1]).resolve()
    meta = json.loads((job / "meta.json").read_text(encoding="utf-8"))
    song = next(p for p in sorted(job.iterdir()) if p.name.startswith("song."))
    cover = next(p for p in sorted(job.iterdir()) if p.name.startswith("cover."))
    dur = (meta.get("durationMs") or 15000) / 1000

    (ROOT / "audio").mkdir(exist_ok=True)
    (ROOT / "data").mkdir(exist_ok=True)
    x = decode(song)
    total = len(x) / SR
    if total < 5:
        raise SystemExit("the song is too short")
    dur = min(dur, total)
    db = loudness(x)
    if meta.get("startMs") is not None:
        start = max(0.0, min(meta["startMs"] / 1000, total - dur))
        hit = hit_in_part(db, start, dur)
    else:
        t = find_hit(db, dur)
        start = max(0.0, min(t - HIT_AT, total - dur))
        hit = t - start
    hit = float(min(max(hit, 0.4), 3.0))  # «OUT NOW» always comes early

    subprocess.run([sys.executable, str(ROOT / "analysis" / "prep_reel.py"), str(song), f"{start:.3f}", f"{dur:.3f}"], check=True)
    pub = ROOT / "app" / "public" / "reel"
    pub.mkdir(parents=True, exist_ok=True)
    # the card shows the cover at 620 px (×2): a square 1600 px JPG is plenty
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(cover), "-frames:v", "1",
                    "-vf", "scale=1600:1600:force_original_aspect_ratio=increase:flags=lanczos,crop=1600:1600",
                    "-q:v", "2", str(pub / "cover.jpg")], check=True)
    (pub / "meta.json").write_text(json.dumps({
        "title": meta["title"], "artist": meta["artist"],
        "songStart": round(start, 3), "songLength": round(total, 3), "hit": round(hit, 3),
    }, ensure_ascii=False), encoding="utf-8")
    (job / "out.json").write_text(json.dumps({"startMs": round(start * 1000), "hitMs": round(hit * 1000), "songMs": round(total * 1000)}))
    print(f"part {start:.2f}–{start + dur:.2f} s of {total:.1f} s · «OUT NOW» at {hit:.2f} s")


if __name__ == "__main__":
    main()
