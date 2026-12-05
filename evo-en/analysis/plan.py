# «من المقايضة إلى شاشتك» — the edit on the music's grid. Mixkit 543 «A New Life» (Mixkit free licence): 128 BPM, beats at
# src 24.674 + k·0.4688 s (bars on k % 4 == 0, 4-bar phrases loud on their first bar); its build runs src 9.67 → 24.67, the full
# orchestra lands on src 24.674. The film starts 32 beats before that (S0 = src 9.672), so the drop falls on film beat 32 — the
# rice grains turning into candlesticks. At film beat 64 (a phrase start) the bed jumps to the song's last phrase (src 69.679),
# whose first downbeat is the touch, and decays under the logo.
# Writes data/evo.json (eras + captions in seconds), data/lyrics.json (the captions as timed lines), data/audio.json (the grid),
# audio/bed.wav + audio/voiceover.mp3 (the bed, for the preview player).
import json, subprocess, sys, os
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ar'
P, PH = 0.4688, 24.674
S0 = round(PH - 32 * P, 4)              # 9.6724
JUMP_B, SRC_B = 64, 69.679              # film beat where the bed jumps, and the src time it jumps to
D = round(80 * P + 2.0, 3)              # beat 80 + the tail
b = lambda k: round(k * P, 4)           # film seconds of beat k
AR = LANG == 'ar'
# era: [id, beat in, beat out, year, title, sub]
E = [
  ['e0', 0, 4, '', 'قبلَ أن يوجدَ المال…' if AR else 'Before money existed…', ''],
  ['e0b', 4, 8, '', 'كانت المقايضة.' if AR else 'there was barter.', 'قمحٌ مقابلَ غنم' if AR else 'Grain for sheep'],
  ['e1', 8, 12, '3000 ق.م' if AR else '3000 BC', 'بلاد الرافدين' if AR else 'Mesopotamia', 'أوّل سجلّات التجارة على ألواح الطين' if AR else 'The first trade records, on clay tablets'],
  ['e2', 12, 15, '600 ق.م' if AR else '600 BC', 'ليديا' if AR else 'Lydia', 'أوّل عملة معدنية' if AR else 'The first metal coin'],
  ['e2b', 15, 18, '697م' if AR else 'AD 697', 'الدينار الذهبي' if AR else 'The gold dinar', 'عملة الدولة الأموية' if AR else 'Coin of the Umayyad state'],
  ['e3', 18, 22, 'القرن 13' if AR else '13th c.', 'طريق الحرير' if AR else 'The Silk Road', 'قوافل تصل الشرق بالغرب' if AR else 'Caravans linking East and West'],
  ['e4', 22, 25, 'القرن 16' if AR else '16th c.', 'الصرّافون' if AR else 'Money changers', 'المال يُوزَن ويُدوَّن' if AR else 'Money weighed and recorded'],
  ['e5', 25, 29, '1602', 'أمستردام' if AR else 'Amsterdam', 'أوّل أسهم تُتداوَل في بورصة' if AR else 'The first shares traded on an exchange'],
  ['e6', 29, 32, '1730', 'أوساكا' if AR else 'Osaka', 'سوق الأرز… أوّل سوق للعقود الآجلة' if AR else 'The rice market: the first futures exchange'],
  ['e6b', 32, 36, '', 'ومن اليابان… وُلدت الشموع' if AR else 'And from Japan… candlesticks', 'لغة الرسوم البيانية حتى اليوم' if AR else 'The language of charts to this day'],
  ['e7', 36, 40, '1867', 'شريط الأسعار' if AR else 'The stock ticker', 'السعر يصل لحظةً بلحظة' if AR else 'Prices, moment by moment'],
  ['e8', 40, 44, 'القرن 20' if AR else '20th c.', 'صالات التداول' if AR else 'Trading floors', 'صراخٌ وإشاراتٌ بالأيدي' if AR else 'Shouts and hand signals'],
  ['e9', 44, 48, '1971', 'ناسداك' if AR else 'NASDAQ', 'أوّل بورصة إلكترونية' if AR else 'The first electronic exchange'],
  ['e10', 48, 52, 'التسعينيّات' if AR else '1990s', 'الإنترنت' if AR else 'The internet', 'التداول من شاشة الحاسوب' if AR else 'Trading from a computer screen'],
  ['e11', 52, 60, 'اليوم' if AR else 'Today', 'الأسواق كلّها في جيبك' if AR else 'Every market in your pocket', ''],
  ['e12', 60, 64, '', 'آلاف السنين…' if AR else 'Thousands of years…', ''],
  ['e13', 64, 68, '', '…في لمسةٍ واحدة.' if AR else '…in a single touch.', ''],
  ['end', 68, 80, '', 'من المقايضة… إلى شاشتك.' if AR else 'From barter… to your screen.', ''],
]
eras = [{'id': i, 'b0': b0, 'b1': b1, 't0': b(b0), 't1': b(b1), 'year': y, 'title': t, 'sub': s} for i, b0, b1, y, t, s in E]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
json.dump({'lang': LANG, 'P': P, 'S0': S0, 'jump': {'beat': JUMP_B, 'src': SRC_B}, 'duration': D, 'eras': eras}, open(f'{root}/data/evo.json', 'w'), ensure_ascii=False, indent=1)
# the captions as lines (title words spread over the first beat) — the preview shows them, the plate reads evo.json
lines = []
for e in eras:
    txt = ' '.join(x for x in (e['year'], e['title']) if x)
    ws = txt.split(); t0 = e['t0'] + 0.08
    words = [{'w': w, 'start': round(t0 + i * 0.07, 3), 'end': round(t0 + i * 0.07 + 0.3, 3)} for i, w in enumerate(ws)]
    lines.append({'text': txt, 'start': words[0]['start'], 'end': round(e['t1'] - 0.05, 3), 'words': words})
json.dump({'source': 'plan.py (captions on the beat grid)', 'lines': lines}, open(f'{root}/data/lyrics.json', 'w'), ensure_ascii=False, indent=1)
# the grid
beats, down, k = [], [], 0
while k * P < D:
    beats.append(b(k));
    if k % 4 == 0: down.append(b(k))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": round(60 / P, 3), "beat_period": P, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": f"music: Mixkit 543 from src {S0}, jumps at beat {JUMP_B} to src {SRC_B}", "music_src0": S0}, open(f'{root}/data/audio.json', 'w'))
# the bed: A = src [S0, S0 + 64 beats), B = src [SRC_B, …) from film b(64); 25 ms equal-power seam; B fades over the last 2.4 s
src = '/root/evo-reel-20261205/music/m543.mp3'
ta = b(JUMP_B); tb = D - ta
fc = (f"[0:a]atrim={S0}:{S0 + ta + 0.025},asetpts=PTS-STARTPTS[a];[0:a]atrim={SRC_B - 0.0}:{SRC_B + tb},asetpts=PTS-STARTPTS,"
      f"afade=t=out:st={tb - 2.4}:d=2.4:curve=qsin[bb];[a][bb]acrossfade=d=0.025:c1=qsin:c2=qsin,aresample=48000[o]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', fc, '-map', '[o]', '-ac', '2', f'{root}/audio/bed.wav'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{root}/audio/bed.wav', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=14', '-ar', '48000', '-b:a', '256k', f'{root}/audio/voiceover.mp3'], check=True)
print('S0', S0, 'D', D, 'drop film', b(32), 'jump', ta, 'touch', b(64))
