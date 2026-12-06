# Footage frames for the plates: downloads the clips (videos.pexels.com) and extracts each one's source window as numbered JPEGs
# into app/public/foot/<id>/ + foot/manifest.json (the engine's Clip format).
#   python3 footage/fetch.py <project dir> [from to] [--dev]
# final: the 4K/HD file, frames at 2160 px wide (vertical 4K) · --dev: the 360p preview, 540 px (layout checks on a laptop/server)
# Only clips whose "use" window overlaps [from-1, to+1] get frames (a render job of one segment needs only its own);
# the others get a manifest entry without frames ("stub"), so a scene that opens every clip in init() still starts.
import json, os, subprocess, sys, urllib.request
D = sys.argv[1]; args = [a for a in sys.argv[2:] if not a.startswith('--')]; dev = '--dev' in sys.argv
A, Z = (float(args[0]), float(args[1])) if len(args) >= 2 else (-1e9, 1e9)
clips = {k: v for k, v in json.load(open(os.path.join(D, 'footage/clips.json'))).items() if not k.startswith('_')}
foot = os.path.join(D, 'app/public/foot'); os.makedirs(foot, exist_ok=True)
man_p = os.path.join(foot, 'manifest.json'); man = json.load(open(man_p)) if os.path.exists(man_p) else {}
cache = os.path.join(D, 'footage/src'); os.makedirs(cache, exist_ok=True)
W = 540 if dev else 2160
for cid, c in clips.items():
    u0, u1 = c['use']
    inrange = not (u1 < A - 1 or u0 > Z + 1)
    rel = c.get('dev') if dev and c.get('dev') else c['final']; mp4 = os.path.join(cache, ('dev-' if dev else '') + rel.replace('/', '_'))
    if rel.startswith('local/'): mp4 = os.path.join(cache, rel.replace('/', '_'))   # our own reels: shipped in the bundle, never downloaded
    if not os.path.exists(mp4):
        req = urllib.request.Request('https://videos.pexels.com/video-files/' + rel, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=600) as r, open(mp4 + '.part', 'wb') as f:
            while True:
                b = r.read(1 << 20)
                if not b: break
                f.write(b)
        os.replace(mp4 + '.part', mp4)
    if not inrange:
        # outside this render range: a manifest entry only (no frames), so the scene's init() still finds every clip;
        # prepare()/render() never touch its frames here. Sizes as the extraction below would make them.
        pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,width,height', '-of', 'json', mp4]))['streams'][0]
        n_, d_ = map(int, pr['r_frame_rate'].split('/')); fps = n_ / d_
        w_out = min(W, pr['width']) if pr['width'] <= pr['height'] else W * 16 // 9
        man[cid] = {'id': cid, 'fps': round(fps, 3), 'n': max(1, round(c['dur'] * fps)), 'w': w_out, 'h': round(pr['height'] * w_out / pr['width'] / 2) * 2, 't0': c['t0'], 'stub': True}
        if c.get('matte'): man[cid]['alpha'] = True
        print(cid, 'stub', man[cid], flush=True)
        continue
    out = os.path.join(foot, cid); os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.jpg'): os.remove(os.path.join(out, f))
    pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,width,height', '-of', 'json', mp4]))['streams'][0]
    n_, d_ = map(int, pr['r_frame_rate'].split('/')); fps = n_ / d_
    w_out = min(W, pr['width']) if pr['width'] <= pr['height'] else W * 16 // 9
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-ss', str(c['t0']), '-i', mp4, '-t', str(c['dur']), '-vf', f'scale={w_out}:-2:flags=lanczos',
                    '-q:v', '2' if not dev else '4', '-start_number', '0', os.path.join(out, '%05d.jpg')], check=True)
    n = len([f for f in os.listdir(out) if f.endswith('.jpg')])
    from_w = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', os.path.join(out, '00000.jpg')]).decode().strip().split(',')
    man[cid] = {'id': cid, 'fps': round(fps, 3), 'n': n, 'w': int(from_w[0]), 'h': int(from_w[1]), 't0': c['t0']}
    if c.get('matte') and not os.path.exists(os.path.join(cache, c['matte'])): print('WARNING no matte file for', cid, flush=True)
    if c.get('matte') and os.path.exists(os.path.join(cache, c['matte'])):
        # the person matte: same window, same size, one aNNNNN.jpg per colour frame (the last one repeats if the matte is short)
        mm = os.path.join(cache, c['matte'])
        subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-ss', str(c['t0']), '-i', mm, '-t', str(c['dur']), '-vf', f'scale={from_w[0]}:{from_w[1]}:flags=bicubic,format=gray',
                        '-frames:v', str(n), '-q:v', '2', '-start_number', '0', os.path.join(out, 'a%05d.jpg')], check=True)
        got = sorted(f for f in os.listdir(out) if f.startswith('a') and f.endswith('.jpg'))
        import shutil
        for i in range(len(got), n): shutil.copy(os.path.join(out, got[-1]), os.path.join(out, f'a{i:05d}.jpg'))
        man[cid]['alpha'] = True
    print(cid, man[cid], flush=True)
json.dump(man, open(man_p, 'w'), indent=1)
