# The sound of «تداول.»: the music bed (bed.py → audio/bed.wav, Mixkit 318) + effects keyed to the plate's events (trade.ts).
# Effects: Mixkit free SFX (mixkit.co licence) + the kit's library. Placement: 'onset' = first transient at t, 'peak' = loudest point
# at t (whooshes, impacts), 'raw' = from `off` s into the file. Writes audio/mix.wav (48 kHz stereo, −14 LUFS).
import json, subprocess, sys, os
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
MU = json.load(open(f'{ROOT}/data/music.json')); P = MU['P']; D = MU['D']
B = lambda k: k * P
def load(name):
    p = f'{ROOT}/audio/sfx/{name}.mp3'
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
CACHE = {}
def S(name):
    # every effect normalised to the same active level (its loudest 100 ms at −12 dBFS RMS): the free files come at
    # wildly different levels (the sand at −43, a whoosh at −1), so the cue gains below are relative to that level
    if name not in CACHE:
        x = load(name); m = x.mean(1); w = int(0.1 * SR)
        act = max(np.sqrt((m[i:i + w] ** 2).mean()) for i in range(0, max(1, len(m) - w), w // 2))
        CACHE[name] = x * (10 ** (-12 / 20) / max(act, 1e-6))
    return CACHE[name]
def env(x, a=0.0, b=0.0):
    n = len(x)
    if a > 0: k = min(n, int(a * SR)); x[:k] *= np.linspace(0, 1, k)[:, None]
    if b > 0: k = min(n, int(b * SR)); x[n - k:] *= np.linspace(1, 0, k)[:, None]
    return x
def onset(x):
    m = np.abs(x).max(1); thr = m.max() * 0.25
    return int(np.argmax(m > thr))
def peak(x):
    m = np.abs(x).max(1); w = int(0.02 * SR)
    sm = np.convolve(m, np.ones(w) / w, 'same'); return int(np.argmax(sm))
OUT = np.zeros((int((D + 1) * SR), 2), np.float32)
def put(t, name, db, mode='onset', off=0.0, dur=None, fi=0.0, fo=0.05, pan=0.0):
    x = S(name)
    if mode == 'raw':
        x = x[int(off * SR):]; at = int(t * SR)
    else:
        at = int(t * SR) - (onset(x) if mode == 'onset' else peak(x))
    if dur is not None: x = x[:int(dur * SR)]
    x = env(x.copy(), fi, fo) * (10 ** (db / 20))
    if pan: x[:, 0] *= min(1, 1 - pan); x[:, 1] *= min(1, 1 + pan)
    if at < 0: x = x[-at:]; at = 0
    e = min(len(OUT), at + len(x)); OUT[at:e] += x[:e - at]
# ------------------------------------------------------------------ CUES (film seconds; B(k) = beat k) — mirror trade.ts
import math
def h01(n):
    x = math.sin(n * 127.1 + 311.7) * 43758.5453; return x - math.floor(x)
# 0 – B4  the whip in, the hands typing (a real laptop keyboard), gone with the light sweep
put(0.22, 'whoosh_fast_tr', -7, 'peak')
put(0.05, 'kb_typing_laptop', -5, 'raw', off=2.0, dur=B(4) + 0.25, fi=0.12, fo=0.3)
put(B(4) + 0.22, 'air_woosh', -6, 'peak')
put(B(4) + 0.22, 'whoosh_soft_1', -12, 'peak')
# B5 – B8  the keys lift off, row by row (one click per cap, panned by its row), a draught of air as they fly past
KD = json.load(open(f'{ROOT}/data/keys.json'))['keys']
cols = [1288, 1418, 1548, 1678, 1808, 1940]
for i, (x0, y0, x1, y1) in enumerate(KD):
    col = min(range(6), key=lambda j: abs(cols[j] - x0))
    v = ((y0 + y1) / 2 - 1061) / (2987 - 1061)
    d = col * 0.19 + v * 0.34 + h01(i * 3.7) * 0.05
    t0 = B(5) + d * 1.3
    put(t0 + 0.01, 'key_single' if i % 3 else 'key_hard', -13 - 4 * h01(i * 9.1), 'onset', pan=(col / 5 - 0.5) * 0.7)
for k in (5.2, 6.4, 7.4):
    put(B(k) + 0.45, 'whoosh_soft_1', -13, 'peak')
put(B(7.6), 'wind_swoosh', -15, 'raw', off=0.0, dur=1.6, fi=0.4, fo=0.6)          # the slab forms
# B9 – B11.5  «تـــداول» types itself; the full stop lands
TYPE = [9, 9.25, 9.5, 10, 10.25, 10.75, 11]
for j, k in enumerate(TYPE): put(B(k), 'key_hard' if j in (0, 3, 6) else 'key_single', -5 - 2 * (j % 2), 'onset')
put(B(11.5), 'key_hard', -2, 'onset'); put(B(11.5), 'impact_small_1', -13, 'onset')
# B12 – B13  the dive into the full stop; B13 the X-ray flash
put(B(13), 'reverse_suck_1', -5, 'peak')
put(B(13), 'whoosh_deep_impact', -4, 'peak')
put(B(13), 'impact_small_1', -9, 'onset')
put(B(13) + 0.08, 'ui_click_tone', -12, 'onset')
# B13 – B16  the eye opens; the push into the pupil
put(B(13.5), 'air_woosh', -15, 'peak')
put(B(16), 'reverse_impact', -7, 'peak')
# B16  THE DROP: the cards burst out of his laptop and lock into the ring
put(B(16), 'trailer_impact', -1, 'onset')
put(B(16) + 0.05, 'whoosh_cine_fast', -6, 'peak')
for i in range(7): put(B(16) + 0.8 + i * 0.06, 'ui_select', -14, 'onset', pan=(i / 6 - 0.5) * 0.8)
# the ring: a soft pass each time a card sweeps across the front
w0 = 2 * math.pi / 7.2
def phase(t):
    tt = min(t, B(33.5)); Dd = B(33.5) - B(32); u = min(1, max(0, (tt - B(32)) / Dd))
    return w0 * (tt - B(16)) + w0 * 5 * (Dd / 3) * u ** 3
N = 7; t = B(17.5); prev = None
while t < B(33.4):
    for i in range(N):
        th = (phase(t) + i * 2 * math.pi / N + 0.35) % (2 * math.pi)
        thp = (phase(t - 0.01) + i * 2 * math.pi / N + 0.35) % (2 * math.pi)
        if thp > 5.5 and th < 0.8:
            put(t, 'whoosh_soft_1', -16 if t < B(32) else -10, 'peak', pan=0.25 * (1 if i % 2 else -1))
    t += 0.01
# B24 the ring tilts · B28 the cards flip
put(B(24), 'wind_cine_swoosh', -10, 'peak')
put(B(28) + 0.3, 'whoosh_fast_tr', -12, 'peak')
for i in range(7): put(B(28) + i * 0.05 + 0.28, 'ui_click_tone', -17, 'onset', pan=(i / 6 - 0.5) * 0.6)
# B32 – B33.5 the break: the ring spins up into the stop (the music's own riser carries it)
put(B(33.5) - 0.02, 'whoosh_cine_fast', -6, 'peak')
# B34 THE HIT: the V fills lime
put(B(34), 'logo_impact', -2, 'onset')
put(B(34), 'big_impact', -10, 'onset')
put(B(35), 'whoosh_soft_1', -15, 'peak')                                           # the lockup slides together
# B33.5 silence: every effect tail and every pre-roll of the hits is cut (20 ms ramp) so the music's digital silence stays
# silent until the hit — then only the white V's tiny tick
g0, g1 = int((B(33.5) + 0.01) * SR), int(B(34) * SR) - 24
r = int(0.02 * SR); OUT[g0:g0 + r] *= np.linspace(1, 0, r)[:, None]; OUT[g0 + r:g1] = 0
put(B(33.5) + 0.06, 'ui_click_tone', -24, 'onset', dur=0.12, fo=0.04)

# ------------------------------------------------------------------ the mix
bed = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f'{ROOT}/audio/bed.wav', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']), np.float32).reshape(-1, 2)
M = OUT.copy(); M[:len(bed)] += bed[:len(M)]
M = M[:int(D * SR)]
# a trial cut: `python analysis/mix.py <end s>` fades the last 0.45 s to silence (the picture fades with it)
if len(sys.argv) > 1:
    e = int(float(sys.argv[1]) * SR); f = int(0.45 * SR)
    M[e - f:e] *= np.linspace(1, 0, f)[:, None] ** 2; M = M[:e]
tmp = f'{ROOT}/audio/mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', tmp], input=M.astype(np.float32).tobytes(), check=True)
lim = f'{ROOT}/audio/mix_lim.wav'   # a soft limiter first, so the hits don't hold the whole mix below −14
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'alimiter=limit=0.45:attack=3:release=80:level=false', lim], check=True); os.replace(lim, tmp)
st = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(st[st.rindex('{'):st.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
print('mix ok', D, 's; input I', j['input_i'])
