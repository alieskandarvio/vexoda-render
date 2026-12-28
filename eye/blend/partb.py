# Part B (8.20 → 13.98): the line under the two candles tilts, runs out both ways and is a trend line; the lens flies back and the pair are two candles of a chart.
# A white blind drops over the middle: seen past its two edges the line looks broken (Poggendorff). It opens where a light runs along the line: straight all the time.
AS_LIB = True
import os
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'parta.py')).read()
exec(compile(_src[:_src.index('\ndef go(t, path):')], 'parta.py', 'exec'), globals())          # the set of part A, as it stands at 8.20
import kit as K
from kit import lerp, prog, e_inout, e_out, e_in, e_outexpo, e_back, smooth5, spring, ring, hit
fl = float
# ------------------------------------------------------------------ the beats
GO, SLAM, ASK, RUN, ANS, ANS2, LEAVE = 8.38, 9.19, 9.59, 11.59, 12.39, 12.79, 13.60
# ------------------------------------------------------------------ the chart's own axes: X along the pair, Z up, Y towards the lens; origin between the two feet
_f0, _f1, SX = G.pair(8.6); M0 = (_f0 + _f1) / 2; NY = np.array([SX[1], -SX[0], 0.0])
if NY @ (G.camera(8.6)[0] - M0) < 0: NY = -NY
UZ = np.array([0, 0, 1.0]); W_ = lambda X, Y, Z: M0 + np.multiply.outer(X, SX) + np.multiply.outer(Y, NY) + np.multiply.outer(Z, UZ)
S_, H1 = G.GAP, 3.5                                              # spacing; the pair are candles 3 and 4
#         low   open  close high   above the line at its own place (the line climbs one spacing per candle)
BARS = [(.55, .66, .98, 1.08), (.60, .695, 1.075, 1.17), (.33, .79, .41, .90), None, None, (.08, .15, .62, .72), (.27, .34, .91, 1.02), (.28, .625, .40, .72),
        (0, .12, .40, .50), (.06, .115, .555, .65), (.18, .27, .67, .80), (.30, .385, .945, 1.04), (.26, .66, .41, .76), (0, .125, .495, .59), (.12, .21, .71, .86)]
XI = lambda i: (i - H1) * S_
def tilt(t): return math.radians(45) * fl(spring(t - GO, 1.55, 0.50)) if t > GO else 0.0
def zline(X, t): return X * math.tan(min(tilt(t), math.radians(62)))
XA, XB = XI(-0.85), XI(14.75)
def ends(t):
    k = fl(e_outexpo(prog(t, GO + 0.02, GO + 0.75))); return lerp(-0.36, XA, k), lerp(0.36, XB, k)
# ------------------------------------------------------------------ the lens: it keeps looking at the pair; the pair's place in the picture slides to the left as it flies back
F1, R1 = 2675.0, 2675.0 / 221
def camB(t):
    dr = G.drift(min(t, 8.6)); k = fl(e_inout(prog(t, GO - 0.02, GO + 0.86), 2.6)); k2 = fl(e_inout(prog(t, GO + 0.05, GO + 0.90), 2.4))
    az = G.AZB - G.TURN * dr + math.radians(-13) * fl(smooth5(prog(t, GO, GO + 0.95))) + math.radians(17) * fl(smooth5(prog(t, SLAM + 0.1, LEAVE + 0.5)))
    el = lerp(G.ELB, math.radians(3.0), k) + math.radians(7) * math.sin(math.pi * k)
    r0 = G.RB - 0.06 * dr; push = 0.030 * fl(smooth5(prog(t, ANS - 0.35, LEAVE + 0.35))) + 0.022 * fl(smooth5(prog(t, ASK, RUN)))
    r = math.exp(lerp(math.log(r0), math.log(R1), k)) * (1 - push); f = lerp(G.FB * (1 + 0.045 * dr), F1, k)
    p = G.orbit(az, el, r, G.MID); d = G.MID - p; yaw, pit = math.atan2(d[0], d[1]), math.atan2(d[2], math.hypot(d[0], d[1]))
    cx, cy = lerp(540, 319, k2), lerp(1055, 1392, k2); z = 1 / (1 - push); cx, cy = 540 + (cx - 540) * z, 1180 + (cy - 1180) * z if k2 >= 1 else cy
    sh = 0.030 * fl(ring(t - SLAM, 8.0, 7.5)) + 0.012 * fl(ring(t - ANS, 9.0, 9.0))
    return p + np.array([0, 0, sh]), yaw, pit, math.radians(-4.0) * math.sin(math.pi * k), f, (cx, cy)
def unproj(px, py, t, Y=0.0):
    p, yaw, pit, roll, f, (cx, cy) = camB(t); r, u, w = K.cam_axes(yaw, pit, roll); d = w + (px - cx) / f * r - (py - cy) / f * u; return p + d * ((Y - (p - M0) @ NY) / (d @ NY))
def seg(t):
    """the two ends of the line"""
    xa, xb = ends(t); P, Q = W_(xa, 0.0, zline(xa, t)) + UZ * 0.0018, W_(xb, 0.0, zline(xb, t)) + UZ * 0.0018
    if t > LEAVE: k = fl(e_inout(prog(t, LEAVE, 13.95), 3.0)); P, Q = lerp(P, unproj(90, 1590, t), k), lerp(Q, unproj(990, 1590, t), k)
    return P, Q
def foot(i, t): xa, xb = ends(t); P, Q = seg(t); return P + (Q - P) * ((XI(i) - xa) / (xb - xa)) - UZ * 0.0018
def shrink(i, t): return 1 - fl(e_in(prog(t, LEAVE + 0.03 + 0.008 * i, LEAVE + 0.24 + 0.008 * i), 1.7))
def scale(t): p, *_, f, _c = camB(t); return f / np.linalg.norm(G.MID - p)
# ------------------------------------------------------------------ more things
BONE = mat('bone', (0.80, 0.79, 0.765), 0.30, 1.0, 0.06, emit=(0.80, 0.79, 0.765), k=0.05)
SLATW = mat('slatw', (0.60, 0.59, 0.57), 0.45, 0.25, 0.14); RUNM = glow('runner', (0.95, 1.0, 0.86), 9.0)
def candle_at(i, t):
    lo, op, cl, hi = BARS[i]; t0 = GO + 0.20 + 0.046 * abs(i - H1); kw = fl(e_outexpo(prog(t, t0, t0 + 0.36))); kb = fl(spring(t - t0 - 0.05, 2.6, 0.50))
    hop = 0.055 * abs(math.sin(math.pi * prog(t, SLAM + 0.03 * abs(i - 7), SLAM + 0.03 * abs(i - 7) + 0.20))) + 0.075 * math.sin(math.pi * prog(t, ANS + 0.022 * i, ANS + 0.022 * i + 0.24))
    zo = op; q = shrink(i, t); F_ = foot(i, t) + UZ * hop
    body = G.candle_mesh(*(sorted((zo, lerp(zo, cl, max(kb, 0.01))))), G.CW / 2, 0.040); wick = G.candle_mesh(lerp(zo, lo, kw), max(lerp(zo, hi, kw), lerp(zo, lo, kw) + .002), G.CK / 2, G.CK / 2)
    P = lambda V: F_ + np.multiply.outer(V[:, 0], SX) - np.multiply.outer(V[:, 1], NY) + np.multiply.outer(V[:, 2] * q, UZ)
    return P(body), P(wick), t > t0 and q > 0.004
bars = {i: (Mesh(f'b{i}', candle_at(i, 11.0)[0], CF, [CANDLE if BARS[i][2] > BARS[i][1] else BONE], smooth=True), Mesh(f'w{i}', candle_at(i, 11.0)[1], CF, [CANDLE if BARS[i][2] > BARS[i][1] else BONE], smooth=True)) for i in range(15) if BARS[i]}
def hero(q, t):
    A_ = G.candle(q, t); i = 2 + q; q0 = G.pair(t)[q - 1]; sh = np.array([1, 1, shrink(i, t)]); dz = 0.055 * abs(math.sin(math.pi * prog(t, SLAM + 0.03 * abs(i - 7), SLAM + 0.03 * abs(i - 7) + 0.20))) + 0.075 * math.sin(math.pi * prog(t, ANS + 0.022 * i, ANS + 0.022 * i + 0.24))
    F_ = foot(i, t) + UZ * dz; return (A_[0] - q0) * sh + F_, (A_[1] - q0) * sh + F_
# the blind: 30 white louvres between candles 3|4 and 10|11, in front of the chart
NL, BX0, BX1, BZ0, BZ1, BY = 30, XI(3.5) - 0.045, XI(10.5) - 0.050, -1.02, 3.06, 0.30; LP = (BZ1 - BZ0) / NL; LZ = BZ0 + (np.arange(NL) + .5) * LP
def tlight(X): return RUN + 0.46 * (X - XA) / (XB - XA)
def louvres(t):
    drop = 7.0 * (1 - fl(e_in(prog(t, SLAM - 0.30, SLAM), 2.0))) if t < SLAM else 0.045 * abs(math.sin(math.pi * (t - SLAM) / 0.15)) * math.exp(-11 * (t - SLAM))
    th = np.full(NL, -math.radians(11))
    for j in range(NL):
        th[j] = math.radians(16) * fl(ring(t - SLAM - 0.004 * j, 7.0, 8.0)) + math.radians(9) * (fl(ring(t - 10.39 - 0.012 * (NL - j), 3.0, 6.0)) + fl(ring(t - 10.99 - 0.012 * (NL - j), 3.0, 6.0)))
        t0 = tlight(LZ[j]) - 0.03; th[j] += (math.pi / 2) * fl(e_back(e_inout(prog(t, t0, t0 + 0.24), 2.0), 0.8))
    fall = np.array([-34.0 * max(0.0, t - (12.02 + 0.006 * j)) ** 2 for j in range(NL)])
    c = W_(np.full(NL, (BX0 + BX1) / 2), np.full(NL, BY), LZ + drop + fall); u = np.tile(SX, (NL, 1)); v = np.tile(UZ, (NL, 1)); n = np.tile(NY, (NL, 1)); v, n = K.rot(v, n, th)
    return K.slabs(c, u, v, n, np.tile([(BX1 - BX0) / 2, LP / 2 * 1.07, 0.012], (NL, 1)), np.full(NL, 0.0095))
_F, _M = K.slab_faces(NL, 0, 1, 1); _M = [0 if m == 0 else 1 for _ in range(NL) for m in G.BM]; blind = Mesh('blind', louvres(10.0), _F, [SLATW, BLACK], _M)
# the wall behind: tall black boards that take the colours of the chart
NB = 30; BWX = np.linspace(-3.6, 5.6, NB); _p = BWX[1] - BWX[0]
BZ = np.arange(-3.4, 8.0, 0.6); _gx, _gz = (q.ravel() for q in np.meshgrid(BWX, BZ)); NW = len(_gx)
_wc = W_(_gx, np.full(NW, -0.62), _gz + 0.3); wall_v = K.slabs(_wc, np.tile(UZ, (NW, 1)), np.tile(-SX, (NW, 1)), np.tile(NY, (NW, 1)), np.tile([0.3, _p / 2 - 0.007, 0.02], (NW, 1)), np.full(NW, 0.006)); wall_v[..., :] = wall_v
# the wall is matt: a glossy one held a second, fainter chart behind the real one
WALLM = mat('wallm', (0.011, 0.011, 0.0115), 0.95, 0.0, 0.1, spec=0.0, fade=True); _zf = (wall_v.reshape(-1, 3) - M0) @ UZ
_F, _M = K.slab_faces(NW, 0, 0, 0); wall = Mesh('wall', wall_v, _F, [WALLM], _M, False, 1 - smooth5(prog(_zf, 1.7, 2.9)))
runner = Mesh('runnerm', bar(np.zeros(3), np.ones(3), .01), BOX, [RUNM]); runner.see(diffuse=False, shadow=False)
_mid = lambda t: W_(0.9975, 0.1, 1.2)
wordsB = [(K.Words('b_q1', 118, 540, 334, camB, ASK, lambda t: 0.55 * R1, org=lambda t: W_(0.9975, 0.4, BZ1), t0=SLAM, out=LEAVE - 1.95, seed=5), WORD), (K.Words('b_q2', 142, 540, 506, camB, ASK + 0.03, lambda t: 0.55 * R1, org=lambda t: W_(0.9975, 0.4, BZ1), t0=SLAM, out=LEAVE - 1.90, seed=6), WORDL),
          (K.Words('b_a1', 176, 540, 392, camB, ANS, lambda t: 0.55 * R1, org=lambda t: W_(0.9975, 0.4, 0.9975), t0=ANS - 0.36, out=LEAVE - 0.02, seed=7), WORD), (K.Words('b_a2w', 88, 540, 540, camB, ANS2, lambda t: 0.55 * R1, mode='flip', out=LEAVE), WORDL)]
wordsB = [(w, Mesh('B' + w.key, w.verts(w.at + .2), w.faces, [m])) for w, m in wordsB]
for w, m in wordsB: m.see(diffuse=False, shadow=False, glossy=False)
_ctr = W_(0.9975, 0.0, 1.0); at_ = lambda X, Y, Z: tuple(W_(X, Y, Z))
kb_ = area('bkey', at_(-2.6, 4.6, 4.8), tuple(_ctr), 2.6, 2.6, 0); fb_ = area('bfill', at_(5.6, 4.0, 0.6), tuple(_ctr), 1.2, 4.5, 0); rb_ = area('brim', at_(3.2, -0.45, 5.2), tuple(_ctr), 5.0, 0.5, 0, (0.85, 1.0, 0.6)); rb_.visible_glossy = False
LIT = bpy.data.collections.new('lit')
for m in [q for v in cand.values() for q in v] + [q for v in bars.values() for q in v] + [blind]: LIT.objects.link(m.ob)
for o_ in (kb_, fb_, rb_): o_.light_linking.receiver_collection = LIT
wl_ = area('bwall', at_(-1.6, 2.6, -1.2), at_(0.6, -0.6, 0.2), 1.6, 1.6, 0); wl_.visible_glossy = False
_poseA, _camA = pose, G.camera
V82 = SL.verts(8.2)[PR]; D82 = np.linalg.norm(V82.mean(1) - M0, axis=1); R82 = SL.rnd[PR]; LW = SL.c[PR][:, 0] < -G.HA
def fallen(t):
    q = np.maximum(0.0, t - (GO + 0.01 + np.where(LW, 0.0, 0.11 * D82) + 0.07 * R82)); a = 14.0 * q ** 1.5 * (R82 - .5); c = V82.mean(1, keepdims=True); d = V82 - c; ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]
    d = np.stack([d[..., 0], d[..., 1] * ca - d[..., 2] * sa, d[..., 1] * sa + d[..., 2] * ca], -1); return c + d - UZ * (np.where(LW, 60.0, 15.0) * q * q)[:, None, None]
def pose(t):
    dt = O.shutter / O.fps / 2; a, b = t - dt, t + dt
    G.camera = camB if t > GO - 0.03 else _camA
    _poseA(t)                                                     # the pair, their lines, the answer's words, the light of part A
    G.camera = _camA; w = t - GO
    prop.ob.hide_render = t > GO + 0.72
    if t > GO and not prop.ob.hide_render: prop.set(fallen(a), fallen(b))
    for q in (1, 2):
        A_, B_ = hero(q, a), hero(q, b)
        for i in (0, 1): cand[q][i].set(A_[i], B_[i]); cand[q][i].ob.hide_render = shrink(2 + q, t) <= 0.004
    for W, m in words:
        if W.eye == 'B':
            m.ob.hide_render = t > GO + 0.16
            if not m.ob.hide_render:
                def tn(x):
                    V = W.verts(min(x, 8.42)); k = fl(e_in(prog(x, GO, GO + 0.15), 1.6)); c = V.mean(0); return c + (V - c) * np.array([1, 1, 1 - k]) 
                m.set(tn(a), tn(b))
    # the line
    th = lambda x: 0.0018 * min(6.6, 1194 / scale(x) * 1.22)
    def L0(x):
        return bar(*seg(x), th(x))
    lines[0].ob.hide_render = False; lines[0].set(L0(a), L0(b))
    def L1(x): k = fl(e_in(prog(x, GO, GO + 0.20), 1.7)); return bar(W_(lerp(-0.36, 0.36, k), 0.0, G.CH + 0.0018), W_(0.362, 0.0, G.CH + 0.0018), 0.0018)
    lines[1].ob.hide_render = t > GO + 0.19
    if not lines[1].ob.hide_render: lines[1].set(L1(a), L1(b))
    for i, (mb, mw) in bars.items():
        A_, B_ = candle_at(i, a), candle_at(i, b); mb.ob.hide_render = mw.ob.hide_render = not A_[2]
        if A_[2]: mb.set(A_[0], B_[0]); mw.set(A_[1], B_[1])
    blind.ob.hide_render = t < SLAM - 0.31 or t > 12.46
    if not blind.ob.hide_render: blind.set(louvres(a), louvres(b))
    def Rn(x): X = lerp(XA, XB + 0.9, prog(x, RUN, RUN + 0.46 * (XB + 0.9 - XA) / (XB - XA))); x0, x1 = max(XA, X - 0.75), min(X, XB); return bar(W_(x0, 0.0, zline(x0, x) + .0018), W_(max(x1, x0 + .01), 0.0, zline(max(x1, x0 + .01), x) + .0018), th(x) * 1.5)
    runner.ob.hide_render = not (RUN < t < RUN + 0.46 * (XB + 0.9 - XA) / (XB - XA))
    if not runner.ob.hide_render: runner.set(Rn(a), Rn(b))
    for W, m in wordsB:
        m.ob.hide_render = not W.on(t)
        if W.on(t): m.set(W.verts(a), W.verts(b))
    wall.ob.hide_render = t < GO + 0.30 or t > 13.93
    k = fl(smooth5(prog(t, GO + 0.24, GO + 0.80))); kb_.data.energy = 430 * k; fb_.data.energy = 130 * k; rb_.data.energy = 150 * k; wl_.data.energy = 60 * k * (1 - fl(smooth5(prog(t, LEAVE - 0.02, 13.90))))
    for o_ in (key, top, sL, sR, spot, rim, boxL, boxR, head): o_.hide_render = t > GO + 0.26
    card.hide_render = t > GO + 0.26
    CANDLE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = lerp(0.98, 0.20, k) + 0.5 * hit(t, ANS, .14) + 0.25 * hit(t, GO, .10)
    WORD.node_tree.nodes['Emission'].inputs[1].default_value = 1.0 + 0.9 * max(hit(t, ASK, .10), hit(t, ANS, .12)); WORDL.node_tree.nodes['Emission'].inputs[1].default_value = 1.12 * (1 + 0.9 * max(hit(t, ASK, .10), hit(t, ANS2, .12)))
    LINE.node_tree.nodes['Emission'].inputs[1].default_value = 1.25 * (1 + 1.6 * max(hit(t, GO, .12), hit(t, ANS, .2)))
    cam.data.dof.use_dof = cam.data.dof.use_dof and t < GO + 0.25
    if t > GO: cam.data.dof.aperture_fstop = lerp(1.5, 22.0, fl(prog(t, GO, GO + 0.25))); cam.data.dof.focus_distance = fl(np.linalg.norm(G.MID - camB(t)[0]))
    sc.frame_set(FR)
exec(compile(_src[_src.index('\ndef go(t, path):'):], 'parta.py', 'exec'), globals())
