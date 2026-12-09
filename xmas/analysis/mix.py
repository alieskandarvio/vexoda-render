# The sound of «شموع الميلاد» (trial): the music bed (plan.py → audio/bed.wav) + effects keyed to the plate's beats.
# Effects: Mixkit free SFX (mixkit.co licence) + the kit's library. Placement: 'onset' = first transient at t, 'peak' = loudest point
# at t (whooshes, impacts), 'raw' = from `off` s into the file. Writes audio/mix.wav (48 kHz stereo, −14 LUFS).
import json, subprocess, sys, os
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
EV = json.load(open(f'{ROOT}/data/xmas.json')); P = EV['P']; D = EV['duration']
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
# ------------------------------------------------------------------ CUES (film seconds; B(k) = beat k)
TD = B(16)
# b0  the match strikes as the flame comes out of the black
put(0.10, 'match_light', -4, 'onset', dur=1.9, fo=0.9)
# b4–12  the hands: sleigh bells under the build, very low
put(B(4), 'sleigh_bells', -17, 'raw', off=0.05, dur=3.9, fi=0.15, fo=1.0)
# b12  the burning taper touches the wick (src 3.0 of the hero = film B(12) + 0.55)
put(B(12) + 0.55, 'fire_woosh_soft', -15, 'peak', fi=0.3, fo=0.6)
# b16  THE DROP: the room falls away — the suck, the hit, a bell under it
put(TD, 'riser_1', -15, 'peak')
put(TD, 'deep_impact', -3, 'peak')
put(TD, 'xmas_bell_hit', -11, 'onset', fo=1.5)
# the flames climb the wicks
put(TD + 1.05, 'whoosh_soft_1', -13, 'peak')
# the pull back to December
put(TD + 2.3, 'whoosh_soft_1', -11, 'peak')
put(TD + 2.25, 'whoosh_cine_fast', -18, 'peak')
# 25 December marked
put(TD + 3.25, 'ui_tick_1', -12, 'onset')
put(TD + 3.25, 'bell_chime', -17, 'onset')
# b24  the dive into 25 December
T4, T5, T6 = B(24), B(36), B(48)
put(T4 + P, 'whoosh_cine_fast', -15, 'peak')
put(T4 + 0.9 * P, 'whoosh_soft_1', -14, 'peak')
# b26–30  the 24 hours land, one every 0.082 s: a soft tick every second hour, the last one a touch louder
for hr in range(0, 24, 2):
    put(T4 + 2 * P + hr * (4 * P / 24), 'ui_tick_1', -24 + (4 if hr == 22 else 0), 'onset', fo=0.03)
# b30  the close lands
put(T4 + 6 * P, 'bell_chime', -18, 'onset')
# b36  the phone in two hands
put(T5, 'whoosh_soft_1', -13, 'peak')
# the sleigh crosses the Home screen (app 3.4 s after launch = film T5 + 1.4) — its bells, low, panned with it
put(T5 + 1.3, 'sleigh_bells', -19, 'raw', off=0.05, dur=4.4, fi=0.35, fo=1.4, pan=0.25)
# b48  the opening's candle, out of the black
put(T6, 'xmas_bell_hit', -12, 'onset', fo=1.8)
put(T6 - 0.25, 'reverse_suck_1', -20, 'peak')
# b52  the logo
put(B(52), 'bell_chime', -16, 'onset')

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
