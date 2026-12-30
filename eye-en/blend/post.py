# The grade: bloom, a soft shoulder, vignette, grain, the hits' punch → 8-bit sRGB (dithered by the grain).
import numpy as np, zlib, struct
def down(a): h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2; a = a[:h, :w]; return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
def blur(a, n=2):
    for _ in range(n):
        p = np.pad(a, ((1, 1), (0, 0), (0, 0)), 'edge'); a = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        p = np.pad(a, ((0, 0), (1, 1), (0, 0)), 'edge'); a = (p[:, :-2] + 2 * p[:, 1:-1] + p[:, 2:]) / 4
    return a
def up(a, h, w):
    y = np.clip((np.arange(h) + .5) * a.shape[0] / h - .5, 0, a.shape[0] - 1); x = np.clip((np.arange(w) + .5) * a.shape[1] / w - .5, 0, a.shape[1] - 1)
    y0 = y.astype(int); x0 = x.astype(int); y1 = np.minimum(y0 + 1, a.shape[0] - 1); x1 = np.minimum(x0 + 1, a.shape[1] - 1); fy = (y - y0)[:, None, None]; fx = (x - x0)[None, :, None]
    r0 = a[y0]; r1 = a[y1]; r = r0 + (r1 - r0) * fy; return r[:, x0] + (r[:, x1] - r[:, x0]) * fx
def shoulder(x, k=0.70): return np.where(x > k, k + (1 - k) * (1 - np.exp(-(x - k) / (1 - k))), x)
def grade(a, t, G):
    a = np.nan_to_num(a, nan=0, posinf=20, neginf=0).astype(np.float32); h, w, _ = a.shape
    l = a.max(2, keepdims=True); b = np.minimum(a, 6) * np.clip((l - 0.62) / 0.5, 0, 1); lv = []
    while min(b.shape[:2]) > 12 and len(lv) < 7: b = blur(down(b)); lv.append(b)
    g = lv[-1] * 0
    for q in reversed(lv): g = q + (up(g, *q.shape[:2]) if g.shape != q.shape else g)
    if t < 30.48: a = a + up(g, h, w) / len(lv) * 0.16          # no glow on the name
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d2 = ((xx / w - .5) * 0.75) ** 2 + (yy / h - .5) ** 2; a = a * (1 - 0.42 * np.clip(d2 * 2.1, 0, 1))[..., None]
    s = shoulder(a * 1.0); s = np.where(s <= 0.0031308, s * 12.92, 1.055 * np.maximum(s, 1e-8) ** (1 / 2.4) - 0.055)
    rs = np.random.RandomState(int(round(t * 1000)) % 100003); s = s + rs.normal(0, 0.0065, (h, w, 1)).astype(np.float32) * (0.5 + 0.5 * (1 - s))
    return (np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8)
def save(a, path):
    h, w, _ = a.shape; raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, -1)], 1).tobytes()
    ch = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 3)) + ch(b'IEND', b''))
