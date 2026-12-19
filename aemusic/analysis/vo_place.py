# The voiceover, line by line: each script line is cut from the chosen Gemini TTS take (Charon) at the take's own silences
# and placed at its own film time (data/vo_place.json: {"take": ..., "lines": [[src_start, src_end, film_start], ...]}), so
# every pause in the edit is ours (the music's grid) and no cut ever lands inside a word. Word times come from the take's
# Groq whisper-large-v3 stamps (the 41 script words, in order), trimmed so a word never runs over a silence.
# Writes audio/voiceover-src.wav (48 kHz mono, the edit's clock), audio/voiceover.mp3 (preview) and data/lyrics.json.
#   python3 analysis/vo_place.py            (run from the project folder)
import json, subprocess, wave
import numpy as np

SR = 48000
cfg = json.load(open('data/vo_place.json'))
TAKE = cfg['take']
lines = [l.strip() for l in open('data/script.txt', encoding='utf-8') if l.strip()]
toks = [(li, t) for li, l in enumerate(lines) for t in l.split()]
W = json.load(open(TAKE + '.words.json'))['words']
spans = cfg['lines']
assert len(spans) == len(lines), (len(spans), len(lines))
W = [w for w in W if w['start'] >= spans[0][0] - 0.2]
assert len(W) >= len(toks), (len(W), len(toks))
W = W[:len(toks)]

# silences of the take (for trimming the word ends)
r = subprocess.run(['ffmpeg', '-nostdin', '-i', TAKE + '.wav', '-af', 'silencedetect=noise=-38dB:d=0.08', '-f', 'null', '-'],
                   capture_output=True, text=True)
sil, cur = [], None
for ln in r.stderr.splitlines():
    if 'silence_start:' in ln: cur = float(ln.split('silence_start:')[1].split()[0])
    elif 'silence_end:' in ln and cur is not None: sil.append((cur, float(ln.split('silence_end:')[1].split()[0]))); cur = None

wv = wave.open(TAKE + '.wav'); sr0 = wv.getframerate()
x = np.frombuffer(wv.readframes(wv.getnframes()), np.int16).astype(np.float32) / 32768
total = max(f + (e - s) for s, e, f in spans) + cfg.get('tail', 0.5)
y = np.zeros(int(total * sr0) + 1, np.float32)
out = []
for li, (s, e, f) in enumerate(spans):
    seg = x[int(s * sr0):int(e * sr0)].copy()
    fi, fo = int(0.012 * sr0), int(0.05 * sr0)
    seg[:fi] *= np.linspace(0, 1, fi); seg[-fo:] *= np.linspace(1, 0, fo)
    k = int(f * sr0); y[k:k + len(seg)] += seg
    ws = []
    idx = [i for i in range(len(toks)) if toks[i][0] == li]
    for n, i in enumerate(idx):
        w = W[i]; a, b = w['start'], w['end']
        nxt = W[idx[n + 1]]['start'] if n + 1 < len(idx) else e
        b = min(b, max(nxt, a + 0.08), a + 0.75)
        for s0, s1 in sil:                      # a word never starts inside (or a hair before) a silence, nor runs into one
            if s0 - 0.12 <= a < s1 - 0.05 and s1 < b: a = s1
        for s0, s1 in sil:
            if a + 0.05 < s0 < b: b = s0
        a, b = max(a, s), min(b, e)
        if b < a + 0.08: b = min(a + 0.3, e)
        ws.append({'w': toks[i][1], 'start': round(a - s + f, 3), 'end': round(b - s + f, 3)})
    out.append({'text': lines[li], 'start': ws[0]['start'], 'end': ws[-1]['end'], 'words': ws})
json.dump({'source': f'{TAKE} placed by data/vo_place.json', 'lines': out}, open('data/lyrics.json', 'w'), ensure_ascii=False, indent=1)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr0), '-ac', '1', '-i', '-', '-ar', str(SR), 'audio/voiceover-src.wav'],
               input=y.tobytes(), check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'audio/voiceover-src.wav', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '2',
                'audio/voiceover.mp3'], check=True)
for l in out: print(f"{l['start']:6.2f}-{l['end']:6.2f}  {l['text']}   " + ' '.join(f"{w['w']}@{w['start']:.2f}" for w in l['words']))
print('vo length', round(total, 2))
# the voice's loudness at 100 fps (0..1), for anything on screen that breathes with the voice (the hook's waveform)
hop = sr0 // 100
env = np.sqrt(np.convolve(y ** 2, np.ones(hop * 3) / (hop * 3), 'same')[::hop])
env = np.clip(env / (np.percentile(env[env > 1e-4], 98) + 1e-9), 0, 1.2)
json.dump({'fps': 100, 'env': [round(float(v), 3) for v in env]}, open('data/vo-env.json', 'w'))
