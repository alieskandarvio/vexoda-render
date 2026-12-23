# «الرافعة» (the lever / the crane): the music's hits, the captions and the music bed.
#   python3 analysis/plan.py [ar|en] [duration]
# Writes data/lever-plan.json (hits, caps — what the scene reads), data/lyrics.json + data/audio.json (what the engine reads)
# and audio/bed.wav (the music cut to the film from src S0).
import json, os, subprocess, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ar'
AR = LANG == 'ar'
M = json.load(open(f'{root}/analysis/music.json'))
P, S0, H = M['P'], M['S0'], M['hits']
D = float(sys.argv[2]) if len(sys.argv) > 2 else M['D_trial']
# [id, t0, t1, small line, big line]
CAP = [
    ['c1', H[0] - 0.05, H[1] - 0.25, 'الرافعة…' if AR else 'Leverage…', 'أقوى أداةٍ في التداول.' if AR else 'the most powerful tool in trading.'],
]
caps = [{'id': i, 't0': round(a, 3), 't1': round(z, 3), 'l1': l1, 'l2': l2, 't2': round(a + 0.62, 3)} for i, a, z, l1, l2 in CAP]
LAB = {'base': ('رأس المال' if AR else 'Capital'), 'cargo': ('حجم الصفقة' if AR else 'Position size'), 'arm': ('الرافعة' if AR else 'Leverage')}
json.dump({'lang': LANG, 'P': P, 'S0': S0, 'duration': D, 'hits': H, 'music': M.get('note', ''), 'caps': caps, 'labels': LAB},
          open(f'{root}/data/lever-plan.json', 'w'), ensure_ascii=False, indent=1)
lines = []
for cp in caps:
    txt = ' '.join(x for x in (cp['l1'], cp['l2']) if x); ws = txt.split()
    words = [{'w': w, 'start': round(cp['t0'] + k * 0.07, 3), 'end': round(cp['t0'] + k * 0.07 + 0.3, 3)} for k, w in enumerate(ws)]
    lines.append({'text': txt, 'start': words[0]['start'], 'end': cp['t1'], 'words': words})
json.dump({'source': 'plan.py (captions on the music hits)', 'lines': lines}, open(f'{root}/data/lyrics.json', 'w'), ensure_ascii=False, indent=1)
beats, down, k = [], [], 0
while k * P < D:
    beats.append(round(k * P, 4))
    if k % 4 == 0: down.append(round(k * P, 4))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": round(60 / P, 3), "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": M.get('note', ''), "music_src0": S0}, open(f'{root}/data/audio.json', 'w'))
os.makedirs(f'{root}/audio', exist_ok=True)
fc = (f"[0:a]atrim={S0}:{S0 + D + 0.2},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,"
      f"afade=t=out:st={D - 0.5}:d=0.5:curve=qsin,atrim=0:{D},aresample=48000[o]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', M['src'], '-filter_complex', fc, '-map', '[o]', '-ac', '2', f'{root}/audio/bed.wav'], check=True)
print('plan ok', LANG, 'D', D, caps)
