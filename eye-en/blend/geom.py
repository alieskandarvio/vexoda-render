# «عينك تكذب عليك» — the first illusion, as pure functions of time (numpy only; eye.py turns them into Blender objects).
#
# THE SET is a forced-perspective prop (Borromini's trick): a short funnel that, seen from ONE point (camera A), looks like a
# corridor twelve metres long. Two identical candles hang at the SAME distance from that point; one of them is placed so that its
# foot touches the far floor in the picture, and it looks like a giant. When the camera leaves the point, the picture falls apart.
#
#   0      → L      the flight: a twisted channel of black and white slats unwinds, the shards of the question line up on the hit
#   C1, C2          the two candles print themselves (wick, then body)
#   W[...]          waves of flips run down the corridor (the count-in; black ⇄ white)
#   S      → D      the camera swings off the point: the shards scatter, the far candle comes loose; D: it drops beside the other one
#   D      →        the impact runs through the slats and switches every white one to black; two lines close on the pair: equal
#   T2              the answer's shards line up for camera B
#
# Units: metres-ish; camera A sits at the origin and looks along +Y, Z is up. Screen px are those of a 1080x1920 frame.
import json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(HERE, 'plan.json')))
TEXT = json.load(open(os.path.join(HERE, 'text.json')))
T = PLAN['T']; L, C1, C2, S, D, TB, LN, T2, T3, END = (T[k] for k in ('L', 'C1', 'C2', 'S', 'D', 'TB', 'LN', 'T2', 'T3', 'END')); WAVES = T['W']
W_, H_ = 1080, 1920

# ------------------------------------------------------------------ small maths
clamp = lambda x, a=0.0, b=1.0: np.minimum(np.maximum(x, a), b)
lerp = lambda a, b, k: a + (b - a) * k
prog = lambda t, a, b: clamp((t - a) / (b - a))
def e_inout(k, p=3): k = clamp(k); return np.where(k < .5, .5 * (2 * k) ** p, 1 - .5 * (2 - 2 * k) ** p)
def e_out(k, p=3): return 1 - (1 - clamp(k)) ** p
def e_in(k, p=3): return clamp(k) ** p
def e_outexpo(k): k = clamp(k); return np.where(k >= 1, 1.0, (1 - 2.0 ** (-10 * k)) / (1 - 2.0 ** -10))
def e_back(k, s=1.7): k = clamp(k) - 1; return 1 + (s + 1) * k ** 3 + s * k ** 2
def smooth5(k): k = clamp(k); return k ** 3 * (k * (k * 6 - 15) + 10)
def spring(t, f=3.0, z=0.4):
    """0 → 1 step response, damped"""
    w = 2 * math.pi * f
    return np.where(t <= 0, 0.0, 1 - np.exp(-z * w * np.maximum(t, 0)) * np.cos(w * math.sqrt(1 - z * z) * np.maximum(t, 0)))
def ring(t, f, d):
    """a decaying wobble that starts at 0"""
    return np.where(t <= 0, 0.0, np.exp(-d * np.maximum(t, 0)) * np.sin(2 * math.pi * f * np.maximum(t, 0)))
def h01(*k):
    x = 0.0
    for i, v in enumerate(k): x += (v + 1.37) * (12.9898 + 65.233 * i)
    return (math.sin(x) * 43758.5453) % 1.0

# ------------------------------------------------------------------ camera A and what the picture shows from it
FA, CXA, CYA = 900.0, 560.0, 830.0
def ray(px, py):  # the line of sight of a pixel of camera A, at depth 1
    return np.array([(px - CXA) / FA, 1.0, -(py - CYA) / FA])
HA, TOP, ZF = 0.85, 1.05, -1.0              # the corridor: half width, top of the walls, floor
D0, YFAR, D1 = 1.36, 12.0, 2.5              # the prop: its mouth, where the picture's corridor ends, where the prop really ends
_al = (1 / D0 - 1 / D1) / (1 / D0 - 1 / YFAR); _be = 1 / D0 - _al / D0
def squeeze(P):
    """a point of the picture's corridor → the prop: it slides along its line of sight (planes stay planes)"""
    y = P[..., 1]; yp = np.where(y > D0, 1 / (_al / np.maximum(y, 1e-3) + _be), y)
    return P * (yp / np.where(np.abs(y) < 1e-6, 1e-6, y))[..., None]

# ------------------------------------------------------------------ the candles (identical), standing at the same depth
DN = FA * 1.0 / (1560 - CYA)                # the near candle's foot is on the floor at screen y = 1560
CH, CB, CW, CK = 400 / FA * DN, 236 / FA * DN, 112 / FA * DN, 14 / FA * DN      # height, body, width, wick (400 / 236 / 112 / 14 px)
P1 = ray(270, 1560) * DN
P2 = ray(640, 1030) * DN                    # its foot TOUCHES the far floor in the picture, and hangs in the air in truth
YSEEN = FA * 1.0 / (1030 - CYA)             # the depth it seems to stand at

# ------------------------------------------------------------------ camera B and the path to it
AZB, ELB, RB, FB = math.radians(-33), math.radians(8.0), 2.30, 2560.0
GAP = 0.285
def side(az): return np.array([math.cos(az), math.sin(az), 0.0])      # camera B's right (horizontal)
SIDE = side(AZB)
P2B = P1 + GAP * SIDE                       # where the other one lands: same distance from camera B
MID = (P1 + P2B) / 2 + np.array([0, 0, CH / 2])

def drift(t): return float(e_inout(prog(t, TB - 0.45, END + 0.9), 1.7))
TURN = math.radians(3.4)                    # the last slow orbit; the pair and its lines turn with it, so they stay square to the lens
def pair(t):
    """the feet of the two candles once they stand side by side"""
    s_ = side(AZB - TURN * drift(t)); m = (P1 + P2B) / 2; return m - s_ * GAP / 2, m + s_ * GAP / 2, s_

def orbit(az, el, r, c):
    return c + r * np.array([math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)])
_o = -MID; RA = float(np.linalg.norm(_o)); ELA = math.asin(_o[2] / RA); AZA = math.atan2(_o[0], -_o[1])

def twist(y):
    """how far the channel is turned at depth y (behind the point only)"""
    return -1.75 * math.pi * clamp(-(y + 0.25) / 13.6) ** 1.35

def camera(t):
    """→ position, yaw (right +), pitch (up +), roll, focal (px), principal point (px)"""
    if t < S - 0.36:
        k = prog(t, 0.0, L)
        y = -12.6 * (1 - k) ** 2.7
        y += 0.035 * float(ring(t - L, 1.6, 6.5)) + 0.012 * float(smooth5(prog(t, L + 0.3, S - 0.4)))      # it lands with a little give; then creeps in
        a = 1 - k
        x = 0.42 * math.sin(5.2 * a) * a ** 1.2; z = 0.30 * math.sin(4.1 * a + 0.9) * a ** 1.2
        th = twist(y + 1.1 * a)
        c, s = math.cos(th), math.sin(th)
        p = np.array([x * c + z * s, y, -x * s + z * c])
        roll = -th * 0.92
        f = lerp(FA, 640.0, a ** 0.8)
        return p, 0.05 * math.sin(6 * a) * a, 0.0, roll, f, (lerp(CXA, 540, a), lerp(CYA, 940, a))
    k0 = prog(t, S - 0.36, S + 0.20)                       # a breath in the other direction before it goes
    k = 0.86 * float(e_inout(prog(t, S, TB - 0.04), 3.2)) + 0.14 * float(smooth5(prog(t, S + 0.50, T2 + 0.06))); kf = float(e_inout(prog(t, S + 0.10, TB + 0.05), 3))
    ant = 0.034 * math.sin(math.pi * k0) ** 2 * (1 - k)
    dr = drift(t)
    az = lerp(AZA, AZB, k) + ant - TURN * dr
    el = lerp(ELA, ELB, k) + math.radians(13) * math.sin(math.pi * k) ** 1.3
    r = lerp(RA, RB, k) + 0.42 * math.sin(math.pi * k) - 0.06 * dr
    p = orbit(az, el, r, MID) + np.array([0, 0.012 * (1 - k), 0])
    # where it looks: from straight ahead (the picture) to the pair
    d = MID - p; yb, pb = math.atan2(d[0], d[1]), math.atan2(d[2], math.hypot(d[0], d[1]))
    kl = float(e_inout(prog(t, S, S + 0.72 * (TB - S)), 2.6))
    yaw, pit = yb * kl, pb * kl
    f = lerp(FA, FB, kf) * (1 + 0.045 * dr)
    # the pair sits a little under the middle; the text above it
    cx, cy = lerp(CXA, 540, kl), lerp(CYA, 1055, kl)
    sh = 0.010 * float(ring(t - D, 9.0, 9.0))                # the drop shakes the frame
    return p + np.array([0, 0, sh]), yaw, pit, math.radians(5.0) * math.sin(math.pi * k) * -1, f, (cx, cy)

def cam_axes(yaw, pitch, roll):
    f = np.array([math.sin(yaw) * math.cos(pitch), math.cos(yaw) * math.cos(pitch), math.sin(pitch)])
    r0 = np.array([math.cos(yaw), -math.sin(yaw), 0.0]); u0 = np.cross(r0, f)
    c, s = math.cos(roll), math.sin(roll)
    return r0 * c + u0 * s, u0 * c - r0 * s, f               # right, up, forward
def project(P, t):
    p, yaw, pit, roll, f, (cx, cy) = camera(t); r, u, w = cam_axes(yaw, pit, roll); q = np.asarray(P) - p
    z = q @ w; return np.stack([cx + f * (q @ r) / z, cy - f * (q @ u) / z, z], -1)

# ------------------------------------------------------------------ slats: a chamfered box with a white and a black face
_C = [(sx, sy, sz) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
def _box():
    """24 corner points as (sign triple, which axis is NOT pulled in) + faces + the side each face belongs to"""
    V, idx = [], {}
    for c in _C:
        for ax in range(3): idx[(c, ax)] = len(V); V.append((c, ax))
    F, M = [], []
    def quad(ps, m): F.append(ps); M.append(m)
    for ax in range(3):                                     # six faces (their corners keep the full extent along ax)
        a, b = [i for i in range(3) if i != ax]
        for s in (-1, 1):
            ps = []
            for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                c = [0, 0, 0]; c[ax] = s; c[a] = sa; c[b] = sb; ps.append(idx[(tuple(c), ax)])
            quad(ps, (0 if s > 0 else 1) if ax == 2 else 2)
    for ax in range(3):                                     # twelve chamfers (along ax), between faces a and b
        a, b = [i for i in range(3) if i != ax]
        for sa in (-1, 1):
            for sb in (-1, 1):
                c0 = [0, 0, 0]; c0[a] = sa; c0[b] = sb; c0[ax] = -1; c1 = list(c0); c1[ax] = 1
                quad([idx[(tuple(c0), a)], idx[(tuple(c1), a)], idx[(tuple(c1), b)], idx[(tuple(c0), b)]], 2 if ax == 2 else (10 if c0[2] > 0 else 11))
    for c in _C: F.append([idx[(c, 0)], idx[(c, 1)], idx[(c, 2)]]); M.append(10 if c[2] > 0 else 11)
    return V, F, M
BV, BF, BM = _box()
_sg = np.array([v[0] for v in BV], float); _ax = np.array([v[1] for v in BV])
_full = np.zeros((24, 3)); _full[np.arange(24), _ax] = 1.0
def _fix_winding():
    """outward faces"""
    P = _sg * (np.array([1, 1, 1]) - 0.2 * (1 - _full))
    for i, f in enumerate(BF):
        a, b, c = P[f[0]], P[f[1]], P[f[2]]
        if np.dot(np.cross(b - a, c - a), P[f].mean(0)) < 0: BF[i] = f[::-1]
_fix_winding()

class Slats:
    """every slat of the set: centre, long axis u, width axis v, face normal n (towards the inside), half sizes, colour, depth"""
    def __init__(s):
        R = []
        a, nb = HA, 9; bh = (TOP - ZF) / nb; g = 0.0035; th = 0.011
        def seg(y0, q, y1):
            Y = [y0]
            while Y[-1] < y1 - 1e-6: Y.append(min(Y[-1] * q, y1))
            return Y
        deep = seg(D0, 1.135, YFAR)
        chan = list(np.arange(-14.4, D0 - 0.3, 0.48)) + [D0]
        for kind, Ys, ns in ((0, chan, 1), (1, deep, 3)):   # each band of the prop is three fine louvres
            for i in range(len(Ys) - 1):
                y0, y1 = Ys[i], Ys[i + 1]
                for sd in (-1, 1):
                    for j in range(nb):
                        for m in range(ns):
                            z = ZF + (j + (m + .5) / ns) * bh; gz = g if ns == 1 else 0.0006
                            R.append((sd * (a + th), (y0 + y1) / 2, z, 0, 1, 0, 0, 0, 1, -sd, 0, 0, (y1 - y0) / 2 - g * .25, bh / 2 / ns - gz, th if ns == 1 else 0.007, j % 2 == 0, kind, 0, (y0 + y1) / 2))
        sq = 2 * a / 6
        rows = np.arange(-14.4, YFAR, sq); rows = rows + (D0 - rows[np.argmin(np.abs(rows - D0))])      # a joint falls on the mouth
        for r, y0 in enumerate(rows):
            if y0 + sq > YFAR: break
            kind = 0 if y0 + sq / 2 < 0.55 else 1; ns = 4 if kind else 1                                   # and each tile four
            for i in range(6):
                on = (i + r) % 2 == 0 if kind else i % 2 == 0                                      # the flight runs over long stripes: tiles at that speed would strobe
                for m in range(ns):
                    yc = y0 + (m + .5) / ns * sq; tt = th if ns == 1 else 0.007
                    R.append((-a + (i + .5) * sq, yc, ZF - tt, 1, 0, 0, 0, 1, 0, 0, 0, 1, sq / 2 - g * .6, sq / 2 / ns - (g if ns == 1 else 0.0006), tt, on, kind, 1, y0 + sq / 2))
        R = np.array(R, float)
        s.c, s.u, s.v, s.n = R[:, 0:3], R[:, 3:6], R[:, 6:9], R[:, 9:12]
        s.h, s.white, s.stage, s.floor, s.y = R[:, 12:15], R[:, 15] > 0, R[:, 16] > 0, R[:, 17] > 0, R[:, 18]
        s.N = len(R)
        s.rnd = np.array([h01(i, 3) for i in range(s.N)])
        # the order in which a wave reaches them: even steps on the screen, not in space
        s.dly = 0.26 * np.log(np.maximum(s.y, 0.8) / 0.8) + 0.018 * s.rnd
        s.cp = squeeze(s.c)                                 # where they really are (for the ripple of the drop)
        s.dist = np.linalg.norm(s.cp - P2B, axis=1)
        m = clamp(np.exp(-(s.y - 1.3) / 4.6), 0, 1); s.fade = np.where(s.y > 1.3, 0.03 + 0.97 * m, 1.0)
    def angle(s, t):
        th = np.zeros(s.N)
        for w in WAVES: th += math.pi * e_back(e_inout(prog(t, w + s.dly, w + s.dly + 0.40), 2.2), 0.9)
        odd = len(WAVES) % 2 == 1
        shows_white = s.white ^ odd
        t0 = D + 0.04 + 0.21 * s.dist + 0.05 * s.rnd         # the drop: rings of flips that leave only black
        off = math.pi * e_back(e_inout(prog(t, t0, t0 + 0.32), 2.2), 0.9)
        return th + np.where(shows_white, off, 0.0)
    def verts(s, t):
        """(N, 24, 3) points of the prop at time t"""
        th = s.angle(t); c, sn = np.cos(th)[:, None], np.sin(th)[:, None]
        v = s.v * c + s.n * sn; n = s.n * c - s.v * sn
        ch = np.where(s.h[:, 2] < 0.009, 0.0016, 0.0040)[:, None, None]
        loc = _sg[None] * (s.h[:, None, :] - ch * (1 - _full[None]))
        # the ripple of the drop: the ring lifts them a little as it passes
        r0 = s.dist - 4.4 * (t - D); lift = 0.030 * np.exp(-(r0 / 0.13) ** 2) * math.exp(-2.2 * max(0, t - D)) * (t > D)
        P = s.c[:, None] + loc[..., :1] * s.u[:, None] + loc[..., 1:2] * v[:, None] + loc[..., 2:3] * n[:, None] + (lift[:, None] * s.n)[:, None]
        q = P.reshape(-1, 3)
        a = twist(q[:, 1]); ca, sa = np.cos(a), np.sin(a)
        q = np.stack([q[:, 0] * ca + q[:, 2] * sa, q[:, 1], -q[:, 0] * sa + q[:, 2] * ca], 1)
        return squeeze(q).reshape(s.N, 24, 3)

# ------------------------------------------------------------------ the candles
def loop_se(w, d, n=40, p=14.0):
    """a rounded-rectangle ring (superellipse), half sizes w, d"""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); c, s_ = np.cos(a), np.sin(a)
    return np.stack([w * np.sign(c) * np.abs(c) ** (2 / p), d * np.sign(s_) * np.abs(s_) ** (2 / p)], 1)
NR, NA = 13, 40
def candle_mesh(z0, z1, w, d):
    """a soft-edged block from z0 to z1 (rings of a superellipse, rounded at both ends); (NR*NA, 3)"""
    h = max(z1 - z0, 1e-4); r = min(0.0065, h * 0.48, w * 0.5); R = loop_se(1, 1)
    k = np.linspace(0, math.pi / 2, 6)
    prof = [(z0 + r * (1 - math.sin(a)), 1 - (r / w) * (1 - math.cos(a)), 1 - (r / d) * 0.8 * (1 - math.cos(a))) for a in k[::-1]]
    prof += [((z0 + z1) / 2, 1, 1)]
    prof += [(z1 - r * (1 - math.sin(a)), 1 - (r / w) * (1 - math.cos(a)), 1 - (r / d) * 0.8 * (1 - math.cos(a))) for a in k]
    prof = [(z, max(a, 0.02), max(b, 0.02)) for z, a, b in prof]
    return np.concatenate([np.column_stack([R[:, 0] * w * a, R[:, 1] * d * b, np.full(NA, z)]) for z, a, b in prof])
def candle_faces():
    F = [[r * NA + i, r * NA + (i + 1) % NA, (r + 1) * NA + (i + 1) % NA, (r + 1) * NA + i] for r in range(NR - 1) for i in range(NA)]
    return F + [list(range(NA))[::-1], [(NR - 1) * NA + i for i in range(NA)]]
def candle(which, t):
    """→ body verts, wick verts (world), how much of it is there"""
    t0 = C1 if which == 1 else C2
    zb = (CH - CB) / 2
    kw = float(e_outexpo(prog(t, t0 - 0.10, t0 + 0.30))); kb = float(spring(t - t0 - 0.02, 2.7, 0.52))
    if t <= t0 - 0.10: kw = kb = 0.0
    zo = zb + 0.02                                            # the open: it prints from here
    wz0, wz1 = lerp(zo, 0.0, kw), lerp(zo, CH, kw)
    body = candle_mesh(zb, zb + max(CB * kb, 0.002), CW / 2, 0.040); wick = candle_mesh(wz0, max(wz1, wz0 + 0.002), CK / 2, CK / 2)
    k = float(e_inout(prog(t, S, S + 0.55 * (TB - S)), 2))   # 0 = the picture (extruded along the line of sight), 1 = a plain solid
    foot = P1.copy() if which == 1 else P2.copy()
    for w in WAVES:
        tw = t - (w + 0.26 * math.log((P1[1] if which == 1 else YSEEN) / 0.8) + 0.02)
        if 0 < tw < 0.40: foot[2] += 0.040 * 4 * (tw / 0.40) * (1 - tw / 0.40)
    yaw = math.radians(150) * (1 - float(e_back(prog(t, t0 - 0.05, t0 + 0.55), 1.1)))
    bob = 0.0
    if which == 2:
        # it comes loose, hangs for a moment, then drops beside the other one
        up = 0.050 * math.sin(math.pi * float(e_inout(prog(t, S, D - 0.20), 2)))
        kd = float(e_in(prog(t, D - 0.26, D), 2.1)); km = float(e_inout(prog(t, S + 0.05, D - 0.06), 2.4))
        land = pair(t)[1]
        foot = np.array([lerp(foot[0], land[0], km), lerp(foot[1], land[1], km), lerp(foot[2] + up, land[2], kd)])
        if t > D: foot[2] += 0.030 * abs(math.sin(math.pi * (t - D) / 0.17)) * math.exp(-9 * (t - D))
    elif t > S: foot = pair(t)[0]
    if which == 1 and t > D + 0.05:
        bob = 0.024 * abs(math.sin(math.pi * (t - D - 0.05) / 0.19)) * math.exp(-8 * (t - D - 0.05))      # the other one hops
    # both turn their face to the camera, a beat late, and ring down
    turn = -AZB * float(spring(t - (S + 0.30), 1.15, 0.62)) + TURN * drift(t) if t > S + 0.30 else 0.0
    lean = 0.0
    if which == 2 and t > S: lean = math.radians(9) * math.sin(math.pi * prog(t, S + 0.05, D)) - math.radians(5) * float(ring(t - D, 3.4, 6.0))
    if which == 1 and t > D: lean = math.radians(-3.0) * float(ring(t - D - 0.05, 3.1, 6.5))
    def place(V):
        V = V.copy()
        c, s_ = math.cos(yaw), math.sin(yaw); V[:, 0], V[:, 1] = V[:, 0] * c + V[:, 1] * s_, -V[:, 0] * s_ + V[:, 1] * c
        cl, sl = math.cos(lean), math.sin(lean); x, z = V[:, 0].copy(), V[:, 2].copy(); V[:, 0], V[:, 2] = x * cl + z * sl, -x * sl + z * cl
        A = V.copy(); A[:, 1] = 0; A = A + foot; A = A * ((foot[1] + V[:, 1]) / foot[1])[:, None]            # the picture: along the line of sight
        c, s_ = math.cos(turn), math.sin(turn); B = V.copy(); B[:, 0], B[:, 1] = V[:, 0] * c + V[:, 1] * s_, -V[:, 0] * s_ + V[:, 1] * c
        return lerp(A, B + foot, k) + np.array([0, 0, bob])
    return place(body), place(wick), kw

# ------------------------------------------------------------------ the words: shards that line up from one point
def _tess(rings):
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    P = [p for r in rings for p in r]
    return P, tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings])
class Words:
    """key: the line; px: font size on the screen, (cx, base) its place on the screen; eye: 'A' or 'B'; at: when it lines up"""
    def __init__(s, key, px, cx, base, eye, at, out=None, seed=1, spread=(1.2, 5.2), mode=None):
        s.key, s.eye, s.at, s.out, s.seed, s.mode = key, eye, at, out, seed, mode; px, base = TEXT[key].get('px', px), TEXT[key].get('base', base)
        V, F, I = [], [], []
        for i, sh in enumerate(TEXT[key]['shards']):
            for poly in sh:
                P, tri = _tess(poly); o = len(V)
                V += [(cx + x * px, base - y * px) for x, y in P]; F += [[o + a for a in tr] for tr in tri]; I += [i] * len(P)
        s.px, s.faces, s.id = np.array(V, float), F, np.array(I); n = len(TEXT[key]['shards'])
        s.depth = np.array([spread[0] + (spread[1] - spread[0]) * ((i * 0.618 + 0.37 * seed) % 1.0) for i in range(n)])
        s.cen = np.array([s.px[s.id == i].mean(0) for i in range(n)])
        s.rnd = np.array([[h01(i, seed, q) - .5 for q in range(3)] for i in range(n)])
    def verts(s, t):
        q = s.px.copy(); n = len(s.depth); lift = None
        if s.eye == 'A':                                        # the question: it lines up because the camera lands, and falls apart when it leaves
            pos, r, u, w, f, cx, cy = np.zeros(3), np.array([1., 0, 0]), np.array([0, 0, 1.]), np.array([0, 1., 0]), FA, CXA, CYA; flat = 1.30
            k = float(e_inout(prog(t, s.at - 0.22, s.at + 0.05), 2)); dep = lerp(s.depth, flat, k); off = 1 - k
            if s.out is not None and t > s.out:
                dep = lerp(dep, s.depth, float(e_out(prog(t, s.out, s.out + 0.5), 2))); off = max(off, float(e_out(prog(t, s.out, s.out + 0.7), 2)))
        else:
            pos, yaw, pit, roll, f, (cx, cy) = camera(max(t, s.at)); r, u, w = cam_axes(yaw, pit, roll); flat = RB * 0.98
            if s.mode == 'flip':                                # word by word, each turns over like a slat
                dep = np.full(n, flat); off = 0.0; lift = np.zeros(len(q)); my = (s.px[:, 1].min() + s.px[:, 1].max()) / 2
                for i in range(n):
                    a = (math.pi / 2) * (1 - float(e_back(e_out(prog(t, s.at - 0.10 + 0.075 * i, s.at + 0.26 + 0.075 * i), 1.5), 1.6))); m = s.id == i; d = s.px[m, 1] - my
                    q[m, 1] = my + d * math.cos(a); lift[m] = d * math.sin(a)
                    if t <= s.at - 0.10 + 0.075 * i: q[m] = s.cen[i]; lift[m] = 0          # not there yet
            else:                                               # the answer: thrown up by the blow; the camera's last drift lines it up
                nd = (s.depth - s.depth.min()) / np.ptp(s.depth); dep = lerp(flat * (0.46 + 0.62 * nd), flat, float(e_inout(prog(t, s.at - 0.30, s.at + 0.01), 2)))
                off = 1 - float(e_inout(prog(t, D + 0.20, s.at + 0.015), 2.0))
        if off > 1e-4:
            for i in range(n):
                m = s.id == i; a = (0.9 if s.eye == 'A' else 1.5) * off * s.rnd[i, 0]; c, sn = math.cos(a), math.sin(a); d = q[m] - s.cen[i]
                q[m] = s.cen[i] + np.stack([d[:, 0] * c - d[:, 1] * sn, d[:, 0] * sn + d[:, 1] * c], 1) + 150 * off * off * s.rnd[i, 1:3]
        dd = dep[s.id][:, None]
        if lift is not None: dd = dd * (1 + lift[:, None] / f)
        X = pos + dd * (w + ((q[:, :1] - cx) / f) * r - ((q[:, 1:] - cy) / f) * u)
        if s.eye == 'B' and s.mode != 'flip' and t < D + 0.95:
            O = MID - np.array([0, 0, CH * 0.5]) + 0.06 * w
            b = np.array([float(e_out(prog(t, D + 0.012 + 0.022 * i, D + 0.012 + 0.022 * i + 0.66), 2.7)) for i in range(n)])[s.id][:, None]
            X = O + (X - O) * b + np.array([0, 0, 0.16]) * np.sin(np.pi * b) * (1 - b)
        return X
