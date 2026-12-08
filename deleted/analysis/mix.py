# «المشاهد المحذوفة» — trial 1 sound: everything placed from data/plan.json (the same numbers the scene draws from).
#   the guru's reel: Mixkit 301 «Never Going Broke» from src 11.393 (its beat = the reel's cuts), a soft whoosh on each cut
#   the freeze: a tape stop (the music slows to a halt in 0.3 s) + a glitch break and two quick glitches
#   the fall: a tick where each interface element hits the floor (and a softer one on its bounce)
#   the timeline: a soft whoosh, select ticks as the tracks come in, the finger's click
#   the drag: the reel's own music scrubbed backward at the playhead's speed + a tape rewind; the snap: a deep hit
#   the deleted scene: the eye's click, a suck into the push-in, a low room drone + heartbeat, the phone's buzz + pop
# Writes audio/mix.wav (48 kHz stereo, −14 LUFS integrated, peak ≤ −1 dBTP approx) and audio/voiceover.mp3 (the preview's audio).
#   python3 analysis/mix.py
import json, os, subprocess
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = json.load(open(f'{ROOT}/data/plan.json'))
SR = 48000
D = P['D']
N = int(D * SR) + 1
out = np.zeros((N, 2), np.float32)

def load(name, sr=SR):
    p = name if os.path.isabs(name) else f'{ROOT}/audio/sfx/{name}'
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(sr), '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
db = lambda g: 10 ** (g / 20)
def place(x, t, gain_db=0.0, pan=0.0, a=0.0, dur=None, fade_out=0.04):
    """Add clip x (from its second a, for dur s) at film time t."""
    s = x[int(a * SR):]
    if dur is not None: s = s[:int(dur * SR)].copy()
    else: s = s.copy()
    if fade_out and len(s) > 10:
        n = min(len(s), int(fade_out * SR)); s[-n:] *= np.linspace(1, 0, n)[:, None]
    s *= db(gain_db)
    if pan: s[:, 0] *= np.sqrt(0.5 - pan / 2) * np.sqrt(2); s[:, 1] *= np.sqrt(0.5 + pan / 2) * np.sqrt(2)
    i = int(round(t * SR))
    if i < 0: s = s[-i:]; i = 0
    j = min(N, i + len(s))
    if j > i: out[i:j] += s[:j - i]

# ---- the playhead (a port of scenes/deleted.ts head())
d0 = P['deleted'][0]
def head(t):
    fr = P['freeze']
    if t < fr: return t
    if t < P['scrub'][0]: return fr
    if t < P['snap']:
        tm = P['scrub'][0] + 0.56
        if t < tm: u = (t - P['scrub'][0]) / 0.56; return fr * (1 - u ** 1.7)
        k = (t - tm) / (P['snap'] - tm); return d0['a'] * (1 - (1 - k) * (1 - k))
    if t < P['eye'] + 0.12: return d0['a']
    return d0['a'] + (t - (P['eye'] + 0.12))

# ---- music: the reel, then the tape stop
mus = load(f'{ROOT}/audio/m301.mp3')
s0, fr = P['music']['src0'], P['freeze']
TS = 0.3                                                     # tape stop length
t_axis = np.arange(N) / SR
pos = np.full(N, np.nan)
m = t_axis < fr
pos[m] = s0 + t_axis[m]
m2 = (t_axis >= fr) & (t_axis < fr + TS)
u = (t_axis[m2] - fr) / TS
pos[m2] = s0 + fr + TS * (1 - (1 - u) ** 2.5) / 2.5
gain = np.zeros(N); gain[m] = 1.0; gain[m2] = (1 - u) ** 0.6
# the scrub: the reel's music read backward at the playhead (only while the playhead is inside the reel)
ms = (t_axis >= P['scrub'][0]) & (t_axis < P['snap'])
hs = np.array([head(t) for t in t_axis[ms]])
ins = hs >= 0
idx = np.where(ms)[0][ins]
pos[idx] = s0 + hs[ins]
gain[idx] = 0.55 * np.clip((hs[ins]) / 0.25, 0, 1) ** 0.5 + 0.0
ok = ~np.isnan(pos)
fi = pos[ok] * SR
i0 = np.clip(fi.astype(int), 0, len(mus) - 2); fr_ = (fi - i0)[:, None]
out[ok] += (mus[i0] * (1 - fr_) + mus[i0 + 1] * fr_) * gain[ok][:, None] * db(-2)
# a tiny fade-in on the very first frame
out[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))[:, None]

# ---- the reel's cuts: soft whooshes (tucked under the music)
ws = load('whoosh_soft_1.mp3')
for s in P['reel'][1:]:
    place(ws, s['a'] - 0.25, -21, pan=0.0)

# ---- the freeze
place(load('glitch_break.mp3'), fr - 0.1, -9, a=0.0, dur=0.9, fade_out=0.25)
gq = load('glitch_quick.mp3')
place(gq, fr + 0.08, -6, a=0.35, dur=0.18)
place(gq, fr + 0.2, -8, a=0.85, dur=0.15)
place(load('impact_small_1.mp3'), fr, -10)

# ---- the fall: each interface element's floor contact (ticks), its bounce (softer)
F = P['fall']
ELS = [(92, 0.10, 60, 0.6), (1120, 0.02, 90, -0.7), (1290, 0.06, 90, -0.7), (1450, 0.0, 90, -0.7), (1590, 0.09, 90, -0.7),
       (1660, 0.04, 70, 0.6), (1742, 0.07, 50, 0.5), (1808, 0.11, 40, 0.5), (880, 0.0, 120, 0.0)]
tick, key = load('ui_tick_1.mp3'), load('key_single.mp3')
for k, (y0, dl, h, pan) in enumerate(ELS):
    dist = F['floor'] - (y0 + h / 2); t1 = np.sqrt(2 * max(dist, 1) / F['g'])
    hit = F['t0'] + dl + t1
    place(tick, hit - 0.05, -10 + (k % 3) * -1.5, pan=pan)
    place(key, hit - 0.1, 4, pan=pan)
    place(tick, hit + 2 * F['e'] * t1 - 0.05, -19, pan=pan)

# ---- into the editor
place(ws, P['nle'][0] - 0.1, -13)
sel = load('ui_select.mp3')
for k, t in enumerate([P['nle'][0] + 0.35, P['nle'][0] + 0.5, P['nle'][0] + 0.62]): place(sel, t, -12 - k)
click = load('ui_click_tone.mp3')
place(click, P['press'], -6)

# ---- the drag: a tape rewind under the scrubbed music, then the snap into the red clip (a deep hit, swelling in)
place(load('rewind.mp3'), P['scrub'][0] + 0.02, -12, a=0.0, dur=P['snap'] - P['scrub'][0] + 0.05, fade_out=0.12)
bi = load('big_impact.mp3')
place(bi, P['snap'] - 0.55, -9, a=1.6, dur=3.2, fade_out=1.0)   # from its 1.6 s mark: its swell (→ the peak at 2.15 s) ends on the snap
place(tick, P['snap'] - 0.05, -8)

# ---- the deleted scene
place(click, P['eye'], -4)
place(load('reverse_suck_1.mp3'), P['expand'][0] - 0.65, -12)
place(load('heart_trans.mp3'), P['expand'][1] - 0.05, -6)
place(load('heart_one.mp3'), P['expand'][1] + 0.55, -10, a=0.15, dur=D - P['expand'][1] - 0.55, fade_out=0.4)
# a low room drone (two detuned sines + filtered noise), fading in from the eye
tt = t_axis
dr = (0.5 * np.sin(2 * np.pi * 55 * tt) + 0.35 * np.sin(2 * np.pi * 82.6 * tt + 0.7) + 0.2 * np.sin(2 * np.pi * 110.3 * tt)) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.23 * tt))
rng = np.random.default_rng(7); nz = rng.standard_normal(N)
k_ = 0.02; lp = np.zeros(N)                                    # one-pole low-pass ~150 Hz
for i in range(1, N): lp[i] = lp[i - 1] + k_ * (nz[i] - lp[i - 1])
env = np.clip((tt - P['eye']) / 0.8, 0, 1) * (1 - np.clip((tt - P['fade'][0]) / (P['fade'][1] - P['fade'][0]), 0, 1))
amb = (dr * db(-30) + lp * db(-14)) * env
out[:, 0] += amb; out[:, 1] += amb * 0.96
# the phone: a double buzz (150 Hz, pulsed) and the banner's pop
nt = P['notif']
bz = np.zeros(int(0.75 * SR))
for a0 in (0.0, 0.38):
    i0b = int(a0 * SR); L = int(0.24 * SR); ph = np.arange(L) / SR
    bz[i0b:i0b + L] += np.sign(np.sin(2 * np.pi * 150 * ph)) * 0.5 * np.sin(np.pi * ph / 0.24) ** 0.4 * (0.6 + 0.4 * np.sin(2 * np.pi * 37 * ph))
bz = np.convolve(bz, np.ones(24) / 24, mode='same')
place(np.stack([bz, bz], 1).astype(np.float32), nt - 0.1, -17)
place(load('pop_notif.mp3'), nt + 0.02, -10, dur=0.6, fade_out=0.2)

# ---- the end fade, loudness
fa = np.clip((t_axis - P['fade'][0]) / (P['fade'][1] - P['fade'][0]), 0, 1)
out *= (1 - fa)[:, None]
tmp = f'{ROOT}/audio/_mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', tmp], input=out.astype(np.float32).tobytes(), check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:linear=true', '-ar', str(SR), '-c:a', 'pcm_s16le', f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{ROOT}/audio/mix.wav', '-b:a', '256k', f'{ROOT}/audio/voiceover.mp3'], check=True)
print('mix.wav', D, 's')
