"""Workspace artwork: transparent cutouts in the homepage style.

blender -b -P scripts/art/render-workspace-art.py -- <out> [scene ...]
Convert the PNG output with cwebp into apps/web/public/workspace.
"""
import bpy, os, sys

args = sys.argv[sys.argv.index("--") + 1:]
out, only = args[0], args[1:]

# Reuse the homepage builders, stage and camera without running its render loop.
source = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "render-home-art.py")).read()
sys.argv = [sys.argv[0], "--", "none", out]
exec(compile(source.split("\nos.makedirs(out")[0], "render-home-art.py", "exec"), globals())


def star(size, loc, color, depth, rot):
    pts = [(math.sin(R(i * 36)) * r, math.cos(R(i * 36)) * r)
           for i in range(10) for r in [size * (1 if i % 2 == 0 else .56)]]
    o = poly(pts[::-1], depth, loc, color, depth * .34)
    o.rotation_euler = [R(a) for a in rot]
    return o


def s_star(a, b, c):
    star(1.65, (-.1, 0, 1.75), a, .85, (0, -8, 0))
    star(.55, (1.55, -.7, .75), b, .4, (0, 16, 0))
    star(.38, (1.5, .1, 3.0), c, .3, (0, -14, 0))


def s_layers(a, b, c):
    for i, (col, yaw) in enumerate(((a, 8), (b, -7), ("white", 12), (c, -4))):
        box((2.7, 2.7, .42), (0, 0, .25 + i * .66), col, .16, (0, 0, yaw))
    box((.8, .8, .6), (-.4, -.3, 2.8), "ink", .14, (0, 0, 24))


def s_board(a, b, c):
    box((3.5, .3, 2.9), (0, .1, 1.6), "white", .2)
    box((3.5, .34, .5), (0, .1, 2.82), "ink", .18)
    for i, col in enumerate(("red", "yellow", "lime")):
        ball(.09, (-1.42 + i * .28, -.1, 2.82), col)
    for x, cards in ((-1.08, ((a, .72), (b, .6))), (0, ((c, .6),)), (1.08, ((b, .6), (c, .72)))):
        z = 2.4
        for col, h in cards:
            box((.9, .2, h), (x, -.12, z - h / 2), col, .1)
            z -= h + .14
    box((1.0, .26, .8), (.18, -.75, 1.0), a, .12, (0, -13, 0))


def s_nodes(a, b, c):
    tube([(-1.3, 0, 2.6), (-.2, 0, 2.6), (.1, 0, 1.9), (.1, 0, 1.7), (1.2, 0, 1.6)], .1, "white")
    tube([(-1.3, 0, .7), (-.2, 0, .7), (.1, 0, 1.3), (.1, 0, 1.5), (1.2, 0, 1.6)], .1, "white")
    box((1.15, .9, 1.15), (-1.35, 0, 2.6), a, .26, (0, -5, 0))
    box((1.15, .9, 1.15), (-1.35, 0, .72), b, .26, (0, 6, 0))
    cyl(.85, .8, (1.3, 0, 1.62), c, .22, (90, 0, 0))
    poly([(-.26, -.38), (.42, 0), (-.26, .38)], .2, (1.28, -.46, 1.62), "ink", .07)
    ball(.2, (-1.35, -.5, 2.6), "white")
    box((.36, .16, .36), (-1.35, -.5, .72), "white", .08)


def s_download(a, b, c):
    poly([(0, -1.15), (1.15, .1), (.46, .1), (.46, 1.35), (-.46, 1.35), (-.46, .1), (-1.15, .1)], .75, (0, 0, 2.05), a, .2)
    box((3.2, 1.5, .34), (0, 0, .2), b, .15)
    for s in (-1, 1):
        box((.36, 1.5, 1.15), (s * 1.42, 0, .6), b, .16)
    box((.5, .1, .14), (.85, -.77, .2), c, .05)


def s_toggles(a, b, c):
    for z, col, x, knob in ((2.35, a, .72, "white"), (.8, b, -.72, c)):
        box((2.9, 1.3, 1.3), (0, 0, z), col, .64)
        ball(.52, (x, -.5, z), knob, (1, .6, 1))


W = {  # section: (builder, colours, azimuth, elevation)
    "favorites": (s_star, ("orange", "violet", "white"), 24, 12),
    "recent": (s_clock, ("lime", "orange", "yellow"), -26, 18),
    "saved": (s_calculator, ("blue", "lime", "yellow"), 24, 15),
    "collections": (s_layers, ("violet", "orange", "lime"), 28, 26),
    "files": (s_folder, ("violet", "lilac", "orange"), -26, 20),
    "projects": (s_board, ("violet", "lime", "sky"), 24, 14),
    "workflows": (s_nodes, ("violet", "yellow", "lime"), 22, 14),
    "downloads": (s_download, ("lime", "white", "orange"), -28, 20),
    "settings": (s_toggles, ("lime", "steel", "ink"), 24, 14),
}


def soften(path):
    """Fade the shadow before the frame ends, so no edge shows on flat colour."""
    import numpy as np
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    y, x = np.mgrid[0:h, 0:w]
    edge = np.clip(np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) / (w * .26), 0, 1)
    shadow = (px[..., :3].max(axis=2) < .04) & (px[..., 3] < .97)
    faded = np.clip((px[..., 3] - .1) / .9, 0, 1) * edge * edge * (3 - 2 * edge)
    px[..., 3] = np.where(shadow, faded, px[..., 3])
    img.pixels.foreach_set(px.ravel())
    img.save()


os.makedirs(out, exist_ok=True)
for name, (fn, colours, az, el) in W.items():
    if only and name not in only:
        continue
    sc = stage("white", 800, 800)
    bpy.data.objects["cyc"].is_shadow_catcher = True
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"
    sc.cycles.samples = 96
    fn(*colours)
    camera(sc, az, el, 9)
    sc.render.filepath = os.path.join(out, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    soften(sc.render.filepath)
