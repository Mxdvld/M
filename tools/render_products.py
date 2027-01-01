"""Renders the placeholder product images with Blender (pip install bpy pillow, Python 3.11).

  python render_products.py OUT_DIR [--only slug,slug] [--samples N]

You only need this to regenerate the sample catalogue. Real product photos are
uploaded in the admin panel and never touch this script.
"""
import bpy, math, sys, os, time
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

OUT = sys.argv[1]
ONLY = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
SAMPLES = int(sys.argv[sys.argv.index('--samples') + 1]) if '--samples' in sys.argv else 14
PREVIEW = '--preview' in sys.argv  # small, noisy, one view per product
os.makedirs(OUT, exist_ok=True)

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

# ---------- materials ----------
def base_mat(color, rough):
    m = bpy.data.materials.new('m'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough
    return m, m.node_tree, b

def plain(color, rough=.6, metal=0.0):
    m, nt, b = base_mat(color, rough); b.inputs['Metallic'].default_value = metal
    return m

def fabric(color, scale=420, bump=.35, vary=.17):
    m, nt, b = base_mat(color, .95)
    b.inputs['Sheen Weight'].default_value = .25
    N, L = nt.nodes, nt.links
    tc = N.new('ShaderNodeTexCoord')
    weave = N.new('ShaderNodeTexNoise'); weave.inputs['Scale'].default_value = scale; weave.inputs['Detail'].default_value = 2
    big = N.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 90; big.inputs['Detail'].default_value = 4
    L.new(tc.outputs['Object'], weave.inputs['Vector']); L.new(tc.outputs['Object'], big.inputs['Vector'])
    ramp = N.new('ShaderNodeMapRange'); ramp.inputs[1].default_value = .3; ramp.inputs[2].default_value = .7
    ramp.inputs[3].default_value = 1 - vary; ramp.inputs[4].default_value = 1 + vary * .6
    L.new(big.outputs[0], ramp.inputs[0])
    hsv = N.new('ShaderNodeHueSaturation'); hsv.inputs['Color'].default_value = lin(color)
    L.new(ramp.outputs[0], hsv.inputs['Value']); L.new(hsv.outputs[0], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002
    L.new(weave.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

def wood(color, dark, axis='x', rough=.48):
    m, nt, b = base_mat(color, rough)
    N, L = nt.nodes, nt.links
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping')
    s = {'x': (1.1, 16, 16), 'y': (16, 1.1, 16), 'z': (16, 16, 1.1)}[axis]
    mp.inputs['Scale'].default_value = s
    info = N.new('ShaderNodeObjectInfo'); mul = N.new('ShaderNodeVectorMath'); mul.operation = 'SCALE'
    mul.inputs['Scale'].default_value = 9
    L.new(info.outputs['Random'], mul.inputs[0]); L.new(mul.outputs[0], mp.inputs['Location'])
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 8
    n.inputs['Roughness'].default_value = .62; n.inputs['Distortion'].default_value = .5
    L.new(mp.outputs[0], n.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = .32; r.color_ramp.elements[0].color = lin(dark)
    r.color_ramp.elements[1].position = .62; r.color_ramp.elements[1].color = lin(color)
    L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08; bp.inputs['Distance'].default_value = .002
    L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

WOODS = {'oak': ('#cda876', '#a67c4b'), 'walnut': ('#7a5238', '#4b2f1f'), 'ash': ('#dcc7a3', '#bda079'),
         'black': ('#2c2927', '#1b1918'), 'white': ('#ece8e1', '#e4dfd6')}
def W(name, axis='x'): return wood(*WOODS[name], axis)
def brass(): return plain('#b08d55', .32, 1.0)
def steel(): return plain('#25272a', .45, .6)
def linen(c='#f1ede6'): return fabric(c, 500, .2, .03)

# ---------- geometry ----------
def finish(me, name, mat, loc, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat); o.location = loc; o.rotation_euler = rot; o['subject'] = 1
    return o

def soft(w, d, h, r, mat, loc, bulge=(0, 0, 0), rot=(0, 0, 0), fn=None, n=14):
    """Rounded box. bulge inflates each axis like a stuffed cushion; fn(x,y,z)->(dx,dy,dz) adds detail."""
    half = (w / 2, d / 2, h / 2); r = min(r, *(x * .98 for x in half))
    def coords(H):
        inner = H - r
        c = [-H + r * (1 - math.cos(math.pi / 2 * i / 6)) for i in range(6)]
        k = max(2, n); mid = [-inner + 2 * inner * i / k for i in range(k + 1)]
        return c + mid + [-x for x in reversed(c)]
    C = [coords(x) for x in half]
    verts, faces, idx = [], [], {}
    def vert(q):
        key = tuple(round(x, 6) for x in q)
        if key in idx: return idx[key]
        p = [max(-(half[i] - r), min(half[i] - r, q[i])) for i in range(3)]
        v = Vector([q[i] - p[i] for i in range(3)])
        s = Vector(p) + (v.normalized() * r if v.length > 1e-9 else v)
        u = [s[i] / half[i] for i in range(3)]
        for i in range(3):
            a, b = [j for j in range(3) if j != i]
            s[i] += bulge[i] * u[i] * max(0, 1 - u[a] ** 2) * max(0, 1 - u[b] ** 2)
        if fn: s += Vector(fn(*s))
        idx[key] = len(verts); verts.append(s); return idx[key]
    for ax in range(3):
        a, b = [(1, 2), (2, 0), (0, 1)][ax]
        for sgn in (-1, 1):
            for i in range(len(C[a]) - 1):
                for j in range(len(C[b]) - 1):
                    quad = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        q = [0, 0, 0]; q[ax] = sgn * half[ax]; q[a] = C[a][i + di]; q[b] = C[b][j + dj]
                        quad.append(vert(q))
                    quad = list(dict.fromkeys(quad))
                    if len(quad) > 2: faces.append(quad if sgn > 0 else quad[::-1])
    me = bpy.data.meshes.new('s'); me.from_pydata(verts, [], faces); me.update()
    return finish(me, 'soft', mat, loc, rot)

def box(w, d, h, mat, loc, r=.004, rot=(0, 0, 0)):
    return soft(w, d, h, r, mat, loc, rot=rot, n=2)

def cyl(r1, r2, h, mat, loc, rot=(0, 0, 0), seg=64, bev=.003):
    """Tapered cylinder centred on loc; r1 bottom, r2 top."""
    prof = [(0, -h / 2), (r1 - bev, -h / 2), (r1, -h / 2 + bev), (r2, h / 2 - bev), (r2 - bev, h / 2), (0, h / 2)]
    return lathe(prof, mat, loc, rot, seg)

def lathe(prof, mat, loc, rot=(0, 0, 0), seg=64):
    V, F = [], []
    for r, z in prof:
        for i in range(seg):
            a = 2 * math.pi * i / seg; V.append((r * math.cos(a), r * math.sin(a), z))
    for k in range(len(prof) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            F.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); me.update()
    o = finish(me, 'lathe', mat, loc, rot)
    m = o.modifiers.new('e', 'EDGE_SPLIT'); m.split_angle = math.radians(40)
    return o

def rod(a, b, r1, mat, r2=None):
    a, b = Vector(a), Vector(b); d = b - a
    return cyl(r1, r2 or r1, d.length, mat, (a + b) / 2, d.to_track_quat('Z', 'Y').to_euler(), 32)

def wrinkle(amp, scale, seed=0.0):
    def f(x, y, z):
        v = Vector((x * scale + seed, y * scale * .7, z * scale + seed))
        k = noise.fractal(v, 1, 2, 3)
        return (k * amp * .3, k * amp * .3, k * amp)
    return f

def pillow(loc, mat, w=.68, d=.44, h=.17, rot=(0, 0, 0), seed=0):
    def f(x, y, z):
        u, v = x / (w / 2), y / (d / 2)
        edge = max(0, (1 - abs(u) ** 3.2)) * max(0, (1 - abs(v) ** 3.2))
        k = noise.fractal(Vector((x * 7 + seed, y * 7, z * 2)), 1, 2, 3) * .008
        # corners stay pointed, edges pull in, middle is full
        return (-x * .06 * (1 - abs(v) ** 2), -y * .09 * (1 - abs(u) ** 2), z * (edge ** .5 * 1.0 - .86) + k * edge)
    return soft(w, d, h, .03, mat, loc, rot=rot, fn=f, n=34)

def tufts(nx, ny, w, d, depth, style):
    def f(x, y, z):
        if z <= 0: return (0, 0, 0)
        u, v = (x / w + .5) * nx, (y / d + .5) * ny
        if style == 'diamond': a = abs(math.sin(math.pi * (u + v))) * abs(math.sin(math.pi * (u - v)))
        elif style == 'line': a = abs(math.sin(math.pi * v))
        elif style == 'wave': a = abs(math.sin(math.pi * (v + .22 * math.sin(u * math.pi))))
        elif style == 'button':
            du, dv = (u % 1) - .5, (v % 1) - .5; a = 1 - math.exp(-(du * du + dv * dv) * 28)
        else: a = abs(math.sin(math.pi * u)) * abs(math.sin(math.pi * v))
        t = min(1, max(0, z) * 30)
        return (0, 0, -depth * (1 - a ** .45) * t)
    return f

def mattress(w, d, h, z, top='#f4f1eb', side='#d9d2c7', style='diamond', nx=8, ny=10, depth=.014, pillowtop=False, piping='#bfb6a8'):
    o = []
    body = h - (.06 if pillowtop else 0)
    o.append(soft(w, d, body - .03, .035, fabric(side, 380, .5), (0, 0, z + (body - .03) / 2), bulge=(.012, .012, 0), n=10))
    o.append(soft(w + .004, d + .004, .065, .032, fabric(top, 520, .25, .03), (0, 0, z + body - .0325),
                  bulge=(0, 0, .008), fn=None if pillowtop else tufts(nx, ny, w, d, depth, style), n=8 if pillowtop else 110))
    if pillowtop:
        soft(w - .012, d - .012, .085, .042, fabric(top, 520, .25, .03), (0, 0, z + h - .0425), bulge=(0, 0, .012), fn=tufts(nx, ny, w, d, depth, style), n=110)
    for zz in (z + .02, z + body - .066):
        pipe(w + .012, d + .012, .04, .006, plain(piping, .8), zz)
    return o

def pipe(w, d, r, t, mat, z):
    c = bpy.data.curves.new('p', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = t; c.bevel_resolution = 3
    s = c.splines.new('POLY'); pts = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(9):
            a = math.radians(a0 + k * 90 / 8)
            pts.append((cx * (w / 2 - r) + r * math.cos(a), cy * (d / 2 - r) + r * math.sin(a), 0, 1))
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = q
    s.use_cyclic_u = True
    o = bpy.data.objects.new('pipe', c); bpy.context.collection.objects.link(o); c.materials.append(mat)
    o.location = (0, 0, z); return o

def bedding(w, d, z, h, duvet='#eee9e1', throw=None, pil='#f6f3ee'):
    """Mattress + duvet + pillows; z is the underside of the mattress."""
    soft(w, d, h, .05, fabric('#f5f2ec', 520, .2, .03), (0, 0, z + h / 2), bulge=(.01, .01, .01), n=8)
    top = z + h; L = d * .68
    def drape(x, y, zz):
        k = noise.fractal(Vector((x * 3.2, y * 2.6, zz * 2)), 1, 2, 4) * .022 + noise.noise(Vector((x * 1.4 + 4, y * 1.1, 0))) * .015
        side = max(0, abs(x) - w / 2 + .02) * 8
        return (math.copysign(k * side * .6, x), k * .3, k * (1 - side * .3))
    hang = h * .8
    soft(w + .09, L, hang + .05, .055, linen(duvet), (0, -d / 2 + L / 2 - .045, top + .05 - (hang + .05) / 2), bulge=(0, 0, .012), fn=drape, n=60)
    # folded-back edge
    soft(w + .1, .30, .055, .027, linen(pil), (0, -d / 2 + L - .09, top + .068), fn=wrinkle(.014, 4, 3), n=40)
    if throw:
        ty = -d / 2 + .5; dy = ty - (-d / 2 + L / 2 - .045)
        soft(w + .13, .6, hang + .05, .06, fabric(throw, 240, .9), (0, ty, top + .07 - (hang + .05) / 2), bulge=(0, 0, .012), fn=lambda x, y, z: drape(x, y + dy, z), n=60)
    pw = min(.7, w / 2 - .05)
    for i, x in enumerate((-w / 4, w / 4) if w > 1.3 else (0,)):
        pillow((x, d / 2 - .17, top + .19), linen(pil), pw, .46, .19, (math.radians(58), 0, math.radians(2 - i * 4)), i * 5)
        pillow((x * .98, d / 2 - .36, top + .15), linen(duvet), pw * .94, .44, .18, (math.radians(42), 0, math.radians(-3 + i * 5)), i * 3 + 9)

def legs(pts, h, r1, r2, mat, splay=.0):
    for x, y in pts:
        rod((x + math.copysign(splay, x), y + math.copysign(splay, y), 0), (x, y, h), r2, mat, r1)

def corners(w, d, inset): return [(sx * (w / 2 - inset), sy * (d / 2 - inset)) for sx in (-1, 1) for sy in (-1, 1)]

# ---------- products ----------
def m_(**k):
    size = k.pop('h'); return lambda c: mattress(1.6, 2.0, size, .0, **k)

def bed_alder(c):
    w, d = 1.72, 2.1
    box(w, d, .11, W(c), (0, 0, .255), .012)
    box(w - .12, d - .12, .02, W(c), (0, 0, .32))
    legs(corners(w, d, .14), .2, .034, .024, W(c, 'z'), .03)
    for z in (.62, .865): box(w, .035, .225, W(c), (0, d / 2 - .02, z), .012)
    for x in (-.62, .62): box(.06, .03, .8, W(c, 'z'), (x, d / 2 + .012, .6), .006)
    bedding(1.6, 2.0, .31, .22, '#e9e2d6', '#9a8b78')

def bed_linden(c):
    f = lambda: fabric(c, 330, .6); w, d = 1.78, 2.14
    soft(w, d, .25, .035, f(), (0, 0, .215), n=8)
    n = 9
    for i in range(n): soft(w / n - .002, .12, 1.12, .05, f(), (-w / 2 + w / n * (i + .5), d / 2, .60), bulge=(0, .012, 0), n=10)
    legs(corners(w, d, .12), .1, .022, .018, W('walnut', 'z'))
    bedding(1.6, 2.0, .32, .24, '#f0ece5', None)

def bed_juno(c):
    f = lambda: fabric(c, 330, .6); w, d = 1.74, 2.12
    soft(w, d, .34, .02, f(), (0, 0, .19), n=8)
    for y in (-.5, .5):
        for s in (-1, 1):
            soft(.02, .92, .25, .009, f(), (s * (w / 2 + .006), y, .19), n=5)
            box(.014, .16, .016, brass(), (s * (w / 2 + .024), y, .27), .005)
    soft(w, .14, .78, .05, f(), (0, d / 2, .70), n=10)
    for s in (-1, 1): soft(w / 2 - .03, .11, .5, .05, f(), (s * w / 4, d / 2 - .09, .84), bulge=(0, .03, 0), n=14)
    bedding(1.6, 2.0, .34, .22, '#ebe6dd', '#c9bba6')

def bed_wren(c):
    w, d = 1.70, 2.08; m = lambda a='x': W(c, a)
    for s in (-1, 1): box(.03, d, .13, m('y'), (s * (w / 2 - .015), 0, .29), .006)
    box(w, .03, .13, m(), (0, -d / 2 + .015, .29), .006); box(w - .06, d - .06, .02, m(), (0, 0, .31))
    for s in (-1, 1):
        rod((s * (w / 2 - .02), d / 2, 0), (s * (w / 2 - .02), d / 2, 1.1), .024, m('z'), .02)
        rod((s * (w / 2 - .02), -d / 2 + .02, 0), (s * (w / 2 - .02), -d / 2 + .02, .38), .018, m('z'), .024)
    rod((-w / 2, d / 2, 1.04), (w / 2, d / 2, 1.04), .02, m()); rod((-w / 2, d / 2, .44), (w / 2, d / 2, .44), .016, m())
    for i in range(1, 16): rod((-w / 2 + .02 + (w - .04) * i / 16, d / 2, .44), (-w / 2 + .02 + (w - .04) * i / 16, d / 2, 1.04), .009, m('z'))
    bedding(1.6, 2.0, .31, .2, '#e6e3dd', '#63303d')

def sofa_harbor(c, w=2.2):
    f = lambda: fabric(c, 300, .7); d = .94
    soft(w - .1, d - .06, .2, .04, f(), (0, 0, .25), n=8)
    for s in (-1, 1): soft(.17, d, .42, .07, f(), (s * (w / 2 - .085), 0, .41), bulge=(.012, 0, .01), n=12)
    soft(w - .3, .2, .58, .08, f(), (0, d / 2 - .1, .5), n=12)
    sw = (w - .36) / 2
    for s in (-1, 1):
        soft(sw - .006, .72, .19, .06, f(), (s * sw / 2, -.1, .43), bulge=(0, .012, .025), fn=wrinkle(.006, 6, s * 3), n=26)
        soft(sw - .02, .22, .46, .09, f(), (s * sw / 2, .2, .70), bulge=(0, .05, .01), rot=(math.radians(-12), 0, 0), fn=wrinkle(.006, 6, s * 5 + 9), n=26)
    legs(corners(w, d, .14), .16, .024, .014, W('walnut', 'z'), .02)

def sofa_fjord(c):
    f = lambda: fabric(c, 300, .7); w, d = 2.7, .96; cl = 1.66
    soft(w - .04, d - .05, .24, .04, f(), (0, 0, .2), n=8); soft(.96, cl - d + .1, .24, .04, f(), (w / 2 - .52, -d / 2 - (cl - d) / 2 + .075, .2), n=8)
    soft(.2, d, .5, .07, f(), (-w / 2 + .1, 0, .34), n=10)
    soft(.2, cl, .5, .07, f(), (w / 2 - .1, d / 2 - cl / 2, .34), n=10)
    soft(w - .1, .2, .66, .08, f(), (0, d / 2 - .1, .42), n=12)
    xs = [(-.79, .74), (-.04, .74)]
    for x, sw in xs: soft(sw, .76, .2, .06, f(), (x, -.1, .41), bulge=(0, .01, .022), fn=wrinkle(.006, 6, x), n=26)
    soft(.81, cl - .2, .2, .06, f(), (.745, d / 2 - .2 - (cl - .2) / 2, .41), bulge=(0, .01, .022), fn=wrinkle(.006, 6, 4), n=30)
    for x in (-.79, -.04, .74): soft(.74, .22, .42, .09, f(), (x, .2, .68), bulge=(0, .05, .01), rot=(math.radians(-12), 0, 0), fn=wrinkle(.006, 6, x + 7), n=26)
    legs([(-1.24, .36), (1.24, .36), (-1.24, -.36), (1.24, -1.06), (.42, -1.06)], .1, .02, .016, steel())
    pillow((-1.0, .02, .66), fabric('#63303d', 260, .8), .5, .46, .17, (math.radians(66), 0, math.radians(14)), 2)

def sofa_nook(c):
    f = lambda: fabric(c, 300, .7); w, d = 1.96, .95
    for s in (-1, 1): box(.05, d - .08, .46, W('oak', 'y'), (s * (w / 2 - .025), 0, .36), .012)
    box(w - .1, d - .12, .05, W('oak'), (0, 0, .2), .006)
    for s in (-1, 1): legs([(s * (w / 2 - .025), -d / 2 + .12), (s * (w / 2 - .025), d / 2 - .12)], .16, .018, .014, W('oak', 'z'))
    soft(w - .12, .86, .2, .05, f(), (0, -.04, .33), bulge=(0, .01, .012), fn=tufts(4, 3, w, .86, .016, 'button'), n=70)
    for s in (-1, 1): soft((w - .14) / 2, .2, .5, .07, f(), (s * (w - .14) / 4, .28, .66), bulge=(0, .03, .01), rot=(math.radians(-13), 0, 0), fn=wrinkle(.005, 6, s), n=24)
    for s in (-1, 1): cyl(.1, .1, .62, f(), (s * .8, -.03, .53), (math.radians(90), 0, 0), bev=.03)

def wardrobe_hollis(c):
    w, d, h = 1.5, .6, 2.1; m = W(c, 'z')
    box(w, d, h - .12, W(c, 'z'), (0, 0, .12 + (h - .12) / 2), .006)
    dw = (w - .05) / 3
    for i in range(3):
        x = -w / 2 + .025 + dw * (i + .5)
        box(dw - .006, .022, h - .56, W(c, 'z'), (x, -d / 2 - .012, .52 + (h - .56) / 2), .005)
        for k in (-1, 1): box(.05, .012, h - .6, W(c, 'z'), (x + k * (dw / 2 - .03), -d / 2 - .026, .52 + (h - .56) / 2), .003)
    for i, hx in enumerate((.18, -.18, -.18)): cyl(.013, .013, .03, brass(), (-w / 2 + .025 + dw * (i + .5) + hx, -d / 2 - .045, 1.25), (math.radians(90), 0, 0))
    for s in (-1, 1):
        box(w / 2 - .03, .022, .34, W(c), (s * (w / 4 - .008), -d / 2 - .012, .33), .005)
        for k in (-.15, .15): cyl(.013, .013, .03, brass(), (s * w / 4 + k, -d / 2 - .035, .36), (math.radians(90), 0, 0))
    legs(corners(w, d, .07), .13, .024, .018, W(c, 'z'))

def wardrobe_vale(c):
    w, d, h = 1.8, .62, 2.16
    for s in (-1, 1): box(.03, d, h, W(c, 'z'), (s * (w / 2 - .015), 0, h / 2), .003)
    box(w, d, .04, W(c), (0, 0, h - .02), .003); box(w, d, .08, W(c), (0, 0, .04), .003)
    box(w - .06, .02, h - .1, W(c, 'z'), (0, d / 2 - .02, h / 2), .002)
    for s, y, mat in ((-1, -d / 2 + .05, W(c, 'z')), (1, -d / 2 + .015, plain('#dfe3e4', .03, 1.0))):
        box(w / 2 - .02, .022, h - .13, mat, (s * (w / 4 - .016), y, .08 + (h - .12) / 2), .002)
        for k in (-1, 1): box(.018, .03, h - .13, steel(), (s * (w / 4 - .016) + k * (w / 4 - .018), y, .08 + (h - .12) / 2), .002)

def wardrobe_marlow(c):
    w, d, h = 2.0, .58, 2.2; f = plain(c, .5)
    box(w, d, h - .08, f, (0, 0, .08 + (h - .08) / 2), .004); box(w - .04, d - .06, .08, plain('#4a4540'), (0, .01, .04))
    for i in range(4):
        x = -w / 2 + w / 4 * (i + .5); s = 1 if i % 2 == 0 else -1
        box(w / 4 - .006, .02, h - .1, f, (x, -d / 2 - .011, .09 + (h - .1) / 2), .003)
        for k in range(9): box(.012, .008, h - .16, f, (x - w / 8 + .03 + (w / 4 - .06) * k / 8, -d / 2 - .025, .09 + (h - .1) / 2), .003)
        rod((x + s * (w / 8 - .02), -d / 2 - .055, .95), (x + s * (w / 8 - .02), -d / 2 - .055, 1.3), .007, brass())

def table_orrin(c):
    cyl(.57, .6, .035, W(c), (0, 0, .7325), bev=.012, seg=128)
    lathe([(0, 0), (.3, 0), (.3, .02), (.13, .07), (.085, .2), (.075, .45), (.12, .64), (.26, .715), (0, .715)], W(c, 'z'), (0, 0, 0), seg=96)

def table_tove(c):
    w, d = 1.8, .9
    for s in (-1, 1): box(w / 2 - .002, d, .032, W(c), (s * w / 4, 0, .735), .01)
    for s in (-1, 1): box(w - .3, .022, .08, W(c), (0, s * (d / 2 - .1), .68), .004); box(.022, d - .22, .08, W(c, 'y'), (s * (w / 2 - .14), 0, .68), .004)
    legs(corners(w, d, .12), .72, .034, .02, W(c, 'z'), .05)

def table_isle(c):
    for x, y, r, h in ((-.2, .06, .42, .38), (.34, -.16, .28, .3)):
        cyl(r, r, .03, W(c), (x, y, h), bev=.012, seg=128)
        for k in range(3):
            a = math.radians(90 + 120 * k); cyl(.035, .035, h - .015, W(c, 'z'), (x + r * .68 * math.cos(a), y + r * .68 * math.sin(a), (h - .015) / 2), bev=.006)

def table_perch(c):
    w, d = .45, .38
    box(w, d, .02, W(c), (0, 0, .52), .006); box(w, d, .02, W(c), (0, 0, .31), .006)
    for s in (-1, 1): box(.018, d, .2, W(c, 'y'), (s * (w / 2 - .009), 0, .415), .003)
    box(w - .04, .012, .2, W(c), (0, d / 2 - .01, .415)); box(w - .044, .02, .176, W(c), (0, -d / 2 + .012, .415), .004)
    cyl(.012, .012, .024, brass(), (0, -d / 2 - .008, .415), (math.radians(90), 0, 0)); legs(corners(w, d, .05), .3, .016, .011, W(c, 'z'), .02)

def chair_finch(c):
    m = lambda: W(c, 'z')
    soft(.45, .43, .038, .012, W(c), (0, 0, .45), fn=lambda x, y, z: (x * (-.12 * (y / .215)), 0, 0), n=18)
    for s in (-1, 1):
        rod((s * .21, -.19, 0), (s * .18, -.16, .44), .013, m(), .018)
        rod((s * .19, .24, 0), (s * .165, .17, .46), .013, m(), .018); rod((s * .165, .17, .46), (s * .2, .25, .8), .016, m(), .013)
    pts = [(.215 * math.sin(math.radians(a)) * 1.02, .17 + .09 * math.cos(math.radians(a)) + .0) for a in range(-75, 76, 15)]
    for z, k in ((.76, 1), (.81, 1)):
        pass
    soft(.46, .024, .12, .011, W(c), (0, .25, .77), fn=lambda x, y, z: (0, -(x / .23) ** 2 * .045 + .02, 0), rot=(math.radians(-10), 0, 0), n=18)
    for x in (-.1, -.05, 0, .05, .1): rod((x, .175, .46), (x * 1.15, .258 - abs(x) * .06, .73), .007, m())
    for s in (-1, 1): rod((s * .195, -.175, .22), (s * .178, .205, .22), .008, W(c, 'y'))

def chair_clement(c):
    f = lambda: fabric(c, 360, .6)
    soft(.48, .47, .1, .045, f(), (0, -.01, .45), bulge=(0, 0, .018), n=16)
    soft(.47, .07, .46, .033, f(), (0, .235, .72), bulge=(0, .008, 0), fn=lambda x, y, z: (0, -(x / .235) ** 2 * .07, 0), rot=(math.radians(-9), 0, 0), n=20)
    for s in (-1, 1):
        rod((s * .22, -.21, 0), (s * .19, -.17, .41), .011, W('walnut', 'z'), .017); rod((s * .2, .26, 0), (s * .18, .18, .41), .011, W('walnut', 'z'), .017)

def chair_lull(c):
    f = lambda: fabric(c, 260, .9)
    soft(.62, .66, .2, .07, f(), (0, -.03, .35), bulge=(0, .01, .03), fn=wrinkle(.005, 7), n=24)
    soft(.72, .17, .66, .08, f(), (0, .32, .62), bulge=(0, .03, .02), fn=lambda x, y, z: (0, -(x / .36) ** 2 * .08, 0), rot=(math.radians(-14), 0, 0), n=26)
    for s in (-1, 1): soft(.13, .68, .36, .06, f(), (s * .36, 0, .42), bulge=(.012, 0, .01), fn=lambda x, y, z: (0, 0, (y) * .12), n=16)
    for s in (-1, 1):
        rod((s * .36, -.3, 0), (s * .3, -.24, .26), .013, W('oak', 'z'), .02); rod((s * .34, .36, 0), (s * .29, .27, .26), .013, W('oak', 'z'), .02)

# slug: (builder, [(colour key, arg)], azimuth, detail target (fraction of bbox), detail zoom)
P = {
 'dune-mattress': (m_(h=.24, side='#cfc4b4', style='diamond', nx=5, ny=6), [('ivory', 0)], 34),
 'cove-mattress': (m_(h=.26, side='#a9b0b3', style='wave', nx=6, ny=11, depth=.02), [('ivory', 0)], 34),
 'ridge-mattress': (m_(h=.20, side='#8a7f72', style='button', nx=6, ny=8, depth=.022), [('ivory', 0)], 34),
 'meadow-mattress': (m_(h=.22, top='#efe8d8', side='#b9b59a', style='grid', nx=7, ny=9), [('natural', 0)], 34),
 'haze-mattress': (m_(h=.32, side='#8d7480', style='diamond', nx=4, ny=5, depth=.03, pillowtop=True), [('ivory', 0)], 34),
 'pebble-mattress': (m_(h=.16, side='#dcdad5', style='line', nx=1, ny=14, depth=.01), [('white', 0)], 34),
 'alder-bed': (bed_alder, [('oak', 'oak'), ('walnut', 'walnut')], 36),
 'linden-bed': (bed_linden, [('sand', '#c9bba5'), ('mulberry', '#63303d'), ('slate', '#59636b')], 36),
 'juno-bed': (bed_juno, [('greige', '#a79c8d'), ('olive', '#6d6c4e')], 40),
 'wren-bed': (bed_wren, [('ash', 'ash'), ('black', 'black')], 36),
 'harbor-sofa': (sofa_harbor, [('oatmeal', '#cfc3b0'), ('forest', '#46574a'), ('mulberry', '#63303d')], 26),
 'fjord-corner-sofa': (sofa_fjord, [('stone', '#b3aba0'), ('charcoal', '#4b4b4d')], 24),
 'nook-sofa-bed': (sofa_nook, [('mist', '#a8b1b2'), ('rust', '#9d5a3c')], 26),
 'hollis-wardrobe': (wardrobe_hollis, [('oak', 'oak'), ('walnut', 'walnut')], 24),
 'vale-wardrobe': (wardrobe_vale, [('oak', 'oak'), ('white', 'white')], 24),
 'marlow-wardrobe': (wardrobe_marlow, [('chalk', '#e6e1d8'), ('sage', '#8d9581')], 24),
 'orrin-dining-table': (table_orrin, [('oak', 'oak'), ('walnut', 'walnut')], 20),
 'tove-dining-table': (table_tove, [('oak', 'oak'), ('black', 'black')], 28),
 'isle-coffee-table': (table_isle, [('walnut', 'walnut'), ('oak', 'oak')], 20),
 'perch-bedside-table': (table_perch, [('oak', 'oak'), ('walnut', 'walnut')], 28),
 'finch-chair': (chair_finch, [('oak', 'oak'), ('black', 'black')], 32),
 'clement-chair': (chair_clement, [('sand', '#c9bba5'), ('forest', '#46574a'), ('mulberry', '#63303d')], 32),
 'lull-armchair': (chair_lull, [('cream', '#e2d8c6'), ('rust', '#9d5a3c')], 30),
}

# ---------- studio ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = SAMPLES
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 4
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.render.image_settings.file_format = 'PNG'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, .97, .93, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    return s

def area(loc, target, size, power, color=(1, .95, .88)):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def cyc(y, color='#ebe7e1'):
    prof = [(-14, 0), (y, 0)] + [(y + 1.2 * math.sin(a), 1.2 - 1.2 * math.cos(a)) for a in [math.pi / 2 * i / 12 for i in range(1, 13)]] + [(y + 1.2, 9)]
    V = [(x, p[0], p[1]) for p in prof for x in (-16, 16)]
    F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)]
    me = bpy.data.meshes.new('c'); me.from_pydata(V, [], F); me.update()
    o = finish(me, 'cyc', plain(color, .9), (0, 0, 0)); del o['subject']

def subject_pts():
    bpy.context.view_layer.update()
    return [o.matrix_world @ v.co for o in bpy.context.scene.objects if o.get('subject') for v in list(o.data.vertices)[::7]]

def camera(pts, az, el, margin, lens=70, target=None, dist=None):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.lens = lens
    s.render.resolution_x = s.render.resolution_y = 1000  # framing maths below assumes a square
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); s.camera = o
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    t = Vector(target) if target else (lo + hi) / 2
    a, e = math.radians(az), math.radians(el); dirv = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = (-dirv).to_track_quat('-Z', 'Y').to_euler()
    d = dist or (hi - lo).length * 2
    o.location = t + dirv * d
    if not dist:
        for _ in range(12):
            bpy.context.view_layer.update(); q = [world_to_camera_view(s, o, p) for p in pts]
            x0, x1, y0, y1 = min(p.x for p in q), max(p.x for p in q), min(p.y for p in q), max(p.y for p in q)
            span = max(x1 - x0, y1 - y0); k = o.matrix_world.to_3x3(); fw = 36 / lens * d
            t = t + k @ Vector((((x0 + x1) / 2 - .5) * fw, ((y0 + y1) / 2 - .5) * fw, 0))
            d *= span / (1 - 2 * margin); o.location = t + dirv * d
    c.dof.use_dof = bool(dist); c.dof.focus_distance = d; c.dof.aperture_fstop = 4
    return o

def shoot(path, rx, ry, q=84):
    s = bpy.context.scene; s.render.resolution_x = rx; s.render.resolution_y = ry; s.render.resolution_percentage = 32 if PREVIEW else 100 if rx > 1000 else 80;  # products are enlarged a little: half the render time
    s.render.filepath = path + '.png'
    t = time.time(); bpy.ops.render.render(write_still=True)
    im = Image.open(path + '.png').convert('RGB').resize((rx, ry)); im.save(path + '.webp', quality=q, method=6)
    im.resize((rx // 2, ry // 2), Image.LANCZOS).save(path + '-sm.webp', quality=80, method=6)
    os.remove(path + '.png'); print(os.path.basename(path), round(time.time() - t, 1), 's', flush=True)

def studio(builder, arg):
    reset(); builder(arg); pts = subject_pts()
    R = max((max(p[i] for p in pts) - min(p[i] for p in pts)) for i in range(3)); hi = max(p.y for p in pts)
    top = max(p.z for p in pts)
    cyc(hi + max(1.0, R * .6))
    area((-R * 1.9, -R * 1.3, top + R * 1.5), (0, 0, top * .4), R * 1.3, 62 * R * R)
    area((R * 2.2, -R * 1.6, top + R * .6), (0, 0, top * .4), R * 1.8, 14 * R * R, (.92, .95, 1))
    return pts

def products():
    for slug, (b, cols, az) in P.items():
        if ONLY and slug not in ONLY: continue
        tall = 'wardrobe' in slug
        for i, (key, arg) in enumerate(cols[:1] if PREVIEW else cols):
            pts = studio(b, arg); el = 9 if tall else 22 if 'mattress' in slug or 'bed' in slug.split('-')[-1] else 17
            camera(pts, az, el, .09); shoot(f'{OUT}/{slug}-{key}', 960, 960)
            if i: continue
            if not PREVIEW: camera(pts, 0, 7 if tall else 12, .09); shoot(f'{OUT}/{slug}-front', 960, 960)
            lo = [min(p[k] for p in pts) for k in range(3)]; hi = [max(p[k] for p in pts) for k in range(3)]
            R = max(hi[k] - lo[k] for k in range(3))
            tg = {'mattress': (hi[0] - .12, lo[1] + .1, hi[2] - .05), 'bed': (hi[0] - .45, hi[1] - .3, hi[2] * .72), 'sofa': (hi[0] - .35, 0, hi[2] * .68),
                  'wardrobe': (.0, lo[1], hi[2] * .55), 'table': (hi[0] * .55, lo[1] * .4, hi[2] * .96), 'chair': (.04, 0, hi[2] * .72), 'armchair': (hi[0] * .6, 0, hi[2] * .6)}
            k = next(x for x in ('mattress', 'sofa', 'wardrobe', 'table', 'armchair', 'chair', 'bed') if x in slug)
            camera(pts, az + 8, 24, 0, 70, tg[k], {'mattress': 1.5, 'bed': 2.3, 'sofa': 2.0, 'wardrobe': 1.9, 'table': max(.8, R * .9), 'chair': 1.1, 'armchair': 1.3}[k])
            shoot(f'{OUT}/{slug}-detail', 960, 960)

# ---------- room scenes ----------
def room(wall, floor=('#b98f62', '#8f6840')):
    s = reset(); s.world.node_tree.nodes['Background'].inputs[1].default_value = .32
    for i in range(40):
        for j in range(-2, 3):
            box(.178, 2.4, .02, wood(*floor, 'y', .42), (-3.5 + i * .18, j * 2.402 + (i * .83) % 2.4 - 2, -.01), .001)
    box(12, .1, 4, plain(wall, .92), (0, 1.5, 2), .001); box(12, .025, .09, plain(wall, .6), (0, 1.44, .045), .004)
    # window light with muntins, for the soft grid of light on the wall
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.2; l.angle = math.radians(2.2); l.color = (1, .86, .68)
    o = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(o)
    o.rotation_euler = Vector((.95, .62, -.55)).to_track_quat('-Z', 'Y').to_euler()
    wx = -4.2
    def wp(y0, y1, z0, z1): box(.06, y1 - y0, z1 - z0, plain('#e8e2d8'), (wx, (y0 + y1) / 2, (z0 + z1) / 2), .001)
    wp(-9, -2.5, -1, 6); wp(.1, 9, -1, 6); wp(-2.5, .1, -1, 1.35); wp(-2.5, .1, 3.35, 6)
    for y in (-1.65, -.78): wp(y - .025, y + .025, 1.35, 3.35)
    wp(-2.5, .1, 2.33, 2.38)
    area((-3.4, -2.6, 2.6), (0, 0, .6), 2.6, 120); area((3.2, -4.5, 2.6), (0, 0, .6), 3, 55, (.95, .96, 1))

def place(fn, arg, loc, rz=0):
    before = set(bpy.context.scene.objects); fn(arg)
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.context.scene.objects) - before - {e}: o.parent = e
    e.location = loc; e.rotation_euler = (0, 0, math.radians(rz))

def lamp(x, y, z):
    lathe([(0, 0), (.06, 0), (.085, .05), (.08, .13), (.03, .2), (.012, .22), (.012, .3), (0, .3)], plain('#d8cfc2', .5), (x, y, z))
    m, nt, b = base_mat('#f3e7d2', .9); b.inputs['Emission Color'].default_value = lin('#ffd9a0'); b.inputs['Emission Strength'].default_value = .9
    lathe([(.15, 0), (.105, .2)], m, (x, y, z + .25))

def vase(x, y, z, s=1, c='#8a7a6a'):
    lathe([(0, 0), (.05 * s, 0), (.09 * s, .08 * s), (.085 * s, .15 * s), (.03 * s, .22 * s), (.035 * s, .26 * s), (.028 * s, .26 * s), (.025 * s, .2 * s), (0, .2 * s)], plain(c, .7), (x, y, z))
    st = plain('#8b7d5c', .9); lf = plain('#a9a17c', .9)
    for k in range(11):
        a = k * 2.4; r = (.05 + .016 * k) * s; tip = (x + r * math.cos(a), y + r * math.sin(a), z + (.52 + .03 * (k % 4)) * s); rod((x, y, z + .22 * s), tip, .0025 * s, st)
        for q in range(7):
            f = .5 + q * .08; p = [x + (tip[0] - x) * f, y + (tip[1] - y) * f, z + .22 * s + (tip[2] - z - .22 * s) * f]
            soft(.016 * s, .006 * s, .045 * s, .003, lf, (p[0] + .012 * s * (-1) ** q, p[1], p[2]), rot=(.3, .7 * (-1) ** q, a), n=3)

def rug(w, d, x, y, c): soft(w, d, .016, .007, fabric(c, 160, 1.0), (x, y, .012), n=8)

def frame(x, z, w, h, c):
    box(w, .025, h, W('oak'), (x, 1.435, z), .003); box(w - .05, .012, h - .05, plain('#f0ebe2', .8), (x, 1.422, z), .001)
    lathe([(0, 0), (w * .22, 0), (w * .22, .004), (0, .004)], plain(c, .9), (x, 1.412, z + h * .06), (math.radians(90), 0, 0))
    box(w * .5, .006, h * .16, plain('#b9a68c', .9), (x, 1.413, z - h * .2), .001)

def scene_cam(loc, target, lens):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o

def bedroom():
    room('#cfc4b6'); rug(3.0, 2.0, 0, -.9, '#ded5c6')
    place(bed_linden, '#63303d', (0, .3, 0))
    for s in (-1, 1): place(table_perch, 'walnut', (s * 1.27, 1.12, 0))
    lamp(-1.27, 1.12, .53); vase(1.27, 1.12, .53, .8)

def living():
    room('#d9d3c9'); rug(3.2, 2.2, .1, -.7, '#cbbfae')
    place(sofa_harbor, '#cfc3b0', (0, .78, 0)); place(table_isle, 'walnut', (.1, -.65, 0)); place(chair_lull, '#9d5a3c', (1.75, -.35, 0), -58)
    frame(-.42, 1.72, .6, .8, '#63303d'); frame(.42, 1.72, .6, .8, '#7d8a74'); vase(-.1, -.6, .4, .8, '#5e5148')

def dining():
    room('#c9cbbf'); rug(2.6, 2.6, 0, 0, '#d6cdbd'); place(table_orrin, 'oak', (0, .1, 0)); vase(0, .1, .75, .9, '#e5ded2')
    for a in (20, 110, 200, 290):
        r = math.radians(a); place(chair_clement if a in (20, 200) else chair_clement, '#46574a', (.78 * math.sin(r), .1 + .78 * math.cos(r), 0), -a)

def scenes():
    for name, fn, wide, tall in (
        ('scene-bedroom', bedroom, ((1.5, -5.0, 1.5), (-.95, .5, .95), 42), ((1.5, -4.6, 1.65), (.0, .5, .62), 46)),
        ('scene-living', living, ((-.9, -4.7, 1.4), (.25, .5, .8), 40), ((-.5, -4.9, 1.5), (.3, .5, .7), 44)),
        ('scene-dining', dining, ((-1.2, -4.0, 1.5), (0, .2, .62), 46), ((-1, -4.0, 1.6), (0, .2, .6), 46))):
        if ONLY and name not in ONLY: continue
        fn(); scene_cam(*wide); shoot(f'{OUT}/{name}', 2000, 1200, 82); scene_cam(*tall); shoot(f'{OUT}/{name}-tall', 1080, 1300, 80)

scenes(); products()
