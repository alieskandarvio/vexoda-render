# Corner track of a lit white phone screen: per frame, the largest bright colourless blob → its 4 extreme corners
# (tl = min x+y, tr = max x−y, br = max x+y, bl = max y−x), smoothed over time → foot/<id>/track.json
# ([{t, q:[[x,y]×4]}], normalised, y down, SOURCE seconds — the engine's Track).
#   python footage/track_white.py <video> <out.json> [t0 dur] [--grow px]
import json, subprocess, sys
import numpy as np
from scipy import ndimage
a = [x for x in sys.argv[1:] if not x.startswith('--')]
src, outp = a[0], a[1]; t0 = float(a[2]) if len(a) > 2 else 0.0; dur = float(a[3]) if len(a) > 3 else 1e9
grow = float(sys.argv[sys.argv.index('--grow') + 1]) if '--grow' in sys.argv else 1.5
pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', src]))['streams'][0]
w, h = pr['width'], pr['height']; n_, d_ = map(int, pr['r_frame_rate'].split('/')); fps = n_ / d_
raw = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-ss', str(t0), '-i', src, '-t', str(min(dur, 600)), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
F = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32)
Q = []
for i, f in enumerate(F):
    mx, mn = f.max(2), f.min(2)
    m = (mx > 200) & (mx - mn < 40)
    m = ndimage.binary_opening(m, iterations=1)
    lab, k = ndimage.label(m)
    if k == 0: Q.append(None); continue
    sizes = ndimage.sum(m, lab, range(1, k + 1)); j = int(np.argmax(sizes)) + 1
    ys, xs = np.nonzero(lab == j)
    s, d = xs + ys, xs - ys
    tl = (xs[s.argmin()], ys[s.argmin()]); br = (xs[s.argmax()], ys[s.argmax()])
    tr = (xs[d.argmax()], ys[d.argmax()]); bl = (xs[d.argmin()], ys[d.argmin()])
    q = np.array([tl, tr, br, bl], np.float64)
    c = q.mean(0); q = c + (q - c) * (1 + grow / np.linalg.norm(q - c, axis=1, keepdims=True))   # the rounded corners pull the extremes in a little
    Q.append(q)
# fill misses, then a small centred moving average (5 frames)
idx = [i for i, q in enumerate(Q) if q is not None]
A = np.array([Q[i] if Q[i] is not None else Q[min(idx, key=lambda j: abs(j - i))] for i in range(len(Q))])
K = 2; S = np.array([A[max(0, i - K):i + K + 1].mean(0) for i in range(len(A))])
track = [{'t': round(t0 + i / fps, 4), 'q': [[round(x / w, 5), round(y / h, 5)] for x, y in q]} for i, q in enumerate(S)]
json.dump(track, open(outp, 'w'))
jit = np.abs(np.diff(S, axis=0)).max() if len(S) > 1 else 0
print(f'{len(track)} frames @ {fps:.2f}; missed {len(Q) - len(idx)}; max step {jit:.2f}px; first {track[0]["q"]}')
