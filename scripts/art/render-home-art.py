"""Original homepage artwork for Utilora, modelled from primitives.

Stills:  blender -b -P scripts/art/render-home-art.py -- stills <out> [scene ...]
Loops:   blender -b -P scripts/art/render-home-art.py -- loops <out> [scene ...]
Convert the PNG output with cwebp / ffmpeg into apps/web/public/home, clips at 60 fps.
"""
import bpy, math, os, random, sys
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
mode, out, only = args[0], args[1], args[2:]
R = math.radians
C = dict(ink="#191918", white="#f6f5ef", lime="#c9f558", blue="#425bff", orange="#ff6030",
         violet="#8656f5", green="#0e9f78", pink="#f0559f", cyan="#22b2e6", yellow="#ffc62e",
         red="#e5322d", cream="#f0e6d2", sky="#9fd0ff", lilac="#cbb8ff", steel="#c9ccd2")


def rgb(h):
    h = C.get(h, h).lstrip("#")
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v] + [1]


mats = {}


def mat(name, rough=.38, metal=0.0):
    key = (name, rough, metal)
    matte = rough > .8
    if key in mats:
        return mats[key]
    m = bpy.data.materials.new(str(key))
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(name)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = 0 if matte else .25
    if matte:
        b.inputs["Specular IOR Level"].default_value = 0
    mats[key] = m
    return m


ROOT = None


def done(o, color, bevel=0, rough=.38, metal=0.0, smooth=True):
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 6, "ANGLE"
    o.data.materials.clear()
    o.data.materials.append(mat(color, rough, metal))
    if smooth and o.type == "MESH":
        for p in o.data.polygons:
            p.use_smooth = True
        if bevel:
            o.modifiers.new("n", "WEIGHTED_NORMAL")
    o.parent = ROOT
    return o


def box(size, loc, color, bevel=.06, rot=(0, 0, 0), **k):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[R(a) for a in rot])
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return done(o, color, min(bevel, min(size) * .49), **k)


def cyl(r, h, loc, color, bevel=.04, rot=(0, 0, 0), v=72, **k):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=loc, rotation=[R(a) for a in rot])
    return done(bpy.context.object, color, min(bevel, h * .49), **k)


def ball(r, loc, color, scale=(1, 1, 1), **k):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=56, ring_count=32, location=loc)
    o = bpy.context.object
    o.scale = scale
    return done(o, color, **k)


def ring(R1, r, loc, color, rot=(0, 0, 0), **k):
    bpy.ops.mesh.primitive_torus_add(major_radius=R1, minor_radius=r, major_segments=96, minor_segments=28,
                                     location=loc, rotation=[R(a) for a in rot])
    return done(bpy.context.object, color, **k)


def cone(r1, r2, h, loc, color, rot=(0, 0, 0), v=72, **k):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=v, location=loc, rotation=[R(a) for a in rot])
    return done(bpy.context.object, color, .02, **k)


FONT = None


def text(s, size, loc, color, depth=.14, rot=(90, 0, 0), bevel=.03, **k):
    global FONT
    c = bpy.data.curves.new("t", "FONT")
    c.body, c.size, c.extrude, c.bevel_depth, c.bevel_resolution = s, size, depth, bevel, 4
    c.align_x, c.align_y = "CENTER", "CENTER"
    if FONT is None:
        for f in ("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"):
            if os.path.exists(f):
                FONT = bpy.data.fonts.load(f)
                break
    if FONT:
        c.font = FONT
    o = bpy.data.objects.new("t", c)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, [R(a) for a in rot]
    return done(o, color, smooth=False, **k)


def tube(points, r, color, cyclic=False, **k):
    c = bpy.data.curves.new("c", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", r, 8, True
    s = c.splines.new("NURBS")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    s.use_endpoint_u, s.order_u, s.use_cyclic_u, s.resolution_u = not cyclic, 4, cyclic, 16
    o = bpy.data.objects.new("c", c)
    bpy.context.collection.objects.link(o)
    return done(o, color, smooth=False, **k)


def poly(pts, depth, loc, color, bevel=.05, **k):
    """Extruded XZ polygon, facing the camera (-Y)."""
    n = len(pts)
    verts = [(x, -depth / 2, z) for x, z in pts] + [(x, depth / 2, z) for x, z in pts]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    m = bpy.data.meshes.new("p")
    m.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("p", m)
    bpy.context.collection.objects.link(o)
    o.location = loc
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return done(o, color, bevel, **k)


# ---------------------------------------------------------------- scenes
def s_photo(a, b, c):
    box((2.6, .16, 2.9), (0, 0, 1.5), "white", .1)
    box((2.2, .06, 2.0), (0, -.09, 1.72), a, .02)
    ball(.34, (.5, -.14, 2.25), b, (1, .35, 1))
    poly([(-1.08, 0), (-.35, 1.0), (.4, 0)], .1, (0, -.16, .75), c, .04)
    poly([(-.35, 0), (.45, .72), (1.08, 0)], .1, (0, -.24, .75), "ink", .04)


def s_camera(a, b, c):
    box((3.0, 1.1, 1.9), (0, 0, 1.0), a, .28)
    box((1.1, .8, .5), (0, 0, 2.05), a, .16)
    cyl(.82, .7, (0, -.7, 1.0), "ink", .1, (90, 0, 0))
    cyl(.62, .3, (0, -1.02, 1.0), b, .08, (90, 0, 0))
    ball(.46, (0, -1.1, 1.0), "ink", (1, .4, 1), rough=.05)
    ball(.1, (-.17, -1.27, 1.17), "white", (1, .4, 1))
    cyl(.24, .24, (1.05, 0, 2.02), c)
    box((.5, .1, .3), (-1.05, -.55, 1.6), "white", .06)


def s_pages(a, b, c):
    for i, (col, r) in enumerate(((c, 14), (b, 5), ("white", -5))):
        box((2.1, .12, 2.8), ((i - 1) * -.3, .35 - i * .3, 1.45), col, .05, (0, r, 0))
    for j, w in enumerate((1.3, 1.5, 1.1)):
        box((w, .06, .13), (-.3 - (1.5 - w) / 2 + .02 * j, -.36, 1.65 - j * .32), "steel", .03, (0, -5, 0))
    box((1.0, .16, .46), (-.72, -.38, 2.3), a, .1, (0, -5, 0))
    text("PDF", .32, (-.72, -.5, 2.3), "white", .02, (90, -5, 0), .005)


def s_clip(a, b, c):
    box((2.3, .3, 2.7), (.2, .25, 1.35), "white", .06, (0, 6, 0))
    box((2.3, .3, 2.7), (.05, .6, 1.4), b, .06, (0, -4, 0))
    p = [(-.35, 1.2), (-.35, 2.9), (-.3, 3.25), (.1, 3.35), (.45, 3.2), (.5, 2.8), (.5, .9), (.45, .5), (0, .4), (-.62, .5), (-.7, 1), (-.7, 2.3)]
    tube([(x - .2, -.12, z - .1) for x, z in p], .1, a, rough=.22)
    for j in range(3):
        box((.8, .05, .12), (.75, .08, 1.7 - j * .3), "steel", .03, (0, 6, 0))


def s_folder(a, b, c):
    box((3.1, .2, 2.1), (0, .45, 1.1), a, .12)
    box((1.2, .2, .5), (-.9, .45, 2.2), a, .12)
    box((2.5, .08, 1.9), (.1, .2, 1.65), "white", .05, (0, 4, 0))
    box((2.5, .08, 1.9), (-.1, 0, 1.5), c, .05, (0, -3, 0))
    box((3.2, .22, 1.7), (0, -.35, .9), b, .14, (12, 0, 0))
    box((.8, .1, .28), (.9, -.6, .75), "white", .06, (12, 0, 0))


def s_archive(a, b, c):
    box((2.2, 2.0, 1.9), (0, 0, .98), a, .12)
    box((.42, 2.04, 1.94), (0, 0, .98), b, .03)
    for i in range(6):
        box((.16, .1, .12), (.08 if i % 2 else -.08, -1.04, 1.75 - i * .2), "white", .03)
    box((.34, .16, .5), (0, -1.08, .45), "ink", .08)
    box((.9, .9, .8), (-1.3, -1.0, .42), c, .08, (0, 0, 24))
    box((.7, .7, .7), (.3, .1, 2.3), "white", .08, (0, 0, 32))


def s_calculator(a, b, c):
    box((2.3, .5, 3.1), (0, 0, 1.6), a, .2)
    box((1.8, .1, .72), (0, -.26, 2.55), "ink", .1, rough=.15)
    text("42%", .5, (.35, -.33, 2.53), "lime", .01, bevel=.004)
    for r in range(4):
        for k in range(4):
            col = b if k == 3 else c if r == 0 else "white"
            box((.36, .22, .34), (-.69 + k * .46, -.3, 1.86 - r * .44), col, .09)


def s_symbols(a, b, c):
    t, l = .25, .78
    poly([(-t, -l), (t, -l), (t, -t), (l, -t), (l, t), (t, t), (t, l), (-t, l), (-t, t), (-l, t), (-l, -t), (-t, -t)], .5, (-.95, 0, 2.3), a, .1)
    text("%", 2.1, (.95, 0, 2.3), b, .22)
    text("=", 2.2, (-.95, -.2, .75), c, .22)
    text("7", 2.1, (.95, -.2, .82), "white", .22)


def s_letters(a, b, c):
    text("A", 3.5, (-.75, .1, 1.35), a, .34, bevel=.06)
    text("a", 2.9, (1.05, -.3, .95), b, .3, bevel=.06)
    box((.14, .3, 2.5), (2.05, -.3, 1.3), c, .06)


def s_pencil(a, b, c):
    o = (0, 38, 0)
    ax = Vector((math.sin(R(38)), 0, math.cos(R(38))))
    p = lambda t: Vector((-1.35, -.1, .35)) + ax * t
    cone(0, .42, .8, p(.4), "cream", o, 6)
    cone(0, .16, .3, p(.14) + Vector((0, -.02, 0)), "ink", o, 24)
    cyl(.42, 2.3, p(1.95), a, .03, o, 6)
    cyl(.44, .28, p(3.2), "steel", .03, o, metal=.8)
    cyl(.42, .45, p(3.55), b, .12, o)
    tube([(-1.4, -.4, .06), (-.6, -.9, .06), (0, -.2, .06), (.7, -1, .06), (1.5, -.5, .06)], .07, c)


def s_braces(a, b, c):
    text("{", 3.4, (-1.15, 0, 1.6), a, .3, bevel=.06)
    text("}", 3.4, (1.15, 0, 1.6), a, .3, bevel=.06)
    for i, col in enumerate((b, "white", c)):
        ball(.24, (-.6 + i * .6, -.1, 1.2), col)


def s_terminal(a, b, c):
    box((3.3, .3, 2.5), (0, 0, 1.35), "ink", .2)
    box((3.3, .34, .5), (0, 0, 2.38), a, .16)
    for i, col in enumerate(("red", "yellow", "lime")):
        ball(.1, (-1.35 + i * .3, -.18, 2.38), col)
    text(">", 1.0, (-1.05, -.22, 1.35), b, .06)
    box((.75, .12, .16), (-.25, -.22, 1.08), "white", .05)
    box((1.3, .1, .14), (-.65, -.2, .55), c, .05)
    box((.6, .1, .14), (.5, -.2, .55), "steel", .05)


def s_qr(a, b, c):
    random.seed(7)
    n, s = 9, .32
    box((3.3, .25, 3.3), (0, .2, 1.68), "white", .16)
    for i in range(n):
        for j in range(n):
            corner = (i < 3 and j < 3) or (i > 5 and j < 3) or (i < 3 and j > 5)
            if corner:
                if i % 6 == 1 and j % 6 == 1:
                    col = a
                elif True:
                    col = "ink"
            elif random.random() < .5:
                col = random.choice(("ink", "ink", b, c))
            else:
                continue
            h = .3 if corner else random.uniform(.2, .6)
            box((s * .92, h, s * .92), ((i - 4) * s, .06 - h / 2, 1.68 - (j - 4) * s), col, .04)


def s_dice(a, b, c):
    def die(pos, size, col, rot, dot):
        global ROOT
        old, e = ROOT, bpy.data.objects.new("die", None)
        bpy.context.collection.objects.link(e)
        e.parent, e.location, e.rotation_euler, e.scale = old, pos, [R(x) for x in rot], [size] * 3
        ROOT = e
        box((1, 1, 1), (0, 0, 0), col, .16)
        q = .25
        for x, z in ((-q, -q), (q, q), (0, 0), (-q, q), (q, -q)):
            ball(.095, (x, -.49, z), dot, (1, .3, 1))
        for y, z in ((-q, -q), (q, q), (0, 0)):
            ball(.095, (.49, y, z), dot, (.3, 1, 1))
        for x, y in ((-q, -q), (q, q)):
            ball(.095, (x, y, .49), dot, (1, 1, .3))
        ROOT = old
    die((-.65, 0, .85), 1.7, a, (0, 0, 24), "white")
    die((1.1, -.5, .6), 1.2, b, (0, 0, -30), "ink")
    die((.15, .1, 2.35), 1.2, c, (0, 12, 50), "ink")


def s_coins(a, b, c):
    for x, n, col in ((-1.15, 4, b), (0, 7, a), (1.15, 10, a)):
        for i in range(n):
            cyl(.55, .2, (x + math.sin(i * 2.1) * .05, 0, .11 + i * .215), col if i != n - 1 else c, .05, rough=.25, metal=.15)
    cyl(.62, .2, (-1.1, -.7, 1.7), c, .05, (78, 0, 20), rough=.25)
    text("$", .8, (-1.06, -.83, 1.7), "ink", .03, (78, 0, 20))


def s_chart(a, b, c):
    for i, h in enumerate((.8, 1.4, 1.1, 2.1, 2.7)):
        box((.52, .7, h), (-1.4 + i * .7, 0, h / 2), (b, a, b, a, c)[i], .12)
    pts = [(-1.6, 1.4), (-.9, 2.0), (-.1, 1.8), (.7, 2.75), (1.5, 3.3)]
    tube([(x, -.5, z) for x, z in pts], .08, "white")
    cone(.26, 0, .45, (1.62, -.5, 3.42), "white", (0, 52, 0))


def s_clock(a, b, c):
    cyl(1.35, .8, (0, 0, 1.75), a, .2, (90, 0, 0))
    cyl(1.1, .1, (0, -.41, 1.75), "white", .03, (90, 0, 0))
    for i in range(12):
        t = R(i * 30)
        box((.08, .06, .22 if i % 3 == 0 else .1), (math.sin(t) * .92, -.48, 1.75 + math.cos(t) * .92), "ink", .02, (0, i * 30, 0))
    box((.13, .08, .68), (-.22, -.52, 1.98), "ink", .04, (0, -45, 0))
    box((.1, .08, .85), (.32, -.56, 2.0), b, .04, (0, 50, 0))
    ball(.11, (0, -.56, 1.75), b)
    for s in (-1, 1):
        ball(.5, (s * .95, 0, 3.0), c, (1, .8, .62))
        cyl(.13, .8, (s * .85, 0, .5), "ink", .05, (0, s * -28, 0))


def s_calendar(a, b, c):
    box((2.7, .5, 2.6), (0, 0, 1.4), "white", .16)
    box((2.7, .54, .75), (0, 0, 2.4), a, .16)
    for s in (-.75, .75):
        tube([(s, -.35, 2.5), (s, -.4, 3.0), (s, .1, 3.2), (s, .4, 2.9), (s, .35, 2.5)], .08, "ink")
    for r in range(3):
        for k in range(5):
            hot = (r, k) == (1, 3)
            box((.34, .16 if hot else .08, .34), (-.94 + k * .47, -.27, 1.68 - r * .48), b if hot else c if (r + k) % 4 == 0 else "steel", .07)


def s_ruler(a, b, c):
    box((3.7, .22, .95), (0, .1, 2.0), a, .08, (0, -28, 0))
    ca, sa = math.cos(R(28)), math.sin(R(28))
    for i in range(13):
        x, l = -1.62 + i * .27, .42 if i % 4 == 0 else .24
        u, v = x, .46 - l / 2
        box((.05, .04, l), (u * ca - v * sa, -.02, 2.0 + u * sa + v * ca), "ink", .01, (0, -28, 0))
    cyl(.72, .55, (1.0, -.7, .74), b, .16, (90, 0, 0))
    cyl(.42, .1, (1.0, -1.0, .74), "white", .03, (90, 0, 0))
    box((1.6, .4, .06), (-.35, -.7, .06), c, .02)


def s_swap(a, b, c):
    ar = [(-1.5, -.22), (.5, -.22), (.5, -.62), (1.5, 0), (.5, .62), (.5, .22), (-1.5, .22)]
    poly(ar, .55, (.1, 0, 2.35), a, .1)
    poly([(-x, z) for x, z in ar][::-1], .55, (-.1, -.2, .85), b, .1)
    ball(.32, (-1.75, 0, 2.35), c)
    box((.52, .52, .52), (1.8, -.2, .85), c, .1, (0, 0, 20))


def s_headphones(a, b, c):
    t = [(math.cos(R(d)) * 1.3, 0, 1.5 + math.sin(R(d)) * 1.5) for d in range(-10, 191, 20)]
    tube(t, .17, a)
    tube([(x * .87, 0, 1.5 + (z - 1.5) * .87) for x, _, z in t[2:-2]], .12, c)
    for s in (-1, 1):
        cyl(.72, .45, (s * 1.25, 0, 1.1), a, .16, (0, 90, 0))
        cyl(.62, .35, (s * .92, 0, 1.1), "ink", .15, (0, 90, 0))
        cyl(.36, .1, (s * 1.5, 0, 1.1), b, .04, (0, 90, 0))


def s_wave(a, b, c):
    for i, h in enumerate((.6, 1.3, 2.2, 1.5, 2.9, 1.9, 2.5, 1.1, .6)):
        cyl(.155, h, (-1.6 + i * .4, 0, 1.6), (a, b, c)[i % 3], .15)


def s_clapper(a, b, c):
    box((3.0, .3, 1.95), (0, 0, 1.0), "ink", .1)
    for yaw, z, x in ((0, 2.15, 0), (-17, 2.85, .02)):
        box((3.0, .3, .42), (x, 0, z), "white", .06, (0, yaw, 0))
        for i in range(4):
            d, s, k = -1.12 + i * .75, math.sin(R(yaw)), math.cos(R(yaw))
            box((.32, .33, .425), (x + d * k, 0, z - d * s), a, .02, (0, yaw, 0))
    poly([(-.35, -.42), (.45, 0), (-.35, .42)], .2, (0, -.2, .95), b, .08)
    box((.8, .06, .12), (-.95, -.16, .3), c, .03)


def s_play(a, b, c):
    box((3.2, .55, 2.2), (0, 0, 1.35), a, .5)
    poly([(-.42, -.58), (.62, 0), (-.42, .58)], .35, (0, -.35, 1.35), "white", .12)
    box((2.6, .2, .12), (0, -.5, .12), "ink", .05)
    box((1.1, .22, .14), (-.75, -.5, .12), b, .06)
    ball(.17, (-.2, -.55, .16), c)


S = {  # scene: (builder, bg1, colours1, bg2, colours2)
    "image-a": (s_photo, "blue", ("sky", "orange", "green"), "yellow", ("pink", "white", "violet")),
    "image-b": (s_camera, "orange", ("white", "lime", "red"), "lilac", ("violet", "yellow", "orange")),
    "pdf-a": (s_pages, "red", ("red", "yellow", "orange"), "cream", ("red", "sky", "blue")),
    "pdf-b": (s_clip, "sky", ("red", "blue", "blue"), "green", ("lime", "orange", "blue")),
    "files-a": (s_folder, "green", ("orange", "yellow", "sky"), "sky", ("violet", "lilac", "lime")),
    "files-b": (s_archive, "yellow", ("blue", "orange", "pink"), "pink", ("lime", "ink", "yellow")),
    "calculators-a": (s_calculator, "lime", ("ink", "orange", "steel"), "blue", ("white", "lime", "yellow")),
    "calculators-b": (s_symbols, "violet", ("lime", "orange", "sky"), "orange", ("ink", "yellow", "red")),
    "text-a": (s_letters, "orange", ("ink", "white", "lime"), "blue", ("lime", "pink", "white")),
    "text-b": (s_pencil, "blue", ("yellow", "pink", "white"), "lime", ("violet", "orange", "ink")),
    "developer-a": (s_braces, "violet", ("lime", "orange", "sky"), "ink", ("lime", "violet", "orange")),
    "developer-b": (s_terminal, "lime", ("steel", "lime", "violet"), "cyan", ("white", "orange", "yellow")),
    "generators-a": (s_qr, "pink", ("orange", "violet", "blue"), "lime", ("violet", "green", "orange")),
    "generators-b": (s_dice, "blue", ("red", "white", "yellow"), "yellow", ("violet", "pink", "lime")),
    "finance-a": (s_coins, "green", ("yellow", "orange", "lime"), "lilac", ("lime", "violet", "yellow")),
    "finance-b": (s_chart, "ink", ("lime", "green", "orange"), "orange", ("yellow", "red", "ink")),
    "daily-a": (s_clock, "yellow", ("red", "orange", "orange"), "violet", ("lime", "orange", "yellow")),
    "daily-b": (s_calendar, "cyan", ("red", "orange", "yellow"), "red", ("ink", "lime", "yellow")),
    "converters-a": (s_ruler, "red", ("yellow", "blue", "white"), "green", ("lime", "orange", "yellow")),
    "converters-b": (s_swap, "lilac", ("violet", "orange", "ink"), "blue", ("orange", "lime", "white")),
    "audio-a": (s_headphones, "pink", ("red", "yellow", "white"), "lime", ("ink", "violet", "white")),
    "audio-b": (s_wave, "blue", ("lime", "sky", "white"), "orange", ("red", "yellow", "white")),
    "video-a": (s_clapper, "violet", ("ink", "lime", "orange"), "red", ("blue", "yellow", "orange")),
    "video-b": (s_play, "sky", ("red", "orange", "white"), "green", ("ink", "lime", "yellow")),
}


def stage(bg, w, h):
    global ROOT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats.clear()
    globals()["FONT"] = None
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    pref = bpy.context.preferences.addons["cycles"].preferences
    try:
        pref.compute_device_type = "METAL"
        pref.get_devices()
        for d in pref.devices:
            d.use = d.type == "METAL"
        sc.cycles.device = "GPU"
    except Exception as e:
        print("CPU", e)
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 32, True, 4
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.view_settings.view_transform = "Standard"
    sc.render.use_persistent_data = True
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    wd.use_nodes = True
    wd.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    wd.node_tree.nodes["Background"].inputs[1].default_value = .55
    ROOT = None
    # seamless cyclorama
    prof = [(-30, 0)] + [(4 + 4 * math.sin(R(t)), 4 - 4 * math.cos(R(t))) for t in range(0, 91, 6)] + [(8, 40)]
    vs = [(x, y, z) for x in (-50, 50) for y, z in prof]
    n = len(prof)
    m = bpy.data.meshes.new("cyc")
    m.from_pydata(vs, [], [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)])
    o = bpy.data.objects.new("cyc", m)
    sc.collection.objects.link(o)
    done(o, bg, rough=.85)
    for loc, size, power, col in (((-5, -6, 8), 4, 750, (1, .97, .92)), ((6, -3, 5), 5, 170, (.88, .93, 1)), ((0, 4, 9), 5, 180, (1, 1, 1))):
        l = bpy.data.lights.new("l", "AREA")
        l.size, l.energy, l.color = size, power, col
        lo = bpy.data.objects.new("l", l)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 1.3)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ROOT = bpy.data.objects.new("root", None)
    sc.collection.objects.link(ROOT)
    return sc


def camera(sc, az, el, dist, lens=58):
    cam = bpy.data.cameras.new("c")
    cam.lens = lens
    co = bpy.data.objects.new("c", cam)
    sc.collection.objects.link(co)
    sc.camera = co
    t = Vector((0, 0, 1.6))
    d = Vector((math.sin(R(az)) * math.cos(R(el)), -math.cos(R(az)) * math.cos(R(el)), math.sin(R(el))))
    co.location = t + d * dist
    co.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()


os.makedirs(out, exist_ok=True)
for name, (fn, bg1, c1, bg2, c2) in S.items():
    if only and name not in only:
        continue
    if mode == "stills":
        for v, (bg, col) in enumerate(((bg1, c1), (bg2, c2)), 1):
            sc = stage(bg, 640, 640)
            fn(*col)
            camera(sc, 24 if v == 1 else -28, 15 if v == 1 else 24, 8.5)
            sc.render.filepath = os.path.join(out, f"{name}{v}.png")
            bpy.ops.render.render(write_still=True)
    else:
        sc = stage(bg1, 960, 540)
        sc.render.engine = "BLENDER_EEVEE"
        sc.eevee.taa_render_samples = 24
        sc.eevee.use_raytracing = True
        fn(*c1)
        camera(sc, 0, 14, 10, 50)
        N = 48
        for f in range(N):
            t = f / N * 2 * math.pi
            ROOT.rotation_euler = (0, 0, R(26) * math.sin(t))
            ROOT.location = (0, 0, .22 + .22 * math.sin(2 * t - math.pi / 2))
            sc.render.filepath = os.path.join(out, f"{name}-{f:03d}.png")
            bpy.ops.render.render(write_still=True)
