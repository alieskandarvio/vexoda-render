# The sound of «الرقعة»: the music edit (Mixkit 370, cut on its bars by plan.json), the voice (one clip per line, placed by
# plan.json), and the effects keyed to the same events as board.ts (the die's contacts, the knight's jumps and landings, the
# cards, the crane, the fall, the silence, the hit). The music ducks under the voice. Writes audio/mix.wav (48 kHz, −14 LUFS).
# Effects: Kenney (CC0) + Mixkit free SFX (audio/CREDITS.txt). Placement: 'onset' = first transient at t, 'peak' = loudest
# point at t, 'raw' = from `off` s into the file.
import glob, json, math, os, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
PL = json.load(open(f'{ROOT}/data/plan.json')); LY = json.load(open(f'{ROOT}/data/lyrics.json'))['lines']
D = PL['D']; R = PL['rounds']; PO = PL['payoff']
def dec(p, ch=2):
    return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-']), np.float32).reshape(-1, ch).copy()
CACHE = {}
def S(name):
    # every effect normalised to the same active level (its loudest 100 ms at −12 dBFS RMS), so the cue gains are relative
    if name not in CACHE:
        x = dec(glob.glob(f'{ROOT}/audio/sfx/{name}.*')[0]); m = x.mean(1); w = int(0.1 * SR)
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
FX = np.zeros((int((D + 2) * SR), 2), np.float32)
def put(t, name, db, mode='onset', off=0.0, dur=None, fi=0.0, fo=0.04, pan=0.0, lp=None):
    x = S(name)
    if mode == 'raw': x = x[int(off * SR):]; at = int(t * SR)
    else: at = int(t * SR) - (onset(x) if mode == 'onset' else peak(x))
    if dur is not None: x = x[:int(dur * SR)]
    x = env(x.copy(), fi, fo) * (10 ** (db / 20))
    if lp:   # a one-pole low-pass (softens a sample that is too bright for its place)
        a = math.exp(-2 * math.pi * lp / SR); y = np.zeros_like(x); s = np.zeros(2, np.float32)
        for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
        x = y
    if pan: x[:, 0] *= min(1, 1 - pan); x[:, 1] *= min(1, 1 + pan)
    if at < 0: x = x[-at:]; at = 0
    e = min(len(FX), at + len(x)); FX[at:e] += x[:e - at]
def sub(t, db, f0=52.0, dur=0.45):
    # a sine thump that falls in pitch: the weight under a landing
    n = int(dur * SR); tt = np.arange(n) / SR
    y = np.sin(2 * np.pi * (f0 * tt + 18 * (1 - np.exp(-tt * 9)) / 9)) * np.exp(-tt * 7.5) * (1 - np.exp(-tt * 400))
    a = int(t * SR); e = min(len(FX), a + n); FX[a:e] += (y[:e - a, None] * 10 ** (db / 20)).astype(np.float32)
w_last = lambda i: LY[i]['words'][-1]
# ------------------------------------------------------------------ the die: one throw = its contacts (as dieAt in board.ts)
DICE = [('dice3', [(0.03, 0.11), (0.15, 0.08), (0.22, 0.25)]), ('dice1', [(0.0, 0.14), (0.19, 0.3), (0.19, 0.3)])]
def throw(t0, dur, k, loud=0.0, air_from=False):
    name, cuts = DICE[k % 2]
    cs = [t0 + dur * u for u in (0.42, 0.72, 0.88)]
    for j, (c, (o, d)) in enumerate(zip(cs, cuts)):
        put(c, name, -4 + loud - (0, 6, 11)[j], 'raw', off=o, dur=d, fo=0.03, pan=0.15 * (1 if k % 2 else -1))
    put(cs[0], 'wood_l', -14 + loud, 'onset')                 # the lacquer under the first contact
    put(cs[1], 'soft_h', -16 + loud, 'onset')                 # the red flash: a low, dull thud
    if not air_from: put(t0 + 0.1, 'air_woosh', -22 + loud, 'peak', lp=4000)
# ------------------------------------------------------------------ CUES
# the hook: the die hangs in slow motion, the air swells into the slam on «النرد»
wN = w_last(0); t0 = wN['start'] - 0.42
put(0.05, 'swell', -12, 'raw', off=0.0, dur=t0 + 0.5, fi=0.6, fo=0.25)
put(t0 + 0.5, 'reverse_impact', -9, 'peak')
throw(t0, 1.2, 0, loud=+2, air_from=True)
put(t0 + 0.5, 'deep_impact', -8, 'onset'); sub(t0 + 0.5, -9)
# «الحصان»: the knight comes out of the dark
wH = w_last(1)
put(wH['start'] - 0.25, 'tunnel', -15, 'peak', lp=6000)
put(wH['start'], 'glass_hit', -17, 'onset', dur=2.2, fo=0.6)
# the drop: every round = the die thrown, the knight's jump, the landing, the card rising
for r in R:
    k = r['k']
    throw(r['die'][0], r['die'][1] - r['die'][0], k + 1)
    put(r['jump'][0] + 0.25, 'air_woosh', -11, 'peak', pan=0.2 * (1 if k % 2 else -1))
    put(r['land'], 'wood_h0' if k % 2 else 'wood_h1', -3, 'onset')
    put(r['land'] + 0.005, 'dish', -10, 'onset', lp=5000); sub(r['land'], -8)
    put(r['land'] + 0.3, 'whoosh_fast', -17, 'peak', lp=7000)                # the card comes up out of the board
    put(r['land'] + 0.45, 'sparkle', -23, 'onset', dur=1.4, fo=0.5)
    put(r['end'] + 0.1, 'whoosh_fast', -22, 'peak', lp=3000)                 # … and goes back down
r4 = R[4]; put(r4['land'] + 0.09, 'whoosh_cine', -8, 'peak')                 # round 5's whip from the die to the knight
# the payoff: the crane up (a riser into the silence), the cards once more, the V lights on «واحدة», the die rolls off
S0, H = PO['silence'], PO['hit']
rz = S('riser_drama'); pk = peak(rz) / SR
put(S0, 'riser_drama', -9, 'raw', off=max(0, pk - (S0 - PO['P'])), dur=(S0 - PO['P']) + 0.05, fi=1.2, fo=0.03)
for k in range(6): put(PO['l8'] - 0.05 + k * 0.09 + 0.3, 'ball_tap', -24 + k * 0.5, 'onset', pan=(k / 5 - 0.5) * 0.8)
put(PO['l8'] + 0.4, 'sparkle', -18, 'onset', dur=1.8, fo=0.6)
wO = w_last(9); put(wO['start'] + 0.25, 'whoosh_cine', -14, 'peak', lp=8000)
f0, f1 = PO['dieFall']; fd = f1 - f0
put(f0 + 0.208, 'dice2', -9, 'onset'); put(f0 + 0.356, 'dice3', -15, 'raw', off=0.15, dur=0.08)
put(f0 + 0.5, 'tunnel', -16, 'onset', dur=1.2, fo=0.5)
# THE HIT: the trail becomes the logo
put(H, 'logo_impact', -1, 'onset'); put(H, 'big_impact', -9, 'onset'); sub(H, -5, 46, 0.9)
put(H + 0.6, 'whoosh_fast', -19, 'peak')                                     # the lockup slides together
# the silence: every tail and every pre-roll is cut (20 ms ramp) — nothing until the hit
g0, g1 = int(S0 * SR), int(H * SR) - 24
r_ = int(0.02 * SR); FX[g0:g0 + r_] *= np.linspace(1, 0, r_)[:, None]; FX[g0 + r_:g1] = 0

# ------------------------------------------------------------------ the voice: a clean chain, then each line at its place
VO = np.zeros((len(FX),), np.float32)
for i in range(len(LY)):
    p = f'{ROOT}/vo/lines/{i:02d}.wav'
    if not os.path.exists(p): continue
    y = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-af',
        'highpass=f=75,equalizer=f=220:t=q:w=1.0:g=-1.5,equalizer=f=3200:t=q:w=1.2:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2',
        '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32)
    a = int(PL['place'][str(i)] * SR); e = min(len(VO), a + len(y)); VO[a:e] += y[:e - a]
# ------------------------------------------------------------------ the music edit (crossfades of 12 ms at the joins), ducked under the voice
mu = dec(f'{ROOT}/audio/music370.mp3')
MU = np.zeros_like(FX); xf = int(0.012 * SR)
for a, b, s in PL['music']:
    ia, ib = int(a * SR), int(b * SR); js = int(s * SR)
    seg = mu[js:js + (ib - ia)].copy()
    if len(seg) < ib - ia: seg = np.pad(seg, ((0, ib - ia - len(seg)), (0, 0)))
    seg[:xf] *= np.linspace(0, 1, xf)[:, None]; seg[-xf:] *= np.linspace(1, 0, xf)[:, None]
    MU[ia:ib] += seg
la = PL['music'][-1][0]; fo_ = int(2.6 * SR); e = int(D * SR)
MU[e - fo_:e] *= np.linspace(1, 0, fo_)[:, None] ** 1.5; MU[e:] = 0
MU[:int(0.9 * SR)] *= np.linspace(0, 1, int(0.9 * SR))[:, None]
# duck: the voice's envelope (30 ms attack, 300 ms release) pulls the music down by up to 7 dB
lvl = np.sqrt(np.convolve(VO ** 2, np.ones(int(0.03 * SR)) / int(0.03 * SR), 'same'))
g = np.clip(lvl / 0.03, 0, 1); rel = math.exp(-1 / (0.3 * SR)); out_g = np.zeros_like(g); s = 0.0
for i in range(0, len(g), 48):
    v = g[i]; s = v if v > s else s * rel ** 48; out_g[i:i + 48] = s
duck = 10 ** (-7 * out_g / 20)
M = MU * 0.9 * duck[:, None] + FX * 0.8 + VO[:, None] * 1.25
M[int(PO['silence'] * SR) + 960:int(PO['hit'] * SR) - 24] = 0
M = M[:int(D * SR)]
tmp = f'{ROOT}/audio/mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', tmp], input=M.astype(np.float32).tobytes(), check=True)
lim = f'{ROOT}/audio/mix_lim.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'alimiter=limit=0.5:attack=3:release=80:level=false', lim], check=True); os.replace(lim, tmp)
st = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(st[st.rindex('{'):st.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
print('mix ok', D, 's; input I', j['input_i'])
