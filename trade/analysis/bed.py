# The music bed: Mixkit 318 «Thunder» (95 BPM, P = 0.63163 s), cut to the film's beat grid.
# Measured in the source: the 808 drop attacks at 20.212 s (beat 32), the break starts at beat 92 (58.130),
# the return hit attacks at 60.636 (beat 96).  Film beat k = k·P from 0.
#   film [0, B16)        = src [drop − 16P, drop)    the synth intro (keyboard, eye; the source's own pre-drop gap ≈ B14.5–B16)
#   film [B16, B32)      = src [drop, drop + 16P)    the 808s — the cards orbit
#   film [B32, B33.5)    = src [break, break + 1.5P) the break: the cards wind up
#   film [B33.5, B34)    = silence                    the hard stop (as in the reference)
#   film [B34, D)        = src [return, …)            the return hit — the logo; fades over the last 1.2 s
# → audio/bed.wav (44.1 kHz stereo) + data/music.json
import json, subprocess, numpy as np, os, sys
SR = 44100; P = 0.63163; DROP = 20.212; BRK = 58.130; RET = 60.636
D = float(sys.argv[1]) if len(sys.argv) > 1 else 25.6
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
raw = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-i', os.path.join(root, 'audio/music/m318.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'])
x = np.frombuffer(raw, np.float32).reshape(-1, 2)
B = lambda k: k * P
segs = [(0.0, DROP - 16 * P, B(16)), (B(16), DROP, B(32) - B(16)), (B(32), BRK, 1.5 * P), (B(34), RET, D - B(34))]
out = np.zeros((int(D * SR) + 1, 2), np.float32)
fade = int(0.008 * SR)
for f0, s0, dur in segs:
    a, n = int(round(s0 * SR)), int(round(dur * SR)); o = int(round(f0 * SR))
    seg = x[a:a + n].copy()
    ramp = np.linspace(0, 1, fade)[:, None]
    if f0 > 0 and s0 != RET: seg[:fade] *= ramp           # click-free joins (the return hit keeps its attack)
    seg[-fade:] *= ramp[::-1]
    out[o:o + len(seg)] += seg[:len(out) - o]
# the return hit: a 3 ms pre-roll so its attack lands exactly on B34
tail = int(1.2 * SR); out[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 1.5
subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', os.path.join(root, 'audio/bed.wav')], input=out.tobytes(), check=True)
json.dump({'P': P, 'D': D, 'drop': B(16), 'break': B(32), 'stop': B(33.5), 'hit': B(34), 'src': {'drop': DROP, 'break': BRK, 'return': RET}},
          open(os.path.join(root, 'data/music.json'), 'w'), indent=1)
print('bed', D, 's  drop', round(B(16), 3), ' break', round(B(32), 3), ' stop', round(B(33.5), 3), ' hit', round(B(34), 3))
