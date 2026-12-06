# The music's beat grid for the plates (data/audio.json). Mixkit 173 «Better Times are Coming» (Mixkit free licence),
# 120 BPM: beats at src 0.154 + k·0.5 s, bars on k % 4 == 1 (the kick); its breakdown runs src 24.65 → 38.65 and the full
# groove comes back on src 38.654. S0 lands that return on the first word of line 3 («لكنْ» / "But"); D = the end card + 3.3 s.
# The bed itself is laid by sfx_mix.py (music_bus), from the same S0.
import json, sys
LY = json.load(open('data/lyrics.json', encoding='utf-8'))['lines']
RET, P, PH = 38.654, 0.5, 0.154
S0 = round(RET - LY[3]['words'][0]['start'], 4)
D = round(float(sys.argv[1]) if len(sys.argv) > 1 else LY[8]['end'] + 0.3 + 3.3, 2)
beats, down, k = [], [], 0
while PH + k * P - S0 < D:
    e = PH + k * P - S0
    if e >= 0:
        beats.append(round(e, 4))
        if k % 4 == 1: down.append(round(e, 4))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": 60 / P, "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": f"music: Mixkit 173 from src {S0}", "music_src0": S0}, open('data/audio.json', 'w'))
print('ok D', D, 'S0', S0, 'beats', len(beats), 'first downbeat', down[0])
