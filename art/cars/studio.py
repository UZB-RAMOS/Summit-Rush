"""Blender sahnasi: tayyor bo'laklardan .blend, studiyada suratga olish va o'yin fayli."""
import json
import math
import os
import struct
import zlib

import bpy
import numpy as np
from mathutils import Vector

LOOK = {  # rang, metall, g'adir, lak, shaffoflik, yorug'lik
    'black': ((0.008, 0.009, 0.01), 0.1, 0.32, 0.5, 1, None), 'matte': ((0.004, 0.004, 0.005), 0, 0.95, 0, 1, None),
    'trim': ((0.012, 0.012, 0.013), 0, 0.6, 0, 1, None), 'lip': ((0.01, 0.01, 0.011), 0.1, 0.4, 0.4, 1, None), 'carbon': ((0.012, 0.013, 0.014), 0.2, 0.3, 0.8, 1, None),
    'glass': ((0.004, 0.005, 0.006), 0, 0.03, 0, 0.62, None), 'tint': ((0.002, 0.003, 0.004), 0, 0.03, 0, 0.9, None),
    'clear': ((0.03, 0.035, 0.04), 0, 0.02, 0, 0.16, None), 'ruby': ((0.25, 0.003, 0.004), 0, 0.04, 0, 0.6, None),
    'cell': ((0.03, 0.034, 0.04), 0.75, 0.3, 0, 1, None), 'chrome': ((0.55, 0.57, 0.6), 1, 0.12, 0, 1, None),
    'bowl': ((0.62, 0.65, 0.68), 0.7, 0.22, 0, 1, (0.5, 0.48, 0.44)), 'head': ((0.8, 0.85, 0.9), 0, 0.3, 0, 1, (1, 0.97, 0.92)), 'tail': ((0.4, 0.01, 0.01), 0, 0.3, 0, 1, (1, 0.02, 0.01)),
    'lens': ((0.02, 0.03, 0.035), 0.4, 0.05, 0, 1, None), 'hex': ((0.02, 0.021, 0.023), 0.3, 0.5, 0, 1, None),
    'seat': ((0.012, 0.012, 0.013), 0, 0.7, 0, 1, None), 'amber': ((0.5, 0.12, 0.01), 0, 0.3, 0, 1, None),
    'red': ((0.62, 0.012, 0.012), 0.2, 0.3, 0.6, 1, (1, 0.02, 0.01)),
    'rubber': ((0.008, 0.008, 0.009), 0, 0.85, 0, 1, None), 'rim': ((0.42, 0.44, 0.46), 0.45, 0.3, 0, 1, None), 'rimback': ((0.05, 0.053, 0.056), 0.4, 0.4, 0, 1, None),
    'rotor': ((0.05, 0.052, 0.055), 0.6, 0.35, 0, 1, None), 'caliper': ((0.6, 0.03, 0.02), 0, 0.35, 0.5, 1, None), 'silver': ((0.45, 0.46, 0.48), 0.9, 0.25, 0.6, 1, None),
}


def material(name, meta):
    base = name.split('.')[0]
    m = bpy.data.materials.new(name)
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    c, metal, rough, coat, alpha, glow = LOOK.get(base, LOOK['black'])
    if base in ('paint', 'paint2'):
        look = meta['paint'] if base == 'paint' else meta.get('paint2', meta['paint'])
        c, metal, rough, coat = look['color'], look.get('metal', 0.3), 0.35, 1
    if base == 'rim' and 'rimColor' in meta: c = meta['rimColor']
    if base == 'caliper' and 'caliperColor' in meta: c = meta['caliperColor']
    for k, v in (('Base Color', (*c, 1)), ('Metallic', metal), ('Roughness', rough), ('Coat Weight', coat), ('Coat Roughness', 0.03), ('Alpha', alpha)):
        p.inputs[k].default_value = v
    if glow:
        p.inputs['Emission Color'].default_value = (*glow, 1); p.inputs['Emission Strength'].default_value = {'head': 4, 'bowl': 0.35, 'red': 0.25}.get(base, 2.2)
    if alpha < 1 and hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED'
    m.diffuse_color = (*c, 1)
    return m


def to_blender(name, g, mat, mirror=True, at=(0, 0, 0)):
    V, N, T = g
    me = bpy.data.meshes.new(name)
    W = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    me.from_pydata(W.tolist(), [], np.asarray(T).tolist())
    me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if len(me.polygons) == len(T):
        me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    o = bpy.data.objects.new(name, me)
    o.location = (at[0], -at[2], at[1])
    bpy.context.scene.collection.objects.link(o)
    if mirror:
        k = o.modifiers.new('kozgu', 'MIRROR'); k.use_axis = (False, True, False); k.use_mirror_merge = False
        if any(at):
            e = bpy.data.objects.get('markaz') or bpy.data.objects.new('markaz', None)
            k.mirror_object = e
    return o


def scene(car):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {}
    for (group, mat), g in car.merged().items():
        if group in ('wheel', 'lod'): continue
        mats.setdefault(mat, material(mat, car.meta))
        name, _, only = group.partition(':')
        if only == '-1': g = g[0] * [1, 1, -1], g[1] * [1, 1, -1], np.asarray(g[2])[:, ::-1]
        to_blender(f'{name}.{mat}', g, mats[mat], mirror=not only)
    # Eshik va kapot tirqishlari: o'yinda shader chizadi, bu yerda ingichka tasma.
    from kit import dense, flat, project, sweep
    mats.setdefault('matte', material('matte', car.meta))
    for view, lines in (('side', car.gaps), ('top', car.seams)):
        for path in lines:
            q, n, ok = project(car.field, view, dense(path, 0.02, len(path) > 2 and path[0] != path[-1]))
            if ok.sum() > 2:
                g = sweep(q[ok] + n[ok] * 0.0004, n[ok], flat(0.007, 0.0004))
                if g: to_blender('tirqish', g, mats['matte'])
    wheel = [(m, g) for (gr, m), g in car.merged().items() if gr == 'wheel']
    from kit import lathe
    rim, hw = car.meta['wheels']['rim'], car.meta['wheels']['width'] / 2
    r = car.R
    for i, x in enumerate(car.axle):
        at = np.array([x, 0, car.track[i]])
        for m, (V, N, T) in wheel:
            mats.setdefault(m, material(m, car.meta))
            to_blender(f'gildirak{i}.{m}', (V * [rim, rim, 1] + at + [0, 0, hw - 0.012], N, T), mats[m])
        for m, prof in (('rubber', [(rim, -hw + .01), (rim + .02, -hw), (r - .02, -hw + .01), (r, -hw + .04), (r, hw - .04), (r - .02, hw - .01), (rim + .02, hw), (rim, hw - .01)]),
                        ('rim', [(rim, hw - .01), (rim - .006, hw - .004), (rim - .012, hw - .012), (rim - .02, hw - .05), (rim - .02, -hw)]), ('rotor', [(0, 0.03), (rim * .78, 0.03), (rim * .78, 0)])):
            mats.setdefault(m, material(m, car.meta))
            to_blender(f'gildirak{i}.{m}2', lathe(prof, at, (0, 0, 1), 48), mats[m])


def render(car, out, size=(530, 750), views='FLSRBT', flip=False):
    """Namuna varag'idagi burchaklardan suratlar: F — old 3/4, L — old, S — yon, R — orqa 3/4, B — orqa, T — tepa."""
    sc = bpy.context.scene
    world = bpy.data.worlds.new('w'); sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.05, 0.053, 0.06, 1); bg.inputs[1].default_value = 1.0
    def area(loc, size, power, target=(0, 0, 0.3)):
        l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power
        o = bpy.data.objects.new('l', l); o.location = loc
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)
    for y in (-2.6, 2.6): area((0, y, 3.6), (9, 0.16), 330, (0, y * 0.4, 0))
    area((0, -6, 2.2), (8, 2.4), 120); area((0, 6, 2.2), (8, 2.4), 120); area((7, 0, 2.5), (3, 2), 90); area((-7, 0, 2.5), (3, 2), 90)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -car.R))
    floor = bpy.context.object
    fm = bpy.data.materials.new('pol'); p = next(n for n in fm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (0.05, 0.05, 0.055, 1); p.inputs['Roughness'].default_value = 0.4
    floor.data.materials.append(fm)
    for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try: sc.render.engine = e; break
        except TypeError: pass
    sc.eevee.taa_render_samples = 12
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = 0.0
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    mid = (car.meta['x'][0] + car.meta['x'][1]) / 2
    k = -1 if flip else 1
    V = {'F': ((6.4, -2.9 * k, 2.2), (0.55, 0, 0.12), 34), 'L': ((8.4, 0, 1.0), (0, 0, 0.3), 20), 'S': ((mid, 11 * k, 0.75), (mid, 0, 0.3), 28.5),
         'R': ((-6.6, 3.3 * k, 1.5), (-0.3, 0, 0.25), 34), 'B': ((-8.4, 0, 1.0), (0, 0, 0.3), 20), 'T': ((mid, 0, 12), (mid, 0, 0), 24)}
    files = []
    for v in views:
        loc, to, fov = V[v]
        cam.location = loc
        cam.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        if v == 'T': cam.rotation_euler = (0, 0, math.pi / 2)
        sc.render.resolution_x, sc.render.resolution_y = (int(size[0] * .62), size[0]) if v == 'T' else (size[0], int(size[0] * 0.62))
        cam.data.angle = math.radians(fov); cam.data.sensor_fit = 'VERTICAL' if v == 'T' else 'HORIZONTAL'
        sc.render.filepath = f'{out}_{v}.png'
        bpy.ops.render.render(write_still=True)
        files.append(sc.render.filepath)
    return files


def octa(N):
    n = N / (np.abs(N).sum(1, keepdims=True) + 1e-12)
    xy = n[:, :2].copy()
    low = n[:, 2] < 0
    f = (1 - np.abs(xy[:, ::-1])) * np.where(xy >= 0, 1, -1)
    xy[low] = f[low]
    return np.round(xy * 32767).astype(np.int16)


def export(car, path):
    """
    O'yin fayli: 4 bayt sarlavha uzunligi, JSON, keyin deflate qilingan sonlar. s — faqat shu tomonda turadigan bo'lak.
    Nuqta: int16 (1/8000 m), normal: oktaedr int16×2; ikkisi ham ustunlab va ayirma ko'rinishida — yaxshi siqiladi.
    """
    parts, blob = [], []
    for (group, mat), (V, N, T) in sorted(car.merged().items()):
        T = np.asarray(T)
        # Bir xil nuqtalar qo'shiladi, tartib uchburchaklar bo'yicha.
        q = np.hstack([np.round(V * 8000).astype(np.int32), octa(N).astype(np.int32)])
        u, inv = np.unique(q, axis=0, return_inverse=True)
        T = inv.reshape(-1)[T]
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        flat = T.reshape(-1)
        _, first = np.unique(flat, return_index=True)
        order = flat[np.sort(first)]
        back = np.empty(len(u), int); back[order] = np.arange(len(order))
        u, T = u[order], back[T]
        name, _, only = group.partition(':')
        parts.append(dict(g=name, m=mat, v=len(u), t=len(T), **({'s': int(only)} if only else {})))
        d = np.diff(np.vstack([np.zeros((1, 5), np.int32), u]), axis=0).astype(np.int64)
        for c in range(5): blob.append(planes(d[:, c].astype(np.int16).view(np.uint16), 2))
        # Indeks: eng katta raqamdan ayirma (yangi nuqta — 0).
        flat = T.reshape(-1); high = np.maximum.accumulate(np.concatenate([[-1], flat[:-1]])) + 1
        blob.append(planes((high - flat).astype(np.uint32), 3))
    head = json.dumps(dict(parts=parts), separators=(',', ':')).encode()
    data = zlib.compress(b''.join(blob), 9)
    with open(path, 'wb') as f:
        f.write(struct.pack('<I', len(head)) + head + data)
    return len(data), sum(p['t'] for p in parts)


def planes(a, n):
    b = a.view(np.uint8).reshape(len(a), -1)[:, :n]
    return b.T.tobytes()
