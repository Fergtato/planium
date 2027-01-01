"""Makes the models: blender --background --factory-startup --python tools/models/build.py -- sizes.json out/ [id ...]"""
import importlib, json, os, sys, time, traceback
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import kit
for f in sorted(os.listdir(here)):
    if f.endswith(".py") and f not in ("kit.py", "build.py"): importlib.import_module(f[:-3])
args = sys.argv[sys.argv.index("--") + 1:]; sizes = json.load(open(args[0])); out = args[1]; ids = args[2:] or list(sizes)
bad = 0
for i in ids:
    if i not in kit.ITEMS: print(f"NONE {i}"); continue
    f, opts = kit.ITEMS[i]; t = time.time()
    try:
        m = kit.Model(*sizes[i]); m.id = i; f(m, **opts); off = m.fit(); got = kit.save(m, os.path.join(out, f"{i}.bin"))
        print(f"MADE {i} {got['triangles']}t {got['lines']}+{got['soft']}l {os.path.getsize(os.path.join(out, i + '.bin')) // 1024}kB {time.time() - t:.1f}s" + (f" WAS {off * 100:.0f}% OFF" if off > .02 else ""))
    except Exception:
        bad += 1; print(f"FAILED {i}"); traceback.print_exc()
sys.stdout.flush(); os._exit(1 if bad else 0)
