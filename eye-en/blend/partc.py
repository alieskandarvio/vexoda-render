# Part C (13.98 → 20.38): out of the level line two charts print: a calm one and a wild one. «Which is riskier?»
# They are one and the same day of gold. The calm one only LIES on the floor, further back; the lens is so long that nothing gives it away. It stands up, flies in and fits.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as K
exec(compile(K.base(), 'parta.py', 'exec'), globals())
from kit import lerp, prog, e_inout, e_out, e_in, e_outexpo, e_back, smooth5, spring, ring, hit
import json
fl = float; UX, UY, UZ = np.eye(3)
START, ASK, UP, FLY, DROP, ANS, ANS2, SQ, BIG, END_ = 13.983, 14.79, 16.80, 17.58, 17.99, 18.39, 18.79, 19.16, 19.59, 20.383
DAY = json.load(open(K.HERE + '/day.json'))['bars']; N = len(DAY); DX, HC, ZC = 0.0386, 0.555, 0.012      # spacing, height of the chart (1 unit = 1000 px), its lowest point above the line
XC = (np.arange(N) - (N - 1) / 2) * DX; BACK = 2.62
# ------------------------------------------------------------------ the lens: 60 units away with a lens to match (nothing gets smaller with distance); at the blow it rushes in: depth appears
def camC(t):
    k = fl(e_inout(prog(t, FLY + 0.02, DROP + 0.42), 2.3)); R = math.exp(lerp(math.log(60.0), math.log(4.6), k))
    az = math.radians(-19) * fl(smooth5(prog(t, FLY + 0.05, ANS + 0.25))) + math.radians(12) * fl(smooth5(prog(t, ANS, END_ + 0.6))); el = math.radians(lerp(16.5, 9.5, k))
    z = 1 + 0.028 * fl(smooth5(prog(t, ASK, UP))) + 0.05 * fl(e_out(prog(t, DROP, DROP + 0.05))) * math.exp(-5 * max(0, t - DROP)) + 0.05 * fl(smooth5(prog(t, ANS, END_ + 0.3)))
    p = np.array([math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)]) * R; cy = lerp(1590, 1450, fl(e_inout(prog(t, DROP + 0.02, DROP + 0.62), 2.4)))
    sh = 10.0 * fl(ring(t - DROP, 8.5, 7.5)); return p, -az, -el, 0.0, 1000.0 * R * z, (540, cy + sh)
G.camera = camC
# ------------------------------------------------------------------ the chart (its own axes: x, y away from the lens, z up from the line), then where it stands
def place(V, th, y0, z0, zs=1.0):
    x, y, z = V[:, 0], V[:, 1], V[:, 2] * zs; c, s_ = math.cos(th), math.sin(th); return np.stack([x, y0 + y * c + z * s_, z0 + z * c - y * s_], 1)
UPB = [i for i in range(N) if DAY[i][3] >= DAY[i][0]]; DNB = [i for i in range(N) if i not in UPB]
def chart(ids, t, first, d):
    out = []
    for i in ids:
        o, h, l, c = (v * HC for v in DAY[i]); t0 = first + 0.0215 * i; kw = fl(e_outexpo(prog(t, t0, t0 + 0.34))); kb = max(0.0, fl(spring(t - t0 - 0.04, 2.6, 0.52)))
        up = 0.030 * math.sin(math.pi * prog(t, DROP + 0.012 + 0.012 * abs(i - 10.5), DROP + 0.012 + 0.012 * abs(i - 10.5) + 0.22)); g = 0.0 if t > t0 else 1.0
        V = K.candle(XC[i], ZC + up, o, c, l, h, 0.0131, 0.0019, d, kb, kw)
        if g: V = V * 0 + np.array([XC[i], 0, ZC + o])
        out.append(V)
    return np.concatenate(out)
RX, NS = 0.4415, 8; SH = (HC + 2 * ZC) / NS
def rods(t, first, d):
    """two measuring rods, eight fields each, and the four lines between them"""
    k = fl(e_out(prog(t, first - 0.05, first + 0.40), 3)); c, h = [], []
    for sx in (-1, 1):
        for j in range(NS):
            if (j % 2 == 0): c.append((sx * RX, 0, (j + .5) * SH * k)); h.append((0.0065, SH / 2 * k + 1e-4, d))
    n = len(c); return K.slabs(np.array(c, float), np.tile(UX, (n, 1)), np.tile(UZ, (n, 1)), np.tile(-UY, (n, 1)), np.array(h), np.full(n, 0.0004)).reshape(-1, 3)
def grid(t, first, d, th):
    k = fl(e_outexpo(prog(t, first + 0.02, first + 0.5))); out = []
    for j in (2, 4, 6, 8): z = j * SH * min(1.0, fl(e_out(prog(t, first - 0.05, first + 0.40), 3))); out.append(np.array([[x, y, zz] for x in (-RX * k, RX * k) for y in (d * .2, d * .2 + 0.0012) for zz in (z - th, z + th)]))
    return np.concatenate(out)
def state(which, t):
    """lying angle, how far back, height, vertical scale, half thickness"""
    if which == 'wild':
        zs = lerp(1.0, 0.17, fl(e_inout(prog(t, SQ, SQ + 0.30), 2.6))) if t < BIG else 0.17 + 0.83 * fl(spring(t - BIG, 2.1, 0.36))
        zs *= 1 - 0.13 * fl(ring(t - DROP, 4.6, 7.0)); zs *= 1 + 0.10 * (fl(ring(t - 15.58, 3.2, 6.0)) + fl(ring(t - 16.38, 3.2, 6.0)))
        return 0.0, 0.0, 0.0, zs, 0.013
    k = fl(e_back(e_inout(prog(t, UP, UP + 0.50), 1.9), 0.9)); kf = fl(e_in(prog(t, FLY, DROP), 2.3)); th = math.radians(90) * (1 - k); y = BACK + 0.35 * fl(e_inout(prog(t, UP + 0.40, FLY + 0.06), 2)) * (1 - kf)
    return th, lerp(y, 0.0, kf), 0.10 * math.sin(math.pi * kf) * (1 - kf) + 0.004 * (1 - k), 1.0, lerp(0.0016, 0.013, min(max(k, 0.0), 1.0))
F_WILD, F_CALM = 14.16, 14.05
def build(which, t):
    th, y0, z0, zs, d = state(which, t); f0 = F_WILD if which == 'wild' else F_CALM; P = lambda V: place(V, th, y0, z0, zs); g = 0.0011 if which == 'wild' else lerp(0.0026, 0.0011, min(1.0, max(0.0, 1 - th / math.radians(90))))
    return P(chart(UPB, t, f0, d)), P(chart(DNB, t, f0, d)), P(rods(t, f0, d * .8)), P(grid(t, f0, d, g))
BONE = mat('bone', (0.80, 0.79, 0.765), 0.30, 1.0, 0.06, emit=(0.80, 0.79, 0.765), k=0.06); ROD = mat('rod', (0.80, 0.79, 0.765), 0.4, 0.3, 0.1, emit=(0.80, 0.79, 0.765), k=0.10); GRID = glow('grid', (0.052, 0.052, 0.054), 1.0)
B0 = {w: build(w, 16.0) for w in ('wild', 'calm')}; ch = {}
for w in ('wild', 'calm'):
    fs = lambda ids: K.many([*CF, *[[a + K.NC for a in f] for f in CF]], 2 * K.NC, len(ids)); nr = len(B0[w][2]) // 24; rf, _ = K.slab_faces(nr, 0, 0, 0)
    ch[w] = [Mesh(w + 'u', B0[w][0], fs(UPB), [CANDLE], smooth=True), Mesh(w + 'd', B0[w][1], fs(DNB), [BONE], smooth=True), Mesh(w + 'r', B0[w][2], rf, [ROD]), Mesh(w + 'g', B0[w][3], K.many(BOX, 8, 4), [GRID])]
    ch[w][3].see(diffuse=False, shadow=False, glossy=w == 'wild')
    if w == 'calm': [m.see(glossy=False, shadow=False) for m in ch[w]]                    # its mirror image would run through the other chart
base_l = Mesh('base', bar(np.zeros(3), np.ones(3), .01), BOX, [LINE]); base_l.see(diffuse=False, shadow=False)
# the floor: black boards with white backs; the blow runs through them as a ring that turns every board over once, black, white, black
FX, FY = np.arange(-2.6, 2.61, 0.2), np.arange(-2.6, 7.4, 0.14); _x, _y = (q.ravel() for q in np.meshgrid(FX, FY)); _x = _x + np.where((np.round((_y + 2.6) / .14) % 2) > 0, 0.1, 0.0); NF = len(_x); DF = np.hypot(_x * 0.8, _y); RF = np.array([K.h01(i, 11) for i in range(NF)])
NEAR = smooth5(prog(np.abs(_y), 0.07, 0.24))
def turned(t, t0, speed, far, dur, back=True):
    b = t0 + DF / speed + 0.05 * RF; return np.where((DF < far) & (((_y > 0.10) & back) | (_y < -0.43)), 2 * math.pi * e_inout(prog(t, b, b + dur), 2.0), 0.0)
def floor(t):
    r0 = DF - 5.6 * (t - DROP); lift = 0.020 * NEAR * np.exp(-(r0 / 0.16) ** 2) * math.exp(-1.6 * max(0, t - DROP)) * (t > DROP); a = (turned(t, DROP + 0.01, 5.6, 3.3, 0.40) + turned(t, BIG + 0.02, 6.0, 1.9, 0.34, back=False)) * np.where(_y > 0, 1.0, -1.0)
    n = np.tile(UZ, (NF, 1)); v = np.tile(UY, (NF, 1)); v, n = K.rot(v, n, a); up = 0.0                                             # they turn where they lie, like louvres; the strip in front of the chart stays still
    return K.slabs(np.stack([_x, _y, -0.0065 + lift + up], 1), np.tile(UX, (NF, 1)), v, n, np.tile([0.0985, 0.0685, 0.006], (NF, 1)), np.full(NF, 0.0018))
FLW = mat('flw', (0.80, 0.79, 0.765), 0.42, 0.25, 0.12, emit=(0.80, 0.79, 0.765), k=0.60)
_F, _M = K.slab_faces(NF, 0, 1, 0); _M = [1 if m == 1 else 0 for _ in range(NF) for m in G.BM]; flo = Mesh('floor', floor(15.0), _F, [BLACK, FLW], _M)
mid = lambda t: np.array([0, 0, 0.25]); D_ = lambda t: 0.5 * float(np.linalg.norm(camC(t)[0]))
ws = [(K.Words('c_q1', 132, 540, 330, camC, ASK, D_, org=mid, t0=14.39, out=16.62, seed=8), WORD), (K.Words('c_q2', 168, 540, 536, camC, ASK + 0.03, D_, org=mid, t0=14.39, out=16.66, seed=9), WORDL),
      (K.Words('c_a1', 140, 540, 378, camC, ANS, D_, org=mid, t0=DROP, out=None, seed=10), WORD), (K.Words('c_a2w', 78, 540, 524, camC, ANS2, D_, mode='flip', step=0.06), WORDL)]
ws = [(w, Mesh(w.key, w.verts(w.at + .2), w.faces, [m])) for w, m in ws]
for w, m in ws: m.see(diffuse=False, shadow=False, glossy=False)
key = area('ckey', (-2.2, -3.4, 2.6), (0, 0, .22), 1.5, 1.5, 0); fill = area('cfill', (2.6, -2.6, 0.9), (0, 0, .25), 0.7, 2.2, 0); topl = area('ctop', (0.0, BACK + 0.1, 2.6), (0, BACK + .25, 0), 1.6, 1.0, 0); rim = area('crim', (0.8, 1.5, 1.6), (0, 0, .2), 2.4, 0.4, 0, (0.85, 1.0, 0.6))
LIT = bpy.data.collections.new('lit')
for w in ch:
    for m in ch[w][:3]: LIT.objects.link(m.ob)
for o_ in (key, fill, topl, rim): o_.light_linking.receiver_collection = LIT; o_.visible_glossy = o_ is not topl and o_ is not rim
cam.data.clip_start = 0.1; cam.data.clip_end = 400
def pose(t):
    dt = O.shutter / O.fps / 2; a, b = t - dt, t + dt
    for d in (cam, cam.data): d.animation_data_clear()
    cam_key(a, OPEN); cam_key(b, CLOSE)
    for d in (cam, cam.data):
        for fc in d.animation_data.action.fcurves:
            for p in fc.keyframe_points: p.interpolation = 'LINEAR'
    for w in ch:
        off = w == 'calm' and t > DROP; A_, B_ = (build(w, a), build(w, b)) if not off else (None, None)
        for q, m in enumerate(ch[w]):
            m.ob.hide_render = off or t < (F_WILD if w == 'wild' else F_CALM) - 0.04
            if not m.ob.hide_render: m.set(A_[q], B_[q])
    base_l.set(*(bar(np.array([-0.45, 0, 0.0018]), np.array([0.45, 0, 0.0018]), 0.0025) for _ in (0, 1)))
    if DROP - 0.02 < t < DROP + 2.6: flo.set(floor(a), floor(b))
    for W, m in ws:
        m.ob.hide_render = not W.on(t)
        if W.on(t): m.set(W.verts(a), W.verts(b))
    key.data.energy = 175; fill.data.energy = 60; topl.data.energy = 60; rim.data.energy = 30
    CANDLE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.26 + 0.8 * hit(t, DROP, .10) + 0.15 * hit(t, BIG, .12)
    BONE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.10 + 0.6 * hit(t, DROP, .10)
    WORD.node_tree.nodes['Emission'].inputs[1].default_value = 1.0 + 0.9 * max(hit(t, ASK, .10), hit(t, ANS, .12)); WORDL.node_tree.nodes['Emission'].inputs[1].default_value = 1.12 * (1 + 0.9 * max(hit(t, ASK, .10), hit(t, ANS2, .12)))
    LINE.node_tree.nodes['Emission'].inputs[1].default_value = 1.25 * (1 + 1.6 * hit(t, DROP, .14))
    cam.data.dof.use_dof = False; sc.frame_set(FR)
exec(compile(K.tail(), 'parta.py', 'exec'), globals())
