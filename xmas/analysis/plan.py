# «شموع الميلاد» — the trial cut (beats 1→3) on the music's grid. Mixkit 1015 «A Christmas Hero» (Mixkit Stock Music Free
# Licence): ~122 BPM, beat period 0.492 s, bar downbeats at src 13.79 / 15.76 / 17.72 / 19.69 (a breath) and the full
# orchestra lands on src 21.66. The film starts 16 beats before that (S0 = src 13.788), so the drop falls on film beat 16 —
# the real candles freeze and become the real BTC candles of 23–25 Dec 2025.
# Writes data/xmas.json, data/lyrics.json (captions, for the preview), data/audio.json (the grid), audio/bed.wav, audio/voiceover.mp3.
import json, subprocess, sys, os
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ar'
AR = LANG == 'ar'
P, DROP = 0.492, 21.66
S0 = round(DROP - 16 * P, 4)
T6 = round(48 * P, 4)                    # the closing cut: the music jumps to its last four bars (src 76.764, bar 28 after the drop)
OUTRO = round(DROP + 28 * 4 * P, 4)      # 76.764 — 4-bar aligned with film beat 48; the piece dies away by src ~83.3
D = 30.3                                 # the whole reel
b = lambda k: round(k * P, 4)
CAP = [
  ['c1', 0.45, b(10) - 0.15, 'ليلةُ الميلاد…' if AR else 'Christmas Eve…', ''],
  ['c2', b(10) + 0.10, b(16) - 0.10, '…تُضاءُ الشموع.' if AR else '…the candles are lit.', ''],
  ['c3', b(16) + 0.35, b(25.5), 'وفي السوق…' if AR else 'And in the market…', 'للشمعةِ معنىً آخر.' if AR else 'a candle means something else.'],
  ['c4', b(26), b(36) - 0.12, 'العالمُ يحتفل…' if AR else 'The world was celebrating…', 'وبيتكوين لم يأخذ إجازة.' if AR else 'Bitcoin took no holiday.', b(30)],
  ['c5', b(36) + 0.45, b(48) - 0.12, 'وتطبيقُ فيكسودا…' if AR else 'And the VEXODA app…', 'بحُلّةِ الأعياد.' if AR else 'is dressed for the holidays.', b(37.5)],
  ['c6', b(48) + 0.75, D, 'ميلادٌ مجيد،' if AR else 'Merry Christmas,', 'وكلُّ عامٍ وأنتم بخير.' if AR else 'and a happy new year.', b(50)],
]
CAP = [c if len(c) == 6 else c + [c[1] + 0.22] for c in CAP]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
json.dump({'lang': LANG, 'P': P, 'S0': S0, 'duration': D, 'caps': [{'id': i, 't0': a, 't1': z, 'l1': l1, 'l2': l2, 't2': round(t2, 3)} for i, a, z, l1, l2, t2 in CAP]},
          open(f'{root}/data/xmas.json', 'w'), ensure_ascii=False, indent=1)
lines = []
for i, a, z, l1, l2, _t2 in CAP:
    txt = ' '.join(x for x in (l1, l2) if x); ws = txt.split()
    words = [{'w': w, 'start': round(a + k * 0.07, 3), 'end': round(a + k * 0.07 + 0.3, 3)} for k, w in enumerate(ws)]
    lines.append({'text': txt, 'start': words[0]['start'], 'end': round(z, 3), 'words': words})
json.dump({'source': 'plan.py (captions on the beat grid)', 'lines': lines}, open(f'{root}/data/lyrics.json', 'w'), ensure_ascii=False, indent=1)
beats, down, k = [], [], 0
while k * P < D:
    beats.append(b(k))
    if k % 4 == 0: down.append(b(k))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": round(60 / P, 3), "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": f"music: Mixkit 1015 from src {S0}", "music_src0": S0}, open(f'{root}/data/audio.json', 'w'))
src = f'{root}/music/m1015.mp3'
XF = 0.08   # the splice: the first part ends XF/2 after film beat 48, the outro starts XF/2 before its downbeat
fc = (f"[0:a]atrim={S0}:{S0 + T6 + XF / 2},asetpts=PTS-STARTPTS,afade=t=in:d=0.06[a1];"
      f"[0:a]atrim={OUTRO - XF / 2}:{OUTRO - XF / 2 + D - T6 + 0.3},asetpts=PTS-STARTPTS[a2];"
      f"[a1][a2]acrossfade=d={XF}:c1=qsin:c2=qsin,afade=t=out:st={D - 0.8}:d=0.8:curve=qsin,atrim=0:{D},aresample=48000[o]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', fc, '-map', '[o]', '-ac', '2', f'{root}/audio/bed.wav'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{root}/audio/bed.wav', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=14', '-ar', '48000', '-b:a', '256k', f'{root}/audio/voiceover.mp3'], check=True)
print('S0', S0, 'D', D, 'drop film', b(16), 'outro src', OUTRO, 'at film', T6)
