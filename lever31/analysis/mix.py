# The sound of «الرافعة»: the music bed (plan.py → audio/bed.wav) + metal and UI sound design keyed to the plate's events (no voice).
# Effects: Mixkit free SFX (mixkit.co licence) + the kit's library. 'onset' = first transient at t, 'peak' = loudest point at t,
# 'raw' = from `off` s into the file. Writes audio/mix.wav (48 kHz stereo, −14 LUFS).  python3 analysis/mix.py [trial end s]
import json, subprocess, sys, os, math
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
EV = json.load(open(f'{ROOT}/data/lever-plan.json')); D = EV['duration']; HT = EV['hits']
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
# ------------------------------------------------------------------ CUES (film seconds) — Mixkit free SFX (mk<id>) + the kit's library
T1, T2 = HT[1], HT[2]
# the blueprint: a scan under the grid, a soft plotter tick as each part starts to draw
put(0.12, 'scan_sweep_1', -24, 'raw', dur=1.2, fi=0.3, fo=0.4, pan=-0.15)
for t, pan in ((0.581, -0.3), (0.866, -0.2), (1.154, -0.1), (1.367, 0.0), (1.468, 0.05), (1.567, 0.1), (1.633, 0.15), (1.699, 0.2), (2.009, 0.25), (2.122, 0.3), (2.245, 0.35)):
    put(t, 'ui_tick_1', -27, 'onset', fo=0.03, pan=pan)
put(1.22, 'whoosh_soft_1', -23, 'peak')                              # «الرافعة…»
# the scan plane: the parts turn solid
put(2.62, 'scan_sweep_1', -22, 'raw', dur=1.3, fi=0.2, fo=0.5, pan=0.1)
# the base locks (on the music's hit)
put(T1 - 0.5, 'whoosh_cine_fast', -24, 'peak')
put(T1, 'mk2958', -11, 'peak')
put(T1, 'mk1306', -19, 'onset')
put(T1 + 0.3, 'ui_dry_pop', -22, 'onset', pan=-0.3)                 # «رأس المال»
# the arm's sections slide in, the load rises onto the hook
put(4.6, 'mk2669', -22, 'raw', dur=1.5, fi=0.15, fo=0.4, pan=0.2)
put(5.52, 'mk200', -17, 'peak', pan=0.3)
put(5.5, 'ui_dry_pop', -22, 'onset', pan=0.35)                       # «حجم الصفقة»
# the arm lands and locks (the music's second hit, the cymbal)
put(T2 - 0.6, 'whoosh_cine_fast', -21, 'peak')
put(T2, 'mk2589', -10, 'peak')
put(T2, 'mk2958', -15, 'peak')
put(T2, 'deep_impact', -15, 'peak')
put(T2 + 0.3, 'ui_dry_pop', -21, 'onset')                            # «الرافعة»
if D > 8.7:
    TT = EV['T']; C, R0, R1, HB = TT['C'], TT['R0'], TT['R1'], TT['HB']
    H4, H5, H6, H7 = HT[4], HT[5], HT[6], HT[7]
    T_IMP = 19.53                                                    # the falling load lands (the scene's tImp)
    # the stress map sweeps up the arm; 1:10; the gauge
    put(H4, 'scan_sweep_1', -20, 'raw', dur=0.9, fi=0.05, fo=0.4, pan=0.15)
    put(H4 + 0.05, 'ui_dry_pop', -21, 'onset')
    put(H4 + 0.25, 'ui_blip_1', -25, 'onset', pan=-0.2)
    # +4 m: 1:50 (the music's hit), +4 m: 1:200
    put(9.85, 'mk2669', -20, 'raw', dur=0.8, fi=0.1, fo=0.25, pan=0.25)
    put(H5, 'mk2958', -12, 'peak'); put(H5, 'mk1306', -19, 'onset'); put(H5 + 0.02, 'ui_select', -24, 'onset')
    put(11.3, 'mk2908', -19, 'raw', dur=0.85, fi=0.1, fo=0.25, pan=0.3)
    put(H6, 'mk2589', -10, 'peak'); put(H6, 'deep_impact', -17, 'peak'); put(H6 + 0.02, 'ui_select', -23, 'onset')
    # the 0.5 % move: the load jolts; the strain builds; the arm groans
    put(H7, 'mk788', -13, 'peak'); put(H7 + 0.05, 'whoosh_soft_1', -25, 'peak')
    put(15.55, 'riser_drama', -21, 'raw', dur=C - 15.55 - 0.02, fi=0.8, fo=0.05)
    put(16.35, 'mk2908', -27, 'raw', dur=0.9, fi=0.3, fo=0.3, pan=-0.2)
    # THE CRACK (the drop), the slow fall, the landing
    put(C, 'mk820', -5, 'onset'); put(C + 0.012, 'mk2160', -9, 'onset', pan=0.2); put(C, 'deep_impact', -8, 'peak')
    put(C + 0.03, 'glass_hit', -19, 'onset', pan=-0.25)
    put(C + 0.35, 'whoosh_cine_fast', -21, 'peak')
    put(T_IMP, 'deep_impact', -10, 'peak'); put(T_IMP, 'mk788', -14, 'peak', pan=0.3)
    # the rewind
    put(R1 - 0.03, 'reverse_suck_1', -14, 'peak', fi=0.15)
    # the second take: the stop clicks on; the arm extends; the valve; the load is lowered and lands softly
    put(HB[0], 'mk1306', -15, 'peak'); put(HB[0] + 0.05, 'ui_select', -21, 'onset')
    put(HB[0] + 0.2, 'mk2669', -25, 'raw', dur=HB[1] - HB[0] - 0.2, fi=0.3, fo=0.1, pan=0.2)
    put(HB[1], 'mk200', -15, 'peak'); put(HB[1] + 0.02, 'confirm_chime_1', -17, 'onset'); put(HB[1] + 0.1, 'ui_dry_pop', -22, 'onset')
    put(HB[1] + 0.2, 'scan_sweep_1', -27, 'raw', dur=1.5, fi=0.3, fo=0.5, pan=0.25)
    put(HB[1] + 1.7, 'mk788', -22, 'peak', pan=0.25)
    # the app: the line opens into the real SL; the tag rings
    put(HB[2], 'whoosh_soft_1', -20, 'peak')
    put(HB[2] + 0.6, 'ui_select', -22, 'onset'); put(HB[2] + 1.35, 'ui_blip_1', -24, 'onset')
    # the lockup
    put(HB[3], 'whoosh_cine_fast', -24, 'peak')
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
st = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-2.0:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(st[st.rindex('{'):st.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-2.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,alimiter=limit=0.79:attack=2:release=60:level=false"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
print('mix ok', D, 's; input I', j['input_i'])
