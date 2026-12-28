# Blender side of «عينك تكذب عليك»: builds the set once, then for every requested time writes the geometry of geom.py into
# two shape keys (shutter open / close → true motion blur), renders with Cycles and grades (post.py).
#   blender -b --factory-startup -P eye.py -- --times 1.2,3.4 | --from 0 --to 7.8 [--fps 60] [--res 1080] [--spp 48] [--out DIR] [--threads N]
import bpy, sys, os, math, time, argparse
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom as G, post
A = argparse.ArgumentParser(); A.add_argument('--times'); A.add_argument('--from', dest='a', type=float); A.add_argument('--to', type=float)
A.add_argument('--fps', type=float, default=60); A.add_argument('--res', type=int, default=1080); A.add_argument('--spp', type=int, default=48)
A.add_argument('--out', default='out'); A.add_argument('--threads', type=int, default=0); A.add_argument('--shutter', type=float, default=0.5); A.add_argument('--raw', action='store_true'); A.add_argument('--mod', default='0/1')
O = A.parse_args(sys.argv[sys.argv.index('--') + 1:])
os.makedirs(O.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
FR = 10; OPEN, CLOSE = FR - O.shutter / 2, FR + O.shutter / 2
sc.frame_start = 1; sc.frame_end = 20
r = sc.render; r.engine = 'CYCLES'; r.resolution_x = O.res; r.resolution_y = O.res * 16 // 9; r.resolution_percentage = 100
r.use_motion_blur = True; r.motion_blur_shutter = O.shutter; r.film_transparent = False; r.use_persistent_data = False
if O.threads: r.threads_mode = 'FIXED'; r.threads = O.threads
c = sc.cycles; c.device = 'CPU'; c.samples = O.spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.012; c.adaptive_min_samples = max(8, O.spp // 4)
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'
c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 0; c.volume_bounces = 0
c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 3.0; c.use_light_tree = True; c.motion_blur_position = 'CENTER'
r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '16'; r.image_settings.exr_codec = 'ZIP'
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)

# ------------------------------------------------------------------ materials
LIME = (0.2874, 0.5711, 0.0144)
def mat(name, base, rough, coat=0.0, coat_r=0.05, emit=None, k=0.0, spec=0.5, fade=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = coat_r
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = k
    if fade:
        n = m.node_tree.nodes; l = m.node_tree.links; at = n.new('ShaderNodeAttribute'); at.attribute_name = 'fade'
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        mx.inputs[6].default_value = (*base, 1); l.new(at.outputs['Fac'], mx.inputs[7]); l.new(mx.outputs[2], b.inputs['Base Color'])
    return m
def glow(name, colr, k):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*colr, 1); e.inputs[1].default_value = k; o = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], o.inputs[0]); return m
WHITE = mat('white', (0.80, 0.79, 0.765), 0.38, 0.30, 0.12, fade=True)
BLACK = mat('black', (0.0065, 0.0065, 0.007), 0.26, 0.65, 0.07)
EDGE = mat('edge', (0.022, 0.022, 0.023), 0.35, 0.4, 0.12)
JOINT = mat('joint', (0.006, 0.006, 0.0065), 0.9, 0.0, 0.1, spec=0.05)
WHITEC = mat('whiteC', (0.80, 0.79, 0.765), 0.60, 0.0, 0.1, spec=0.25, fade=True); BLACKC = mat('blackC', (0.0065, 0.0065, 0.007), 0.55, 0.0, 0.1, spec=0.35)   # the flight's channel is satin: no mirrored letters, no hard seam where it meets the set
CANDLE = mat('candle', LIME, 0.30, 1.0, 0.045, emit=LIME, k=0.10)
WORD = glow('word', (0.90, 0.89, 0.86), 1.0); WORDL = glow('wordl', LIME, 1.12); LINE = glow('line', (0.93, 0.92, 0.9), 1.25)

# ------------------------------------------------------------------ meshes with a shutter
class Mesh:
    def __init__(s, name, V, F, mats, midx=None, smooth=False, attr=None):
        me = bpy.data.meshes.new(name); V = np.asarray(V, float).reshape(-1, 3)
        me.from_pydata(V.tolist(), [], F)
        for m in mats: me.materials.append(m)
        if midx is not None: me.polygons.foreach_set('material_index', np.asarray(midx, np.int32))
        me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth))
        if attr is not None: a = me.attributes.new('fade', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(attr, np.float32))
        me.update(); s.me = me; s.ob = bpy.data.objects.new(name, me); col.objects.link(s.ob)
        s.ob.shape_key_add(name='a', from_mix=False); s.k = s.ob.shape_key_add(name='b', from_mix=False)
        kb = me.shape_keys.key_blocks['b']
        for f, v in ((OPEN, 0.0), (CLOSE, 1.0)): kb.value = v; kb.keyframe_insert('value', frame=f)
        for fc in me.shape_keys.animation_data.action.fcurves:
            for p in fc.keyframe_points: p.interpolation = 'LINEAR'
        s.ob.cycles.use_motion_blur = True; s.ob.cycles.use_deform_motion = True; s.ob.cycles.motion_steps = 1
    def set(s, V0, V1):
        a = np.asarray(V0, np.float32).ravel(); b = np.asarray(V1, np.float32).ravel(); kb = s.me.shape_keys.key_blocks
        s.me.vertices.foreach_set('co', a); kb['a'].data.foreach_set('co', a); kb['b'].data.foreach_set('co', b); s.me.update()
    def see(s, camera=None, diffuse=None, glossy=None, shadow=None):
        for k, v in (('visible_camera', camera), ('visible_diffuse', diffuse), ('visible_glossy', glossy), ('visible_shadow', shadow)):
            if v is not None: setattr(s.ob, k, v)

SL = G.Slats(); v0 = SL.verts(0.0)
def slat_mesh(name, sel, one=False, W=WHITE, B=BLACK):                     # one: the same colour on both sides (the channel never flips; where it is twisted hard its back would show through)
    n = int(sel.sum()); F = [[24 * i + a for a in f] for i in range(n) for f in G.BF]
    w_ = SL.white[sel]; PICK = {(0, 1): 0, (1, 1): 1, (0, 0): 1, (1, 0): 0, (2, 1): 2, (2, 0): 2, (10, 1): 0, (11, 1): 3, (10, 0): 3, (11, 0): 0}; M = [(PICK[(m, int(w_[i]))] if not one else 2 if m == 2 else 0 if w_[i] else 1 if m < 2 else 3) for i in range(n) for m in G.BM]
    return Mesh(name, v0[sel], F, [W, B, EDGE, JOINT], M, False, np.repeat(SL.fade[sel], 24))
CH = ~SL.stage; PR = SL.stage
channel = slat_mesh('channel', CH, True, WHITEC, BLACKC); prop = slat_mesh('prop', PR); channel.see(diffuse=False, glossy=False, shadow=False)
CF = G.candle_faces(); cand = {}
for q in (1, 2):
    b, k_, _ = G.candle(q, 3.0); cand[q] = (Mesh(f'body{q}', b, CF, [CANDLE], smooth=True), Mesh(f'wick{q}', k_, CF, [CANDLE], smooth=True))
gb, gw, _ = G.candle(2, 3.0); ghost = (Mesh('gbody', gb, CF, [CANDLE], smooth=True), Mesh('gwick', gw, CF, [CANDLE], smooth=True))
for m in ghost: m.see(camera=False)
words = [(G.Words('q1', 118, 560, 334, 'A', G.L, out=G.S, seed=1), WORD), (G.Words('q2', 142, 560, 506, 'A', G.L + 0.03, out=G.S, seed=2), WORDL),
         (G.Words('a1', 176, 540, 392, 'B', G.T2, seed=3), WORD), (G.Words('a2w', 88, 540, 540, 'B', G.T3, seed=4, mode='flip'), WORDL)]
words = [(W, Mesh(W.key, W.verts(3.0), W.faces, [m])) for W, m in words]
for W, m in words: m.see(diffuse=False, shadow=False, glossy=W.key[0] == 'q')       # the answer throws no mirror image on the wall beside it
BOX = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
def bar(p, q, th):
    d = np.asarray(q) - p; u = d / max(np.linalg.norm(d), 1e-6); up = np.array([0, 0, 1.0]); s = np.cross(u, up)
    return np.array([e + a * th * s + b * th * up for e in (p, q) for a in (-1, 1) for b in (-1, 1)])
lines = [Mesh(f'line{i}', bar(np.zeros(3), np.ones(3), .01), BOX, [LINE]) for i in (0, 1)]
for m in lines: m.see(diffuse=False, shadow=False)

# ------------------------------------------------------------------ light
def area(name, loc, at, sx, sy, e, colr=(1, 1, 1), spread=180):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e; l.color = colr; l.spread = math.radians(spread)
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y'); col.objects.link(o); o.visible_camera = False; return o
key = area('key', (-0.75, -0.9, 2.3), (0.0, 1.55, -0.55), 1.5, 1.1, 118)
top = area('top', (0.1, 1.9, 2.5), (0.0, 1.8, 0.0), 1.2, 1.6, 40)
sL = area('stripL', (-1.25, 0.05, 0.15), (-0.3, 1.25, -0.6), 0.16, 1.9, 16)
sR = area('stripR', (1.35, 0.2, 0.0), (-0.1, 1.25, -0.6), 0.12, 1.9, 11)
head = area('head', (0, 0, 0), (0, 1, 0), 1.1, 1.1, 0)
spot = area('spot', (-1.15, -0.75, 1.25), tuple(G.MID), 0.75, 0.75, 0)
rim = area('rim', (0.9, 2.6, 0.9), tuple(G.MID), 0.35, 1.4, 0, (0.75, 1.0, 0.45)); rim.visible_glossy = False
# the product light of the last frames: a tall softbox beside the lens of camera B, a narrow one on the other side
_pb, _y, _p, _r, _f, _c = G.camera(G.TB); _rt, _up, _fw = G.cam_axes(_y, _p, 0)
boxL = area('boxL', tuple(G.MID - _fw * 1.25 - _rt * 1.05 + _up * 0.55), tuple(G.MID), 0.42, 1.5, 0); boxR = area('boxR', tuple(G.MID - _fw * 0.55 + _rt * 1.25 + _up * 0.25), tuple(G.MID), 0.16, 1.5, 0)

boxL.visible_glossy = False
# one very wide card far behind camera B, seen only in reflections: bright above, fading down — the same sheen on both candles
_c0 = G.MID - np.array([_fw[0], _fw[1], 0]) / np.hypot(_fw[0], _fw[1]) * 3.2; CARD = bpy.data.materials.new('card'); CARD.use_nodes = True; _n = CARD.node_tree.nodes; _l = CARD.node_tree.links; _n.clear()
_g = _n.new('ShaderNodeNewGeometry'); _s = _n.new('ShaderNodeSeparateXYZ'); _m = _n.new('ShaderNodeMapRange'); _m.interpolation_type = 'SMOOTHERSTEP'; _e = _n.new('ShaderNodeEmission'); _o = _n.new('ShaderNodeOutputMaterial'); _x = _n.new('ShaderNodeMath'); _x.operation = 'MULTIPLY'
_l.new(_g.outputs['Position'], _s.inputs[0]); _l.new(_s.outputs['Z'], _m.inputs['Value']); _m.inputs['From Min'].default_value = _c0[2] - 0.50; _m.inputs['From Max'].default_value = _c0[2] + 0.30; _l.new(_m.outputs[0], _x.inputs[0]); _l.new(_x.outputs[0], _e.inputs[1]); _l.new(_e.outputs[0], _o.inputs[0])
_q = [_c0 + _rt * a * 4.0 + np.array([0, 0, b]) for a, b in ((-1, -0.52), (1, -0.52), (1, 0.75), (-1, 0.75))]
_me = bpy.data.meshes.new('card'); _me.from_pydata([tuple(v) for v in _q], [], [[0, 1, 2, 3]]); _me.materials.append(CARD); card = bpy.data.objects.new('card', _me); col.objects.link(card)
card.visible_camera = False; card.visible_diffuse = False; card.visible_shadow = False
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); col.objects.link(cam); sc.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36; cam.data.clip_start = 0.02; cam.data.clip_end = 200; cam.rotation_mode = 'QUATERNION'
def cam_key(t, f):
    p, yaw, pit, roll, fo, (cx, cy) = G.camera(t); rr, u, fw = G.cam_axes(yaw, pit, roll)
    M = Matrix((rr, u, -fw)).transposed(); q = M.to_quaternion()
    if f != OPEN and cam_key.q.dot(q) < 0: q.negate()
    cam_key.q = q
    cam.location = p; cam.rotation_quaternion = q; cam.data.lens = fo / 1920 * 36; cam.data.shift_x = (540 - cx) / 1920; cam.data.shift_y = (cy - 960) / 1920
    for d, ps in ((cam, ('location', 'rotation_quaternion')), (cam.data, ('lens', 'shift_x', 'shift_y'))):
        for x in ps: d.keyframe_insert(x, frame=f)

def pose(t):
    dt = O.shutter / O.fps / 2; a, b = t - dt, t + dt
    for d in (cam, cam.data): d.animation_data_clear()
    cam_key(a, OPEN); cam_key(b, CLOSE)
    for d in (cam, cam.data):
        for fc in d.animation_data.action.fcurves:
            for p in fc.keyframe_points: p.interpolation = 'LINEAR'
    V0, V1 = SL.verts(a), SL.verts(b)
    channel.ob.hide_render = t > G.L + 0.02
    if not channel.ob.hide_render: channel.set(V0[CH], V1[CH])
    prop.set(V0[PR], V1[PR])
    mid = G.S + 0.30
    for q in (1, 2):
        A_, B_ = G.candle(q, a), G.candle(q, b)
        for i in (0, 1): cand[q][i].set(A_[i], B_[i]); cand[q][i].ob.hide_render = B_[2] <= 0
        on = q == 1 or t > mid
        for m in cand[q]: m.see(diffuse=on, glossy=on, shadow=on)
        if q == 2:                                       # its double at the far end: only its shadow and its reflection
            z = G.squeeze(G.ray(640, 1030)[None] * G.YSEEN)[0][1] / G.DN
            for i in (0, 1): ghost[i].set(A_[i] * z, B_[i] * z); ghost[i].ob.hide_render = B_[2] <= 0 or t > mid
    for W, m in words:
        on = (W.eye == 'A' and t < G.S + 0.75) or (W.eye == 'B' and t > (W.at - 0.10 if W.mode == 'flip' else G.D))
        m.ob.hide_render = not on
        if on: m.set(W.verts(a), W.verts(b))
    # the two lines: they shoot out from the pair
    
    for i, z in enumerate((0.0, G.CH)):
        t0 = G.LN - 0.03 + 0.06 * i; on = t > t0; lines[i].ob.hide_render = not on
        if on:
            def L_(x):
                k = float(G.e_outexpo(G.prog(x, t0, t0 + 0.5))); f0, f1, w_ = G.pair(x); c0 = (f0 + f1) / 2 + np.array([0, 0, z + 0.0018]); half = 0.36 * k + 0.002
                return bar(c0 - w_ * half, c0 + w_ * half, 0.0018)
            lines[i].set(L_(a), L_(b))
    # light: the flight carries its own; then the set's; after the drop only the pair stays lit
    fly = float(1 - G.smooth5(G.prog(t, G.L - 0.45, G.L + 0.02))); pr = float(G.smooth5(G.prog(t, G.S + 0.2, G.D + 0.25)))
    c0 = G.camera(t); head.location = Vector(c0[0]) + Vector((0, 0.15, 0)); head.rotation_quaternion = (Vector((0, 1, 0))).to_track_quat('-Z', 'Y'); head.data.energy = 60 * fly
    up = float(G.smooth5(G.prog(t, G.L - 0.55, G.L)))
    key.data.energy = 118 * (0.25 + 0.75 * up) * (1 - 0.68 * pr); top.data.energy = 40 * up * (1 - 0.75 * pr); sL.data.energy = 16 * (1 - pr); sR.data.energy = 11 * (1 - pr); spot.data.energy = 23 * pr; rim.data.energy = 22 * pr; boxL.data.energy = 10 * pr; boxR.data.energy = 6 * pr; _x.inputs[1].default_value = 1.05 * pr
    off = float(G.smooth5(G.prog(t, G.END - 0.015, G.END + 0.13)))
    for o_ in (key, top, spot, rim, boxL, boxR): o_.data.energy *= 1 - 0.965 * off
    _x.inputs[1].default_value *= 1 - 0.97 * off
    # the hits light the thing they belong to
    hit = lambda x, h: (0.5 ** ((t - x) / h)) if t >= x else 0.0
    CANDLE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.08 + 0.26 * max(hit(G.C1, .10), hit(G.C2, .10)) + 0.26 * hit(G.D, .12) + 0.24 * pr * (1 - off) + 0.90 * off + 0.15 * hit(G.END, .10)
    for m, h in ((WORD, max(hit(G.L, .10), hit(G.T2, .12))), (WORDL, max(hit(G.L, .10), hit(G.T3, .12)))): m.node_tree.nodes['Emission'].inputs[1].default_value = (1.0 if m is WORD else 1.12) * (1 + 0.9 * h)
    LINE.node_tree.nodes['Emission'].inputs[1].default_value = 1.25 * (1 + 1.6 * hit(G.LN, .12))
    # focus: everything sharp for the picture; then a shallow lens on the pair
    d_ = cam.data.dof; kd = float(G.smooth5(G.prog(t, G.S + 0.25, G.TB))); d_.use_dof = kd > 0.01; d_.aperture_fstop = 2.0 ** G.lerp(5.0, 0.6, kd)
    p_, y_, pi_, ro_, *_ = G.camera(t); d_.focus_distance = max(0.3, float((np.array(G.MID) - p_) @ G.cam_axes(y_, pi_, ro_)[2]) - 0.02)
    sc.frame_set(FR)

def go(t, path):
    s = time.time(); pose(t); r.filepath = path + '.exr'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path + '.exr'); n = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(n); h, w_ = im.size[1], im.size[0]
    bpy.data.images.remove(im); a = n.reshape(h, w_, 4)[::-1, :, :3].copy()
    if not O.raw: os.remove(path + '.exr')
    post.save(post.grade(a, t, G), path + '.png'); print(f'FRAME {path} t={t:.3f} {time.time() - s:.1f}s', flush=True)
mi, mn = (int(x) for x in O.mod.split('/'))              # frames are dealt out like cards, so every machine gets the same mix
if O.times:
    for x in O.times.split(',')[mi::mn]: go(float(x), os.path.join(O.out, f't{float(x):06.3f}'))
else:
    n0, n1 = round(O.a * O.fps), round(O.to * O.fps)
    for n in range(n0 + mi, n1, mn): go(n / O.fps, os.path.join(O.out, f'{n:05d}'))
