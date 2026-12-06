# The voice: cut the chosen Gemini TTS take into one clip per line (plan.py places every line on its own beat).
# Word stamps: Groq whisper-large-v3 on the take, aligned to the display tokens of plan.LINES by spelling (difflib), so a
# mis-heard word keeps the script's form; each line's edges are snapped to the take's real pauses (silencedetect).
# Writes vo/lines/NN.wav (48 kHz mono) and vo/words.json [{line, dur, words:[{w,start,end}] (seconds from the clip's start)}].
#   python3 analysis/vo_cut.py <take.wav> <from s (skip a style line read aloud)>
import difflib, json, os, re, subprocess, sys, unicodedata
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'analysis'))
TAKE, A = sys.argv[1], float(sys.argv[2])
import importlib.util
spec = importlib.util.spec_from_file_location('planmod', os.path.join(ROOT, 'analysis/plan_lines.py')); pm = importlib.util.module_from_spec(spec); spec.loader.exec_module(pm)
LINES = pm.LINES
SR = 48000
def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))
    s = re.sub(r'[إأآا]', 'ا', s).replace('ة', 'ه').replace('ى', 'ي')
    s = s.lower()
    if s.startswith('vexoda'): return 'فيكسودا'
    return re.sub(r'[^ء-يa-z0-9]', '', s)
W = [w for w in json.load(open(TAKE[:-4] + '.words.json'))['words'] if w['start'] >= A - 0.05]
toks = [(li, t) for li, l in enumerate(LINES) for t in l.split()]
a = [norm(t) for _, t in toks]; b = [norm(w['word']) for w in W]
times = [None] * len(toks)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
    if tag == 'equal' or (tag == 'replace' and i2 - i1 == j2 - j1):
        for k in range(i2 - i1): times[i1 + k] = (W[j1 + k]['start'], W[j1 + k]['end'])
    elif tag == 'replace':
        s0, s1 = W[j1]['start'], W[j2 - 1]['end']
        for k in range(i2 - i1): times[i1 + k] = (s0 + (s1 - s0) * k / (i2 - i1), s0 + (s1 - s0) * (k + 1) / (i2 - i1))
    if tag != 'equal': print('ALIGN', tag, [toks[i][1] for i in range(i1, i2)], [W[j]['word'] for j in range(j1, j2)])
miss = [toks[i][1] for i, t in enumerate(times) if t is None]
if miss: raise SystemExit(f'unaligned: {miss}')
# the take's pauses
err = subprocess.run(['ffmpeg', '-hide_banner', '-i', TAKE, '-af', 'silencedetect=noise=-42dB:d=0.12', '-f', 'null', '-'], capture_output=True, text=True).stderr
sil = list(zip([float(x) for x in re.findall(r'silence_start: ([0-9.]+)', err)], [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', err)]))
raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', TAKE, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'])
x = np.frombuffer(raw, np.float32)
os.makedirs(os.path.join(ROOT, 'vo/lines'), exist_ok=True)
# line boundaries = the take's pauses: between line i and i+1, the longest pause near whisper's boundary (no pause there: the
# quietest 20 ms within ±0.2 s); a line runs from the end of the pause before it to the start of the pause after it
env = np.sqrt(np.convolve(x * x, np.ones(int(0.02 * SR)) / int(0.02 * SR), mode='same'))
first = lambda li: times[[i for i in range(len(toks)) if toks[i][0] == li][0]][0]
last = lambda li: times[[i for i in range(len(toks)) if toks[i][0] == li][-1]][1]
bounds = []
for li in range(len(LINES) - 1):
    m = (last(li) + first(li + 1)) / 2
    cand = [(q - p, p, q) for p, q in sil if q - p >= 0.3 and p - 0.45 <= m <= q + 0.45]
    if cand: _, p, q = max(cand); bounds.append((p, q))
    else:
        a_, b_ = int((m - 0.2) * SR), int((m + 0.2) * SR); k = a_ + int(np.argmin(env[a_:b_])); bounds.append((k / SR, k / SR)); print('no pause after line', li, 'cut at', round(k / SR, 3))
head = [q for p, q in sil if q <= first(0) + 0.2 and q >= first(0) - 0.8]
tail = [p for p, q in sil if p >= last(len(LINES) - 1) - 0.3]
clamp01 = lambda v, a, b: min(max(v, a), b)
out = []
for li, l in enumerate(LINES):
    ix = [i for i in range(len(toks)) if toks[i][0] == li]
    s0 = bounds[li - 1][1] if li > 0 else (head[-1] if head else first(0))
    s1 = bounds[li][0] if li < len(LINES) - 1 else (tail[0] if tail else last(li))
    tight0 = li > 0 and bounds[li - 1][0] == bounds[li - 1][1]; tight1 = li < len(LINES) - 1 and bounds[li][0] == bounds[li][1]
    a0, a1 = (s0 if tight0 else max(0, s0 - 0.06)), (s1 if tight1 else s1 + 0.12)   # no pause there: cut exactly, nothing of the next word
    seg = x[int(a0 * SR):int(a1 * SR)].copy()
    fi, fo = int(0.012 * SR), int((0.025 if tight1 else 0.09) * SR)
    seg[:fi] *= np.linspace(0, 1, fi); seg[-fo:] *= np.linspace(1, 0, fo)
    p = os.path.join(ROOT, f'vo/lines/{li:02d}.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', p], input=seg.tobytes(), check=True)
    ws = [{'w': toks[i][1], 'start': round(clamp01(times[i][0], s0, s1) - a0, 3), 'end': round(clamp01(min(times[i][1], times[i][0] + 0.8), s0, s1) - a0, 3)} for i in ix]
    ws[-1]['end'] = round(min(ws[-1]['end'], a1 - a0 - 0.1), 3)
    out.append({'line': li, 'dur': round(a1 - a0, 3), 'src': [round(a0, 3), round(a1, 3)], 'words': ws})
    print(f'{li:2d} {a0:6.2f}-{a1:6.2f} ({a1 - a0:4.2f}s)  {l}')
json.dump(out, open(os.path.join(ROOT, 'vo/words.json'), 'w'), ensure_ascii=False, indent=1)
