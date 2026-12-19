# The sound of «AE Music» (12-19): the music edit (Mixkit 1012 from data/audio.json's music_src0, its drop on the lime morph),
# the voice (audio/voiceover-src.wav, placed by vo_place.py), and the effects keyed to the same events as app/src/scenes/ae.ts
# (the logo's pieces, the waveform folding into the file, the cards, the checks, «متابعة», the morph, every flap of the board,
# every store going live, and on through the stats, YouTube, the wallet, the smart link, the achievement and the logo). Each bus is set to its own loudness, the music ducks under the voice, the whole is limited and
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
put(DROP, 'impact_small_2', -15, 'onset')                                  # the mid punch (phone speakers have no sub)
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
put(max(lives) + 0.14, 'confirm_chime_1', -14, 'onset')                     # 8/8 منشور
if TRIAL: put(END - 0.05, 'whoosh_soft_1', -24, 'peak', lp=5000)

# ------------------------------------------------------------------ after the board (the same clock as ae.ts)
def coin(t, note, db):
    # a small bright coin: two bell partials, a second strike a hair later
    for k_, (dt, f_) in enumerate([(0.0, 1.0), (0.045, 1.06)]):
        f0 = 1650 * 2 ** (note / 12) * f_; n = int(0.5 * SR); tt = np.arange(n) / SR
        y = (np.sin(2 * np.pi * f0 * tt) + 0.55 * np.sin(2 * np.pi * f0 * 2.76 * tt) + 0.25 * np.sin(2 * np.pi * f0 * 5.4 * tt)) * np.exp(-tt * (10 + 6 * k_)) * (1 - np.exp(-tt * 900))
        a = int((t + dt) * SR); e = min(len(FX), a + n)
        if e > a: FX[a:e] += (y[:e - a, None] * 10 ** ((db - 6 * k_) / 20) * 0.25).astype(np.float32)
def pop(t, db):
    # the confetti cannon: a short bright burst of noise
    n = int(0.12 * SR); tt = np.arange(n) / SR
    r = np.array([hsh(i, 11) for i in range(n)], np.float32) * 2 - 1
    y = np.diff(r, prepend=0) * np.exp(-tt * 45) * (1 - np.exp(-tt * 2000))
    a = int(t * SR); e = min(len(FX), a + n)
    if e > a: FX[a:e] += (y[:e - a, None] * 10 ** (db / 20) * 0.5).astype(np.float32)
def downbeat_after(x):
    return next((d for d in AU['downbeats'] if d >= x), x)
L_ = lambda li: LY[li]['start']
wend = lambda li, wi: LY[li]['words'][wi]['end']
if not TRIAL:
    T3, T4, T5, T6, T7 = L_(3), L_(4), L_(5), L_(6), L_(7)
    # «الإحصائيات» → the dark morph, landing on the downbeat of «أرقامك»
    P3 = T3 - 0.36
    put(max(lives) + 0.6, 'ui_tick_1', -24, 'onset', dur=0.12, rate=0.9)
    put(P3 - 0.02, 'mouse_click_1', -11, 'onset')
    put(P3 + 0.24, 'whoosh_cine', -17, 'peak', lp=8000)
    put(T3, 'impact_small_1', -16, 'onset'); sub(T3, -18, 52, 0.4)
    # the Stats screen: the block slides up, the number counts (ticks slow down with it), the bars rise, the donut
    s1, s3, s4, s5 = w(3, 1), w(3, 3), w(3, 4), w(3, 5)
    put(T3 + 0.02, 'paper_slide_1', -26, 'onset', dur=0.5, fo=0.2)
    land = s3 + 0.55
    for i in range(1, 15):
        p_ = 1 - (1 - i / 15) ** (1 / 3)
        put(T3 + 0.1 + p_ * (land - T3 - 0.1), 'ui_tick_1', -31 + i * 0.3, 'onset', dur=0.08, rate=1.25 + 0.02 * i, pan=0.1)
    for i in range(0, 30, 2):
        put(s1 - 0.12 + i * 0.02 + 0.06, 'key_click_1', -39, 'onset', dur=0.04, fo=0.02, rate=0.85 + i * 0.025, pan=(0.5 - i / 29) * 0.6)
    put(s3 - 0.1, 'ui_blip_1', -22, 'onset', rate=1.2, pan=-0.3)                        # ▲ 18%
    put(s3 - 0.28, 'air_woosh', -25, 'peak', lp=6000)                                   # the «كل المنصات» card
    cum = 0.0
    for i, pc in enumerate([41, 22, 17, 11, 9]):                                         # each slice of the donut closes
        cum += pc / 100; p_ = 1 - (1 - min(cum, 0.999)) ** (1 / 3)
        put(s3 + p_ * 0.75, 'ui_blip_2', -24 + i * 0.3, 'onset', rate=0.84 * 2 ** ([0, 4, 7, 9, 12][i] / 12), pan=0.25)
    put(s4 - 0.05, 'whoosh_soft_1', -18, 'peak', lp=7000)                               # «في شاشة واحدة»: the pull-back
    put(s5 + 0.55, 'card_place', -19, 'onset')                                           # … into the phone
    # «كل الفيديوهات والمطالبات» turns coral, pressed → the coral morph, landing on the downbeat of «تعرف»
    P4 = T4 - 0.36
    put(P4 - 0.48, 'ui_blip_1', -25, 'onset', rate=0.9)
    put(P4 - 0.02, 'mouse_click_1', -11, 'onset')
    put(P4 + 0.24, 'whoosh_cine', -16, 'peak', lp=8000)
    put(T4, 'impact_small_2', -15, 'onset'); sub(T4, -16, 50, 0.45)
    # YouTube: the grid pops in, the scan, three matches, the card, «مطالبة», the stamp on «حقك»
    y2, y4, y5, y6 = w(4, 2), w(4, 4), w(4, 5), w(4, 6)
    for i in range(12): put(T4 + 0.06 + i * 0.03, 'key_click_2', -33, 'onset', dur=0.05, fo=0.02, rate=1.1 + i * 0.03, pan=((i % 3) - 1) * -0.3)
    scanA, scanB = y2 - 0.06, y4 + 0.16
    put(scanA, 'scan_sweep_1', -22, 'raw', dur=scanB - scanA + 0.1, fi=0.04, fo=0.25)
    gw_ = (920 - 40) / 3; gh_ = round(gw_ * 9 / 16); top_, bot_ = 530 - 30, 530 + 4 * (gh_ + 20) + 10
    for n_, (row, col) in enumerate([(0, 1), (2, 0), (3, 1)]):                           # thumbs 1, 6, 10
        cy = 530 + row * (gh_ + 20) + gh_ / 2; u = (cy - top_) / (bot_ - top_)
        pt = math.acos(1 - 2 * u) / math.pi
        put(scanA + pt * (scanB - scanA) + 0.03, 'ui_blip_2', -16, 'onset', rate=0.9 * 2 ** ([0, 4, 7][n_] / 12), pan=(1 - col) * 0.35)
    put(y4 - 0.03, 'ui_blip_1', -22, 'onset')                                           # «استخدامات الأغاني · 3»
    put(y5 - 0.08, 'whoosh_soft_1', -18, 'peak', lp=7000)                               # the video comes forward
    put(y5 + 0.16, 'card_place', -17, 'onset')
    put(y5 + 0.26, 'mouse_click_1', -10, 'onset')                                       # «مطالبة»
    put(y6 - 0.03, 'stamp_1', -10, 'onset'); put(y6 - 0.03, 'impact_small_1', -16, 'onset'); sub(y6, -17, 56, 0.35)
    put(y6 + 0.32, 'ui_blip_1', -27, 'onset', rate=0.8)
    # the sun sheet comes up on the downbeat of «أرباحك»
    put(T5 - 0.16, 'whoosh_soft_1', -17, 'peak', lp=6500)
    put(T5, 'card_place', -18, 'onset')
    # the wallet: each country's row, its amount flies up, a coin as it lands in the balance
    e1, e4 = w(5, 1), w(5, 4)
    for i in range(6):
        en = e1 - 0.1 + i * 0.12
        put(en + 0.02, 'key_click_2', -32, 'onset', dur=0.05, fo=0.02, rate=1.0 + i * 0.05)
        put(en + 0.2, 'whoosh_fast_1', -33, 'peak', lp=7000, pan=0.3)
        coin(en + 0.5 - 0.02, [0, 2, 4, 7, 9, 12][i], -15)
    PW_ = e4 + 0.26
    put(e4 - 0.28, 'ui_tick_1', -24, 'onset', dur=0.12)                                 # «سحب» comes in
    put(PW_ - 0.02, 'mouse_click_1', -10, 'onset')
    put(PW_ + 0.4, 'reverse_suck_1', -22, 'peak', lp=7000)                              # the balance goes out
    put(PW_ + 0.3, 'confirm_chime_1', -15, 'onset')                                     # «… في الطريق إليك.»
    # the push to the smart link (the breakdown)
    put(T6 - 0.12, 'whoosh_soft_1', -18, 'peak', lp=6000)
    put(T6 - 0.3, 'paper_slide_1', -27, 'onset', dur=0.45, fo=0.2)
    k0, k1, k2, k3 = w(6, 0), w(6, 1), w(6, 2), w(6, 3)
    url = 'aemusi.cc/midnight-run'
    for i in range(len(url)):                                                            # the address is typed
        tt_ = k0 + 0.04 + (i + 1) / len(url) * (k1 + 0.24 - k0 - 0.04)
        put(tt_, 'key_click_1' if i % 2 else 'key_click_2', -29, 'onset', dur=0.05, fo=0.02, rate=0.95 + 0.3 * hsh(i, 5), pan=(i / len(url) - 0.5) * 0.4)
    for i in range(5): put(k2 - 0.12 + i * 0.09 + 0.1, 'ui_tick_1', -24 + i * 0.4, 'onset', dur=0.1, rate=1.0 + i * 0.06)
    put(k3 - 0.03, 'enter_key_1', -20, 'onset'); put(k3 + 0.02, 'ui_blip_2', -19, 'onset', rate=1.25)   # copied
    # the second drop: the cover flies into the achievement card, confetti
    TACH = downbeat_after(wend(6, 3))
    put(TACH - 0.02, 'reverse_impact', -14, 'peak', lp=9000)
    put(TACH - 0.2, 'whoosh_cine', -15, 'peak')
    put(TACH, 'deep_impact', -10, 'onset'); sub(TACH, -10, 46, 0.7); put(TACH, 'impact_small_2', -13, 'onset')
    pop(TACH + 0.01, -12); put(TACH + 0.18, 'falling_pieces_1', -27, 'onset', fo=0.3)
    FL = downbeat_after(LY[6]['words'][-1]['end'] - 0.05)                                 # it flips to the chart
    put(FL - 0.02, 'impact_small_1', -14, 'onset'); pop(FL + 0.01, -14)
    put(FL + 0.02, 'ui_blip_2', -18, 'onset', rate=1.26); put(FL + 0.18, 'falling_pieces_1', -29, 'onset', fo=0.3)
    # the outro: the card lifts away, the cover to the middle, rings out to the world, the logo locks on the downbeat
    o2 = w(7, 2)
    put(T7 - 0.4, 'whoosh_soft_1', -24, 'peak', lp=5000)
    put(T7 + 0.35, 'air_woosh', -25, 'peak', lp=6000)
    put(o2 - 0.06, 'riser_1', -24, 'onset', dur=0.7, fo=0.3)
    put(o2 + 0.4, 'reverse_suck_1', -19, 'peak', lp=8000)                                # the cover spins away
    TL = downbeat_after(LY[7]['words'][-1]['end'] - 0.05); SP = TL - 0.3
    put(SP + 0.08, 'whoosh_fast_1', -17, 'peak', pan=-0.4, lp=9000)
    put(SP + 0.16, 'whoosh_fast_2', -18, 'peak', pan=0.4, lp=9000)
    put(TL, 'logo_impact', -8, 'onset'); sub(TL, -11, 44, 0.8); put(TL, 'deep_impact', -15, 'onset')
    for i in range(5): put(SP + 0.52 + i * 0.055, 'ui_tick_1', -24 + i * 0.6, 'onset', dur=0.12, rate=1.0 + i * 0.07, pan=(i - 2) * 0.12)
    put(TL + 0.72, 'ui_blip_1', -25, 'onset', rate=0.85)                                 # the line
    put(TL + 1.02, 'ui_blip_2', -20, 'onset', rate=1.0)                                  # aemusi.cc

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
else:
    a, b = int((D - 1.5) * SR), int((D - 0.05) * SR); MU[a:b] *= np.linspace(1, 0, b - a)[:, None] ** 1.4; MU[b:] = 0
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
