# Person matte for a Pexels clip with Robust Video Matting (temporally coherent, made for video).
#   python3 ci/matte.py <name> <videos.pexels.com relative path> <t0> <dur>
# → <name>-matte.mp4 (alpha as 8-bit gray, near-lossless, same size/fps as the source window)
#   <name>-matte-check.mp4 (540 px: the person over lime, to eyeball the edges)
import json, subprocess, sys, time, urllib.request
import numpy as np, torch
name, rel, t0, dur = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
src = 'src.mp4'
req = urllib.request.Request('https://videos.pexels.com/video-files/' + rel, headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req, timeout=600) as r, open(src, 'wb') as f:
    while True:
        b = r.read(1 << 20)
        if not b: break
        f.write(b)
pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', src]))['streams'][0]
w, h = pr['width'], pr['height']; fps = pr['r_frame_rate']
print('source', w, h, fps, flush=True)
torch.set_num_threads(4)
model = torch.hub.load('PeterL1n/RobustVideoMatting', 'resnet50').eval()
rd = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(t0), '-i', src, '-t', str(dur), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
wr = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{w}x{h}', '-r', fps, '-i', '-',
                       '-c:v', 'libx264', '-pix_fmt', 'gray', '-crf', '4', '-preset', 'slow', f'{name}-matte.mp4'], stdin=subprocess.PIPE)
ck = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', fps, '-i', '-',
                       '-vf', 'scale=540:-2', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', f'{name}-matte-check.mp4'], stdin=subprocess.PIPE)
rec = [None] * 4; n = 0; t_start = time.time()
ds = min(1.0, 512 / max(w, h)) if max(w, h) > 512 else 1.0
lime = np.array([146, 199, 32], np.float32)
with torch.no_grad():
    while True:
        buf = rd.stdout.read(w * h * 3)
        if len(buf) < w * h * 3: break
        fr = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        x = torch.from_numpy(fr).permute(2, 0, 1).float().div(255).unsqueeze(0)
        fgr, pha, *rec = model(x, *rec, downsample_ratio=ds)
        a = pha[0, 0].clamp(0, 1).numpy()
        wr.stdin.write((a * 255 + 0.5).astype(np.uint8).tobytes())
        comp = fr.astype(np.float32) * a[..., None] + lime * (1 - a[..., None])
        ck.stdin.write(comp.astype(np.uint8).tobytes())
        n += 1
        if n % 25 == 0: print(n, 'frames', round(time.time() - t_start), 's', flush=True)
for p in (wr, ck): p.stdin.close(); p.wait()
print('done', n, 'frames', round(time.time() - t_start), 's', 'downsample', ds)
