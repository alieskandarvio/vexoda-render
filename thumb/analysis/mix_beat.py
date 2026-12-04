# The sound of «حرّك إبهامك» — music only, on the reel's beat grid (Mixkit 235 «Try Me», 136 BPM, beat P = 0.44118 s):
# beats 114–121 under the thumb, then straight into the drop (beat 126) on the first market — the track's 4-beat
# break (122–125) is cut out, a whole bar, so the meter holds. A reverse swell into the drop, one hit on the lockup,
# the last 2.2 s close down through a low-pass. → audio/mix.wav (−14 LUFS, −1 dBTP)
import json, subprocess, numpy as np
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SR, P, PH = 48000, 0.44118, 0.0232
D = json.loads((ROOT / 'data' / 'audio.json').read_text())['duration']
def dec(f, ch=2):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).reshape(-1, ch).T.copy()
src = dec(ROOT / 'audio' / 'music-235.mp3'); n = int(D * SR); bus = np.zeros((2, n), np.float32)
beat = lambda k: PH + k * P
def lay(t0, t1, s0, xf=0.010):
    i0, i1, j0 = int(t0 * SR), min(n, int(t1 * SR)), int(s0 * SR)
    seg = src[:, j0:j0 + (i1 - i0)].copy(); k = int(xf * SR)
    seg[:, :k] *= np.linspace(0, 1, k); seg[:, -k:] *= np.linspace(1, 0, k)
    bus[:, i0:i0 + seg.shape[1]] += seg
DROP = 8 * P
lay(0.0, DROP + 0.01, beat(114) - 0.0)                 # the eight beats before the break
lay(DROP, D, beat(126))                                 # the drop, on the first market
# the close: a falling low-pass over the last 2.2 s, then silence
t = np.arange(n) / SR; a0 = D - 2.2
fc = np.where(t < a0, 18000, 18000 * (180 / 18000) ** np.clip((t - a0) / 2.2, 0, 1))
y = np.zeros(2, np.float32); out = np.zeros_like(bus)
for i in range(0, n, 256):                              # one-pole low-pass, coefficient per 256-sample block
    al = 1 - np.exp(-2 * np.pi * fc[i] / SR)
    for j in range(i, min(n, i + 256)):
        y += al * (bus[:, j] - y); out[:, j] = y
bus = out * np.clip((D - t) / 0.35, 0, 1)[None, :]
def sfx(name, at, db, mode='start'):
    f = sorted((ROOT / 'audio' / 'sfx').glob(name + '*'))[0]; x = dec(f); x *= 10 ** (db / 20) / max(1e-6, np.abs(x).max())
    s = int((at - (x.shape[1] / SR if mode == 'end' else 0)) * SR); a, b = max(0, s), min(n, s + x.shape[1])
    bus[:, a:b] += x[:, a - s:b - s]
sfx('reverse_suck', DROP, -14, 'end')
sfx('impact_slam', 28 * P - 0.01, -9)
sfx('spark_zip', 28 * P + 0.12, -18)
sfx('ui_positive', 28 * P + 4 * P, -20)
raw = ROOT / 'out' / 'mix_raw.wav'; raw.parent.mkdir(exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', str(raw)], input=np.ascontiguousarray(bus.T).astype(np.float32).tobytes(), check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af', 'loudnorm=I=-14:TP=-1:LRA=11', '-ar', str(SR), str(ROOT / 'audio' / 'mix.wav')], check=True)
print('mix', round(D, 2), 's → audio/mix.wav')
