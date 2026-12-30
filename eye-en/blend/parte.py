# Part E (25.18 → 33.00): quiet. The app itself, and the three numbers of the trade come out of its chart: entry, stop, target. Then the name.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as K
exec(compile(K.base(), 'parta.py', 'exec'), globals())
from kit import lerp, prog, e_inout, e_out, e_in, e_outexpo, e_back, smooth5, spring, ring, hit
fl = float; UX, UY, UZ = np.eye(3)
START, SAY, EN, SL_, TP, LEAVE, LOGO, END_ = 25.183, 25.85, 27.59, 27.99, 28.39, 30.18, 30.79, 33.0
RC = 3.2
def camE(t):
    z = 1 + 0.035 * fl(smooth5(prog(t, START, LEAVE + 0.3))); sh = 0.0
    for x, a in ((EN, 5.0), (SL_, 4.0), (TP, 4.0)): sh += a * fl(ring(t - x, 8.0, 10.0))
    if t > 30.5: return np.array([0, -RC, 0.0]), 0.0, 0.0, 0.0, 1000.0 * RC * (1 + 0.030 * fl(smooth5(prog(t, 30.5, END_ + 0.6)))), (540, 960)
    return np.array([0, -RC, 0.0]), 0.0, 0.0, 0.0, 1000.0 * RC * z, (540, 960 + sh)
G.camera = camE
# ------------------------------------------------------------------ the phone (its own axes: x right, y away, z up; 1 unit = 1000 px)
PH, PD = 1.150, 0.030; SX_, SZ_ = 440 / 956, 1.0; BEZ = 0.0125; SHH = PH - 2 * BEZ; SW_ = SHH * SX_; PW = SW_ + 2 * BEZ
def rrect(w, h, r, n=14, p=2.35):
    """a rounded rectangle with soft corners, counter-clockwise (x, z)"""
    P = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 1), (-w / 2 + r, -h / 2 + r, 2), (w / 2 - r, -h / 2 + r, 3)):
        for i in range(n + 1): a = (a0 + i / n) * math.pi / 2; c, s_ = math.cos(a), math.sin(a); P.append((cx + r * math.copysign(abs(c) ** (2 / p), c), cz + r * math.copysign(abs(s_) ** (2 / p), s_)))
    return np.array(P)
RR = 0.084; prof = [(0.012, PD), (0.004, PD - 0.003), (0.0, PD - 0.010), (0.0, -PD + 0.010), (0.003, -PD + 0.003), (0.008, -PD)]
rings = [np.column_stack([(q := rrect(PW - 2 * i, PH - 2 * i, RR - i))[:, 0], np.full(len(q), y), q[:, 1]]) for i, y in prof]; nr = len(rings[0])
BODY = np.concatenate(rings); BFc = [[r * nr + i, r * nr + (i + 1) % nr, (r + 1) * nr + (i + 1) % nr, (r + 1) * nr + i] for r in range(len(rings) - 1) for i in range(nr)] + [list(range(nr)), [(len(rings) - 1) * nr + i for i in range(nr)][::-1]]
_g = rrect(PW - 0.016, PH - 0.016, RR - 0.008); GLASS = np.column_stack([_g[:, 0], np.full(len(_g), -PD - 0.0004), _g[:, 1]])
_s = rrect(SW_, SHH, RR - BEZ); SCREEN = np.column_stack([_s[:, 0], np.full(len(_s), -PD - 0.0009), _s[:, 1]])
METAL = mat('metal', (0.045, 0.045, 0.047), 0.30, 0.0, 0.1); METAL.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 1.0; METAL.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.30, 0.30, 0.31, 1)
GLS = mat('glass', (0.004, 0.004, 0.0045), 0.08, 1.0, 0.02)
SCR = bpy.data.materials.new('screen'); SCR.use_nodes = True; _n = SCR.node_tree.nodes; _l = SCR.node_tree.links; _b = _n['Principled BSDF']; _t = _n.new('ShaderNodeTexImage'); _t.image = bpy.data.images.load(K.HERE + '/app.png'); _t.interpolation = 'Cubic'
_b.inputs['Base Color'].default_value = (0.004, 0.004, 0.004, 1); _b.inputs['Roughness'].default_value = 0.5; _b.inputs['Specular IOR Level'].default_value = 0.0; _b.inputs['Coat Weight'].default_value = 1.0; _b.inputs['Coat Roughness'].default_value = 0.02; _l.new(_t.outputs[0], _b.inputs['Emission Color'])
body = Mesh('phone', BODY, BFc, [METAL], smooth=False); body.me.polygons.foreach_set('use_smooth', np.array([len(p.vertices) == 4 for p in body.me.polygons]))
glass = Mesh('glass', GLASS, [list(range(len(GLASS)))[::-1]], [GLS]); screen = Mesh('screen', SCREEN, [list(range(len(SCREEN)))[::-1]], [SCR])
uv = screen.me.uv_layers.new(name='uv')
for lp in screen.me.loops: v = SCREEN[lp.vertex_index]; uv.data[lp.index].uv = (v[0] / SW_ + .5, v[2] / SHH + .5)
def pose_ph(t):
    """→ rotation (3x3), place: it comes up out of the dark, turning; stands; at the end it turns edge-on like a slat and is gone"""
    k = fl(e_out(prog(t, START + 0.05, START + 1.75), 2.6)); a = math.radians(lerp(-88, 17, k)) - math.radians(9) * fl(smooth5(prog(t, 26.2, LEAVE))) ; tip = math.radians(lerp(16, 0, k))
    out = fl(e_in(prog(t, LEAVE, LEAVE + 0.30), 2.2)); a += math.radians(82) * out; c, s_ = math.cos(a), math.sin(a); cx, sx = math.cos(tip), math.sin(tip)
    Rz = np.array([[c, s_, 0], [-s_, c, 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, cx, sx], [0, -sx, cx]]); bob = 0.006 * math.sin(1.4 * (t - START))
    return Rz @ Rx, np.array([lerp(0.0, 0.221, fl(e_inout(prog(t, 26.95, EN + 0.08), 2.6))), 0.0, lerp(-0.62, -0.238, k) + bob])
def toW(V, t): M, p = pose_ph(t); return np.asarray(V) @ M.T + p
# ------------------------------------------------------------------ the three levels: rods that run out of the phone's edge, exactly at the height of the app's own lines
ZL = {k_: 0.5 - y_ / 1912 for k_, y_ in K.TX.get('_zl', {'tp': 244, 'en': 603, 'sl': 951}).items()}
RED = (0.7157, 0.0437, 0.0467); STOP = glow('stop', RED, 1.0); LV = [('en', EN, WORD), ('sl', SL_, STOP), ('tp', TP, WORDL)]
XE = -PW / 2 + 0.004; XR = -PW / 2 - 0.052; XO = -PW / 2 - 0.438
class Tag:
    """an outline that lives in the phone's plane; its pieces turn over one after another"""
    def __init__(s, key, size, right, zb, at, m, step):
        b = K.TX[key]['bounds']; q, s.f, s.id = K.polys(K.TX[key]['shards'], size, 0, 0); s.q = np.column_stack([q[:, 0] + right - b[2] * size, -q[:, 1] + zb]); s.at, s.step, s.n = at, step, len(K.TX[key]['shards'])
        s.my = zb + 0.35 * size; s.m = Mesh('tag' + key, np.column_stack([s.q[:, 0], np.zeros(len(q)), s.q[:, 1]]), s.f, [m]); s.m.see(diffuse=False, shadow=False, glossy=False)
    def verts(s, t):
        x, z, y = s.q[:, 0].copy(), s.q[:, 1].copy(), np.full(len(s.q), -PD - 0.002)
        for i in range(s.n):
            m = s.id == i; b = s.at + s.step * i; a = (math.pi / 2) * (1 - fl(e_back(e_out(prog(t, b, b + 0.30), 1.5), 1.5))) if t > b else math.pi / 2; d = z[m] - s.my
            if t > LEAVE - 0.10: a = -(math.pi / 2) * fl(e_in(prog(t, LEAVE - 0.10 + 0.012 * i, LEAVE + 0.06 + 0.012 * i), 1.6))
            z[m] = s.my + d * math.cos(a); y[m] -= d * math.sin(a)
        return toW(np.column_stack([x, y, z]), t)
rodsE, tags = {}, []
for k_, at, m in LV:
    z = ZL[k_] * SHH; rodsE[k_] = Mesh('rod' + k_, bar(np.zeros(3), np.ones(3), .01), BOX, [m]); rodsE[k_].see(diffuse=True, shadow=False, glossy=True)
    tags += [Tag('n_' + k_, 0.078, XR, z + 0.026, at + 0.02, m, 0.028), Tag('l_' + k_, 0.046, XR, z + 0.112, at + 0.10, m, 0.03)]
def rod(k_, at, t):
    k = fl(e_outexpo(prog(t, at - 0.03, at + 0.34))); q = fl(e_in(prog(t, LEAVE - 0.16, LEAVE + 0.04), 2)); z = ZL[k_] * SHH; x0, x1 = lerp(XE, XO, q), lerp(XE, XO, k); x1 = min(x1, x0 - 1e-4); h = 0.0032
    return toW(np.array([[x, y, zz] for x in (x0, x1) for y in (-PD - 0.004, -PD + 0.002) for zz in (z - h, z + h)]), t)
# ------------------------------------------------------------------ words, the name, the warning
org = lambda t: np.array([0.0, 0.0, -0.1]); D_ = 0.62 * RC
ws = [(K.Words('e_1w', 122, 540, 330, camE, SAY, D_, mode='flip', step=0.13, out=LEAVE - 0.06), WORD), (K.Words('e_2w', 134, 540, 522, camE, EN, D_, mode='flip', step=0.10, out=LEAVE - 0.02), WORDL)]
LOGOL = glow('logol', (0.2874, 0.5711, 0.0144), 1.0); LOGOW = glow('logow', (0.9953, 0.9953, 0.9953), 1.0); RISK = glow('risk', (0.42, 0.42, 0.42), 1.0); LPX = 690 / 4.904
_b = [K.TX[k_]['bounds'] for k_ in ('logo_v', 'logo_l')]
ws += [(K.Words('logo_v', LPX, 540, 905, camE, LOGO, D_, org=org, t0=LOGO - 0.27, seed=2), LOGOL), (K.Words('logo_l', LPX, 540, 905, camE, LOGO, D_, org=org, t0=LOGO - 0.27, seed=4), LOGOW), (K.Words('risk', 31, 540, 1196, camE, LOGO + 0.36, D_, mode='flip'), RISK)]
ws = [(w, Mesh(w.key, w.verts(w.at + .3), w.faces, [m])) for w, m in ws]
for w, m in ws: m.see(diffuse=False, shadow=False, glossy=False)
kl = area('ekey', (-1.9, -1.5, 1.7), (0.1, 0, -0.1), 0.30, 2.2, 0); kr = area('eright', (1.9, -0.5, 0.3), (0.24, 0, -0.2), 0.16, 2.4, 0); tp_ = area('etop', (0.2, 0.9, 1.6), (0.2, 0, 0), 1.4, 0.25, 0, (0.86, 1.0, 0.66)); fr = area('efront', (-0.4, -3.0, 1.2), (0.2, 0, -0.2), 1.4, 1.4, 0); fr.visible_glossy = False; kr.visible_glossy = False
# the glass gets one soft wash of light while it turns: a wide card, bright in its middle and nothing at its edges, that only reflections see
def card(name, loc, at, sx, sy, k, soft):
    loc, at = np.array(loc, float), np.array(at, float); n = at - loc; n /= np.linalg.norm(n); u = np.cross(n, UZ); u /= np.linalg.norm(u); v = np.cross(u, n); N = 64; s_ = np.linspace(-.5, .5, N + 1); h_ = np.linspace(-.5, .5, 17)
    V = np.array([loc + u * x * sx + v * z * sy for x in s_ for z in h_]); q = np.array([math.exp(-(x / soft) ** 2) * (1 - (2 * abs(z)) ** 4) for x in s_ for z in h_]); q = np.clip(q - math.exp(-(0.5 / soft) ** 2), 0, 1)
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in V], [], [[i * 17 + j, (i + 1) * 17 + j, (i + 1) * 17 + j + 1, i * 17 + j + 1] for i in range(N) for j in range(16)]); me.attributes.new('g', 'FLOAT', 'POINT').data.foreach_set('value', q)
    m = bpy.data.materials.new(name); m.use_nodes = True; nd, lk = m.node_tree.nodes, m.node_tree.links; nd.clear(); at_ = nd.new('ShaderNodeAttribute'); at_.attribute_name = 'g'; mu = nd.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = k
    e = nd.new('ShaderNodeEmission'); o = nd.new('ShaderNodeOutputMaterial'); lk.new(at_.outputs['Fac'], mu.inputs[0]); lk.new(mu.outputs[0], e.inputs[1]); lk.new(e.outputs[0], o.inputs[0]); me.materials.append(m)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob); ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = ob.visible_transmission = False; return ob, mu
CARD, CARDK = card('wash', (1.9, -0.5, 0.3), (0.24, 0.0, -0.2), 1.9, 3.2, 7.0, 0.088)
cam.data.clip_start = 0.05; cam.data.clip_end = 60
def pose(t):
    dt = O.shutter / O.fps / 2; a, b = t - dt, t + dt
    for d in (cam, cam.data): d.animation_data_clear()
    cam_key(a, OPEN); cam_key(b, CLOSE)
    for d in (cam, cam.data):
        for fc in d.animation_data.action.fcurves:
            for p in fc.keyframe_points: p.interpolation = 'LINEAR'
    gone = t > LEAVE + 0.30
    for m, V in ((body, BODY), (glass, GLASS), (screen, SCREEN)):
        m.ob.hide_render = gone
        if not gone: m.set(toW(V, a), toW(V, b))
    for k_, at, _ in LV:
        r_ = rodsE[k_]; r_.ob.hide_render = t < at - 0.02 or t > LEAVE + 0.03
        if not r_.ob.hide_render: r_.set(rod(k_, at, a), rod(k_, at, b))
    for g in tags:
        g.m.ob.hide_render = t < g.at or t > LEAVE + 0.14
        if not g.m.ob.hide_render: g.m.set(g.verts(a), g.verts(b))
    for W, m in ws:
        m.ob.hide_render = not W.on(t)
        if W.on(t): m.set(W.verts(a), W.verts(b))
    up = fl(smooth5(prog(t, START, START + 0.7))); on = fl(smooth5(prog(t, START + 0.42, START + 0.80))) * (1 - fl(smooth5(prog(t, LEAVE + 0.05, LEAVE + 0.26)))); kl.data.energy = 26 * up; kr.data.energy = 12 * up; tp_.data.energy = 14 * up; fr.data.energy = 5 * up; CARDK.inputs[1].default_value = 7.0 * up * (1 - 0.6 * fl(smooth5(prog(t, 26.6, 27.4))))
    _B = SCR.node_tree.nodes['Principled BSDF']; _B.inputs['Emission Strength'].default_value = 1.0 * on
    WORD.node_tree.nodes['Emission'].inputs[1].default_value = 1.0 + 0.5 * hit(t, EN, .10); WORDL.node_tree.nodes['Emission'].inputs[1].default_value = 1.12 * (1 + 0.6 * max(hit(t, EN, .10), hit(t, TP, .10))); STOP.node_tree.nodes['Emission'].inputs[1].default_value = 1.0 + 0.5 * hit(t, SL_, .10)
    cam.data.dof.use_dof = False; sc.frame_set(FR)
exec(compile(K.tail(), 'parta.py', 'exec'), globals())
