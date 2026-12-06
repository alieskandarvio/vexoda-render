# Person matte for a Pexels clip — torchvision's own DeepLabV3 (official weights, no third-party code), refined to the
# picture's edges with a fast guided filter and smoothed in time (no edge flicker).
#   python3 ci/matte.py <name> <videos.pexels.com relative path> <t0> <dur>
# → <name>-matte.mp4 (alpha as 8-bit gray, near-lossless, half the source size, same fps)
#   <name>-matte-check.mp4 (540 px: the person over lime, to eyeball the edges)
import json, subprocess, sys, time, urllib.request
import numpy as np, torch, torch.nn.functional as F
from torchvision.models.segmentation import deeplabv3_resnet101, DeepLabV3_ResNet101_Weights

name, rel, t0, dur = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
src = 'src.mp4'
req = urllib.request.Request('https://videos.pexels.com/video-files/' + rel, headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req, timeout=600) as r, open(src, 'wb') as f:
    while True:
        b = r.read(1 << 20)
        if not b: break
        f.write(b)
pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', src]))['streams'][0]
w, h = pr['width'], pr['height']; fps = pr['r_frame_rate']
print('source', w, h, fps, flush=True)
torch.set_num_threads(4)
wts = DeepLabV3_ResNet101_Weights.COCO_WITH_VOC_LABELS_V1
model = deeplabv3_resnet101(weights=wts).eval()
PERSON = wts.meta['categories'].index('person')
mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1); std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)

# sizes: segmentation at ~1024 on the long side, the matte at half the source
k = 1024 / max(w, h); sw, sh = round(w * k / 8) * 8, round(h * k / 8) * 8
ow, oh = w // 2 // 2 * 2, h // 2 // 2 * 2

def frames(W, H):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(t0), '-i', src, '-t', str(dur), '-vf', f'scale={W}:{H}:flags=area',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        buf = p.stdout.read(W * H * 3)
        if len(buf) < W * H * 3: break
        yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    p.wait()

# ---- pass 1: person probability per frame (low res)
probs, guides = [], []; t_start = time.time()
with torch.no_grad():
    for i, fr in enumerate(frames(sw, sh)):
        x = torch.from_numpy(fr.copy()).permute(2, 0, 1).float().div(255).unsqueeze(0)
        out = model((x - mean) / std)['out']
        p = out.softmax(1)[0, PERSON].numpy()
        probs.append(p.astype(np.float16))
        guides.append((fr.astype(np.float32) / 255 @ np.array([0.2126, 0.7152, 0.0722], np.float32)).astype(np.float16))
        if (i + 1) % 25 == 0: print('seg', i + 1, 'frames', round(time.time() - t_start), 's', flush=True)
n = len(probs); print('segmented', n, 'frames', (sw, sh), flush=True)

# ---- temporal smoothing (±2 frames): edges stop crawling; the subject moves slowly
P = np.stack(probs).astype(np.float32); del probs
Wt = np.array([1, 3, 4, 3, 1], np.float32); Wt /= Wt.sum()
Ps = np.zeros_like(P)
for j, wt in zip(range(-2, 3), Wt):
    idx = np.clip(np.arange(n) + j, 0, n - 1)
    Ps += wt * P[idx]
del P

def box(x, r):
    """mean over a (2r+1)² window, O(1) per pixel (cumulative sums), edges normalised"""
    H, W = x.shape
    c = np.cumsum(np.pad(x, ((1, 0), (1, 0))), 0); c = np.cumsum(c, 1)
    y0 = np.clip(np.arange(H) - r, 0, H); y1 = np.clip(np.arange(H) + r + 1, 0, H)
    x0 = np.clip(np.arange(W) - r, 0, W); x1 = np.clip(np.arange(W) + r + 1, 0, W)
    s = c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]
    return s / ((y1 - y0)[:, None] * (x1 - x0)[None, :])

def gf_coef(I, p, r=4, eps=2e-3):
    mI, mp = box(I, r), box(p, r)
    cov = box(I * p, r) - mI * mp; var = box(I * I, r) - mI * mI
    a = cov / (var + eps); b = mp - a * mI
    return box(a, r), box(b, r)

def up(x, W, H):
    return F.interpolate(torch.from_numpy(np.ascontiguousarray(x))[None, None], size=(H, W), mode='bilinear', align_corners=False)[0, 0].numpy()

# ---- pass 2: fast guided filter (coefficients at low res, applied to the half-res picture)
wr = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{ow}x{oh}', '-r', fps, '-i', '-',
                       '-c:v', 'libx264', '-pix_fmt', 'gray', '-crf', '4', '-preset', 'slow', f'{name}-matte.mp4'], stdin=subprocess.PIPE)
cw, ch = 540, round(540 * h / w / 2) * 2
ck = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{ow}x{oh}', '-r', fps, '-i', '-',
                       '-vf', f'scale={cw}:{ch}', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', f'{name}-matte-check.mp4'], stdin=subprocess.PIPE)
lime = np.array([146, 199, 32], np.float32)
for i, fr in enumerate(frames(ow, oh)):
    if i >= n: break
    a_, b_ = gf_coef(guides[i].astype(np.float32), Ps[i])
    I = fr.astype(np.float32) / 255 @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    q = up(a_, ow, oh) * I + up(b_, ow, oh)
    q = np.clip((q - 0.08) / 0.84, 0, 1)
    wr.stdin.write((q * 255 + 0.5).astype(np.uint8).tobytes())
    comp = fr.astype(np.float32) * q[..., None] + lime * (1 - q[..., None])
    ck.stdin.write(comp.astype(np.uint8).tobytes())
    if (i + 1) % 50 == 0: print('refine', i + 1, flush=True)
for p in (wr, ck): p.stdin.close(); p.wait()
print('done', n, 'frames', round(time.time() - t_start), 's', 'seg', (sw, sh), 'matte', (ow, oh))
