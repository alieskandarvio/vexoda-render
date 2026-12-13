# «سباق 2026»: the beat grid, the captions and the music bed.
#   python3 analysis/plan.py [ar|en]
# Writes data/race-plan.json (P, duration, caps — what the scene reads), data/lyrics.json + data/audio.json (what the engine
# reads) and audio/bed.wav (the music cut to the film: from src S0, the film's beat 0 on a downbeat).
import json, os, subprocess, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ar'
AR = LANG == 'ar'
M = json.load(open(f'{root}/analysis/music.json'))      # {id, src, P, S0, note}
P, S0 = M['P'], M['S0']
b = lambda k: round(k * P, 4)
D = round(b(62) + 0.4, 3)                                # hook · six · race · reveal · table · the app · lockup
D = M.get('D', D)
# [id, t0, t1, line 1 (small), line 2 (big), t2]
CAP = [
    ['c1', b(1.5), b(4.5) - 0.12, '' if AR else '', '100 دولار في 1 يناير 2026…' if AR else '$100 on 1 January 2026…'],
    ['c2', b(4.5), b(8) - 0.1, '', 'في أيّ سوقٍ كانت ستكبر أكثر؟' if AR else 'Where would it have grown the most?'],
    ['c3', b(9), b(14) - 0.15, 'ستّة أسواق.' if AR else 'Six markets.', 'خمّن الرابح قبل النهاية.' if AR else 'Guess the winner before the end.'],
    ['c4', b(42) + 0.62, b(48) - 0.12, 'الرابح…' if AR else 'The winner…', 'لم يكن البيتكوين ولا الذهب.' if AR else 'wasn’t bitcoin. Or gold.'],
    ['c5', b(48) + 0.1, b(54) - 0.12, 'النتيجة النهائية' if AR else 'The final result', 'النفط أولًا… والكريبتو في القاع.' if AR else 'Oil first… crypto last.'],
    ['c6', b(54) + 0.3, b(58) - 0.12, 'كلّ هذه الأسواق…' if AR else 'All of these markets…', 'في تطبيقٍ واحد.' if AR else 'in one app.'],
]
CAP = [c for c in CAP if c[3] or c[4]]
caps = []
for i, a, z, l1, l2 in CAP:
    if not l1: l1, l2 = l2, ''
    caps.append({'id': i, 't0': a, 't1': round(z, 3), 'l1': l1, 'l2': l2, 't2': round(a + 0.25, 3)})
json.dump({'lang': LANG, 'P': P, 'S0': S0, 'duration': D, 'music': M.get('note', ''), 'caps': caps}, open(f'{root}/data/race-plan.json', 'w'), ensure_ascii=False, indent=1)
lines = []
for cp in caps:
    txt = ' '.join(x for x in (cp['l1'], cp['l2']) if x); ws = txt.split()
    words = [{'w': w, 'start': round(cp['t0'] + k * 0.07, 3), 'end': round(cp['t0'] + k * 0.07 + 0.3, 3)} for k, w in enumerate(ws)]
    lines.append({'text': txt, 'start': words[0]['start'], 'end': cp['t1'], 'words': words})
json.dump({'source': 'plan.py (captions on the beat grid)', 'lines': lines}, open(f'{root}/data/lyrics.json', 'w'), ensure_ascii=False, indent=1)
beats, down, k = [], [], 0
while k * P < D:
    beats.append(b(k))
    if k % 4 == 0: down.append(b(k))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": round(60 / P, 3), "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": M.get('note', ''), "music_src0": S0}, open(f'{root}/data/audio.json', 'w'))
os.makedirs(f'{root}/audio', exist_ok=True)
if M.get('src') and os.path.exists(M['src']):
    fc = (f"[0:a]atrim={S0}:{S0 + D + 0.2},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,"
          f"afade=t=out:st={D - 0.7}:d=0.7:curve=qsin,atrim=0:{D},aresample=48000[o]")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', M['src'], '-filter_complex', fc, '-map', '[o]', '-ac', '2', f'{root}/audio/bed.wav'], check=True)
else:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=stereo', '-t', str(D), f'{root}/audio/bed.wav'], check=True)
print('plan ok', LANG, 'P', P, 'D', D, [(c['id'], c['t0'], c['t1']) for c in caps])
