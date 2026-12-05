# Corner track of the old PC's CRT screen (8879938): the dim grey glass (luma 32–90) between the bright beige bezel and the
# black room — the component under a seed point, its 4 extreme corners, smoothed → foot/<id>/track.json (source seconds).
#   python footage/track_crt.py <video> <out.json> <t0> <dur> <seed x> <seed y>
import json, subprocess, sys
import numpy as np
from scipy import ndimage
src, outp = sys.argv[1], sys.argv[2]; t0, dur, sx, sy = map(float, sys.argv[3:7])
pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', src]))['streams'][0]
w, h = pr['width'], pr['height']; n_, d_ = map(int, pr['r_frame_rate'].split('/')); fps = n_ / d_
raw = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-ss', str(t0), '-i', src, '-t', str(dur), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
F = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.int32)
Q = []; seed = (int(sy * h), int(sx * w))
for f in F:
    m = (f > 32) & (f < 95)
    m = ndimage.binary_closing(m, iterations=2)
    lab, k = ndimage.label(m)
    j = lab[seed]
    if j == 0: Q.append(Q[-1] if Q else None); continue
    ys, xs = np.nonzero(ndimage.binary_fill_holes(lab == j))
    s, d = xs + ys, xs - ys
    q = np.array([(xs[s.argmin()], ys[s.argmin()]), (xs[d.argmax()], ys[d.argmax()]), (xs[s.argmax()], ys[s.argmax()]), (xs[d.argmin()], ys[d.argmin()])], np.float64)
    Q.append(q); seed = (int(q[:, 1].mean()), int(q[:, 0].mean()))
A = np.array(Q); K = 3; S = np.array([A[max(0, i - K):i + K + 1].mean(0) for i in range(len(A))])
json.dump([{'t': round(t0 + i / fps, 4), 'q': [[round(float(x) / w, 5), round(float(y) / h, 5)] for x, y in q]} for i, q in enumerate(S)], open(outp, 'w'))
print(len(S), 'frames; first', (S[0] / [w, h]).round(3).tolist(), 'last', (S[-1] / [w, h]).round(3).tolist())
