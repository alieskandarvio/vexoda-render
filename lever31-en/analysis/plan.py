# «الرافعة» (the lever / the crane): the music's hits, the captions and the music bed.
#   python3 analysis/plan.py [ar|en] [duration]      (no duration = the full cut, D_full)
# Writes data/lever-plan.json (hits, T, caps — what the scene reads), data/lyrics.json + data/audio.json (what the engine reads)
# and audio/bed.wav (the music cut to the film).
#   film 0 → C (the drop, 17.299)   src S0 … S0+C                      (as the trial)
#   C → R0 (the slow-motion fall)   src S0+C …, slowed ×0.8 (pitch down) + low-pass
#   R0 → R1 (the rewind, 1 s)       that same slowed piece reversed, ×2.5
#   R1 → D                          src 42.0 …  (sparse heavy hits: 21.60 23.95 26.94 29.29/29.64 on film)
import json, os, subprocess, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ar'
AR = LANG == 'ar'
M = json.load(open(f'{root}/analysis/music.json'))
P, S0, H, T0 = M['P'], M['S0'], M['hits'], M['T']
D = float(sys.argv[2]) if len(sys.argv) > 2 else M['D_full']
C, R0, R1, J0 = T0['crack'], T0['r0'], T0['r1'], T0['j0src']
HB = [round(R1 + (s - J0), 3) for s in T0['hbsrc']]
T = {'C': C, 'R0': R0, 'R1': R1, 'HB': HB, 'D': D}
# [id, t0, t1, small line, big line, t of the big line]
CAP = [
    ['c1', H[0] - 0.05, H[1] - 0.25, 'الرافعة…' if AR else 'Leverage…', 'أقوى أداةٍ في التداول.' if AR else 'the most powerful tool in trading.', None],
    ['c2', H[7] - 0.05, 16.95, 'حركةُ نصفٍ بالمئة ضدّك…' if AR else 'A 0.5% move against you…', '× 200 = الحسابُ كلُّه.' if AR else '× 200 = the whole account.', H[7] + 0.75],
    ['c3', C + 0.3, R0 - 0.15, 'الرافعة تضاعف القوّة…' if AR else 'Leverage multiplies force…', 'في الاتجاهين.' if AR else '…both ways.', C + 1.05],
    ['c4', HB[0] + 0.05, HB[2] - 0.45, 'وقفُ الخسارة…' if AR else 'A stop loss…', 'صمّامُ الأمان.' if AR else 'the safety valve.', HB[1] + 0.05],
    ['c5', HB[2] + 0.1, HB[3] - 0.25, 'ابنِ صفقتك لتتحمّل.' if AR else 'Build your trade to hold.', '', None],
]
caps = [{'id': i, 't0': round(a, 3), 't1': round(z, 3), 'l1': l1, 'l2': l2, 't2': round(t2 if t2 else a + 0.62, 3)} for i, a, z, l1, l2, t2 in CAP if a < D]
LAB = {'base': ('رأس المال' if AR else 'Capital'), 'cargo': ('حجم الصفقة' if AR else 'Position size'), 'arm': ('الرافعة' if AR else 'Leverage'),
       'lev': ('الرافعة' if AR else 'Leverage'), 'gauge': ('إجهاد الذراع' if AR else 'Stress on the arm'), 'sl': ('وقف الخسارة' if AR else 'Stop loss'),
       'risk': ('تداول العقود بالرافعة المالية ينطوي على مخاطر عالية.' if AR else 'Leveraged trading carries a high level of risk.')}
json.dump({'lang': LANG, 'P': P, 'S0': S0, 'duration': D, 'hits': H, 'T': T, 'music': M.get('note', ''), 'caps': caps, 'labels': LAB},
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
SR = 48000
if D <= C:      # a short check (the trial): one piece
    fc = (f"[0:a]atrim={S0}:{S0 + D + 0.2},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,"
          f"afade=t=out:st={D - 0.5}:d=0.5:curve=qsin,atrim=0:{D},aresample={SR}[o]")
else:
    sm = T0['slowmo']; fall = R0 - C; src_fall = fall * sm
    rw = R1 - R0; spd = src_fall / rw
    fc = (f"[0:a]aresample={SR},asplit=4[a][b][c][d];"
          f"[a]atrim={S0}:{S0 + C},asetpts=PTS-STARTPTS[A];"
          # the fall: slowed (pitch with it), darker, a tail into the rewind
          f"[b]atrim={S0 + C}:{S0 + C + src_fall + 0.1},asetpts=PTS-STARTPTS,asetrate={SR * sm:.0f},aresample={SR},lowpass=f=1400,"
          f"afade=t=out:st={fall - 0.12}:d=0.14,atrim=0:{fall + 0.03},adelay={int(C * 1000)}|{int(C * 1000)}[B];"
          # the rewind: the same piece backwards, fast (pitch up)
          f"[c]atrim={S0 + C}:{S0 + C + src_fall},asetpts=PTS-STARTPTS,areverse,asetrate={SR * spd:.0f},aresample={SR},highpass=f=180,"
          f"volume=-4dB,afade=t=in:d=0.06,afade=t=out:st={rw - 0.12}:d=0.12,atrim=0:{rw},adelay={int(R0 * 1000)}|{int(R0 * 1000)}[R];"
          # the second half: the sparse heavy hits, to the end
          f"[d]atrim={J0}:{J0 + (D - R1) + 0.2},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={D - R1 - 0.5}:d=0.5:curve=qsin,"
          f"atrim=0:{D - R1},adelay={int(R1 * 1000)}|{int(R1 * 1000)}[E];"
          f"[A][B][R][E]amix=inputs=4:normalize=0:duration=longest,atrim=0:{D}[o]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', M['src'], '-filter_complex', fc, '-map', '[o]', '-ac', '2', f'{root}/audio/bed.wav'], check=True)
print('plan ok', LANG, 'D', D, 'T', T)
