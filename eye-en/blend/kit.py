# What the later parts share: slab boxes, words that are thrown up and line up, camera keys, hits. (The look itself comes from parta.py.)
import math, json, os
import numpy as np
import geom as G
from geom import clamp, lerp, prog, e_inout, e_out, e_in, e_outexpo, e_back, smooth5, spring, ring, h01, cam_axes
HERE = os.path.dirname(os.path.abspath(__file__)); TX = json.load(open(HERE + '/text.json')); TX.update(json.load(open(HERE + '/text2.json')))
fl = float
def hit(t, x, h): return (0.5 ** ((t - x) / h)) if t >= x else 0.0
_K = {(0, 0): 0}
def slabs(c, u, v, n, h, ch):
    """(N, 24, 3): chamfered boxes; centre, axes u (long) v (wide) n (face), half sizes h"""
    loc = G._sg[None] * (h[:, None, :] - np.asarray(ch).reshape(-1, 1, 1) * (1 - G._full[None]))
    return c[:, None] + loc[..., :1] * u[:, None] + loc[..., 1:2] * v[:, None] + loc[..., 2:3] * n[:, None]
def slab_faces(N, front, back, edge, joint=None):
    """faces and material slots of N slabs; front/back/edge/joint: slot numbers (scalars or one per slab)"""
    F = [[24 * i + a for a in f] for i in range(N) for f in G.BF]; g = lambda x, i: int(x[i]) if hasattr(x, '__len__') else int(x); joint = edge if joint is None else joint
    M = [g(front, i) if m in (0, 10) else g(back, i) if m in (1, 11) else g(edge, i) for i in range(N) for m in G.BM]; return F, M
def rot(a, b, th):
    """turn the pair of axes a, b (N,3) by th (N,)"""
    c, s = np.cos(th)[:, None], np.sin(th)[:, None]; return a * c + b * s, b * c - a * s
def polys(shards, px, cx, base):
    V, F, I = [], [], []
    for i, sh in enumerate(shards):
        for poly in sh:
            P, tri = G._tess(poly); o = len(V); V += [(cx + x * px, base - y * px) for x, y in P]; F += [[o + a for a in tr] for tr in tri]; I += [i] * len(P)
    return np.array(V, float), F, np.array(I)
class Words:
    """key: the line; px, cx, base: size and place on the screen; cam: camera(t); at: the moment it lines up; dist: how far from the lens it hangs.
       mode 'throw': its shards are thrown up from org at t0 and the lens finds them in line at `at`; 'flip': word by word, each turns over like a slat; out: it turns edge-on and is gone"""
    def __init__(s, key, px, cx, base, cam, at, dist, mode='throw', org=None, t0=None, out=None, seed=1, step=0.075, kick=30.0, back=False):
        s.key, s.cam, s.at, s.mode, s.org, s.out, s.seed, s.step, s.kick, s.dist, s.back = key, cam, at, mode, org, out, seed, step, kick, dist, back
        s.t0 = t0 if t0 is not None else at - 0.10; px, base = TX[key].get('px', px), TX[key].get('base', base)
        s.px, s.faces, s.id = polys(TX[key]['shards'], px, cx, base); n = s.n = len(TX[key]['shards'])
        s.nd = np.array([(i * 0.618 + 0.37 * seed) % 1.0 for i in range(n)]); s.nd = (s.nd - s.nd.min()) / max(np.ptp(s.nd), 1e-6)
        s.cen = np.array([s.px[s.id == i].mean(0) for i in range(n)]); s.rnd = np.array([[h01(i, seed, q) - .5 for q in range(3)] for i in range(n)])
    def on(s, t): return t > s.t0 and (s.out is None or t < s.out + 0.03 * s.n + 0.20)
    def verts(s, t):
        q = s.px.copy(); n = s.n; lift = np.zeros(len(q)); flat = s.dist(max(t, s.at)) if callable(s.dist) else s.dist; dep = np.full(n, flat); off = 0.0; my = (q[:, 1].min() + q[:, 1].max()) / 2
        pos, yaw, pit, roll, f, (cx, cy) = s.cam(max(t, s.at)); r, u, w = cam_axes(yaw, pit, roll)
        def turn(i, a):
            m = s.id == i; d = q[m, 1] - my; q[m, 1] = my + d * math.cos(a); lift[m] = d * math.sin(a)
        if s.mode == 'flip':
            for i in range(n):
                b = s.at - 0.10 + s.step * i
                if t <= b: q[s.id == i] = s.cen[i]
                else: turn(i, (math.pi / 2) * (1 - fl(e_back(e_out(prog(t, b, b + 0.36), 1.5), 1.6))))
        elif t < s.at + 0.03:
            dep = lerp(flat * (0.46 + 0.62 * s.nd), flat, fl(e_inout(prog(t, s.at - 0.30, s.at + 0.01), 2))); off = 1 - fl(e_inout(prog(t, s.t0 + 0.20, s.at + 0.015), 2.0))
        if s.out is not None and t > s.out:
            for i in range(n):
                a = (math.pi / 2) * fl(e_in(prog(t, s.out + 0.03 * i, s.out + 0.03 * i + 0.15), 1.6))
                if a >= math.pi / 2 - 1e-3: q[s.id == i] = s.cen[i]
                else: turn(i, -a)
        if off > 1e-4:
            for i in range(n):
                m = s.id == i; a = 1.5 * off * s.rnd[i, 0]; c, sn = math.cos(a), math.sin(a); d = q[m] - s.cen[i]
                q[m] = s.cen[i] + np.stack([d[:, 0] * c - d[:, 1] * sn, d[:, 0] * sn + d[:, 1] * c], 1) + 150 * off * off * s.rnd[i, 1:3]
        dd = dep[s.id][:, None] * (1 + lift[:, None] / f)
        X = pos + dd * (w + ((q[:, :1] - cx) / f) * r - ((q[:, 1:] - cy) / f) * u)
        if s.mode == 'throw' and s.org is not None and t < s.at + 0.1:
            O = np.asarray(s.org(t) if callable(s.org) else s.org, float); L = max(s.at - s.t0, 0.2)
            b = np.array([fl(e_out(prog(t, s.t0 + 0.012 + 0.03 * L * i, s.t0 + 0.012 + 0.03 * L * i + 0.80 * L), 2.7)) for i in range(n)])[s.id][:, None]
            X = O + (X - O) * b + u * (s.kick * flat / f) * np.sin(np.pi * b) * (1 - b)
        return X

def base():
    """the renderer, the materials, the meshes, the lights' maker and the camera's keys of part A, without its set: source to run in a part's own globals"""
    s = open(HERE + '/parta.py').read(); cut = lambda a, b: s[s.index(a):s.index(b)]
    return s[:s.index('SL = G.Slats()')] + cut('BOX = [[', 'lines = [Mesh') + cut('def area(', "key = area('key'") + cut("cam = bpy.data.objects.new('cam'", '\ndef pose(t):') + '\nCF = G.candle_faces()\n'
def tail():
    s = open(HERE + '/parta.py').read(); return s[s.index('\ndef go(t, path):'):]
def many(faces, nv, n):
    """the same faces for n copies in one mesh"""
    return [[k * nv + a for a in f] for k in range(n) for f in faces]
NC = G.NR * G.NA
def candle(x, z, op, cl, lo, hi, w, wk, d, kb=1.0, kw=1.0, dy=0.0):
    """body + wick (2*NC, 3) in a chart's own axes (x, y = away from the lens, z up): op/cl/lo/hi are heights above z"""
    c = lerp(op, cl, kb); a, b = (op, c) if c >= op else (c, op)
    if b - a < 0.0016: a, b = (a + b) / 2 - 0.0008, (a + b) / 2 + 0.0008
    l, h = lerp(op, lo, kw), lerp(op, hi, kw); V = np.concatenate([G.candle_mesh(a, b, w, d), G.candle_mesh(l, max(h, l + 0.0012), wk, min(wk, d * 0.8))])
    return V + np.array([x, dy, z])
