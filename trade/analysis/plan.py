# «تداول» — the grid and the preview audio. Writes data/audio.json (Thunder, 95 BPM, film beats k·P from 0),
# data/lyrics.json (one placeholder line: this reel has no voice), audio/voiceover.mp3 (the bed, for the preview player).
# The bed itself (audio/bed.wav) and data/music.json come from analysis/bed.py.
import json, os, subprocess
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = json.load(open(f'{root}/data/music.json'))
P, D = m['P'], m['D']
b = lambda k: round(k * P, 4)
beats, down, k = [], [], 0
while k * P < D:
    beats.append(b(k))
    if k % 4 == 0: down.append(b(k))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": round(60 / P, 3), "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": "music: Mixkit 318 Thunder (bed.py)"}, open(f'{root}/data/audio.json', 'w'))
json.dump({'source': 'plan.py', 'lines': [{'text': 'تداول', 'start': 5.7, 'end': 7.6, 'words': [{'w': 'تداول', 'start': 5.7, 'end': 7.6}]}]},
          open(f'{root}/data/lyrics.json', 'w'), ensure_ascii=False, indent=1)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{root}/audio/bed.wav', '-ar', '48000', '-b:a', '256k', f'{root}/audio/voiceover.mp3'], check=True)
print('D', D, 'beats', len(beats))
