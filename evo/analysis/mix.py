# The sound of «من المقايضة… إلى شاشتك»: the music bed (plan.py → audio/bed.wav) + effects keyed to the plate's beats.
# Effects: Mixkit free SFX (mixkit.co licence) + the kit's library. Placement: 'onset' = first transient at t, 'peak' = loudest point
# at t (whooshes, impacts), 'raw' = from `off` s into the file. Writes audio/mix.wav (48 kHz stereo, −14 LUFS).
import json, subprocess, sys, os
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
EV = json.load(open(f'{ROOT}/data/evo.json')); P = EV['P']; D = EV['duration']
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
# e0 · e0b  the grain, the split
put(0.0, 'sand_desert', -3, 'raw', off=0.4, dur=3.9, fi=0.25, fo=0.8)
put(0.0, 'desert_amb', -8, 'raw', off=5.0, dur=10.6, fi=0.4, fo=0.6)
put(B(4), 'reverse_impact', -4, 'peak')                                    # the frame sucks in, then splits
put(B(4), 'air_woosh', -4, 'peak')
# e1  the match cut into the tablet
put(B(8), 'whoosh_deep_impact', -2, 'peak')
# e2 · e2b  the coins
put(B(12), 'wind_cine_swoosh', -6, 'peak')
put(B(12) + 0.25, 'coins_clink', -3, 'onset')
put(B(15), 'coins_sound', -3, 'onset')
put(B(16.5), 'coins_handling', -5, 'onset')
put(B(18), 'whoosh_cine_fast', -3, 'peak')
put(B(18), 'impact_small_1', -8, 'onset')
# e3  map → desert
put(B(19.8), 'wind_swoosh', -7, 'peak')
# e4  the money changers
put(B(22), 'coins_handling', -4, 'onset')
put(B(22) + 0.1, 'page_turn', -6, 'onset')
# e5  Amsterdam
put(B(25), 'whoosh_fast_tr', -3, 'peak')
put(B(25), 'ship_sea', -8, 'raw', off=3.0, dur=1.1, fi=0.05, fo=0.4)
put(B(26), 'crowd_talk', -9, 'raw', off=10.0, dur=0.85, fi=0.05, fo=0.3)
put(B(27.5), 'writing_scribble', -3, 'onset')
# e6  Osaka
put(B(29), 'wood_hit', -2, 'onset')
put(B(29), 'whoosh_soft_1', -8, 'peak')
put(B(30.5), 'sand_desert', -4, 'raw', off=1.0, dur=1.25, fi=0.1, fo=0.25)
# e6b  THE DROP
put(B(32), 'trailer_impact', 0, 'onset')
put(B(32) - 0.05, 'falling_pieces_1', -4, 'onset')
for j in range(12): put(B(32) + 0.3 + j * 0.05, 'ui_tick_1', -12, 'onset', pan=(j / 11 - 0.5) * 0.6)
# e7  1867: the ticker — a hit, then the tape's chatter
put(B(36), 'impact_small_1', -7, 'onset')
put(B(36), 'whoosh_soft_1', -10, 'peak')
for j in range(22): put(B(36) + 0.12 + j * 0.083, 'ui_tick_1', -15 - 4 * (j % 2), 'onset', pan=0.25)
# e8  the pit: shouting floor
put(B(40), 'whoosh_fast_tr', -5, 'peak')
put(B(40), 'crowd_talk', -4, 'raw', off=22.0, dur=1.85, fi=0.04, fo=0.35)
put(B(42), 'impact_small_1', -9, 'onset')
# e9  1971: electronic — a suck into the board, data ticks
put(B(44), 'reverse_suck_1', -6, 'peak')
for j in range(8): put(B(44.5) + j * P / 2, 'ui_tick_1', -12, 'onset', pan=(j % 2 - 0.5) * 0.5)
# e10  the 90s CRT: the quotes appear, then the dive into the glass
put(B(48), 'air_woosh', -6, 'peak')
for j in range(6): put(B(48.3) + 0.1 + j * 0.19, 'ui_tick_1', -13, 'onset')
put(B(52), 'whoosh_cine_fast', -4, 'peak')
# e11  the eye → through the pupil → the phone
put(B(55), 'reverse_suck_1', -4, 'peak')
put(B(55), 'impact_small_1', -6, 'onset')
put(B(55) + 0.1, 'whoosh_soft_1', -9, 'onset')
# e12  the rewind: eight flash frames, a reverse swell into beat 64
for j in range(8): put(B(60) + j * P / 2, 'ui_tick_1', -7, 'onset', pan=(j % 2 - 0.5) * 0.4); put(B(60) + j * P / 2, 'impact_small_1', -17, 'onset')
put(B(64), 'reverse_impact', -6, 'peak')
# e13  Adam's hand → the finger → THE TOUCH (beat 68)
put(B(64), 'wind_swoosh', -10, 'peak')
put(B(66), 'air_woosh', -10, 'peak')
put(B(68), 'logo_impact', -2, 'onset')
put(B(68), 'big_impact', -9, 'onset')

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
