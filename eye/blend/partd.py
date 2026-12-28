# Part D (20.38 → 25.18): a sea of black and white stripes, stopped dead. A still picture, and it seems to move. Then it does.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as K
exec(compile(K.base(), 'parta.py', 'exec'), globals())
from kit import lerp, prog, e_inout, e_out, e_in, e_outexpo, e_back, smooth5, spring, ring, hit, clamp, h01
fl = float; UZ = np.array([0, 0, 1.0])
START, GOES, ASK, RISE, END_ = 20.383, 21.99, 22.79, 24.20, 25.183
def clock(t):
    """the sea's own time: stopped until 21.99, then it runs, faster and faster"""
    s = max(0.0, t - GOES); return (s * 0.80 + 0.17 * s * s) * fl(smooth5(s / 0.30))
def amp(t): s = max(0.0, t - GOES); return 1.0 + 0.34 * fl(smooth5(prog(t, GOES, RISE + 0.4)))
def wave(X, Y, t):
    """height of the sea and how far its stripes are pushed sideways"""
    c = clock(t); A = amp(t); k1, k2 = 2 * math.pi / 3.1, 2 * math.pi / 1.75
    p1 = k1 * (Y + 0.32 * X) + 2.0 * c + 0.7; p2 = k2 * (Y * 0.86 - 0.62 * X) + 2.9 * c + 2.1; far = clamp((Y - 0.4) / 1.4, 0, 1)
    z = A * (0.235 * np.sin(p1) + 0.075 * np.sin(p2)) * (0.35 + 0.65 * far); dx = A * (0.200 * np.sin(p1 + 1.15) + 0.085 * np.sin(p2 + 0.6))
    # the last one: a wall of water comes at the lens and closes over it
    q = fl(e_in(prog(t, RISE, END_ - 0.02), 1.9)); yc = lerp(7.2, 0.35, fl(e_inout(prog(t, RISE - 0.1, END_ - 0.02), 1.5))); z = z + 2.6 * q * np.exp(-((Y - yc) / lerp(1.3, 0.72, q)) ** 2)
    return z, dx
def camD(t):
    s = max(0.0, t - GOES); c = clock(t); k = fl(smooth5(prog(t, GOES, END_))); hold = 0.05 * fl(smooth5(prog(t, START, GOES)))
    y = -2.35 + hold + 1.15 * k; z = lerp(1.30, 1.02, k) + 0.045 * math.sin(2.0 * c + 0.4) * min(1, s * 1.5); x = 0.10 * math.sin(1.1 * c) * min(1, s)
    roll = math.radians(3.2) * math.sin(1.55 * c) * min(1, s * 1.2); pit = math.radians(-8.2) + math.radians(1.1) * math.sin(2.0 * c + 1.6) * min(1, s)
    return np.array([x, y, z]), 0.02 * math.sin(1.1 * c) * min(1, s), pit, roll, lerp(1500.0, 1290.0, k), (540, 905)
G.camera = camD
# ------------------------------------------------------------------ the sea: one skin, ribbons of black and white along the view
NX, SUB, NY = 34, 3, 230; WX = 0.235; XS = (np.arange(NX * SUB + 1) / SUB - NX / 2) * WX; YS = -2.4 + 17.0 * (np.linspace(0, 1, NY) ** 1.75)
XX, YY = np.meshgrid(XS, YS); fade = np.clip(np.exp(-np.maximum(YS - 2.2, 0) / 2.5), 0, 1); fade = np.where(YS > 11.5, 0, fade)
def sea(t):
    z, dx = wave(XX, YY, t); return np.stack([XX + dx, YY, z], -1).reshape(-1, 3)
nx = NX * SUB + 1; F, M = [], []
for j in range(NY - 1):
    for i in range(nx - 1): a = j * nx + i; F.append([a, a + 1, a + nx + 1, a + nx]); M.append((i // SUB) % 2)
SW = mat('seaw', (0.80, 0.79, 0.765), 0.34, 0.45, 0.10, fade=True); SB = mat('seab', (0.0065, 0.0065, 0.007), 0.24, 0.65, 0.07)
water = Mesh('sea', sea(21.0), F, [SW, SB], M, True, np.repeat(fade, nx))
# ------------------------------------------------------------------ the candles on it
BUOY = [(-0.92, 1.55, .62, 0, .16), (0.42, 2.35, .78, 0, .10), (-0.18, 0.72, .50, 1, .30), (1.35, 3.25, .80, 1, .22), (-1.55, 3.45, .84, 0, .34), (0.98, 1.02, .46, 0, .42), (-0.62, 4.45, .90, 1, .15), (0.55, 5.40, .95, 0, .30), (-2.35, 5.75, 1.0, 0, .1), (2.15, 5.15, .95, 0, .2)]
BONE = mat('bone', (0.80, 0.79, 0.765), 0.30, 1.0, 0.06, emit=(0.80, 0.79, 0.765), k=0.10)
def buoy(n, t):
    x0, y0, h, dn, air = BUOY[n]; e = 0.04
    def P(x, y): z, dx = wave(np.array([x]), np.array([y]), t); return np.array([x + dx[0], y, z[0]])
    p = P(x0, y0); gx = (P(x0 + e, y0)[2] - P(x0 - e, y0)[2]) / (2 * e); gy = (P(x0, y0 + e)[2] - P(x0, y0 - e)[2]) / (2 * e)
    s = max(0.0, t - GOES); fall = air * (1 - fl(e_in(prog(t, GOES, GOES + 0.22 + 0.35 * air), 2))) if t < GOES + 0.6 else 0.0                    # stopped in mid-air; then it drops into the water
    dip = -0.07 * math.exp(-5 * max(0, s - 0.25)) * math.sin(9 * max(0, s - 0.25)); w = h * 0.145; V = K.candle(0, 0.0, h * .24, h * .78, 0.0, h, w, h * .017, w * 0.8)
    free = 1.0 if s <= 0 else 1 - fl(smooth5(prog(t, GOES, GOES + 0.5))); tx = (h01(n, 5) - .5) * 0.62 * free + math.atan(gx) * 0.62 * (1 - free); ty = (h01(n, 6) - .5) * 0.42 * free + math.atan(gy) * 0.50 * (1 - free); tz = (h01(n, 7) - .5) * 1.1 + 0.25 * math.sin(1.3 * clock(t) + n)
    c, q = math.cos(tz), math.sin(tz); V = np.stack([V[:, 0] * c - V[:, 1] * q, V[:, 0] * q + V[:, 1] * c, V[:, 2]], 1)
    c, q = math.cos(tx), math.sin(tx); V = np.stack([V[:, 0] * c - V[:, 2] * q, V[:, 1], V[:, 0] * q + V[:, 2] * c], 1)
    c, q = math.cos(ty), math.sin(ty); V = np.stack([V[:, 0], V[:, 1] * c - V[:, 2] * q, V[:, 1] * q + V[:, 2] * c], 1)
    return V + p + UZ * (fall + dip - 0.10 * h * (1 - free))
CF2 = [*CF, *[[a + K.NC for a in f] for f in CF]]; bu = [Mesh(f'bu{n}', buoy(n, 21.0), CF2, [BONE if BUOY[n][3] else CANDLE], smooth=True) for n in range(len(BUOY))]
D_ = 1.0; zero = lambda t: np.array([0.0, 2.2, 0.35])
ws = [(K.Words('d_s1', 112, 540, 330, camD, 20.62, D_, mode='flip', step=0.10, out=GOES + 0.02), WORD), (K.Words('d_s2', 112, 540, 494, camD, 21.02, D_, mode='flip', step=0.10, out=GOES + 0.06), WORDL),
      (K.Words('d_m1', 126, 540, 336, camD, ASK, D_, org=zero, t0=ASK - 0.42, out=24.66, seed=12), WORD), (K.Words('d_m2', 158, 540, 512, camD, ASK + 0.03, D_, org=zero, t0=ASK - 0.42, out=24.70, seed=13), WORDL)]
ws = [(w, Mesh(w.key, w.verts(w.at + .3), w.faces, [m])) for w, m in ws]
for w, m in ws: m.see(diffuse=False, shadow=False, glossy=False)
moon = area('moon', (-2.6, 5.2, 4.2), (0.0, 2.0, 0.0), 2.2, 2.2, 0); front = area('front', (1.6, -2.6, 2.7), (0.1, 1.8, 0.0), 1.3, 1.3, 0); rim = area('rimd', (2.8, 4.6, 1.5), (0, 2.2, .3), 0.8, 2.0, 0, (0.8, 1.0, 0.5))
for o_ in (moon, front, rim): o_.visible_glossy = False
sky = area('sky', (0.0, 9.5, 3.4), (0.0, 1.5, 0.0), 9.0, 1.1, 5); sky.data.cycles.cast_shadow = False                    # seen only as a sheen on the crests
cam.data.clip_start = 0.02; cam.data.clip_end = 60
def pose(t):
    dt = O.shutter / O.fps / 2; a, b = t - dt, t + dt
    for d in (cam, cam.data): d.animation_data_clear()
    cam_key(a, OPEN); cam_key(b, CLOSE)
    for d in (cam, cam.data):
        for fc in d.animation_data.action.fcurves:
            for p in fc.keyframe_points: p.interpolation = 'LINEAR'
    water.set(sea(a), sea(b))
    for n, m in enumerate(bu): m.set(buoy(n, a), buoy(n, b))
    for W, m in ws:
        m.ob.hide_render = not W.on(t)
        if W.on(t): m.set(W.verts(a), W.verts(b))
    d = 1 - 0.96 * fl(smooth5(prog(t, 24.72, END_ - 0.03))); moon.data.energy = 330 * d; front.data.energy = 74 * d; rim.data.energy = 42 * d; sky.data.energy = 60 * d
    CANDLE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.22 * d + 0.35 * hit(t, START, .09) + 0.3 * hit(t, GOES, .12); BONE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.10 * d
    WORD.node_tree.nodes['Emission'].inputs[1].default_value = 1.0 + 0.9 * hit(t, ASK, .10); WORDL.node_tree.nodes['Emission'].inputs[1].default_value = 1.12 * (1 + 0.9 * hit(t, ASK, .10))
    f_ = cam.data.dof; f_.use_dof = True; f_.aperture_fstop = 9.0; f_.focus_distance = 1.0 if False else 3.4; f_.use_dof = False
    sc.frame_set(FR)
exec(compile(K.tail(), 'parta.py', 'exec'), globals())
