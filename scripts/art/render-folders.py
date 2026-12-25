"""Original folder icons for Utilora, modelled and shaded from scratch.

blender -b -P scripts/art/render-folders.py -- <out> [--size 1024] [--samples 96] [id ...]
Then: node scripts/art/finish-folders.mjs <out>

One silhouette (tab on the right, thumb notch in the front) carries every design.
The front panel lives in its own frame: x across, z up from the hinge, -y toward the viewer.
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
OUT, SIZE, SAMPLES, ONLY = argv[0], 1024, 96, []
rest = argv[1:]
while rest:
    a = rest.pop(0)
    if a == "--size": SIZE = int(rest.pop(0))
    elif a == "--samples": SAMPLES = int(rest.pop(0))
    else: ONLY.append(a)
R = math.radians
F = None  # front frame
W, H, T = 4.35, 4.75, .2  # half width, height, half thickness of the front


def srgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def lin(h):
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in srgb(h)] + [1]


def shade(h, k):
    c = np.clip(srgb(h) * k if k < 1 else 1 - (1 - srgb(h)) * (2 - k), 0, 1)
    return "#" + "".join(f"{int(round(v * 255)):02x}" for v in c)


# ---------------------------------------------------------------- materials
def mat(color="#ffffff", rough=.42, metal=0, coat=0, sheen=0, sss=0, trans=0, ior=1.45, emit=0, film=0, aniso=0,
        ramp=None, tex="noise", scale=1.0, stretch=(1, 1, 1), detail=6, distort=0, hard=False,
        bump=0, btex="noise", bscale=8, bstretch=(1, 1, 1), bdetail=6, img=None, height=None, hstr=.4, absorb=None, swirl=False):
    m = bpy.data.materials.new("m")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    I = b.inputs
    I["Base Color"].default_value = lin(color)
    I["Roughness"].default_value, I["Metallic"].default_value = rough, metal
    I["Coat Weight"].default_value, I["Coat Roughness"].default_value = coat, .06
    I["Sheen Weight"].default_value, I["Sheen Roughness"].default_value = sheen, .4
    I["Subsurface Weight"].default_value, I["Subsurface Scale"].default_value = sss, .35
    I["Transmission Weight"].default_value, I["IOR"].default_value = trans, ior
    I["Anisotropic"].default_value = aniso
    if film and swirl:
        pass
    elif film:
        I["Thin Film Thickness"].default_value, I["Thin Film IOR"].default_value = film, 1.7
    link = nt.links.new
    co = nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]

    def mapped(st):
        n = nt.nodes.new("ShaderNodeMapping")
        n.inputs["Scale"].default_value = st
        link(co, n.inputs["Vector"])
        return n.outputs["Vector"]

    def texture(kind, s, st, det, dist=0):
        if kind == "noise":
            n = nt.nodes.new("ShaderNodeTexNoise")
            n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = det, dist
            out = n.outputs[0]
        elif kind in ("voronoi", "edge"):
            n = nt.nodes.new("ShaderNodeTexVoronoi")
            if kind == "edge": n.feature = "DISTANCE_TO_EDGE"
            out = n.outputs["Distance"]
        else:
            n = nt.nodes.new("ShaderNodeTexWave")
            n.wave_type = "RINGS" if kind == "rings" else "BANDS"
            n.inputs["Distortion"].default_value, n.inputs["Detail"].default_value = dist, det
            out = n.outputs[1]
        n.inputs["Scale"].default_value = s
        link(mapped(st), n.inputs["Vector"])
        return out

    if film and swirl:
        q = nt.nodes.new("ShaderNodeMapRange")
        q.inputs["From Min"].default_value, q.inputs["From Max"].default_value = .3, .7
        q.inputs["To Min"].default_value, q.inputs["To Max"].default_value = film * .75, film * 1.25
        link(texture("noise", .28, (1, 1, 1.3), 2, 1.4), q.inputs[0])
        link(q.outputs[0], I["Thin Film Thickness"]); I["Thin Film IOR"].default_value = 1.9
    if ramp:
        r = nt.nodes.new("ShaderNodeValToRGB")
        if hard: r.color_ramp.interpolation = "CONSTANT"
        e = r.color_ramp.elements
        while len(e) < len(ramp): e.new(.5)
        for el, (p, c) in zip(e, ramp): el.position = p
        for el, (p, c) in zip(e, ramp): el.color = lin(c)
        link(texture(tex, scale, stretch, detail, distort), r.inputs[0])
        link(r.outputs[0], I["Base Color"])

    def picture(arr, colour):
        h, w = arr.shape[:2]
        im = bpy.data.images.new("i", w, h, float_buffer=not colour)
        px = np.ones((h, w, 4), np.float32)
        px[..., :3] = arr if arr.ndim == 3 else arr[..., None]
        im.pixels.foreach_set(px.ravel())
        im.update()
        if colour: im.pack()
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image, t.extension = im, "EXTEND"
        sep, comb = nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeCombineXYZ")
        link(co, sep.inputs[0])
        for src, dst, lo, span in (("X", "X", -W, 2 * W), ("Z", "Y", 0, H)):
            q = nt.nodes.new("ShaderNodeMath"); q.operation = "MULTIPLY_ADD"
            q.inputs[1].default_value, q.inputs[2].default_value = 1 / span, -lo / span
            link(sep.outputs[src], q.inputs[0]); link(q.outputs[0], comb.inputs[dst])
        link(comb.outputs[0], t.inputs["Vector"])
        return t.outputs[0]

    if img is not None: link(picture(img, True), I["Base Color"])
    if bump or height is not None:
        n = nt.nodes.new("ShaderNodeBump")
        n.inputs["Strength"].default_value = bump or hstr
        n.inputs["Distance"].default_value = .08
        src = picture(height, False) if height is not None else texture(btex, bscale, bstretch, bdetail)
        link(src, n.inputs["Height"])
        link(n.outputs[0], I["Normal"])
        if coat and not metal: link(n.outputs[0], I["Coat Normal"])
    if emit:
        I["Emission Color"].default_value = lin(color)
        I["Emission Strength"].default_value = emit
        if img is not None: link(I["Base Color"].links[0].from_socket, I["Emission Color"])
    if absorb:
        # Panels are thin, so a saturated surface tint reads better than volume absorption.
        I["Base Color"].default_value = [v ** absorb for v in lin(color)[:3]] + [1]
    return m


def art(fn, px=230):
    """Paint the front panel: fn(X, Z) -> list of (mask, colour), first entry is the ground."""
    x, z = np.meshgrid(np.linspace(-W, W, int(2 * W * px)), np.linspace(0, H, int(H * px)))
    layers = fn(x, z)
    out = np.ones((*x.shape, 3)) * srgb(layers[0])
    for m, c in layers[1:]:
        m = np.clip(m, 0, 1)[..., None]
        out = out * (1 - m) + (srgb(c) if isinstance(c, str) else c) * m
    return out


def grid():
    return np.meshgrid(np.linspace(-W, W, 2000), np.linspace(0, H, 1092))


def aa(d, px=230): return np.clip(.5 - d * px, 0, 1)  # signed distance to coverage


# ---------------------------------------------------------------- geometry
def rounded(pts, steps=14):
    out, n = [], len(pts)
    for i, (x, z, r) in enumerate(pts):
        p, a, c = Vector((x, z)), Vector(pts[i - 1][:2]), Vector(pts[(i + 1) % n][:2])
        u, v = (a - p).normalized(), (c - p).normalized()
        ang = u.angle(v)
        t = min(r / math.tan(ang / 2), (a - p).length * .5, (c - p).length * .5)
        for k in range(steps + 1):
            s = k / steps
            q = (p + u * t) * (1 - s) ** 2 + p * 2 * s * (1 - s) + (p + v * t) * s ** 2
            out.append((q.x, q.y))
    return out


FRONT = rounded([(-W, 0, .7), (W, 0, .7), (W, H, .55), (1.45, H, .3), (1.0, H - .42, .3), (-1.0, H - .42, .3), (-1.45, H, .3), (-W, H, .55)])
BACK = rounded([(-4.2, 0, .7), (4.2, 0, .7), (4.2, 6.35, .6), (1.15, 6.35, .5), (.45, 5.6, .5), (-4.2, 5.6, .6)])


def smooth(o, ang=40):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=R(ang))


def own(o, m, parent="F"):
    o.data.materials.clear()
    o.data.materials.append(m)
    if parent == "F": o.parent = F
    return o


def plate(pts, depth, m, loc=(0, 0, 0), bevel=.08, parent="F", rot=0, holes=()):
    c = bpy.data.curves.new("p", "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    for ring in [pts, *holes]:
        s = c.splines.new("POLY")
        s.points.add(len(ring) - 1)
        for p, (x, z) in zip(s.points, ring): p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
    bevel = min(bevel, depth * .49)
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = depth / 2 - bevel, bevel, 6, -bevel
    o = bpy.data.objects.new("p", c)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    from mathutils import Matrix
    o.data.transform(Matrix.Rotation(R(90), 4, "X"))
    smooth(o)
    o.location, o.rotation_euler = loc, (0, R(rot), 0)
    return own(o, m, parent)


def edge_dist(P, ring):
    A = np.array(ring); B = np.roll(A, -1, 0); d = np.full(len(P), 9.)
    for a, b in zip(A, B):
        ab = b - a; L = ab @ ab
        if L < 1e-12: continue
        t = np.clip(((P - a) @ ab) / L, 0, 1)[:, None]
        d = np.minimum(d, np.linalg.norm(P - a - t * ab, axis=1))
    return d


def sculpt(o, fn, ring=FRONT, fade=.22, voxel=.032, both=False):
    """Push the front face toward the viewer by fn(x, z, d)."""
    r = o.modifiers.new("r", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", voxel, True
    s = o.modifiers.new("s", "SMOOTH"); s.iterations = 3
    bpy.context.view_layer.objects.active = o
    for n in ("r", "s"): bpy.ops.object.modifier_apply(modifier=n)
    me = o.data
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    no = np.empty_like(co).ravel(); me.vertices.foreach_get("normal", no); no = no.reshape(-1, 3)
    d = edge_dist(co[:, [0, 2]].astype(float), ring)
    h = fn(co[:, 0], co[:, 2], d)
    k = np.clip(d / fade, 0, 1) if fade else 1
    k = k * k * (3 - 2 * k) if fade else 1
    co[:, 1] -= np.where(co[:, 1] < 0, 1, 0) * h * k
    if both: co[:, 1] += np.where(co[:, 1] >= 0, 1, 0) * h * k
    me.vertices.foreach_set("co", co.ravel()); me.update()
    for p in me.polygons: p.use_smooth = True
    return o


def pillow(o, amount, width, ring=FRONT):
    def f(x, z, d):
        q = np.clip(d / width, 0, 1)
        return amount * np.sqrt(np.clip(1 - (1 - q) ** 2, 0, 1))
    return sculpt(o, f, ring, fade=0, both=True)


def ball(r, loc, m, scale=(1, 1, 1), parent="F", seg=40):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    o.location, o.scale = loc, scale
    for p in o.data.polygons: p.use_smooth = True
    return own(o, m, parent)


def cyl(r, h, loc, m, rot=(90, 0, 0), bevel=.04, parent="F", v=64, r2=None):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r if r2 is None else r2, depth=h, vertices=v)
    o = bpy.context.object
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width, b.segments, b.limit_method, b.angle_limit = min(bevel, h * .45), 5, "ANGLE", R(40)
        bpy.ops.object.modifier_apply(modifier="b")
    smooth(o, 35)
    o.location, o.rotation_euler = loc, [R(a) for a in rot]
    return own(o, m, parent)


def torus(r1, r2, loc, m, rot=(90, 0, 0), parent="F"):
    bpy.ops.mesh.primitive_torus_add(major_radius=r1, minor_radius=r2, major_segments=64, minor_segments=20)
    o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = True
    o.location, o.rotation_euler = loc, [R(a) for a in rot]
    return own(o, m, parent)


def rect(w, h, d, x, z, m, y=0, r=.12, bevel=.05, rot=0, parent="F"):
    """Rounded slab standing on the front face, centred at x, z."""
    a, b = w / 2, h / 2
    return plate(rounded([(-a, -b, r), (a, -b, r), (a, b, r), (-a, b, r)], 8), d, m, (x, -T - d / 2 - y, z), bevel, parent, rot)


def tube(pts, r, m, cyclic=False, parent="F", kind="NURBS"):
    c = bpy.data.curves.new("c", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", r, 6, True
    s = c.splines.new(kind)
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = cyclic
    if kind == "NURBS": s.use_endpoint_u, s.order_u, s.resolution_u = not cyclic, 4, 8
    o = bpy.data.objects.new("c", c)
    bpy.context.collection.objects.link(o)
    return own(o, m, parent)


def stitches(m, inset=.28, step=.3, r=.032, ring=None):
    ring = ring or inner(inset)
    P = [Vector((x, z)) for x, z in ring]
    seg = []
    for a, b in zip(P, P[1:] + P[:1]):
        n = max(1, int((b - a).length / .02))
        seg += [a.lerp(b, i / n) for i in range(n)]
    n = int(step / .02)
    for i in range(0, len(seg) - n, n):
        a, b = seg[i], seg[i + int(n * .62)]
        tube([(a.x, -T - .01, a.y), ((a.x + b.x) / 2, -T - .05, (a.y + b.y) / 2), (b.x, -T - .01, b.y)], r, m, kind="POLY")


def inner(k):
    return rounded([(-W + k, k, .5), (W - k, k, .5), (W - k, H - k, .4), (1.45 + k * .7, H - k, .25), (1.0 + k * .5, H - .42 - k, .25),
                    (-1.0 - k * .5, H - .42 - k, .25), (-1.45 - k * .7, H - k, .25), (-W + k, H - k, .4)])


def inside(x, z, k=.3):
    if abs(x) > W - k or z < k or z > H - k - (.42 if abs(x) < 1.5 else 0): return False
    dx, dz = max(0, abs(x) - (W - .7)), max(0, .7 - z)
    return math.hypot(dx, dz) < .7 - k * .5


def spread(n, gap, k=.3, tries=6000):
    out = []
    for _ in range(tries):
        x, z = random.uniform(-W, W), random.uniform(0, H)
        if inside(x, z, k) and all((x - a) ** 2 + (z - b) ** 2 > gap * gap for a, b in out):
            out.append((x, z))
            if len(out) == n: break
    return out


def copy(o, loc, rot=(0, 0, 0), scale=1, m=None):
    c = o.copy()
    if m:
        c.data = o.data.copy(); c.data.materials.clear(); c.data.materials.append(m)
    c.location, c.rotation_euler = loc, rot
    c.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    bpy.context.collection.objects.link(c)
    return c


def hair(o, n, length, m, r=.012, curl=0, lean=(0, 0, -.35), jitter=.35, seg=6, colour=None):
    me = o.data
    me.calc_loop_triangles()
    t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    cr = np.cross(b - a, c - a); ar = np.linalg.norm(cr, axis=1); nm = cr / np.maximum(ar, 1e-9)[:, None]
    g = np.random.default_rng(4)
    w = ar * (nm[:, 1] < .6)
    i = g.choice(len(t), n, p=w / w.sum())
    u, q = g.random(n), g.random(n); f = u + q > 1; u[f], q[f] = 1 - u[f], 1 - q[f]
    p0 = a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * q[:, None]
    d = nm[i] + np.array(lean) + g.normal(0, jitter, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    L = length * g.uniform(.6, 1.1, n)
    s = np.linspace(0, 1, seg)
    P = p0[:, None] + d[:, None] * (L[:, None] * s)[..., None]
    P[:, :, 2] -= (L[:, None] * s ** 2) * .35
    if curl:
        ph = g.uniform(0, 6.28, n)[:, None] + s * 9
        P[:, :, 0] += curl * np.cos(ph) * s; P[:, :, 2] += curl * np.sin(ph) * s
    hc = bpy.data.hair_curves.new("h")
    hc.add_curves([seg] * n)
    hc.position_data.foreach_set("vector", P.astype(np.float32).ravel())
    rad = hc.attributes.get("radius") or hc.attributes.new("radius", "FLOAT", "POINT")
    rad.data.foreach_set("value", np.tile(r * (1 - s * .75), n).astype(np.float32))
    ob = bpy.data.objects.new("h", hc)
    bpy.context.collection.objects.link(ob)
    if colour:
        cols = colour(p0[:, 0], p0[:, 2])
        at = hc.attributes.new("tint", "FLOAT_COLOR", "CURVE")
        at.data.foreach_set("color", np.hstack([cols, np.ones((n, 1))]).astype(np.float32).ravel())
        nt = m.node_tree; an = nt.nodes.new("ShaderNodeAttribute"); an.attribute_name = "tint"
        nt.links.new(an.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    ob.location, ob.rotation_euler, ob.parent = o.location, o.rotation_euler, o.parent
    return own(ob, m, "keep")


# ---------------------------------------------------------------- the folder
def folder(front, back=None, paper="#fbfaf6", sheets=2, tag=None, bevel=.1):
    back = back or front
    b = plate(BACK, .34, back, (0, .3, -3.1), bevel, None)
    if paper:
        pm = paper if not isinstance(paper, str) else mat(paper, .8)
        for i in range(sheets):
            w, h = 3.85 - i * .06, 5.28 - i * .16
            plate(rounded([(-w, .3, .2), (w, .3, .2), (w, h, .28), (-w, h, .28)]), .05, pm, (.04 - i * .1, .03 - i * .12, -3.1), .02, None, rot=(-.5, .9)[i % 2])
    return plate(FRONT, T * 2, front, bevel=bevel), b


def solid(c, k=.8, **kw):
    kw = {"rough": .4, "coat": .25, **kw}
    return folder(mat(c, **kw), mat(shade(c, k), **kw))


D = {}


def design(id):
    def w(f): D[id] = f; return f
    return w


# ---- Satin: the everyday set
SATIN = dict(lime="#c6f04e", ink="#232325", chalk="#e4dfd2", tomato="#e8402c", tangerine="#ff8427", butter="#ffd257", meadow="#3fae5a", lagoon="#19a9a4",
             cobalt="#2f55f0", iris="#7b5cf2", orchid="#d85fd0", blush="#f7a9b8", clay="#b9694a", fog="#9aa6b2", forest="#1f5a41", plum="#6c2748")
for k, v in SATIN.items():
    D[f"satin-{k}"] = lambda v=v: solid(v, 1.35 if v == "#232325" else .8)


# ---- Prints
def printed(fn, back, **kw):
    return folder(mat(img=art(fn), **{"rough": .5, "coat": .2, **kw}), mat(back, .5, coat=.2))


def band(v, period, duty=.5): return aa(np.abs((v / period) % 1 - .5) * period - duty * period / 2)


@design("print-picnic")
def _(): printed(lambda x, z: ["#fbf6ea", (band(x, .9) * .55, "#d7332b"), (band(z, .9) * .55, "#d7332b")], "#c92c25", rough=.8, coat=0, bump=.12, btex="wave", bscale=22)


@design("print-dot")
def _():
    def f(x, z):
        row = np.floor(z / .62); xx = (x + (row % 2) * .36) % .72 - .36; zz = z % .62 - .31
        return ["#1f3fbf", (aa(np.hypot(xx, zz) - .19), "#fdf3dc")]
    printed(f, "#19339c")


@design("print-deckchair")
def _(): printed(lambda x, z: ["#fbf1dd", (band(x, 1.45, .5), "#f07a2b"), (band(x + .725, 1.45, .1), "#17806d")], "#f07a2b", rough=.85, coat=0, bump=.15, btex="wave", bscale=20)


@design("print-checker")
def _(): printed(lambda x, z: ["#f4f1e8", (((np.floor(x / .725) + np.floor(z / .725)) % 2 == 0) * 1., "#1b1b1c")], "#1b1b1c", rough=.25, coat=.8)


@design("print-ripple")
def _():
    def f(x, z):
        v = z + .22 * np.sin(x * 2.1)
        c = ["#ff5a7a", "#ff8b5e", "#ffc35c", "#fff0c9", "#7cd3c0", "#3a8fc4"]
        return [c[0]] + [(aa(.79 * i - v), c[i]) for i in range(1, 6)]
    printed(f, "#3a8fc4")


@design("print-tartan")
def _(): printed(lambda x, z: ["#17513c"] + [(band(a + o, 2.2, w) * al, c) for a in (x, z) for o, w, al, c in ((0, .42, .5, "#10263f"), (1.1, .08, .85, "#e8c24a"), (.62, .05, .8, "#d8392f"), (1.58, .05, .8, "#d8392f"))], "#10263f", rough=.95, coat=0, sheen=.5, bump=.25, btex="wave", bscale=26, bstretch=(1, 1, 1))


@design("print-memphis")
def _():
    g = random.Random(8); random.seed(8); P = spread(34, .78, .1)
    def f(x, z):
        out = ["#fbd7de"]
        for i, (a, b) in enumerate(P):
            t = g.uniform(0, 3.1); u, v = (x - a) * np.cos(t) + (z - b) * np.sin(t), -(x - a) * np.sin(t) + (z - b) * np.cos(t)
            k = i % 4
            d = np.hypot(u, v) - .17 if k == 0 else np.abs(np.hypot(u, v) - .17) - .045 if k == 1 else np.maximum(np.abs(u) - .34, np.abs(v - .08 * np.sin(u * 18)) - .045) if k == 2 else np.maximum(np.abs(u) + v * .55 - .15, -v - .14)
            out.append((aa(d), ["#1f3fd1", "#141414", "#f0502e", "#13a083", "#f5b81f"][i % 5]))
        return out
    printed(f, "#1f3fd1")


@design("print-bloom")
def _():
    random.seed(3); P = spread(26, .95, 0)
    def f(x, z):
        out = ["#143d33"]
        for i, (a, b) in enumerate(P):
            r, t = np.hypot(x - a, z - b), np.arctan2(z - b, x - a) + i
            s = (.42, .34, .46)[i % 3]
            out += [(aa(r - s * (.72 + .28 * np.abs(np.cos(t * 2.5)))), ["#ff8a5c", "#fbe3c4", "#f4b63f", "#f29ab0"][i % 4]), (aa(r - s * .26), "#7a2430")]
        return out
    printed(f, "#0f2f28")


# ---- Metal and stone
@design("metal-steel")
def _(): folder(mat("#c8ccd1", .28, 1, aniso=.5, bump=.1, bscale=3, bstretch=(.3, 1, 60)), mat("#9ea3aa", .32, 1, bump=.1, bscale=3, bstretch=(.3, 1, 60)))


@design("metal-gold")
def _(): folder(mat("#ffc85c", .3, 1), mat("#f0ae3a", .28, 1), paper=mat("#fff1cf", .5))


@design("metal-copper")
def _(): folder(mat("#e08a63", .24, 1, bump=.08, bscale=3, bstretch=(.3, 1, 50)), mat("#b5613f", .28, 1))


@design("metal-chrome")
def _():
    f, b = folder(mat("#eef1f5", .04, 1), mat("#c3c9d2", .06, 1), paper=None)
    sculpt(f, lambda x, z, d: .11 * np.sin(x * 1.7 + 1.1 * np.sin(z * 1.3)) + .1 * np.sin(z * 2.2 + x * .7) + .12, fade=.7)


@design("metal-hammered")
def _():
    g = np.random.default_rng(2); C = np.c_[g.uniform(-W, W, 420), g.uniform(0, H, 420)]
    def f(x, z, d):
        m = np.full(len(x), 9.)
        for a, b in C: m = np.minimum(m, (x - a) ** 2 + (z - b) ** 2)
        return np.minimum(m, .07) * .9
    fr, _ = folder(mat("#d9a441", .22, 1), mat("#a8752a", .28, 1)); sculpt(fr, f)


@design("metal-verdigris")
def _(): 
    m = lambda: mat(ramp=[(.36, "#7d4a2c"), (.45, "#4d6e60"), (.55, "#5fb39d"), (.75, "#9bd6c4")], scale=.75, detail=10, distort=.6, rough=.7, metal=.25, bump=.3, bscale=3)
    folder(m(), m())


@design("stone-marble")
def _():
    m = lambda: mat(ramp=[(.0, "#5f636b"), (.47, "#eceae6"), (.5, "#8d9097"), (.53, "#f0eeea"), (1, "#faf9f6")], scale=.26, detail=9, distort=.9, rough=.16, coat=.6)
    f, _ = folder(m(), m(), paper="#e9ddc6"); torus(.3, .05, (3.1, -T - .06, .95), mat("#d9a441", .2, 1)); 


@design("stone-emerald")
def _():
    m = lambda: mat(ramp=[(.0, "#04241b"), (.46, "#0b5340"), (.5, "#bfe3cf"), (.525, "#11694f"), (1, "#0a3f31")], scale=.3, detail=9, distort=1.1, rough=.12, coat=.8)
    folder(m(), m(), paper="#f3ead2")


@design("stone-concrete")
def _():
    f, _ = folder(mat(ramp=[(.35, "#8d8c89"), (.65, "#b5b3ae")], scale=1.2, detail=12, rough=.95, bump=.5, bscale=9), mat(ramp=[(.35, "#7c7b78"), (.65, "#9c9a95")], scale=1.2, rough=.95))
    for x in (-3.4, 3.4):
        for z in (.8, 3.9): cyl(.13, .05, (x, -T - .005, z), mat("#5c5b58", .95), bevel=.02)


@design("stone-terrazzo")
def _():
    g = np.random.default_rng(12); n = 260; C = np.c_[g.uniform(-W, W, n), g.uniform(0, H, n)]; cols = ["#e4694a", "#1f5f57", "#eab14d", "#30343b", "#d99a9a", "#8ea9a4"]
    def f(x, z):
        x2, z2 = x[::2, ::2], z[::2, ::2]; best, sec, idx = np.full(x2.shape, 9.), np.full(x2.shape, 9.), np.zeros(x2.shape, int)
        for i, (a, b) in enumerate(C):
            q = np.hypot((x2 - a), (z2 - b)); c = q < best
            sec = np.where(c, best, np.minimum(sec, q)); idx = np.where(c, i, idx); best = np.minimum(best, q)
        up = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)[:x.shape[0], :x.shape[1]]
        gap, idx = up(sec - best), up(idx); lim = g.uniform(.07, .3, n)[idx]
        return ["#f3ede1"] + [(np.clip((gap - lim) * 60, 0, 1) * (idx % 6 == k), cols[k]) for k in range(6)]
    folder(mat(img=art(f), rough=.18, coat=.7), mat("#e6dfd1", .3, coat=.4))


@design("stone-kintsugi")
def _():
    random.seed(5)
    f, _ = folder(mat("#16181d", .1, coat=1), mat("#0e0f13", .14, coat=1), paper="#efe6d2")
    gold = mat("#f2b63f", .2, 1)
    def crack(x, z, a, n, r):
        pts = [(x, -T - .005, z)]
        for _ in range(n):
            a += random.uniform(-.55, .55); x += .34 * math.cos(a); z += .34 * math.sin(a)
            if not inside(x, z, .06): break
            pts.append((x, -T - .005, z))
            if r > .03 and random.random() < .3: crack(x, z, a + random.choice((-1, 1)), 6, r * .6)
        if len(pts) > 2: tube(pts, r, gold, kind="POLY")
    for a in (.4, 1.9, 3.3, 4.5, 5.6): crack(.7, 2.0, a, 18, .06)


@design("stone-terracotta")
def _():
    f, _ = folder(mat("#c8663d", .9, bump=.25, bscale=7), mat("#a44f2d", .9), paper="#f7ead9")
    w = mat("#f7e6cd", .9)
    for z in (.75, 3.75): tube([(x, -T - .01, z) for x in np.linspace(-4.1, 4.1, 30)], .035, w, kind="POLY")
    tube([(x, -T - .01, 2.25 + (.75 if i % 2 else -.75)) for i, x in enumerate(np.linspace(-4.05, 4.05, 13))], .05, w, kind="POLY")
    for i, x in enumerate(np.linspace(-4.05, 4.05, 13)[1:-1]): cyl(.12, .04, (x, -T - .01, 2.25 + (-.3 if i % 2 == 0 else .3)), w, bevel=.01)


# ---- Glass and jelly
def glass(c, rough=.0, absorb=.55, film=0, paper="#ffffff", **kw):
    folder(mat(c, rough, trans=1, absorb=absorb, film=film, **kw), mat(c, max(rough, .08), trans=1, absorb=absorb, film=film), paper=paper, bevel=.16)


D["glass-ice"] = lambda: glass("#bfe6f5", .06, .35, bump=.1, bscale=1.5)
D["glass-amber"] = lambda: glass("#f08a1c", .03, .9)
D["glass-cobalt"] = lambda: glass("#2b5cff", .02, 1.1)
D["glass-mint"] = lambda: glass("#8fe8c4", .32, .8)
D["glass-rose"] = lambda: glass("#ff7fa2", .25, .9)


@design("glass-bubble")
def _(): folder(mat("#f2f4ff", .12, 1, film=430, swirl=True), mat("#e2e6ff", .14, 1, film=520, swirl=True))


@design("glass-oil")
def _(): folder(mat("#3d3a48", .1, 1, film=620, swirl=True, coat=.4), mat("#2c2a36", .12, 1, film=520, swirl=True, coat=.4), paper="#e9e4f5")


@design("glass-jelly")
def _():
    m = lambda: mat("#ff3355", .08, trans=.85, absorb=.9, coat=1)
    f, _ = folder(m(), m(), paper=None, bevel=.19); pillow(f, .38, .9)
    random.seed(2)
    for x, z in spread(22, .6, .5): ball(random.uniform(.05, .13), (x, random.uniform(-.2, .1), z), mat("#ffffff", 0, trans=1, ior=.75))


# ---- Fabric, fluff and air
@design("soft-denim")
def _():
    j = lambda k: mat(ramp=[(.3, shade("#35558c", k)), (.7, shade("#5a7fb8", k))], tex="wave", scale=9, stretch=(1, 0, 1), distort=1.2, detail=3, rough=.95, sheen=.3, bump=.35, btex="wave", bscale=11)
    f, _ = folder(j(1), j(.75), paper="#f5efe2")
    o = mat("#e79a3c", .7); stitches(o); stitches(o, .42)
    plate(rounded([(-1.5, .1, .1), (0, -.35, .1), (1.5, .1, .1), (1.5, 2.4, .1), (-1.5, 2.4, .1)]), .1, j(.92), (0, -T - .03, 1.15), .04)
    ring = [(-1.36, 1.3), (0, .92), (1.36, 1.3), (1.36, 3.42), (-1.36, 3.42)]
    n = lambda: None
    P = [Vector(p) for p in ring]
    for a, b in zip(P, P[1:] + P[:1]):
        k = int((b - a).length / .22)
        for i in range(k):
            p, q = a.lerp(b, (i + .15) / k), a.lerp(b, (i + .75) / k)
            tube([(p.x, -T - .1, p.y), (q.x, -T - .1, q.y)], .03, o, kind="POLY")
    for x in (-1.36, 1.36): cyl(.1, .1, (x, -T - .1, 3.42), mat("#d28a4b", .3, 1))


@design("soft-corduroy")
def _():
    f, _ = folder(mat("#b5562f", .95, sheen=.9, bump=.2, bscale=14), mat("#8d3f20", .95, sheen=.6))
    sculpt(f, lambda x, z, d: .1 * np.sqrt(np.abs(np.sin(x * math.pi / .29))), fade=.12, voxel=.026)


@design("soft-felt")
def _():
    f, _ = folder(mat("#e2553f", 1, sheen=1, bump=.6, bscale=16), mat("#b83c2a", 1, sheen=1), bevel=.18)
    stitches(mat("#fff3df", .8), .3, .42, .05)
    m = lambda c: mat(c, 1, sheen=1, bump=.6, bscale=16)
    for i in range(6):
        a = i * math.pi / 3; ball(.5, (.95 * math.cos(a) * .72, -T, 2.15 + .95 * math.sin(a) * .72), m("#fbe9cf"), (1, .3, 1))
    ball(.36, (0, -T - .08, 2.15), m("#f3b53c"), (1, .5, 1))


@design("soft-leather")
def _():
    l = lambda c: mat(c, .5, coat=.15, bump=.35, btex="voronoi", bscale=11)
    f, _ = folder(l("#9a5528"), l("#74391a"), paper="#f2e6cf", bevel=.15)
    stitches(mat("#f0d9ae", .7), .26, .28)
    plate(rounded([(-.62, -2.2, .5), (.62, -2.2, .5), (.62, .6, .1), (-.62, .6, .1)]), .16, l("#84461f"), (0, -T - .06, 4.1), .06)
    br = mat("#e2b04e", .2, 1); cyl(.27, .16, (0, -T - .18, 2.55), br, bevel=.06); cyl(.12, .1, (0, -T - .27, 2.55), br, bevel=.04)


@design("soft-puffer")
def _():
    f, _ = folder(mat("#2a4bd8", .32, coat=.5, bump=.12, bscale=2.2), mat("#1d379f", .4, coat=.3))
    def q(x, z, d):
        c = z / 1.19; e = np.abs(c - np.round(c)) * 1.19
        w = .04 * np.sin(x * 9 + 3 * np.sin(z * 4)) * np.exp(-e * 7)
        return .55 * np.sqrt(np.clip(1 - (1 - np.clip(np.minimum(e, d) / .55, 0, 1)) ** 2, 0, 1)) + w
    sculpt(f, q, fade=.05)


def balloon(c, metal=1, rough=.08):
    f, b = folder(mat(c, rough, metal, coat=.3), mat(shade(c, .85), rough, metal), paper=None, bevel=.18)
    def q(x, z, d):
        u, v = np.clip(np.abs(x) / W, 0, 1), np.clip(np.abs(z - 2.2) / 2.4, 0, 1)
        return 1.05 * np.sqrt((1 - u ** 3.4) * (1 - v ** 2.6)) * np.clip(d / .55, 0, 1) ** .5 + .05 * np.sin((x + z * .4) * 8 + 2 * np.sin(z * 5)) * np.exp(-d * 4.5)
    sculpt(f, q, fade=0, both=True); pillow(b, .4, 1.1, BACK)


D["soft-balloon-silver"] = lambda: balloon("#e4e8ef")
D["soft-balloon-pink"] = lambda: balloon("#ff6fae")
D["soft-balloon-lime"] = lambda: balloon("#b9ee35")


def fur(c, tip, n=150000, length=.42, **kw):
    f, b = folder(mat(c, 1), mat(shade(c, .8), 1), paper=None, bevel=.18)
    pillow(f, .15, .7)
    for o in (b, f): hair(o, n, length, mat(tip, .65, sheen=.4), **kw)
    return f, b


D["fluff-snow"] = lambda: fur("#ffffff", "#ffffff", 170000, .45)
D["fluff-pink"] = lambda: fur("#e55a94", "#ff86b8", 170000, .45)


@design("fluff-lime")
def _(): fur("#9cc52c", "#c9f558", 170000, .45)


@design("fluff-rug")
def _():
    f, b = folder(mat("#d9b48c", 1), mat("#b1482f", 1), paper=None)
    def c(x, z):
        i = np.floor((z + .5 * np.abs(x)) / .62).astype(int) % 5
        return np.array([lin(h)[:3] for h in ("#f4e3c3", "#d2502f", "#f0a63a", "#1f5c5a", "#f4e3c3")])[i]
    hair(f, 230000, .2, mat("#ffffff", .95), r=.016, lean=(0, 0, 0), jitter=.22, seg=3, colour=c)


@design("fluff-moss")
def _():
    g = np.random.default_rng(1); C = np.c_[g.uniform(-W, W, 80), g.uniform(0, H, 80), g.uniform(.3, .75, 80)]
    def q(x, z, d):
        h = np.zeros(len(x))
        for a, b, r in C: h = np.maximum(h, .55 * r * np.sqrt(np.clip(1 - ((x - a) ** 2 + (z - b) ** 2) / r ** 2, 0, 1)))
        return h
    f, b = folder(mat("#3c5a1d", 1), mat("#6b4a2f", .95, bump=.6, bscale=6), paper=None); sculpt(f, q, fade=.3)
    def c(x, z):
        t = (.5 + .5 * np.sin(x * 2.3 + 2 * np.sin(z * 1.9)))[:, None]
        return np.array(lin("#4c7a1e")[:3]) * (1 - t) + np.array(lin("#9fc53c")[:3]) * t
    hair(f, 220000, .13, mat("#ffffff", .9), r=.014, lean=(0, 0, .1), jitter=.55, seg=3, colour=c)
    random.seed(4); cap, stem = mat("#e8392b", .35, coat=.6), mat("#f7efe0", .7)
    for x, z, s in ((2.5, 1.3, 1), (3.1, .95, .65), (-2.9, 2.7, .7)):
        cyl(.13 * s, .7 * s, (x, -T - .75, z), stem, rot=(12, 0, 0)); ball(.42 * s, (x, -T - .85, z + .36 * s), cap, (1, 1, .72))
        for a in range(5): ball(.06 * s, (x + .27 * s * math.cos(a * 1.3 + 3.4), -T - .85 - .3 * s, z + .4 * s + .14 * s * math.sin(a * 2.1)), stem, seg=16)


@design("fluff-lawn")
def _():
    f, b = folder(mat("#2f6a1f", 1), mat("#7a5233", .95, bump=.6, bscale=5), paper=None)
    def c(x, z):
        t = np.random.default_rng(3).random(len(x))[:, None]; return np.array(lin("#3d8f23")[:3]) * (1 - t) + np.array(lin("#a5d63f")[:3]) * t
    hair(f, 70000, .5, mat("#ffffff", .6), r=.024, lean=(0, 0, .75), jitter=.3, seg=5, colour=c)
    random.seed(11); wh, ye = mat("#ffffff", .6, sss=.2), mat("#ffc21f", .6)
    for x, z in spread(15, 1.05, .45):
        s = random.uniform(.75, 1.1)
        for i in range(10):
            a = i * math.pi / 5; o = ball(.17 * s, (x + .23 * s * math.cos(a), -T - .52, z + .23 * s * math.sin(a)), wh, (1, .25, .45), seg=16); o.rotation_euler = (0, -a, 0)
        ball(.13 * s, (x, -T - .56, z), ye, (1, .6, 1), seg=20)


@design("soft-knit")
def _():
    def q(x, z, d):
        p = .36; u = (x / p) % 1 - .5; v = (z / .3 - np.abs(u) * 1.5) % 1 - .5
        return .17 * np.sqrt(np.clip(1 - (np.abs(np.abs(u) - .25) / .25) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (np.abs(v) / .5) ** 2, .02, 1))
    im = art(lambda x, z: ["#f2e4cd", (((z > 1.35) & (z < 3.3)) * 1., "#c23a32")] + [((np.abs((x + 4.35) % 1.45 - .725) / .5 + np.abs(z - 2.3) / .72 < 1) * 1., "#f2e4cd")])
    f, _ = folder(mat(img=im, rough=1, sheen=.7), mat("#a32d27", 1, sheen=.6), bevel=.16); sculpt(f, q, fade=.12, voxel=.024)


# ---- Paper and timber
def wood(a, b, c, s=.55, **kw): return mat(ramp=[(.2, a), (.5, b), (.8, c)], scale=s * 2.6, stretch=(.13, 1, 2.6), distort=.9, detail=9, **{"rough": .4, "coat": .25, "bump": .1, "bscale": 3, "bstretch": (.3, 1, 14), **kw})


@design("wood-walnut")
def _():
    f, _ = folder(wood("#3b2115", "#63391f", "#8a5630"), wood("#2f1a10", "#4e2c18", "#6b4024"), paper="#f4ecdc"); cyl(.42, .2, (0, -T - .08, 2.1), mat("#e0ae4f", .2, 1), bevel=.08)


@design("wood-ply")
def _():
    f, b = folder(wood("#d9b27c", "#e8c795", "#f3dcb3", rough=.65, coat=0), wood("#c79c64", "#d8b27a", "#e3c28f", rough=.65, coat=0))
    for i, (x, c) in enumerate(((-2.4, "#e9503a"), (0, "#f4b52e"), (2.4, "#2d6be0"))):
        m = mat(c, .45, coat=.3)
        if i == 0: cyl(.75, .22, (x, -T - .08, 2.1), m)
        elif i == 1: plate(rounded([(-.85, -.7, .1), (.85, -.7, .1), (0, .85, .1)]), .22, m, (x, -T - .08, 2.05), .05)
        else: rect(1.35, 1.35, .2, x, 2.1, m, y=-.03, r=.1)


@design("paper-cork")
def _():
    f, _ = folder(mat(ramp=[(.3, "#8a5a30"), (.45, "#c08a52"), (.7, "#dcae78")], scale=6, detail=10, rough=1, bump=.5, bscale=9), mat("#8a5a32", .6, coat=.2))
    for x, z, w, h, r, c, p in ((-2.5, 2.4, 1.9, 1.9, -5, "#ffe066", "#e5322d"), (0, 1.9, 1.7, 2.1, 4, "#fbfaf5", "#2f55f0"), (2.45, 2.6, 1.9, 1.5, -3, "#9fdcff", "#0e9f78")):
        rect(w, h, .04, x, z, mat(c, .85), r=.03, bevel=.01, rot=r)
        for i in range(3 if h > 1.6 else 2): tube([(x - w * .3, -T - .05, z + .25 - i * .35), (x + w * (.28 - i * .1), -T - .05, z + .25 - i * .35)], .025, mat("#4a4a4a", .9), kind="POLY")
        cyl(.05, .25, (x, -T - .16, z + h / 2 - .25), mat("#cccccc", .3, 1)); ball(.16, (x, -T - .33, z + h / 2 - .25), mat(p, .25, coat=.8))


@design("paper-parcel")
def _():
    k = lambda c: mat(c, .9, bump=.25, bscale=3, bstretch=(1, 1, 9))
    f, _ = folder(k("#c99a62"), k("#a97b47")); tw = mat("#f3ead6", .9)
    for o in (-.05, .05):
        tube([(-W - .02, -T - .03, 1.9 + o), (W + .02, -T - .03, 1.9 + o)], .045, tw, kind="POLY"); tube([(-1.9 + o, -T - .03, 0), (-1.9 + o, -T - .03, H)], .045, tw, kind="POLY")
    for s in (-1, 1): tube([(-1.9, -T - .1, 1.9), (-1.9 + s * .7, -T - .25, 2.7), (-1.9 + s * 1.25, -T - .22, 2.15), (-1.9 + s * .6, -T - .16, 1.75), (-1.9, -T - .1, 1.9)], .055, tw); tube([(-1.9, -T - .1, 1.9), (-1.9 + s * .35, -T - .12, 1.3), (-1.9 + s * .65, -T - .06, .85)], .05, tw)
    ball(.14, (-1.9, -T - .14, 1.9), tw)
    rect(1.2, 1.45, .04, 2.9, 3.3, mat("#fdf8ea", .8), r=.03, bevel=.01); rect(1, 1.25, .03, 2.9, 3.3, mat("#1d7f73", .7), y=.03, r=.02, bevel=.01); cyl(.32, .03, (2.9, -T - .09, 3.35), mat("#f9c846", .7), bevel=.01)


@design("paper-airmail")
def _():
    def f(x, z):
        e = np.minimum(np.minimum(x + W, W - x), np.minimum(z, H - z)); s = ((x + z) / 1.05) % 1
        return ["#fbf6ea", ((e < .34) * (s < .25), "#d8362e"), ((e < .34) * ((s > .5) & (s < .75)), "#2b57b5")]
    fr, _ = folder(mat(img=art(f), rough=.85), mat("#e9e0cc", .85))
    rect(1.15, 1.4, .04, 3.0, 3.25, mat("#ffffff", .8), r=.03, bevel=.01); rect(.95, 1.2, .03, 3.0, 3.25, mat("#f0803a", .7), y=.03, r=.02, bevel=.01)
    plate(rounded([(-.38, -.3, .04), (.38, -.3, .04), (0, .38, .04)]), .03, mat("#fdf3dc", .7), (3.0, -T - .09, 3.2), .01)
    for i in range(3): tube([(-3.0, -T - .01, 2.3 - i * .45), (-.2 - i * .6, -T - .01, 2.3 - i * .45)], .035, mat("#30406b", .8), kind="POLY")
    for r in (.42, .56): torus(r, .022, (1.75, -T - .02, 3.1), mat("#30406b", .8))


@design("paper-notebook")
def _():
    f, _ = folder(mat("#1c1d20", .75, bump=.25, bscale=14), mat("#111214", .8), paper="#f6eed9"); el = mat("#f0502e", .8)
    rect(.24, H + .06, .06, 3.3, H / 2, el, y=-.02, r=.02); rect(2.4, 1.1, .05, -.9, 2.6, mat("#f6eed9", .8), r=.08, bevel=.02)
    for i in range(2): tube([(-1.8, -T - .06, 2.75 - i * .35), (.1 - i * .5, -T - .06, 2.75 - i * .35)], .025, mat("#1c1d20", .8), kind="POLY")


# ---- Sweet things
@design("sweet-melon")
def _():
    def f(x, z):
        v = z + .05 * np.sin(x * 2); return ["#1f6b2c", (aa(.42 - v), "#d9efb0"), (aa(.75 - v), "#ff6b6b"), (np.clip((v - .8) / 2, 0, 1) * .8, "#f0353f")]
    fr, _ = folder(mat(img=art(f), rough=.35, coat=.5, sss=.15, bump=.12, bscale=9), mat(ramp=[(.42, "#134d1f"), (.55, "#3f9a3f")], tex="wave", scale=.55, distort=4, rough=.35, coat=.5), paper="#e8f6cd")
    random.seed(6); s = mat("#1b120e", .2, coat=1)
    for x, z in spread(20, .85, .35):
        if z > 1.15: ball(.13, (x, -T, z), s, (.7, .5, 1.25), seg=24)


@design("sweet-honeycomb")
def _():
    f, _ = folder(mat("#f3a31c", .25, coat=.8, sss=.3), mat("#c9790f", .35, coat=.5), paper="#fff0c4"); s = .58
    wax, hon = mat("#ffc44d", .4, sss=.4, coat=.3), mat("#ef8f0c", .06, sss=.35, coat=1)
    for r in range(-1, 8):
        for c in range(-6, 7):
            x, z = c * s * 1.732 + (r % 2) * s * .866, .35 + r * s * 1.5
            if inside(x, z, .52):
                hx = lambda k: [(k * math.sin(i * math.pi / 3), k * math.cos(i * math.pi / 3)) for i in range(6)]
                plate(hx(s * .98), .2, wax, (x, -T - .06, z), .03, holes=[hx(s * .78)[::-1]])
                if (r * 3 + c) % 4: plate(hx(s * .8), .14, hon, (x, -T - .03, z), .05)


def drips(m, base=3.35, seed=1, amp=.9, deep=.34):
    random.seed(seed); pts = []
    x = -W - .06; low = []
    while x < W - .2:
        w = random.uniform(.34, .5); l = base - random.uniform(0, amp); low.append((x, w, l)); x += w * 2
    k = (2 * W + .12) / (x + W + .06); low = [((a + W + .06) * k - W - .06, w * k, l) for a, w, l in low]
    for a, w, l in low:
        for i in range(17):
            t = math.pi * i / 16; pts.append((a + w - w * .82 * math.cos(t), l - w * .82 * math.sin(t)))
    pts += [(x * (1 + .06 / W), z + .05) for x, z in FRONT if z > H - .6]
    o = plate(pts, deep, m, (0, -T - deep * .2, 0), .09); return o


def sprinkles(cols, n, zmin, y=.2, gap=.3, r=.05, l=.2, seed=2):
    random.seed(seed); base = cyl(r, l, (0, 90, 0), mat(cols[0], .4), bevel=r * .8, v=20)
    ms = [mat(c, .4, coat=.4) for c in cols]
    for i, (x, z) in enumerate([p for p in spread(n * 3, gap, .22) if p[1] > zmin][:n]): copy(base, (x, -T - y, z), (0, random.uniform(0, 3.1), 0), 1, ms[i % len(ms)])


CONFETTI = ["#ff4f79", "#2f7bff", "#ffd23c", "#19b888", "#ff8a2b", "#8c5cf5"]


@design("sweet-birthday")
def _():
    f, _ = folder(mat(ramp=[(.4, "#e9c27d"), (.6, "#f6dca3")], scale=6, rough=.9, bump=.5, bscale=11), mat("#e0b36a", .9, bump=.4, bscale=11), paper=None)
    rect(2 * W - .02, .34, .12, 0, 1.2, mat("#fff6ea", .5), y=-.06, r=.1); drips(mat("#ff9cc0", .22, coat=.8, sss=.2), 3.1); sprinkles(CONFETTI, 46, 2.9)
    for x, c in ((-3.1, "#2f7bff"), (-1.9, "#ffd23c"), (-.6, "#19b888")):
        cyl(.13, 1.35, (x, .1, 2.75), mat(c, .4, coat=.4), rot=(0, 0, 0), parent=None)
        ball(.13, (x, .1, 3.62), mat("#ffb52e", .4, emit=5), (.8, .8, 1.7), None)


@design("sweet-cocoa")
def _():
    f, _ = folder(mat("#5a2d18", .3, coat=.35, sss=.1), mat("#d9a441", .25, 1, bump=.2, bscale=5), paper=mat("#dfe3e8", .25, 1, bump=.4, bscale=4))
    def q(x, z, d):
        u, v = np.abs(((x + W) / 1.45) % 1 - .5) * 1.45, np.abs((z / 1.44) % 1 - .5) * 1.44; e = .7 - np.maximum(u, v)
        return .34 * np.clip(e / .22, 0, 1) - .05 * np.clip((e - .3) / .06, 0, 1)
    sculpt(f, q, fade=.18, voxel=.026)


@design("sweet-glaze")
def _():
    folder(mat("#d99a55", .85, bump=.35, bscale=8), mat("#bd7b3c", .85), paper=None, bevel=.18); drips(mat("#ff77a8", .12, coat=1, sss=.2), 2.0, 5, 1.0); sprinkles(["#ffffff", *CONFETTI[1:]], 85, 1.7, gap=.26)


@design("sweet-berry")
def _():
    f, _ = folder(mat("#e3202f", .22, coat=.9, sss=.2), mat("#b0121f", .3, coat=.5), paper=None, bevel=.18); pillow(f, .3, 1); se = mat("#ffd66b", .4)
    for r in range(8):
        for c in range(-5, 6):
            x, z = c * .82 + (r % 2) * .41, .45 + r * .52
            if inside(x, z, .4) and z < 3.6: ball(.09, (x, -T - .3, z), se, (.7, .5, 1.3), seg=16)
    g = mat("#3f9a35", .5, coat=.2)
    for i in range(7):
        x = -3.6 + i * 1.2; plate([(.5 * u * abs(u) ** -.3 if u else 0, .32 - (1.25 + (i % 2) * .3) * (1 - abs(u)) ** .8) for u in np.linspace(-1, 1, 41)] + [(.5, .34), (-.5, .34)], .14, g, (x, -T - .28, H - .25 - (.3 if abs(x) < 1 else 0)), .06, rot=(i - 3) * 5)


@design("sweet-toast")
def _():
    im = lambda: mat(ramp=[(.35, "#e2a55a"), (.65, "#f4cf8f")], scale=1.3, detail=10, rough=.95, bump=.7, bscale=7)
    f, _ = folder(im(), im(), paper="#f7e3b5", bevel=.18)
    ring = inner(.02); tube([(x, -T + .08, z) for x, z in ring], .17, mat("#9c5a22", .85, bump=.4, bscale=8), True, kind="POLY")
    bt = mat("#ffd84d", .3, coat=.5, sss=.4); rect(1.6, 1.3, .32, .1, 2.35, bt, r=.15, bevel=.1, rot=-12)
    plate(rounded([(-1.5, -.8, .5), (-.3, -1.15, .4), (1.3, -.8, .5), (1.6, .3, .5), (.6, 1.0, .5), (-1.2, .8, .5)]), .1, mat("#ffe27a", .1, coat=1), (.1, -T - .02, 2.3), .05)


@design("sweet-cane")
def _():
    f, _ = folder(mat(img=art(lambda x, z: ["#fffaf4", (band(x + z, 1.3, .5), "#e0242f"), (band(x + z + .65, 1.3, .1), "#e0242f")]), rough=.12, coat=1, sss=.1), mat("#d51f2a", .15, coat=1), bevel=.18); pillow(f, .22, .7)


@design("sweet-gingerbread")
def _():
    f, _ = folder(mat("#a9622c", .85, bump=.4, bscale=9), mat("#874a1d", .85), paper=None, bevel=.18); ic = mat("#fffdf8", .35, coat=.4)
    n = 90; ring = inner(.32); L = len(ring)
    tube([(x + .0, -T - .02, z) for x, z in ring], .07, ic, True, kind="POLY")
    for x in np.linspace(-3.6, 3.6, 17): tube([(x - .2, -T - .02, .95), (x, -T - .04, .62), (x + .2, -T - .02, .95)], .055, ic)
    for i, x in enumerate((-2.4, 0, 2.4)): cyl(.38, .24, (x, -T - .1, 2.35), mat(CONFETTI[(0, 3, 2)[i]], .15, coat=1), bevel=.11); torus(.52, .06, (x, -T - .01, 2.35), ic)


@design("sweet-lolly")
def _():
    f, _ = folder(mat(img=art(lambda x, z: ["#ff4f5e", (np.clip((z - 1.35) / .35, 0, 1), "#ffb43b"), (np.clip((z - 2.95) / .35, 0, 1), "#fff3d2")]), rough=.12, coat=1, sss=.25, bump=.06, bscale=3), mat("#e9d3a4", .8, bump=.1, bscale=3, bstretch=(.2, 1, 12)), paper=None, bevel=.19)
    sculpt(f, lambda x, z, d: .26 * np.clip(d / .5, 0, 1) ** .5 - .24 * np.exp(-(np.hypot(np.abs(x) - 1.45, np.maximum(z - 3.1, 0)) / .3) ** 2), fade=.1)


@design("sweet-citrus")
def _():
    def f(x, z):
        out = ["#ffb21c"]
        for a, b, r, c in ((-2.1, 1.7, 1.75, "#ff8a12"), (2.3, 3.0, 1.6, "#ffd01f"), (1.7, .1, 1.25, "#a4d22c")):
            d, t = np.hypot(x - a, z - b), np.arctan2(z - b, x - a); s = np.abs((t / (math.pi / 4.5)) % 1 - .5)
            out += [(aa(d - r), c), (aa(d - r * .9), "#fff4d3"), (aa(d - r * .82) * np.clip((.46 - s) * d * 60, 0, 1) * np.clip((d - .1) * 40, 0, 1), c)]
        return out
    folder(mat(img=art(f), rough=.15, coat=.9, sss=.15, bump=.08, bscale=6), mat("#f08a12", .3, coat=.6, bump=.2, btex="voronoi", bscale=9))


# ---- Small worlds
@design("world-lava")
def _():
    g = np.random.default_rng(9); C = np.c_[g.uniform(-W, W, 34), g.uniform(0, H, 34)]
    def cells(x, z):
        a = np.full(np.shape(x), 9.); b = a.copy(); xx, zz = x + .1 * np.sin(z * 7), z + .1 * np.sin(x * 6)
        for p, q in C:
            d = np.hypot(xx - p, zz - q); b = np.minimum(b, np.maximum(a, d)); a = np.minimum(a, d)
        return b - a
    im = art(lambda x, z: ["#140d0c", (np.clip(1 - cells(x, z) / .17, 0, 1), "#ff3b05"), (np.clip(1 - cells(x, z) / .07, 0, 1), "#ffc02a")])
    f, _ = folder(mat(img=im, rough=.85), mat("#1c1412", .9, bump=.8, bscale=4), paper=None)
    nt = f.data.materials[0].node_tree; b = nt.nodes["Principled BSDF"]; s = b.inputs["Base Color"].links[0].from_socket; nt.links.new(s, b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.1
    sculpt(f, lambda x, z, d: .34 * np.clip((cells(x, z) - .1) / .22, 0, 1) + .04 * np.sin(x * 13) * np.sin(z * 11), fade=.1)


@design("world-moon")
def _():
    g = np.random.default_rng(21); C = [(g.uniform(-W, W), g.uniform(0, H), r) for r in (1.1, .85, .7, .55, .5, .45, .4, *g.uniform(.1, .32, 60))]
    def q(x, z, d):
        h = .12 + .03 * np.sin(x * 3) * np.sin(z * 2.6)
        for a, b, r in C:
            t = np.hypot(x - a, z - b) / r; h = h + np.where(t < 1, -.3 * r * (1 - t ** 2), 0) + .12 * r * np.exp(-((t - 1) / .16) ** 2)
        return h
    f, _ = folder(mat("#b9b8b5", 1, bump=.5, bscale=7), mat("#8d8c8a", 1, bump=.5, bscale=5), paper=None); sculpt(f, q)


@design("world-dunes")
def _():
    f, _ = folder(mat("#eda65b", .95, bump=.35, btex="wave", bscale=5, bstretch=(.25, 1, 1.6)), mat("#5b8fd6", .6), paper=mat("#ffd9a0", .7))
    def q(x, z, d):
        t = (z + .45 * np.sin(x * .9) + .2 * np.sin(x * 2.1)) / 1.15; k = t % 1; return .5 * np.where(k < .8, k / .8, (1 - k) / .2) ** 1.3
    sculpt(f, q); g = mat("#3f8f4c", .6)
    for x, z, s in ((2.7, 1.5, 1.1), (-2.9, 2.5, .7)):
        cyl(.2 * s, 1.3 * s, (x, -T - .55, z), g, rot=(0, 0, 0), bevel=.18 * s)
        for k in (-1, 1): tube([(x, -T - .55, z - .1 * s), (x + k * .5 * s, -T - .55, z - .05 * s), (x + k * .52 * s, -T - .55, z + .4 * s)], .12 * s, g)


@design("world-city")
def _():
    f, b = folder(mat("#141a33", .5), mat("#27336b", .5), paper=mat("#ffe9ae", .6, emit=.15)); random.seed(14)
    on = [mat(c, .5, emit=e) for c, e in (("#ffd06a", 3), ("#ffe9b8", 2.4), ("#ff9d5c", 2.2))]; off = mat("#0d1124", .3); x = -4.05
    while x < 3.7:
        w = random.choice((.75, .95, 1.15)); h = random.uniform(1.6, 3.9); w = min(w, 4.1 - x); d = random.uniform(.2, .5)
        rect(w - .06, h, d, x + w / 2, .3 + h / 2, mat(random.choice(("#24305e", "#1b2447", "#33407a")), .5), y=-.02, r=.04, bevel=.03)
        for i in range(int((w - .15) / .22)):
            for j in range(int((h - .3) / .32)): rect(.12, .19, .03, x + .16 + i * .22 + (w - .15 - int((w - .15) / .22) * .22) / 2, .55 + j * .32, random.choice(on) if random.random() < .5 else off, y=d - .03, r=.01, bevel=.005)
        x += w
    cyl(.36, .08, (3.2, -T - .02, 4.1), mat("#fff4d0", .6, emit=1.6))


@design("world-tide")
def _():
    f, _ = folder(mat("#0d5fa8", .1), mat("#ffd9a8", .8), paper="#ffffff"); fm = mat("#ffffff", .8)
    for i, c in enumerate(("#9fe5e3", "#4cc4d6", "#1f93c9", "#1569ad", "#0e4685")):
        top = 3.98 - i * .7; xs = np.linspace(-W + .06, W - .06, 90); a = 1.15 + i * .1
        e = [(x, top + .2 * math.sin(x * a * 2 + i * 1.7)) for x in xs]
        plate([(x * .986, z * .98 + .06) for x, z in FRONT if z < .75] + e[::-1], .24, mat(c, .12, coat=1), (0, -T - .06 - i * .17, 0), .06)
        tube([(x, -T - .16 - i * .17, z - .03) for x, z in e[2:-2]], .06, fm, kind="POLY")


@design("world-snowcap")
def _():
    f, _ = folder(mat("#7f3324", .8, bump=.15, bscale=5), mat("#5d2419", .8), paper=None)
    for r in range(9):
        for c in range(-5, 6):
            x = c * .98 + (r % 2) * .49; a, b = max(x - .46, -W + .05), min(x + .46, W - .05); z = .3 + r * .5
            if b - a > .15 and inside((a + b) / 2, z, .22): rect(b - a, .43, .12, (a + b) / 2, z, mat(random.choice(("#a8452f", "#b85338", "#94392a")), .85, bump=.4, bscale=8), y=-.03, r=.04, bevel=.03)
    sn = mat("#ffffff", .7, sss=.35, bump=.2, bscale=6); drips(sn, 4.1, 8, .55, .5); random.seed(3)
    for x, z in spread(30, .55, .3): ball(random.uniform(.05, .1), (x, -T - .12, z), sn, seg=14)


@design("world-pond")
def _():
    f, _ = folder(mat("#1b7d86", .04, coat=1, bump=.35, bscale=1.1, bdetail=1), mat("#6f7a70", .9, bump=.5, bscale=4), paper=None); g = mat("#4a9a45", .45, coat=.3)
    for x, z, r, a in ((-2.7, 3.2, .95, 20), (-1.35, 1.1, .7, 200), (3.1, 1.2, .85, 120), (2.2, 3.7, .55, 300)):
        pts = [(0, 0)] + [(r * math.cos(R(a + t)), r * math.sin(R(a + t))) for t in range(18, 343, 6)]; plate(pts, .08, g, (x, -T - .04, z), .03)
    for i, (n, l, rad) in enumerate(((10, .5, .42), (7, .36, .24))):
        for k in range(n):
            a = k * 2 * math.pi / n + i; o = ball(l * .6, (-2.7 + rad * math.cos(a), -T - .2 - i * .14, 3.2 + rad * math.sin(a)), mat("#ff9fc4" if i == 0 else "#ffd0e0", .4, sss=.3), (1, .3, .45), seg=20); o.rotation_euler = (0, -a, R(0))
    ball(.13, (-2.7, -T - .42, 3.2), mat("#ffc83d", .5))
    for x, z, a, c in ((.9, 2.5, -25, "#ff6a2b"), (.6, .85, 200, "#fdf6ec")):
        m = mat(c, .3, coat=.6); P = lambda u, v: (x + u * math.cos(R(a)) - v * math.sin(R(a)), z + u * math.sin(R(a)) + v * math.cos(R(a)))
        o = ball(.62, (x, -T - .02, z), m, (1, .22, .36)); o.rotation_euler = (0, -R(a), 0)
        for s in (-1, 1): q = P(-.75, .16 * s); o = ball(.3, (q[0], -T - .01, q[1]), m, (1, .15, .4)); o.rotation_euler = (0, -R(a - s * 28), 0)
        q = P(.2, 0); o = ball(.26, (q[0], -T - .1, q[1]), mat("#fff" "fff" if c != "#fdf6ec" else "#f0502e", .3, coat=.6), (1, .3, .7))


@design("world-cloud")
def _():
    f, _ = folder(mat("#8cc8ff", .5), mat("#5aa7f0", .5), paper=None); c = mat("#ffffff", .9, sss=.4); random.seed(5)
    for x in np.linspace(-3.7, 3.7, 15): ball(random.uniform(.55, .9), (x, -T - .15, random.uniform(.55, .95)), c, (1, .7, 1))
    for x in np.linspace(-3.1, 3.1, 10): ball(random.uniform(.45, .8), (x, -T - .1, random.uniform(1.25, 1.75)), c, (1, .7, 1))
    ball(.75, (2.4, -T, 3.35), mat("#ffc93b", .4, emit=.5), (1, .4, 1))
    for i, k in enumerate(("#ff5e6c", "#ffb23e", "#ffe66b", "#4fcf8f", "#4f7bff")): tube([(-1.1 + (2.35 - i * .2) * math.cos(t), -T - .02, 1.4 + (2.35 - i * .2) * math.sin(t)) for t in np.linspace(0, math.pi, 40)], .1, mat(k, .5), kind="POLY")


# ---- Desk and workshop
@design("desk-chalkboard")
def _():
    f, _ = folder(mat(ramp=[(.35, "#1f3a31"), (.7, "#345448")], scale=.9, detail=8, distort=.6, rough=.95), wood("#a9743f", "#bf8a50", "#d3a368", rough=.6))
    ring = inner(.1); tube([(x, -T - .02, z) for x, z in ring], .15, wood("#b07a43", "#c89557", "#dcae72", rough=.6), True, kind="POLY"); c = mat("#f4f4ec", 1)
    tube([(-3.2, -T - .01, 1.2), (-3.2, -T - .01, 3.6)], .035, c, kind="POLY"); tube([(-3.2, -T - .01, 1.2), (-.4, -T - .01, 1.2)], .035, c, kind="POLY")
    tube([(-3.1, -T - .01, 1.4), (-2.2, -T - .01, 1.5), (-1.5, -T - .01, 2.1), (-.8, -T - .01, 3.4)], .045, mat("#ffd95a", 1)); torus(.62, .035, (1.6, -T - .01, 2.75), c)
    for i in range(3): tube([(.7, -T - .01, 1.7 - i * .3), (2.6 - i * .4, -T - .01, 1.72 - i * .3)], .03, c, kind="POLY")
    for x, k in ((2.4, "#ffffff"), (3.1, "#ff8fb0")): cyl(.08, .55, (x, -T - .25, .36), mat(k, .9), rot=(0, 90, 0))


@design("desk-circuit")
def _():
    f, _ = folder(mat("#0b6b45", .35, coat=.5), mat("#07492f", .4, coat=.4)); random.seed(20); g = mat("#e9b949", .22, 1); k = mat("#17181b", .5)
    for i in range(11):
        z = 1.35 + i * .17
        for s in (-1, 1):
            e = random.uniform(2.3, 3.9); dz = (i - 5) * .16; tube([(s * .95, -T - .005, z), (s * 1.5, -T - .005, z), (s * (1.5 + abs(dz)), -T - .005, z + dz), (s * e, -T - .005, z + dz)], .032, g, kind="POLY"); cyl(.085, .03, (s * e, -T - .01, z + dz), g, bevel=.01)
            rect(.3, .08, .05, s * 1.0, z, mat("#d6dade", .25, 1), r=.02, bevel=.01)
    rect(1.95, 2.05, .26, 0, 2.2, k, r=.08); cyl(.09, .02, (-.72, -T - .265, 2.95), mat("#5a5d63", .5), bevel=.005)
    for x, z in ((-3.4, .7), (-2.7, .7), (3.3, 4.1)): cyl(.24, .6, (x, -T - .28, z), mat("#2f55f0", .35, coat=.4)); cyl(.21, .02, (x, -T - .59, z), mat("#dfe3e8", .3, 1), bevel=.005)
    for i in range(4): rect(.24, .42, .16, 1.9 + i * .45, .65, mat("#d8b48a", .5), r=.03); 


@design("desk-synth")
def _():
    f, _ = folder(mat("#ece8df", .45, coat=.2), mat("#d8d2c5", .5), paper="#ff7a3c"); dk = mat("#26272b", .4); c = ["#f0502e", "#f4b52e", "#17a07c", "#2f6bf0"]
    for i in range(4): cyl(.4, .36, (-3.25 + i * 1.0, -T - .16, 3.55 if i < 5 else 0), dk, bevel=.08) if i not in (3,) else None; rect(.06, .28, .04, -3.25 + i * 1.0, 3.72, mat(c[i], .4, emit=.3), y=.34, r=.02, bevel=.01) if i != 3 else None
    rect(2.1, .95, .08, 2.75, 3.55, dk, r=.1); s = mat("#b9f04a", .4, emit=2)
    tube([(1.95 + i * .1, -T - .1, 3.55 + .24 * math.sin(i * .85)) for i in range(17)], .03, s)
    for r in range(2):
        for i in range(8): rect(.82, .95, .26, -3.6 + i * 1.03, 1.95 - r * 1.12, mat(c[(i // 2 + r) % 4] if (i * 3 + r * 5) % 7 < 2 else "#fbf9f3", .4, coat=.3), r=.14, bevel=.09)


@design("desk-keys")
def _():
    f, _ = folder(mat("#2b4a48", .35, coat=.4), mat("#1f3735", .4), paper="#faf5e8"); br = mat("#d8dcdf", .15, 1); ky = mat("#f6efdd", .3, coat=.6); random.seed(1)
    for r in range(4):
        for i in range(9 - (r == 3) * 2):
            n = 9 - (r == 3) * 2; x = (i - (n - 1) / 2) * .88 + (r % 2) * .18 - .09; z = 3.65 - r * .92
            cyl(.37, .3, (x, -T - .12, z), br, bevel=.06); cyl(.31, .1, (x, -T - .26, z), ky if (i, r) not in ((0, 3), (8, 0)) else mat("#f0502e", .3, coat=.6), bevel=.04)


@design("desk-toolbox")
def _():
    f, _ = folder(mat("#d8231f", .3, coat=.6), mat("#a81815", .35, coat=.5), paper=None); s = mat("#d5d9de", .25, 1); d = mat("#232427", .5)
    for x in (-2.6, 2.6): rect(.8, 1.1, .14, x, 3.7, s, r=.1); rect(.5, .5, .12, x, 3.5, d, y=.13, r=.08)
    for z in (1.0, 2.2): rect(7.7, .95, .1, 0, z, mat("#c51d1a", .3, coat=.6), r=.12); rect(2.4, .2, .22, 0, z + .1, s, y=.08, r=.1, bevel=.08)
    tube([(-1.5, .1, 2.2), (-1.45, .1, 3.6), (1.45, .1, 3.35), (1.5, .1, 2.2)], .17, d, parent=None)


@design("desk-abacus")
def _():
    w = lambda: wood("#8a4f28", "#a96a39", "#c4854d"); f, _ = folder(mat("#f4ead6", .8), w()); ring = inner(.14); tube([(x, -T - .06, z) for x, z in ring], .2, w(), True, kind="POLY"); random.seed(9)
    for r, c in enumerate(("#e9503a", "#f4b52e", "#1c9d78", "#2f6bf0")):
        z = .85 + r * .92; tube([(-4.1, -T - .28, z), (4.1, -T - .28, z)], .045, mat("#cfd3d8", .25, 1), kind="POLY"); k = (4, 7, 2, 5)[r]; m = mat(c, .25, coat=.8)
        for i in range(9): ball(.37, ((-3.6 + i * .52) if i < k else (3.6 - (8 - i) * .52), -T - .28, z), m, (.66, 1, 1))


@design("desk-library")
def _():
    w = lambda: wood("#4b2a17", "#6a3f22", "#865430"); f, _ = folder(mat("#2e190e", .8), w(), paper=None); random.seed(17)
    for z in (.18, 2.28): rect(8.4, .2, .5, 0, z, w(), y=-.1, r=.04)
    for x in (-4.15, 4.15): rect(.2, 4.2, .5, x, 2.3, w(), y=-.1, r=.04)
    cs = ["#b23a2e", "#1f5c5a", "#e0a93b", "#2c3e73", "#efe3c8", "#6d2f4f", "#3f7a4a", "#d8703a"]
    for z, H2 in ((.3, 1.75), (2.4, 1.5)):
        x = -3.98
        while x < 3.75:
            b = min(random.uniform(.24, .46), 4.0 - x); h = random.uniform(H2 - .4, H2); c = random.choice(cs)
            if b < .15: break
            rect(b - .02, h, .42, x + b / 2, z + h / 2, mat(c, .55, coat=.15), y=-.1, r=.07, bevel=.06)
            for k in (.18, .82): rect(b - .06, .05, .02, x + b / 2, z + h * k, mat("#ecc566", .3, 1), y=.31, r=.01, bevel=.005)
            x += b


@design("desk-porthole")
def _():
    f, _ = folder(mat("#1d3b5c", .5, coat=.3, bump=.1, bscale=3), mat("#142a43", .5), paper=None); br = mat("#e0a94b", .2, 1); cyl(1.65, .1, (0, -T - .02, 2.15), mat("#0f7f9e", .1, coat=1))
    torus(1.72, .24, (0, -T - .1, 2.15), br)
    for i in range(8): a = i * math.pi / 4 + .39; ball(.13, (1.72 * math.cos(a), -T - .33, 2.15 + 1.72 * math.sin(a)), mat("#b97f2c", .3, 1), seg=20)
    for x, z, s, c in ((-.35, 2.5, .8, "#ff8a2b"), (.55, 1.65, .55, "#ffd23c")): m = mat(c, .35, coat=.5); ball(.5 * s, (x, -T - .12, z), m, (1, .3, .62)); plate(rounded([(0, 0, .02), (-.45 * s, .32 * s, .05), (-.45 * s, -.32 * s, .05)]), .08, m, (x - .38 * s, -T - .12, z), .03); ball(.06 * s, (x + .28 * s, -T - .28, z + .06), mat("#111111", .2), seg=14)
    for x, z, r in ((.9, 2.6, .09), (1.05, 2.95, .06), (.15, 3.1, .07)): ball(r, (x, -T - .12, z), mat("#dff6ff", .05, coat=1), seg=16)
    for x in (-3.6, 3.6):
        for z in (.8, 2.3, 3.9): ball(.12, (x, -T - .02, z), mat("#5b7ea3", .4, .6), (1, .6, 1), seg=18)


@design("desk-solar")
def _():
    f, _ = folder(mat("#dfe3e7", .3, 1), mat("#b7bdc4", .35, 1)); c = mat("#122a63", .12, coat=1, metal=.3, film=380); g = mat("#dfe6ee", .3, 1)
    for i in range(6):
        for r in range(3 if i not in (2, 3) else 3):
            x, z = (i - 2.5) * 1.36, .85 + r * 1.38; h = 1.3 if not (r == 2 and i in (2, 3)) else .95; rect(1.29, h, .06, x, z - (1.3 - h) / 2, c, r=.1, bevel=.02)
            for k in (-.3, .3): rect(.03, h - .06, .01, x + k, z - (1.3 - h) / 2, g, y=.055, r=.005, bevel=.002)


@design("desk-cottage")
def _():
    f, b = folder(mat("#fbeed5", .85, bump=.2, bscale=5), mat("#c5482f", .7), paper=None); random.seed(2)
    for r in range(3):
        for i in range(-7, 8):
            x = i * .62 + (r % 2) * .31
            if abs(x) < W - .1: plate(rounded([(-.3, -.3, .28), (.3, -.3, .28), (.3, .3, .02), (-.3, .3, .02)]), .12, mat(random.choice(("#c5482f", "#d6583b", "#b03c26")), .7, coat=.1), (x, -T - .04 - r * .03, 3.35 + r * .42 - (.0 if abs(x) > 1.5 else .1)), .05)
    d = mat("#1f6b5c", .5, coat=.3); plate([(-.62, 0), (.62, 0)] + [(.62 * math.cos(t), 1.5 + .62 * math.sin(t)) for t in np.linspace(0, math.pi, 24)], .16, d, (0, -T - .06, .12), .05); ball(.08, (.38, -T - .2, 1.1), mat("#e9b949", .2, 1))
    for x in (-2.5, 2.5):
        rect(1.5, 1.3, .12, x, 1.9, mat("#ffffff", .5), y=-.02, r=.06); 
        for a in (-.33, .33):
            for c in (-.29, .29): rect(.56, .48, .03, x + a, 1.9 + c, mat("#ffd884", .3, emit=.8), y=.09, r=.03, bevel=.01)
        rect(1.7, .28, .36, x, 1.1, mat("#8a5a32", .7), y=-.02, r=.05)
        for i in range(8): ball(.15, (x - .7 + i * .2, -T - .28, 1.33 + (i % 2) * .08), mat(random.choice(("#ff5e7a", "#ffb23e", "#4a9a45", "#ffffff")), .6), seg=16)


# ---- Creatures
def eye(x, z, r, y=0, pupil="#141414", iris=None, white="#ffffff", look=(0, 0)):
    ball(r, (x, -T - y, z), mat(white, .12, coat=1), (1, .6, 1))
    if iris: ball(r * .66, (x + look[0] * r, -T - y - r * .32, z + look[1] * r), mat(iris, .15, coat=1), (1, .5, 1))
    ball(r * .44, (x + look[0] * r, -T - y - r * (.5 if iris else .42), z + look[1] * r), mat(pupil, .08, coat=1), (1, .5, 1))
    ball(r * .13, (x + (look[0] + .16) * r, -T - y - r * .74, z + (look[1] + .18) * r), mat("#ffffff", .2, emit=1), seg=14)


def smile(z, w, m, r=.05, y=0, up=.25, x=0): tube([(x - w, -T - .01 - y, z + up), (x - w * .5, -T - .03 - y, z), (x + w * .5, -T - .03 - y, z), (x + w, -T - .01 - y, z + up)], r, m)


def cheeks(x, z, c, y=0):
    for s in (-1, 1): ball(.34, (s * x, -T - y, z), mat(c, .8), (1.15, .12, .75))


@design("pal-bee")
def _():
    f, _ = folder(mat(img=art(lambda x, z: ["#ffc522", (aa(np.abs(np.abs(x) - 3.55) - .42), "#1d1a16")]), rough=.8, sheen=.5), mat("#1d1a16", .7, sheen=.3), paper=mat("#e4f3ff", .15, trans=.4)); k = mat("#1d1a16", .3, coat=.5)
    eye(-1.15, 2.6, .42, white="#141414", pupil="#141414"); eye(1.15, 2.6, .42, white="#141414", pupil="#141414"); smile(1.75, .45, k); cheeks(2.05, 1.95, "#ff8f6b")
    for s in (-1, 1): tube([(s * 1.0, .1, 2.2), (s * 1.1, .1, 3.3), (s * 1.6, 0, 3.75)], .07, k, parent=None); ball(.2, (s * 1.65, 0, 3.8), k, parent=None)


@design("pal-ladybird")
def _():
    f, _ = folder(mat("#e2231f", .15, coat=1), mat("#191717", .3, coat=.6), paper=None, bevel=.18); pillow(f, .3, 1.2); k = mat("#191717", .15, coat=1)
    tube([(0, -T - .29, .3), (0, -T - .31, 3.0)], .035, k, kind="POLY")
    for x, z, r in ((-2.9, 1.1, .5), (-1.4, 2.1, .52), (-3.0, 2.75, .42), (2.9, 1.1, .5), (1.4, 2.1, .52), (3.0, 2.75, .42), (-1.2, .75, .34), (1.2, .75, .34)): cyl(r, .1, (x, -T - .27, z), k, bevel=.04)
    rect(6.2, 1.25, .2, 0, 3.72, k, y=.16, r=.6, bevel=.09); eye(-1.2, 3.72, .4, .4); eye(1.2, 3.72, .4, .4)


@design("pal-sheep")
def _():
    f, b = folder(mat("#fbf4e6", .9, sss=.2), mat("#efe5d2", .9), paper=None); w = mat("#fffaf0", .95, sss=.3, bump=.5, bscale=5); random.seed(7)
    for x, z in spread(75, .62, .15): ball(random.uniform(.42, .55), (x, -T + .02, z), w, (1, .75, 1), seg=24)
    k = mat("#3a322f", .8, sheen=.4); ball(1.15, (0, -T - .5, 2.0), k, (1.05, .5, 1))
    for s in (-1, 1): o = ball(.55, (s * 1.45, -T - .5, 2.5), k, (1, .35, .5)); o.rotation_euler = (0, R(s * 22), 0)
    for s in (-1, 1): eye(s * .45, 2.2, .24, .98)
    smile(1.5, .24, mat("#f2b5a8", .7), .04, 1.05, .12)
    for x, z in ((-.45, 3.05), (0, 3.2), (.45, 3.05)): ball(.4, (x, -T - .6, z), w, seg=24)


@design("pal-frog")
def _():
    f, _ = folder(mat("#62bd3e", .3, coat=.6), mat("#3f8f28", .35, coat=.5), paper=None, bevel=.18); pillow(f, .2, 1); g = mat("#62bd3e", .3, coat=.6)
    for s in (-1, 1): ball(.95, (s * 2.45, -T + .05, 4.55), g, (1, .75, 1)); eye(s * 2.45, 4.65, .66, .5, look=(-s * .15, 0))
    tube([(-2.7, -T - .2, 2.4), (-1.4, -T - .22, 1.55), (1.4, -T - .22, 1.55), (2.7, -T - .2, 2.4)], .07, mat("#1f4a16", .5)); cheeks(3.15, 1.95, "#ff9d8f", .16)
    for s in (-1, 1): ball(.07, (s * .28, -T - .22, 2.75), mat("#1f4a16", .5), seg=14)


@design("pal-cat")
def _():
    f, _ = folder(mat("#f29a45", .75, sheen=.6), mat("#d47c2a", .75, sheen=.5), paper=None, bevel=.18); s0 = mat("#c9661c", .8)
    for s in (-1, 1):
        plate(rounded([(-.95, 0, .1), (.95, 0, .1), (s * .35, 1.55, .25)]), .32, mat("#f29a45", .75, sheen=.6), (s * 2.9, .02, 4.45), .12); plate(rounded([(-.5, 0, .1), (.5, 0, .1), (s * .2, .85, .15)]), .1, mat("#ffc9c2", .8), (s * 2.95, -.2, 4.6), .04)
        eye(s * 1.55, 2.6, .5, white="#c9ee5b", pupil="#141414")
        for k in (-.22, .05, .32): tube([(s * 2.3, -T - .05, 1.75 + k * .5), (s * 3.9, -T - .12, 1.7 + k * 1.5)], .03, mat("#fff6e8", .5), kind="POLY")
    for x in (-.55, 0, .55): rect(.26, .8, .05, x, 3.7 - abs(x) * .2, s0, y=-.02, r=.12, bevel=.02)
    ball(.2, (0, -T - .06, 2.0), mat("#e8606a", .4, coat=.4), (1.2, .6, .8)); m = mat("#5a2c10", .6)
    for s in (-1, 1): smile(1.5, .3, m, .045, 0, .22, s * .3)


@design("pal-monster")
def _():
    f, b = fur("#5a35c9", "#8a66ff", 150000, .5); y = .42; [eye(x, z, q, y, iris="#b9ee35") for x, z, q in ((-1.75, 2.5, .55), (0, 2.8, .78), (1.75, 2.5, .55))]; mo = mat("#2a0f3d", .5)
    plate(rounded([(-1.5, .25, .1), (1.5, .25, .1), (1.1, -.45, .4), (-1.1, -.45, .4)]), .14, mo, (0, -T - y - .1, .98), .05)
    for x in (-.85, -.3, .3, .85): plate(rounded([(-.2, .2, .03), (.2, .2, .03), (0, -.24, .06)]), .1, mat("#fffbe9", .3, coat=.5), (x, -T - y - .22, 1.02), .04)
    for s in (-1, 1): cyl(.36, 1.3, (s * 2.6, .1, 2.95 if s < 0 else 3.6), mat("#ffc83d", .4, coat=.4), rot=(0, s * 14, 0), r2=.05, parent=None)


@design("pal-owl")
def _():
    f, b = folder(mat("#8a5b3c", .85), mat("#6b4329", .85), paper=None); random.seed(6)
    cs = [mat(c, .8, sheen=.4) for c in ("#a9734c", "#c08c62", "#94623f", "#d8b088")]
    for r in range(7):
        for i in range(-6, 7):
            x, z = i * .74 + (r % 2) * .37, .5 + r * .5
            if inside(x, z, .32): plate(rounded([(-.36, -.38, .34), (.36, -.38, .34), (.36, .38, .1), (-.36, .38, .1)]), .1, cs[(i * 3 + r) % 4], (x, -T - .02 - (6 - r) * 0 - .02 * (r % 2), z), .04, rot=random.uniform(-4, 4))
    for s in (-1, 1): cyl(1.15, .14, (s * 1.2, -T - .15, 3.0), mat("#f6e3c2", .85, sheen=.4), bevel=.06); eye(s * 1.15, 3.0, .74, .25, iris="#ffb21c")
    o = cyl(.3, .75, (0, -T - .5, 2.25), mat("#f4a72a", .35, coat=.4), rot=(150, 0, 0), r2=.03)


@design("pal-cactus")
def _():
    f, b = folder(mat("#3f9d5c", .5, coat=.2), mat("#2c7a45", .55), paper=None, bevel=.18); sculpt(f, lambda x, z, d: .3 * np.abs(np.sin((x + W) * math.pi / .967)) ** .6, fade=.3)
    sp = mat("#fff6dc", .5); random.seed(2)
    for i in range(9):
        x = -W + .4835 + i * .967
        for z in np.arange(.55, 4.4, .55):
            if inside(x, z, .3) and not (abs(x) < 1.7 and 1.2 < z < 3.0):
                for a in (-.7, 0, .7): tube([(x, -T - .28, z), (x + .2 * math.sin(a), -T - .5, z + .16 * math.cos(a))], .018, sp, kind="POLY")
    eye(-.95, 2.4, .3, .32, white="#141414"); eye(.95, 2.4, .3, .32, white="#141414"); smile(1.75, .32, mat("#17381f", .5), .05, .3); cheeks(1.6, 1.85, "#ff9d8f", .3)
    for i in range(7): a = i * math.pi * 2 / 7; o = ball(.36, (-2.6 + .36 * math.cos(a), -.1, 3.05 + .36 * math.sin(a)), mat("#ff5e9c", .5, sss=.2), (1, .4, .55), None); o.rotation_euler = (0, -a, 0)
    ball(.2, (-2.6, -.25, 3.05), mat("#ffd23c", .5), parent=None)


# Larger families live next door and share this module's helpers.
for more in ("folders_more.py", "folders_unique_a.py", "folders_unique_b.py", "folders_unique_c.py"):
    exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), more)).read(), more, "exec"))


# ---------------------------------------------------------------- stage
def light(loc, size, power, color="#ffffff", target=(0, 0, 0), size_y=None):
    l = bpy.data.lights.new("a", "AREA"); l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", size, size_y or size, power, lin(color)[:3]
    o = bpy.data.objects.new("a", l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def stage():
    global F
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
    for d in p.devices: d.use = d.type != "CPU"
    c = s.cycles; c.device, c.samples, c.use_denoising, c.denoiser = "GPU", SAMPLES, True, "OPENIMAGEDENOISE"
    # Short renders: per-scene Metal shader specialisation costs more than it saves.
    if hasattr(p, "kernel_optimization_level"): p.kernel_optimization_level = "OFF"
    c.denoising_use_gpu = True
    c.max_bounces, c.transmission_bounces, c.film_transparent_glass = 14, 12, False
    s.render.film_transparent, s.render.resolution_x, s.render.resolution_y = True, SIZE, SIZE
    s.view_settings.view_transform = "Khronos PBR Neutral"
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; nt = w.node_tree
    g, r, t = nt.nodes.new("ShaderNodeTexGradient"), nt.nodes.new("ShaderNodeValToRGB"), nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, R(90), 0); mp.inputs["Scale"].default_value = (.5, .5, .5); mp.inputs["Location"].default_value = (.5, 0, 0)
    nt.links.new(t.outputs["Generated"], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], nt.nodes["Background"].inputs[0])
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.16, .17, .2, 1), (.8, .82, .86, 1)
    nt.nodes["Background"].inputs[1].default_value = .75
    light((-9, -13, 13), 9, 1500, "#fff6ea"); light((13, -9, 5), 5, 420, "#eaf1ff", size_y=12); light((-2, -20, 1), 14, 1500); light((3, 9, 11), 9, 900)
    light((-17, -15, 0), 3, 900, size_y=20, target=(0, 0, .5)); light((17, -17, 0), 3, 700, size_y=20, target=(0, 0, .5))
    s.view_settings.exposure = .18
    F = bpy.data.objects.new("F", None); bpy.context.collection.objects.link(F); F.location, F.rotation_euler = (0, -.5, -3.1), (R(6), 0, 0)
    cam = bpy.data.cameras.new("c"); cam.lens, cam.sensor_width = 116, 36; o = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(o)
    o.location = (0, -33, 6.2); o.rotation_euler = (Vector((0, 0, .1)) - o.location).to_track_quat("-Z", "Y").to_euler(); s.camera = o


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    if ONLY == ["catalog"]:
        import json
        json.dump(META, open(os.path.join(OUT, "catalog.json"), "w"))
        print("COUNT", len(D), "NEW", len(META)); sys.exit()
    part = [int(v) for v in os.environ.get("PART", "0/1").split("/")]
    for name in ONLY or list(D)[part[0]::part[1]]:
        path = os.path.join(OUT, name + ".png")
        if not ONLY and os.path.exists(path): continue
        random.seed(1); stage()
        try: D[name]()
        except Exception as e:
            import traceback; traceback.print_exc(); print("FAILED", name); continue
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("DONE", name, flush=True)
    print("COUNT", len(D))
