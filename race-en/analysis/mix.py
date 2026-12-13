# The sound of «سباق 2026»: the music bed (plan.py → audio/bed.wav) + UI sound design keyed to the plate's events (no voice).
# Effects: Mixkit free SFX (mixkit.co licence) + the kit's library. 'onset' = first transient at t, 'peak' = loudest point at t,
# 'raw' = from `off` s into the file. Writes audio/mix.wav (48 kHz stereo, −14 LUFS).  python3 analysis/mix.py [trial end s]
import json, subprocess, sys, os, math
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
EV = json.load(open(f'{ROOT}/data/race-plan.json')); P = EV['P']; D = EV['duration']
RACE = json.load(open(f'{ROOT}/data/race.json')); N = RACE['days']
B = lambda k: k * P
T6, TR, TE = B(8), B(14), B(42)
# the scene's race clock (race.ts day()), inverted numerically
def day(t):
    k = min(1, max(0, (t - (TR + 0.35)) / ((TE - 0.25) - (TR + 0.35))))
    return (k + (-(math.cos(math.pi * k) - 1) / 2 - k) * 0.55) * N
def t_of_day(d):
    a, b = TR, TE
    for _ in range(40):
        m = (a + b) / 2
        if day(m) < d: a = m
        else: b = m
    return (a + b) / 2
def load(name):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f'{ROOT}/audio/sfx/{name}.mp3', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
CACHE = {}
def S(name):
    if name not in CACHE:   # every effect normalised to the same active level (its loudest 100 ms at −12 dBFS RMS)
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
    m = np.abs(x).max(1); return int(np.argmax(m > m.max() * 0.25))
def peak(x):
    m = np.abs(x).max(1); w = int(0.02 * SR); return int(np.argmax(np.convolve(m, np.ones(w) / w, 'same')))
OUT = np.zeros((int((D + 1) * SR), 2), np.float32)
def put(t, name, db, mode='onset', off=0.0, dur=None, fi=0.0, fo=0.05, pan=0.0):
    x = S(name)
    if mode == 'raw': x = x[int(off * SR):]; at = int(t * SR)
    else: at = int(t * SR) - (onset(x) if mode == 'onset' else peak(x))
    if dur is not None: x = x[:int(dur * SR)]
    x = env(x.copy(), fi, fo) * (10 ** (db / 20))
    if pan: x[:, 0] *= min(1, 1 - pan); x[:, 1] *= min(1, 1 + pan)
    if at < 0: x = x[-at:]; at = 0
    e = min(len(OUT), at + len(x)); OUT[at:e] += x[:e - at]
# ------------------------------------------------------------------ CUES (film seconds)
# b0  two light curves draw in from the left and meet in one point
put(0.05, 'scan_sweep_1', -22, 'raw', dur=0.95, fi=0.25, fo=0.3, pan=-0.2)
put(0.92, 'glass_hit', -16, 'onset', fo=0.6)                     # the point + its ripple
put(0.95, 'whoosh_soft_1', -21, 'peak')                          # the point opens into the pill
put(1.38, 'ui_dry_pop', -17, 'onset')                            # «$100»
# b8  the pill pulses and lets the six go
put(T6 - 0.22, 'reverse_suck_1', -24, 'peak')
put(T6, 'ui_select', -15, 'onset')
GRID_PAN = [0.3, -0.3, 0.3, -0.3, 0.3, -0.3]
for i in range(6):
    put(T6 + 0.18 + i * 0.5 * P + 0.25, 'ui_bubble', -21 + (i % 2), 'onset', pan=GRID_PAN[i])
# b14  the six dock on the leaderboard, the race opens
put(TR - 0.45, 'whoosh_cine_fast', -19, 'peak')
put(TR + 0.05, 'ui_tick_1', -17, 'onset')
# each new month: a soft tick (the month pill rolls)
MDAY = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
for m in range(1, 12):
    tm = t_of_day(MDAY[m]); brk = 13.0 < tm < 20.2           # the music's break (src 16–23): the ticks carry the pulse
    put(tm, 'ui_tick_1', (-21 if brk else -27) + (2 if m in (3, 11) else 0), 'onset', fo=0.03)
# the three moments called out
for d0, pan in ((27, -0.1), (118, 0.0), (338, 0.15)):
    put(t_of_day(d0), 'ui_blip_1', -18, 'onset', pan=pan)
# a change of leader: a glassy tap (computed from the data, the same 3-day mean the scene ranks on)
v = {a['id']: a['v'] for a in RACE['assets']}
def lead(u):
    i = int(u); f = u - i
    val = lambda a, x: v[a][max(0, min(N, int(x)))] * (1 - (x - int(x))) + v[a][max(0, min(N, int(x) + 1))] * (x - int(x))
    return max(v, key=lambda a: sum(val(a, u - k) for k in range(3)))
prev, lastT = None, -9
for k in range(0, 1200):
    t = TR + 0.4 + k * (TE - TR - 0.4) / 1200
    L = lead(day(t))
    if prev and L != prev and t - lastT > 0.45:
        put(t, 'glass_hit', -24, 'onset', fo=0.4); lastT = t
    prev = L
# the run-in to the reveal: a riser under the music's own break, the suck, THE DROP on b42
put(TE - 7.0, 'riser_drama', -3, 'raw', off=18.9, dur=7.0, fi=1.6, fo=0.04)   # a long rise under the music's break, cut on the drop
put(TE, 'riser_short', -17, 'peak')
put(TE - 0.22, 'reverse_suck_1', -18, 'peak')
put(TE, 'deep_impact', -5, 'peak')
# ------------------------------------------------------------------ the reveal (b42 → b62; only when the film runs past the drop)
TT, TP, TL = B(48), B(54), B(58)
if D > TE + 2:
    put(TE + 0.25, 'whoosh_soft_1', -15, 'peak')                     # the winner pill flies out and opens into the card
    put(TE + 0.95, 'glass_hit', -15, 'onset', fo=0.5)
    for i in range(1, 15):                                         # the count $100 → $132.94: ticks slowing with the ease
        put(TE + 1.0 + 1.2 * (1 - (1 - i / 15) ** (1 / 3)), 'ui_tick_1', -25, 'onset', fo=0.03)
    put(TE + 2.1, 'confirm_chime_1', -15, 'onset')                 # «+32.9%»
    put(TT - 0.1, 'whoosh_cine_fast', -19, 'peak')                 # the card settles as row 1
    for i in range(1, 6):
        put(TT + 0.28 + i * 0.09 + 0.25, 'ui_bubble', -22 + (i % 2), 'onset', pan=0.12)
    put(TP, 'whoosh_soft_1', -15, 'peak')                          # the phone draws itself round the table
    put(TP + 0.05, 'scan_sweep_1', -24, 'raw', dur=0.9, fi=0.1, fo=0.3)
    put(TP + 0.75, 'ui_select', -19, 'onset')                      # the app rows land
    put(TL + 0.2, 'deep_impact', -11, 'peak')                      # the lockup (on the music's lift)
    put(TL + 0.2, 'glass_hit', -17, 'onset', fo=0.8)
# ------------------------------------------------------------------ the mix
bed = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f'{ROOT}/audio/bed.wav', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']), np.float32).reshape(-1, 2)
M = OUT.copy(); M[:len(bed)] += bed[:len(M)]
M = M[:int(D * SR)]
if len(sys.argv) > 1:
    e = int(float(sys.argv[1]) * SR); f = int(0.45 * SR)
    M[e - f:e] *= np.linspace(1, 0, f)[:, None] ** 2; M = M[:e]
tmp = f'{ROOT}/audio/mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', tmp], input=M.astype(np.float32).tobytes(), check=True)
lim = f'{ROOT}/audio/mix_lim.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'alimiter=limit=0.45:attack=3:release=80:level=false', lim], check=True); os.replace(lim, tmp)
st = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(st[st.rindex('{'):st.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
print('mix ok', D, 's; input I', j['input_i'])
