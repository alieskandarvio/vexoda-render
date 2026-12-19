# The sound of «AE Music» (12-19): the music edit (Mixkit 1012 from data/audio.json's music_src0, its drop on the lime morph),
# the voice (audio/voiceover-src.wav, placed by vo_place.py), and the effects keyed to the same events as app/src/scenes/ae.ts
# (the logo's pieces, the waveform folding into the file, the cards, the checks, «متابعة», the morph, every flap of the board,
# every store going live). Each bus is set to its own loudness, the music ducks under the voice, the whole is limited and
# normalised to −14 LUFS. Writes audio/mix.wav (48 kHz) on the film clock.
#   python3 analysis/mix_ae.py [--trial]     (--trial: stops after the stores, with the music faded out — the first cut)
# Effects: the Motion-as-Code kit's library (ElevenLabs SFX v2), Mixkit free sound effects, Kenney (CC0) — audio/CREDITS.txt.
import glob, json, math, subprocess, sys
import numpy as np

SR = 48000
TRIAL = '--trial' in sys.argv
AU = json.load(open('data/audio.json')); LY = json.load(open('data/lyrics.json'))['lines']
D = AU['duration']; DROP = AU['drop']; S0 = AU['music_src0']
w = lambda li, wi: LY[li]['words'][wi]['start']
we = lambda li: LY[li]['words'][-1]['end']
END = LY[3]['start'] if TRIAL else D
LEN = END + 0.65 if TRIAL else D

def dec(p, ch=2, ss=None, t=None):
    a = ['ffmpeg', '-v', 'error']
    if ss is not None: a += ['-ss', str(ss)]
    if t is not None: a += ['-t', str(t)]
    return np.frombuffer(subprocess.check_output(a + ['-i', p, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-']), np.float32).reshape(-1, ch).copy()
def lufs(x):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'],
                       input=x.astype(np.float32).tobytes(), capture_output=True)
    s = r.stderr.decode(); i = s.rindex('I:'); return float(s[i + 2:].split('LUFS')[0])
def to_lufs(x, target):
    return x * 10 ** ((target - lufs(x)) / 20)

# ------------------------------------------------------------------ effects
CACHE = {}
def S(name):
    # every effect at the same active level (its loudest 100 ms at −12 dBFS RMS), so the cue gains are relative
    if name not in CACHE:
        x = dec(glob.glob(f'audio/sfx/{name}.*')[0]); m = x.mean(1); n = int(0.1 * SR)
        act = max(np.sqrt((m[i:i + n] ** 2).mean()) for i in range(0, max(1, len(m) - n), n // 2))
        CACHE[name] = x * (10 ** (-12 / 20) / max(act, 1e-6))
    return CACHE[name]
def onset(x):
    m = np.abs(x).max(1); return int(np.argmax(m > m.max() * 0.25))
def peak(x):
    m = np.abs(x).max(1); n = int(0.02 * SR); return int(np.argmax(np.convolve(m, np.ones(n) / n, 'same')))
FX = np.zeros((int((LEN + 2) * SR), 2), np.float32)
def put(t, name, db, mode='onset', off=0.0, dur=None, fi=0.0, fo=0.04, pan=0.0, rate=1.0, lp=None):
    x = S(name)
    if rate != 1.0:   # speed (and pitch) by rate
        n = int(len(x) / rate); src = np.arange(n) * rate
        x = np.stack([np.interp(src, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype(np.float32)
    if mode == 'raw': x = x[int(off * SR):]; at = int(t * SR)
    else: at = int(t * SR) - (onset(x) if mode == 'onset' else peak(x))
    if dur is not None: x = x[:int(dur * SR)]
    x = x.copy() * (10 ** (db / 20))
    if fi > 0: k = min(len(x), int(fi * SR)); x[:k] *= np.linspace(0, 1, k)[:, None]
    if fo > 0: k = min(len(x), int(fo * SR)); x[len(x) - k:] *= np.linspace(1, 0, k)[:, None]
    if lp:
        a = math.exp(-2 * math.pi * lp / SR); y = np.zeros_like(x); s = np.zeros(2, np.float32)
        for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
        x = y
    if pan: x[:, 0] *= min(1, 1 - pan); x[:, 1] *= min(1, 1 + pan)
    if at < 0: x = x[-at:]; at = 0
    e = min(len(FX), at + len(x))
    if e > at: FX[at:e] += x[:e - at]
def sub(t, db, f0=50.0, dur=0.5):
    # a sine thump that falls in pitch: weight under a landing
    n = int(dur * SR); tt = np.arange(n) / SR
    y = np.sin(2 * np.pi * (f0 * tt + 18 * (1 - np.exp(-tt * 9)) / 9)) * np.exp(-tt * 7.5) * (1 - np.exp(-tt * 400))
    a = int(t * SR); e = min(len(FX), a + n); FX[a:e] += (y[:e - a, None] * 10 ** (db / 20)).astype(np.float32)
def hsh(*k):
    h = 2166136261
    for v in k: h = ((h ^ (int(v * 1000) & 0xffffffff)) * 16777619) & 0xffffffff
    return (h % 10000) / 10000

# ------------------------------------------------------------------ CUES (the same clock as ae.ts)
T0, TUP = w(0, 0), w(1, 0) - 0.55
w1, w2, w3 = w(1, 0), w(1, 1), w(1, 2)
PRESS = DROP - 0.28
# the logo (splash from film 0.06): the «a» lands, the «e» lands, the tail snaps out with M U S I C
put(0.16, 'whoosh_fast_1', -17, 'peak', pan=-0.4, lp=9000)
put(0.27, 'soft_h', -13, 'onset', pan=-0.2)
put(0.25, 'whoosh_fast_2', -18, 'peak', pan=0.4, lp=9000)
put(0.345, 'impact_small_1', -14, 'onset', pan=0.15)
put(0.64, 'logo_impact', -9, 'onset'); sub(0.64, -13, 46, 0.6)
for i in range(5): put(0.574 + i * 0.055, 'ui_tick_1', -24 + i * 0.6, 'onset', dur=0.12, rate=1.0 + i * 0.07, pan=(i - 2) * 0.12)
put(T0 - 0.02, 'whoosh_soft_1', -21, 'peak', lp=7000)                     # the logo climbs to the top
put(w(0, 1) - 0.08, 'ui_blip_2', -19, 'onset', rate=0.9)                     # «جاهزة؟» on its lime block
# the New release screen
put(TUP + 0.1, 'whoosh_soft_1', -20, 'peak', lp=6000)
put(TUP + 0.36, 'reverse_suck_1', -23, 'peak', lp=8000)                     # the waveform folds into the song file
put(w1 + 0.32, 'pen_tick_1', -15, 'onset', pan=0.25)                        # … which lands in the first card
put(w1 + 0.06, 'scan_sweep_1', -29, 'raw', dur=0.5, fi=0.05, fo=0.2)        # the upload bar
put(w2 + 0.06, 'ui_blip_1', -18, 'onset', pan=-0.25)                        # ✓ the song
put(w2 - 0.06, 'air_woosh', -21, 'peak', pan=0.2, lp=6000)                  # the cover drops in
put(w2 + 0.29, 'card_place', -13, 'onset', pan=0.2)
put(w3 + 0.03, 'ui_blip_1', -18, 'onset', pan=-0.25, rate=1.12)             # ✓ the cover
for i in range(3): put(w3 + 0.1 + i * 0.13, 'ui_tick_1', -23, 'onset', dur=0.12, rate=1.05 + i * 0.12, pan=0.3 - i * 0.3)
put(PRESS - 0.02, 'mouse_click_1', -10, 'onset')                            # «متابعة»
put(DROP - 0.02, 'reverse_impact', -14, 'peak', lp=9000)                    # into the drop
put(PRESS + 0.16, 'whoosh_cine', -14, 'peak')                               # the lime morph
put(DROP, 'deep_impact', -10, 'onset'); sub(DROP, -10, 48, 0.7)
put(DROP, 'impact_small_2', -13, 'onset')                                  # the mid punch (phone speakers have no sub)
# the board: every flap of every row, the settle of each letter, and a rising note as each store goes live
STORES = ['SPOTIFY', 'APPLE MUSIC', 'ANGHAMI', 'YOUTUBE MUSIC', 'AMAZON MUSIC', 'DEEZER', 'TIDAL', 'BOOMPLAY']
w0 = w(2, 0)
lives = []
for r, name in enumerate(STORES):
    t0 = w0 - 0.1 + r * 0.1
    ch = [(j, c) for j, c in enumerate(name) if c != ' ']
    last = t0 + 0.22 + (len(name) - 1) * 0.032
    k = math.ceil(t0 * 26)
    while k / 26 < last:                                                    # the flaps turn together, 26 a second
        ts = k / 26
        n = sum(1 for j, _ in ch if ts < t0 + 0.22 + j * 0.032)
        if n: put(ts, 'key_click_1' if k % 2 else 'key_click_2', -35 + 8 * math.log10(n), 'onset', dur=0.05, fo=0.02,
                  rate=0.9 + 0.45 * hsh(r, k), pan=(hsh(k, r, 3) - 0.5) * 0.6)
        k += 1
    for j, _ in ch:                                                          # each letter settles with a firmer clack
        put(t0 + 0.22 + j * 0.032, 'key_click_2', -26, 'onset', dur=0.06, fo=0.025, rate=0.8 + 0.25 * hsh(r, j, 7), pan=(j / max(1, len(name) - 1) - 0.5) * -0.5)
    lives.append(t0 + 0.22 + len(name) * 0.032 + 0.08)
NOTES = [0, 2, 4, 7, 9, 12, 14, 16]                                          # major pentatonic, up in the order they go live
for n_, t in enumerate(sorted(lives)): put(t, 'ui_blip_2', -17 + n_ * 0.4, 'onset', rate=2 ** (NOTES[n_] / 12) * 0.84)
put(max(lives) + 0.14, 'confirm_chime_1', -16, 'onset')                     # 8/8 منشور
if TRIAL: put(END - 0.05, 'whoosh_soft_1', -24, 'peak', lp=5000)

# ------------------------------------------------------------------ the voice
VO = dec('audio/voiceover-src.wav', 1, t=LEN).ravel()
VO = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af',
    'highpass=f=75,equalizer=f=220:t=q:w=1.0:g=-1.5,equalizer=f=3200:t=q:w=1.2:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2',
    '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=VO.tobytes(), capture_output=True, check=True).stdout, np.float32).copy()
VO = np.pad(VO, (0, max(0, len(FX) - len(VO))))[:len(FX)]
# ------------------------------------------------------------------ the music edit, ducked under the voice
MU = dec('audio/music1012.mp3', 2, ss=S0, t=LEN + 1)
MU = np.pad(MU, ((0, max(0, len(FX) - len(MU))), (0, 0)))[:len(FX)]
fi = int(0.12 * SR); MU[:fi] *= np.linspace(0, 1, fi)[:, None]
if TRIAL:
    a, b = int(END * SR), int((END + 0.6) * SR); MU[a:b] *= np.linspace(1, 0, b - a)[:, None] ** 1.6; MU[b:] = 0
lvl = np.sqrt(np.convolve(VO ** 2, np.ones(int(0.03 * SR)) / int(0.03 * SR), 'same'))
g = np.clip(lvl / 0.03, 0, 1); rel = math.exp(-1 / (0.3 * SR)); og = np.zeros_like(g); s = 0.0
for i in range(0, len(g), 48):
    v = g[i]; s = v if v > s else s * rel ** 48; og[i:i + 48] = s
duck = 10 ** (-6 * og / 20)
# loudness of each bus: the voice in front, the music under it, the effects between
VO2 = np.stack([VO, VO], 1)
nz = lambda x: x[:int(LEN * SR)]
VO2 = VO2 * 10 ** ((-16 - lufs(nz(VO2))) / 20)
MU = MU * 10 ** ((-18.5 - lufs(nz(MU))) / 20)
M = MU * duck[:, None] + FX * 0.75 + VO2
M = M[:int(LEN * SR)]
tmp = 'audio/mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'alimiter=limit=0.6:attack=3:release=80:level=false', tmp],
               input=M.astype(np.float32).tobytes(), check=True)
st = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(st[st.rindex('{'):st.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), 'audio/mix.wav'], check=True)
subprocess.run(['rm', '-f', tmp])
print('mix ok', round(LEN, 2), 's', '(trial)' if TRIAL else '', '| input I', j['input_i'], '| effects cues:', 'drop', DROP, 'press', round(PRESS, 2), 'stores live', [round(x, 2) for x in sorted(lives)])
