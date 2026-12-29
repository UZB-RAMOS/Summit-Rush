"""
Mashinalarni Blender'da yasaydi: npm run cars [-- hyper vetta] [-- --tez]
  --tez      yirik katak: shaklni tez ko'rish uchun
  --rasm X   namuna burchaklaridan suratlar shu papkaga
"""
import importlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import studio  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
fast = '--tez' in args
shots = args[args.index('--rasm') + 1] if '--rasm' in args else None
views = args[args.index('--burchak') + 1] if '--burchak' in args else 'FLSRBT'
keys = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] not in ('--rasm', '--burchak'))]
OUT = os.path.join(HERE, '../../apps/game/src/assets/models')
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(HERE, 'blend'), exist_ok=True)
for key in keys or sorted(f[:-3] for f in os.listdir(os.path.join(HERE, 'specs')) if f.endswith('.py')):
    print(key, flush=True)
    car = importlib.import_module(f'specs.{key}').make()
    car.build(h=0.011 if fast else 0.0078, error=getattr(car, 'error', 0.0007), bend=getattr(car, 'bend', 0.06), log=lambda t: print(t, flush=True))
    studio.scene(car)
    if not fast:
        bpy = studio.bpy
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'blend', f'{key}.blend'), compress=True)
        size, tris = studio.export(car, os.path.join(OUT, f'{key}.bin'))
        with open(os.path.join(OUT, f'{key}.json'), 'w', encoding='utf8') as f:
            json.dump(car.info(), f, separators=(',', ':'), ensure_ascii=False)
        print(f'  fayl {size / 1024:.0f} KB, {tris} uchburchak (yarmi)', flush=True)
    if shots: studio.render(car, os.path.join(shots, key), views=views, flip=car.meta.get('flip', False))
