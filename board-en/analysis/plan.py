# «الرقعة» (English edition: The Board) — the master timing. Every event of the film comes from here: the voice lines are placed on the music's beat grid
# (Mixkit 370, 120 BPM: the drop lands on film 6.0 s), the rounds (a die throw, then the knight's L-move landing on a beat, then
# the line and its card) follow the lines, the payoff runs on the breakdown, a digital silence, and the hit on the second drop.
# Writes data/plan.json (events + the music edit), data/lyrics.json (word timings: whisper on the takes when vo/words.json
# exists, else the letters' share of an estimated duration), data/audio.json (the grid + duration) and audio/voiceover.mp3 (preview).
#   python3 analysis/plan.py            (vo/lines/NN.wav + vo/words.json when the voice exists; estimates otherwise)
import json, math, os, re, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BEAT = 0.5                    # 120 BPM
DROP = 6.0                    # film time of the first drop (music src 32.07)
SRC_DROP1, SRC_DROP2, SRC_BREAK, SRC_DROP3 = 32.07, 48.07, 64.07, 80.18
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plan_lines import LINES
ceil_b = lambda t: math.ceil(t / BEAT - 1e-6) * BEAT
plain = lambda s: re.sub(r'[ً-ْٰ]', '', s)

# ---- the takes: their durations and word timings (vo/words.json: [{"line": i, "words": [{"w","start","end"}...], "dur"}])
wp = f'{ROOT}/vo/words.json'
VO = {d['line']: d for d in json.load(open(wp))} if os.path.exists(wp) else {}
def est(i):
    s = plain(LINES[i]); n = len(re.sub(r'[^\w]', '', s)); pauses = s.count('…') * 0.35 + s.count('،') * 0.15 + s.count(':') * 0.2
    return round(0.35 + n * 0.068 + pauses, 2)
dur = [VO[i]['dur'] if i in VO else est(i) for i in range(len(LINES))]

place = {}
# ---- the hook (the strings, before the drop): the die line, then the knight line
place[0] = 0.55
place[1] = max(place[0] + dur[0] + 0.32, DROP - 0.45 - dur[1])
# ---- the rounds: [die thrown at t0] → [knight lifts t0+0.5] → lands t0+1.0 (on a beat); the line starts while it is in the air
rounds, t0 = [], DROP
for k in range(6):
    i = 2 + k
    land = t0 + 1.0
    place[i] = land - 0.3
    end = max(ceil_b(place[i] + dur[i] + 0.3), t0 + 3.5)   # a card needs ~2.5 s on screen
    rounds.append({'k': k, 't0': t0, 'die': [t0, t0 + 0.78], 'jump': [t0 + 0.5, land], 'land': land, 'line': place[i], 'lineEnd': place[i] + dur[i], 'end': end})
    t0 = end
# the rounds region ends on a bar (2 s) so the breakdown comes in on a downbeat
P = math.ceil((t0 - DROP) / 2 - 1e-6) * 2 + DROP
rounds[-1]['end'] = P
# ---- the payoff (the breakdown): the crane, the two lines, the die falls off, a beat of silence, the hit
place[8] = P + 0.45
place[9] = place[8] + dur[8] + 0.38
top = place[9] + dur[9]
die_fall = [top - 0.3, top + 0.6]   # the die rolls off while «واحدة» rings (Ali 12-06: the wait after it read as a frozen video)
HIT = ceil_b(top + 0.9)         # the hit (second drop's downbeat, src 80.18): ~1.2 s after the line, the camera pushing in all the way
S = HIT - BEAT / 2              # the silence: a quarter of a second (a suck before the hit, not a stop)
place[10] = HIT + 0.12
place[11] = place[10] + dur[10] + 0.55
D = round(place[11] + dur[11] + 2.4, 2)

# ---- the music edit: film [a, b) plays source from s
reg = DROP + 14.0
music = [[0.0, DROP, SRC_DROP1 - DROP]]
if P <= reg: music.append([DROP, P, SRC_DROP1])
else: music += [[DROP, reg, SRC_DROP1], [reg, P, SRC_DROP2]]
music += [[P, S, SRC_BREAK], [HIT, D, SRC_DROP3]]

# ---- lyrics: words timed by the takes, or by their letters' share
lines = []
for i, text in enumerate(LINES):
    a = place[i]
    if i in VO:
        ws = [{'w': w['w'], 'start': round(a + w['start'], 3), 'end': round(a + w['end'], 3)} for w in VO[i]['words']]
    else:
        toks = text.split(); wt = [len(plain(t)) + 1.5 for t in toks]; tot = sum(wt); acc = a; ws = []
        for t_, w_ in zip(toks, wt):
            d = dur[i] * w_ / tot; ws.append({'w': t_, 'start': round(acc, 3), 'end': round(acc + d * 0.92, 3)}); acc += d
    lines.append({'text': text, 'start': ws[0]['start'], 'end': ws[-1]['end'], 'words': ws})
json.dump({'source': 'whisper' if VO else 'estimate', 'lines': lines}, open(f'{ROOT}/data/lyrics.json', 'w'), ensure_ascii=False, indent=1)

plan = {'D': D, 'beat': BEAT, 'drop': DROP, 'hook': {'l0': place[0], 'l1': place[1]}, 'rounds': rounds,
        'payoff': {'P': P, 'l8': place[8], 'l9': place[9], 'top': top, 'dieFall': die_fall, 'silence': S, 'hit': HIT, 'l10': place[10], 'l11': place[11]},
        'music': music, 'place': place, 'dur': dur}
json.dump(plan, open(f'{ROOT}/data/plan.json', 'w'), indent=1)

# ---- the cards' clips (our reels, cut at keyframes into footage/src/local_<id>.mp4): film window where each one plays
MEM = [('aiflow', 2.283333), ('hesit', 0.3), ('ctx', 3.2), ('goldwhy', 1.6), ('plan', 1.633333), ('acad', 0.333333)]   # EN reels (/root/board-reel-20261206/en/cuts.tsv)   # source t0 in the cut file
cl = {'_note': 'the cards: windows of our own reels (4K finals, cut at a keyframe with -c copy; t0 = window start in the cut file). use = film seconds the card plays.'}
for (cid, s0), r in zip(MEM, rounds):
    # dur covers the card's whole life (lands → sinks, ≤ end+0.45) inside what the cut file has after t0
    flen = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{ROOT}/footage/src/local_{cid}.mp4']))
    cl[cid] = {'final': f'local/{cid}.mp4', 't0': s0, 'dur': round(min(r['end'] + 0.5 - r['land'], flen - s0 - 0.1), 2), 'use': [round(r['land'] - 0.2, 2), round(r['end'] + 0.6, 2)]}
json.dump(cl, open(f'{ROOT}/footage/clips.json', 'w'), indent=1)

beats, down, k = [], [], 0
while k * BEAT < D:
    beats.append(round(k * BEAT, 3))
    if k % 4 == 0: down.append(round(k * BEAT, 3))
    k += 1
z = [0.0] * (int(D * 100) + 1)
json.dump({"duration": D, "bpm": 120, "beat_period": BEAT, "time_signature": 4, "beats": beats, "downbeats": down, "sections": [], "fps": 100,
           "rms": z, "vocal": z, "low": z, "mid": z, "high": z, "drums": z, "bass": z, "other": z, "onsets": {"vocal": [], "kick": [], "snare": [], "hat": []},
           "notes": "music: Mixkit 370 (plan.py)"}, open(f'{ROOT}/data/audio.json', 'w'))
mixp = f'{ROOT}/audio/mix.wav'
src = mixp if os.path.exists(mixp) else None
if src: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ar', '48000', '-b:a', '256k', f'{ROOT}/audio/voiceover.mp3'], check=True)
else: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', str(D), '-b:a', '128k', f'{ROOT}/audio/voiceover.mp3'], check=True)
print('D', D, 'P', P, 'silence', S, 'hit', HIT)
for i in range(len(LINES)): print(f'{i:2d} {place[i]:6.2f} +{dur[i]:.2f}  {LINES[i]}')
for r in rounds: print('round', r['k'], r['t0'], '→', r['end'], 'land', r['land'])
print('music', music)
