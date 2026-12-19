# The music and the voice on one clock (12-19).
# Music: Mixkit 1012 «Take this Higher» (Michael Ramir C., Mixkit free licence), 123.99 BPM: beats at src 0.0252 + k·0.48392,
# bars on k % 4 == 0. Its build climbs in three steps (src 5.83 / 7.77 / 9.70) and the kick drops in on src 11.639 (beat 24).
# The edit starts the track so the drop lands on DROP (film time) — the lime morph out of «متابعة» — and the build's steps
# land on «أغنيتك» and «ارفعها».
# The edit's sections (film time, bars of 1.936 s): build −0.33 / 1.61 / 3.54 · DROP 5.48 → groove to 20.96 · a one-bar
# breakdown 20.96–22.90 (under «رابط واحد لكل أغنية…») · the second, fuller drop 22.90 (on «واحتفال بكل إنجاز»: the
# achievement) · full to the end (outro line 26.77, the logo 28.71, bars 30.64 / 32.58).
# Voice: each line's first word is put on a beat counted from the drop (PLAN), then analysis/vo_place.py cuts and places it.
# Writes data/audio.json (grid + the edit's envelopes, kick pulses after the drop) and data/vo_place.json, and runs vo_place.py.
#   python3 analysis/music_grid.py          (from the project folder; numpy + ffmpeg)
import json, subprocess
import numpy as np

SRC = 'audio/music1012.mp3'
P, PH = 0.48392, 0.0252
DROP_K = 24                          # the beat (in the source) where the kick comes in
DROP = 5.48                          # … lands here in the film
S0 = round(PH + DROP_K * P - DROP, 5)  # the source time at film 0
D = 32.6                             # the end card holds to the last downbeat (32.58), then fades
# beats from the drop at which each line's first word lands (L0 and L1 on the build's steps, L2 one beat after the drop)
PLAN = [-8, -4, 1, 8, 16, 24, 32, 44]

# ------------------------------------------------------------------ the grid (film time)
beats, down, k = [], [], 0
while PH + k * P - S0 < D:
    e = PH + k * P - S0
    if e >= 0:
        beats.append(round(e, 4))
        if k % 4 == 0: down.append(round(e, 4))
    k += 1

# ------------------------------------------------------------------ envelopes of the edit (100 fps), for anything that breathes with the music
SR = 24000
x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', str(S0), '-t', str(D), '-i', SRC, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32)
hop, n = SR // 100, 2048
fr = np.fft.rfftfreq(n, 1 / SR)
win = np.hanning(n).astype(np.float32)
frames = int(D * 100) + 1
bands = {'low': (20, 160), 'mid': (300, 3000), 'high': (4000, 12000)}
out = {k_: np.zeros(frames, np.float32) for k_ in ['rms', *bands]}
xp = np.pad(x, (n // 2, n))
for i in range(frames):
    seg = xp[i * hop:i * hop + n]
    if len(seg) < n: break
    out['rms'][i] = np.sqrt((seg ** 2).mean())
    sp = np.abs(np.fft.rfft(seg * win)) ** 2
    for b, (lo, hi) in bands.items(): out[b][i] = np.sqrt(sp[(fr >= lo) & (fr < hi)].sum())
for k_ in out:
    v = out[k_]; out[k_] = np.clip(v / (np.percentile(v[v > 0], 98) + 1e-9), 0, 1.2)
r3 = lambda a: [round(float(v), 3) for v in a]
kicks = [[b, 1.0] for b in beats if b >= DROP - 0.01]
json.dump({"duration": D, "bpm": round(60 / P, 3), "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down,
           "sections": [{"name": "build", "start": 0.0, "end": DROP}, {"name": "drop", "start": DROP, "end": D}],
           "fps": 100, "rms": r3(out['rms']), "low": r3(out['low']), "mid": r3(out['mid']), "high": r3(out['high']),
           "vocal": [0] * frames, "drums": r3(out['low']), "bass": r3(out['low']), "other": r3(out['mid']),
           "onsets": {"vocal": [], "kick": kicks, "snare": [], "hat": []},
           "drop": DROP, "music_src0": S0, "notes": f"music: Mixkit 1012 from src {S0}; the kick drops in at film {DROP}"},
          open('data/audio.json', 'w'))
print('grid ok: D', D, 'S0', S0, 'beats', len(beats), 'downbeats', down[:6], '…')

# ------------------------------------------------------------------ the voice: each line's first word on its beat
cfg = json.load(open('data/vo_place.json'))
def place(starts):
    cfg['lines'] = [[s, e, round(f, 4)] for (s, e, _), f in zip(cfg['lines'], starts)]
    json.dump(cfg, open('data/vo_place.json', 'w'), indent=1)
    subprocess.run(['python3', 'analysis/vo_place.py'], check=True, capture_output=True)
    return json.load(open('data/lyrics.json'))['lines']
# pass 1 finds where each line's first word sits inside its cut; pass 2 puts it on the beat
ly = place([float(i * 10) for i in range(len(cfg['lines']))])
off = [l['words'][0]['start'] - i * 10 for i, l in enumerate(ly)]
targets = [DROP + b * P for b in PLAN]
ly = place([t - o for t, o in zip(targets, off)])
for l, t in zip(ly, targets):
    print(f"{l['start']:6.2f}-{l['end']:6.2f} (beat {t:6.2f})  {l['text']}")
