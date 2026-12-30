# «عينك تكذب عليك»: hands every request to the scene that owns that moment (one part per request).
#   a  0.00 → 8.20   the two candles          b  8.20 → 13.98  the trend line behind the blind
#   c 13.98 → 20.38  one day, two scales      d 20.38 → 25.18  the sea        e 25.18 → 33.00  the app, the logo
#   blender -b --factory-startup -P eye.py -- --times 9.0,9.6 | --from 8.2 --to 13.98333 [--fps 60] [--res 1080] [--spp 40] [--out DIR] [--threads N] [--mod i/n]
import sys, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, _d); _a = sys.argv[sys.argv.index('--') + 1:]
_t = min(float(x) for x in _a[_a.index('--times') + 1].split(',')) if '--times' in _a else float(_a[_a.index('--from') + 1])
_p = 'a' if _t < 8.1999 else 'b' if _t < 839 / 60 - 1e-4 else 'c' if _t < 1223 / 60 - 1e-4 else 'd' if _t < 1511 / 60 - 1e-4 else 'e'
_f = os.path.join(_d, f'part{_p}.py'); exec(compile(open(_f).read(), _f, 'exec'), {'__name__': '__main__', '__file__': _f})
