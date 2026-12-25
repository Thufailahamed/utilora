"""Large original folder families. Loaded by render-folders.py, whose helpers it uses.

Objects are sculpted from primitives in a small language, then finished five ways.
Every entry in META becomes a catalog row: name, collection, tags, family, finish.
"""
META = {}
INK = dict(k="#1b1b1e", w="#fbf6ea", r="#e8392f", o="#ff8327", y="#ffc933", g="#35a552", t="#19a39c", b="#2f62f0", v="#7d58f0", p="#ff7fae",
           n="#8a5230", s="#cfd5dc", d="#4b4f58", l="#b9ea3c", a="#e3b87c", c="#8fd4ff", e="#ffd9c2")
CX, CZ, CK, FIN, CACHE, TINT = 0, 2.12, 1, "toy", {}, "#888888"


def paint(c):
    key = (c, FIN)
    if key not in CACHE:
        h = INK.get(c, c)
        if FIN == "gold": m = mat("#ffd069" if c not in "kdn" else "#c98a2a", .3, 1, emit=.16 if c not in "kdn" else .06)
        elif FIN == "carved": m = mat(TINT if c not in "kdn" else shade(TINT, .72), .62, coat=.1)
        elif FIN == "neon":
            q = {"k": "#4a4f7a", "d": "#5a6090", "n": "#ff7a2f", "w": "#ffffff", "s": "#9fdcff", "a": "#ffb35c", "e": "#ffb9a0"}.get(c, h); m = mat(q, .4, emit=.45 if c in "kd" else 1.25)
        else: m = mat(h, .32, 1) if c == "s" else mat(h, .34, coat=.5, sss=.05)
        CACHE[key] = m
    return CACHE[key]


def at(x, z): return CX + x * CK, CZ + z * CK
def ba(x, z, r, c, y=0, s=(1, .5, 1), rot=0):
    a, b = at(x, z); o = ball(r * CK, (a, -T - y * CK, b), paint(c), s, seg=32); o.rotation_euler = (0, R(rot), 0); return o
def di(x, z, r, c, h=.2, y=0, v=56): a, b = at(x, z); return cyl(r * CK, h * CK, (a, -T - (y + h / 2 - .02) * CK, b), paint(c), bevel=min(.05, h * .4) * CK, v=v)
def bo(x, z, w, h, c, d=.2, y=0, rot=0, r=.1): a, b = at(x, z); return rect(w * CK, h * CK, d * CK, a, b, paint(c), y=(y - .02) * CK, r=min(r, w / 2.05, h / 2.05) * CK, bevel=min(.05, d * .4) * CK, rot=rot)
def po(pts, c, d=.2, y=0, r=.08, x=0, z=0, rot=0, k=1):
    a, b = at(x, z); q = [(u * CK * k, v * CK * k, r * CK) for u, v in pts]
    return plate(rounded(q, 6) if r else [(u, v) for u, v, _ in q], d * CK, paint(c), (a, -T - (y + d / 2 - .02) * CK, b), min(.05, d * .4) * CK, rot=rot)
def li(pts, c, r=.06, y=.05, cyc=False, kind="NURBS"): return tube([(at(p[0], p[1])[0], -T - (p[2] if len(p) > 2 else y) * CK, at(p[0], p[1])[1]) for p in pts], r * CK, paint(c), cyc, kind=kind)
def ri(x, z, q, r, c, y=.05): a, b = at(x, z); return torus(q * CK, r * CK, (a, -T - y * CK, b), paint(c))
def arc(x, z, r, a0, a1, n=24, k=1): return [(x + r * math.cos(R(a0 + (a1 - a0) * i / n)), z + k * r * math.sin(R(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def star(n, r, q, a0=90): return [((r if i % 2 == 0 else q) * math.cos(R(a0 + i * 180 / n)), (r if i % 2 == 0 else q) * math.sin(R(a0 + i * 180 / n))) for i in range(2 * n)]
def heart(k=1): return [(k * 1.0 * math.sin(t) ** 3, k * (.82 * math.cos(t) - .32 * math.cos(2 * t) - .13 * math.cos(3 * t) - .06 * math.cos(4 * t))) for t in np.linspace(0, 2 * math.pi, 60, endpoint=False)]
def drop(k=1): return [(k * .75 * math.sin(t) * math.sin(t / 2) ** 1.4, k * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 50, endpoint=False)]
def leaf(w, h): return [(w * math.sin(math.pi * t), h * (t - .5)) for t in np.linspace(0, 1, 16)] + [(-w * math.sin(math.pi * t), h * (t - .5)) for t in np.linspace(1, 0, 16)][1:-1]
def dots(z=0, g=.35, r=.1, y=.3, c="k", x=0):
    for s in (-1, 1): ba(x + s * g, z, r, c, y); ba(x + s * g + r * .3, z + r * .35, r * .3, "w", y + r * .45)


OBJ = {}


def obj(name, col, tags=""):
    def w(f): OBJ[name] = (col, tags, f); return f
    return w


# ---- Work and money
@obj("Briefcase", "work", "job office")
def _(): bo(0, -.1, 3, 2, "n", .45, r=.25); li([(-.6, .85), (-.6, 1.4), (.6, 1.4), (.6, .85)], "k", .1, .2); bo(0, .05, 3.02, .12, "a", .5); bo(0, 0, .5, .45, "y", .58)
@obj("Clipboard", "work", "tasks list")
def _():
    bo(0, 0, 2.3, 3, "n", .2, r=.2); bo(0, -.1, 1.95, 2.5, "w", .1, .18); bo(0, 1.4, 1, .4, "s", .2, .2)
    for i in range(3): bo(-.6, .6 - i * .7, .32, .32, "g", .08, .27); li([(-.2, .6 - i * .7), (.7, .6 - i * .7)], "d", .05, .3)
@obj("Calendar", "work", "date planning")
def _():
    bo(0, -.1, 2.8, 2.7, "w", .3, r=.25); bo(0, .95, 2.8, .7, "r", .36, r=.2)
    for x in (-.8, .8): bo(x, 1.35, .18, .55, "s", .2, .3)
    for i in range(4):
        for j in range(3): bo(-.9 + i * .6, .2 - j * .52, .36, .34, "b" if (i, j) == (2, 1) else "s", .08, .28)
@obj("Bar Chart", "work", "report data growth")
def _():
    for i, (h, c) in enumerate(((.8, "t"), (1.5, "y"), (1.2, "o"), (2.4, "r"))): bo(-1.2 + i * .8, -1.3 + h / 2, .6, h, c, .45)
    li([(-1.7, -1.4), (1.7, -1.4)], "k", .08, .1); li([(-1.3, .2), (-.4, .9), (.3, .6), (1.3, 1.55)], "b", .07, .55, kind="POLY")
@obj("Pie Chart", "work", "report data")
def _(): po([(0, 0)] + arc(0, 0, 1.45, 90, 360), "b", .4, r=0); po([(.12, .12)] + arc(.12, .12, 1.45, 0, 90), "y", .55, r=0); ri(0, 0, .5, .05, "w", .42)
@obj("Pencil", "work", "writing draft notes")
def _(): bo(.2, .2, .7, 2.3, "y", .4, rot=45, r=.05); bo(1.12, 1.12, .7, .35, "s", .42, rot=45); bo(1.38, 1.38, .7, .4, "p", .42, rot=45, r=.18); po([(-.35, .3), (.35, .3), (0, -.5)], "a", .38, x=-.78, z=-.78, rot=45); po([(-.14, .1), (.14, .1), (0, -.2)], "k", .42, x=-1.0, z=-1.0, rot=45, r=.02)
@obj("Fountain Nib", "work", "writing signature contract")
def _(): po([(0, -1.6), (.75, .3), (.5, 1.5), (-.5, 1.5), (-.75, .3)], "y", .3, r=.15); li([(0, -1.5), (0, .3)], "k", .035, .3); di(0, .35, .16, "k", .08, .26); bo(0, 1.45, 1.1, .3, "k", .4)
@obj("Envelope", "work", "mail email letter")
def _(): bo(0, 0, 3, 2.1, "w", .25, r=.15); li([(-1.4, .95), (0, -.15), (1.4, .95)], "d", .05, .26, kind="POLY"); po(heart(.38), "r", .14, .24, 0, z=-.1)
@obj("Coin Stack", "work", "money savings budget")
def _():
    for i in range(5): bo(-.75, -1.3 + i * .33, 1.5, .28, "y", .5, r=.13)
    for i in range(3): bo(.85, -1.3 + i * .33, 1.5, .28, "y", .6, r=.13)
    di(.7, .55, .8, "y", .25, .1); ri(.7, .55, .6, .05, "o", .36); po(star(5, .36, .16), "o", .1, .32, .02, .7, .55)
@obj("Piggy Bank", "work", "money savings")
def _():
    ba(0, 0, 1.35, "p", s=(1.1, .5, .85)); di(1.15, .1, .38, "p", .5, .2)
    for x in (-.6, .6): bo(x, -1.15, .4, .6, "p", .4)
    for z in (0,): ba(1.05, .1, .07, "n", .7); ba(1.25, .1, .07, "n", .7)
    po([(-.25, 0), (.25, 0), (.1, .5)], "p", .2, .3, x=.45, z=.85); ba(.6, .4, .09, "k", .6); bo(-.2, 1.1, .7, .1, "n", .2, .3); di(-.2, 1.5, .33, "y", .14, .2); li(arc(-1.6, .2, .18, 0, 300), "p", .06, .1)
@obj("Wallet", "work", "money cards spending")
def _(): bo(.1, .85, 2.2, .9, "b", .12); bo(-.1, .7, 2.2, .9, "g", .16, .06); bo(0, -.2, 3, 2, "n", .4, r=.25); bo(1.15, -.15, .95, .65, "a", .5, r=.25); di(1.05, -.15, .13, "y", .12, .46)
@obj("Receipt", "work", "tax bills expenses")
def _():
    n = 7; po([(-1, 1.6), (-1, -1.4)] + [(-1 + (i + .5) * 2 / n * 1.0 if i % 1 == 0 else 0, -1.6 if i % 2 == 0 else -1.35) for i in range(n)] + [(1, -1.4), (1, 1.6)], "w", .16, r=.02)
    for i in range(4): li([(-.7, 1.1 - i * .4), (.1, 1.1 - i * .4)], "d", .045, .17); li([(.45, 1.1 - i * .4), (.7, 1.1 - i * .4)], "d", .045, .17)
    bo(0, -.75, 1.4, .42, "g", .08, .14)
@obj("Bullseye", "work", "goals target focus")
def _():
    for i, (r, c) in enumerate(((1.5, "r"), (1.12, "w"), (.75, "r"), (.36, "y"))): di(0, 0, r, c, .16, i * .11)
    li([(0, 0, .5), (1.4, 1.4, 1.0)], "k", .06); po([(-.2, -.3), (.2, -.3), (.2, .2), (0, 0), (-.2, .2)], "b", .1, .95, .02, 1.4, 1.4, 45)
@obj("Light Bulb", "work", "ideas brainstorm")
def _():
    ba(0, .4, 1.1, "y"); bo(0, -.7, .85, .5, "y", .5)
    for i in range(3): bo(0, -1.0 - i * .2, .8 - i * .08, .15, "s", .5, r=.07)
    li([(-.3, -.4), (-.35, .3), (0, .05), (.35, .3), (.3, -.4)], "o", .05, .58)
    for a in (20, 55, 90, 125, 160): li([(1.35 * math.cos(R(a)), .4 + 1.35 * math.sin(R(a))), (1.7 * math.cos(R(a)), .4 + 1.7 * math.sin(R(a)))], "o", .07)
@obj("Gear", "work", "settings system")
def _():
    for i in range(8): bo(1.2 * math.cos(R(i * 45)), 1.2 * math.sin(R(i * 45)), .55, .6, "d", .4, rot=90 - i * 45)
    di(0, 0, 1.15, "d", .42); di(0, 0, .75, "s", .1, .4); di(0, 0, .35, "k", .08, .48)
@obj("Wrench", "work", "repair maintenance")
def _(): bo(0, 0, .55, 2.6, "s", .32, rot=40, r=.2); [ri(s * 1.0, s * 1.15, .45, .19, "s", .16) for s in (-1,)]; po(arc(0, 0, .72, 125, 415) + arc(0, 0, .32, 415, 125), "s", .34, r=0, x=.98, z=1.1, rot=40)
@obj("Hammer", "work", "build repair diy")
def _(): bo(-.25, -.35, .42, 2.6, "n", .35, rot=35, r=.18); bo(.55, .75, 1.7, .7, "d", .55, rot=35, r=.12); bo(-.12, 1.22, .3, .85, "s", .6, rot=35)
@obj("Key", "work", "password access rental")
def _(): ri(-.75, .75, .6, .2, "y", .15); li([(-.3, .3), (1.25, -1.25)], "y", .16, .15); [bo(x, z, .5, .22, "y", .3, rot=-45) for x, z in ((1.25, -.85), (.85, -.45))]
@obj("Padlock", "work", "private secure secret")
def _(): li([(-.65, 0), (-.65, 1.0)] + arc(0, 1.0, .65, 180, 0, 10)[1:-1] + [(.65, 1.0), (.65, 0)], "s", .16, .2, kind="POLY"); bo(0, -.55, 2.1, 1.7, "y", .5, r=.3); di(0, -.45, .2, "k", .06, .48); bo(0, -.75, .14, .5, "k", .06, .48)
@obj("Shield", "work", "insurance security")
def _(): s = [(0, 1.5), (1.25, 1.1), (1.2, -.2), (0, -1.6), (-1.2, -.2), (-1.25, 1.1)]; po(s, "b", .3, r=.3); po(s, "c", .12, .28, .25, k=.78); li([(-.5, 0), (-.1, -.45), (.6, .5)], "w", .13, .46, kind="POLY")
@obj("Magnifier", "work", "research search")
def _(): di(-.3, .35, .95, "c", .12); ri(-.3, .35, 1.0, .15, "k", .15); li([(.45, -.4), (1.35, -1.3)], "r", .2, .18); li(arc(-.3, .35, .62, 110, 165), "w", .06, .16)
@obj("Pushpin", "work", "important pinned")
def _(): po([(-.07, 0), (.07, 0), (0, -1.1)], "s", .12, 0, .01, -.62, -.62, 45); bo(-.42, -.42, 1.75, .32, "r", .75, 0, 45, .15); po([(-.42, -.7), (.42, -.7), (.3, .6), (-.3, .6)], "r", .6, .05, .06, .14, .14, 45); bo(.68, .68, 1.35, .36, "r", .8, 0, 45, .17); bo(.02, .3, .1, .8, "p", .1, .62, 45, .05)
@obj("Scissors", "work", "craft cut")
def _():
    for s in (-1, 1): bo(s * .3, .55, .32, 2.2, "s", .16, .1 * (s > 0), rot=-s * 18, r=.14); ri(s * .7, -1.0, .45, .14, "o", .15)
    di(0, -.1, .14, "k", .12, .24)
@obj("Paint Palette", "work", "design art colour")
def _():
    po([(1.6 * math.cos(t), 1.25 * math.sin(t) * (1 if t < 4 or t > 5.5 else .75)) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)], "a", .22, r=0); di(.45, -.55, .27, "k", .03, .2)
    for i, c in enumerate("roygbv"): a = R(160 - i * 38); ba(1.05 * math.cos(a), .15 + .72 * math.sin(a), .24, c, .2)
    li([(.6, -1.5), (1.7, .6)], "n", .07, .4)
@obj("Paint Roller", "work", "decorating renovation")
def _(): bo(0, .95, 2.4, .75, "b", .6, r=.3); li([(1.2, .95), (1.55, .95), (1.55, .2), (0, .2), (0, -.4)], "s", .07, .25, kind="POLY"); bo(0, -.95, .42, 1.2, "r", .4, r=.2)
@obj("Handbell", "work", "reminder alert notification")
def _(): po([(-1.3, -.8), (-.85, -.3), (-.75, .6), (-.35, 1.1), (.35, 1.1), (.75, .6), (.85, -.3), (1.3, -.8)], "y", .5, r=.25); ba(0, -1.05, .3, "o", .1); ri(0, 1.3, .2, .08, "o", .2)


# ---- Music, film and games
@obj("Camera", "media", "photos pictures")
def _(): bo(0, -.1, 3, 1.9, "k", .4, r=.25); bo(-.1, .95, 1.1, .45, "k", .36); bo(0, -.35, 3.02, .8, "a", .42, r=.05); di(0, -.1, .8, "s", .25, .36); di(0, -.1, .62, "k", .2, .5); ba(0, -.1, .45, "b", .62); ba(.15, .08, .1, "w", .84); di(1.1, .6, .16, "r", .1, .36)
@obj("Film Reel", "media", "movies video cinema")
def _(): di(0, 0, 1.5, "s", .25); di(0, 0, .22, "k", .1, .22); [di(.85 * math.cos(R(i * 60)), .85 * math.sin(R(i * 60)), .34, "k", .06, .21) for i in range(6)]; ri(0, 0, 1.42, .08, "d", .24)
@obj("Clapperboard", "media", "movies video film")
def _():
    bo(0, -.45, 2.9, 1.9, "k", .3); bo(0, .75, 2.9, .45, "w", .32); 
    for i in range(4): po([(-.2, -.2), (.15, -.2), (.3, .2), (-.05, .2)], "k", .06, .3, .01, -1.1 + i * .75, .75)
    bo(.05, 1.3, 2.9, .42, "w", .32, rot=-9); [po([(-.05, -.2), (.3, -.2), (.15, .2), (-.2, .2)], "k", .06, .3, .01, -1.05 + i * .75, 1.13 + i * .12, -9) for i in range(4)]; po([(-.3, -.38), (.4, 0), (-.3, .38)], "y", .1, .28, z=-.45)
@obj("Microphone", "media", "podcast voice recording")
def _(): bo(0, .55, 1.15, 1.9, "s", .8, r=.55); [bo(0, .2 + i * .3, 1.17, .05, "d", .84, r=.02) for i in range(4)]; li([(-.95, .4)] + arc(0, .2, .95, 180, 360, 12) + [(.95, .4)], "k", .08, .2); li([(0, -.75), (0, -1.35)], "k", .1, .2); bo(0, -1.45, 1.3, .22, "k", .4)
@obj("Headphones", "media", "music audio listening")
def _(): li(arc(0, 0, 1.2, 0, 180), "k", .15, .2); [bo(s * 1.2, -.45, .65, 1.25, "r", .6, r=.28) for s in (-1, 1)]; [bo(s * .88, -.45, .2, .95, "k", .55, r=.09) for s in (-1, 1)]
@obj("Music Notes", "media", "songs audio playlist")
def _(): ba(-.85, -1.0, .45, "v", s=(1.2, .5, .85)); ba(.95, -.7, .45, "v", s=(1.2, .5, .85)); li([(-.42, -.95), (-.42, 1.1)], "v", .1, .15); li([(1.38, -.65), (1.38, 1.4)], "v", .1, .15); po([(-.52, .75), (1.48, 1.05), (1.48, 1.55), (-.52, 1.25)], "v", .3, r=.05)
@obj("Guitar", "media", "music band")
def _(): bo(.75, .85, .28, 2.2, "n", .25, .12, rot=42, r=.05); di(-.75, -.75, .85, "o", .35); di(-.15, -.18, .62, "o", .35); di(-.4, -.4, .27, "k", .05, .34); [li([(-.85 + d, -.85 - d, .42), (1.45 + d, 1.55 - d, .42)], "s", .014) for d in (-.06, 0, .06)]; bo(1.5, 1.6, .42, .6, "k", .25, .12, rot=42); bo(-.85, -.85, .5, .14, "k", .1, .34, rot=-48)
@obj("Snare Drum", "media", "music band rhythm")
def _(): bo(0, -.3, 2.6, 1.4, "r", .6, r=.1); [bo(0, z, 2.75, .2, "s", .66, r=.09) for z in (.4, -1)]; [li([(-1.2 + i * .6, .3), (-.9 + i * .6, -.9)], "w", .04, .62) for i in range(4)]; ba(0, .55, 1.3, "w", s=(1, .35, .25)); [li([(s * .2, .7, .5), (s * 1.3, 1.6, .5)], "a", .08) for s in (-1, 1)]
@obj("Tube TV", "media", "shows series video")
def _(): bo(0, -.1, 3, 2.2, "o", .5, r=.35); bo(-.35, -.1, 1.9, 1.6, "k", .1, .46, r=.35); bo(-.35, -.1, 1.65, 1.35, "c", .1, .52, r=.3); [di(1.05, z, .17, "w", .14, .46) for z in (.45, -.05)]; [li([(0, 1.0), (s * .8, 1.7)], "s", .05, .2) for s in (-1, 1)]; [bo(s, -1.35, .25, .35, "n", .3) for s in (-1, 1)]
@obj("Game Pad", "media", "games play console")
def _(): bo(0, 0, 2.5, 1.45, "v", .4, r=.6); [ba(s * 1.15, -.45, .62, "v", .1, (1, .6, 1.3), s * -18) for s in (-1, 1)]; bo(-.75, .1, .65, .2, "w", .12, .38); bo(-.75, .1, .2, .65, "w", .12, .38); [di(.75 + a, .1 + b, .14, c, .14, .38) for a, b, c in ((.25, 0, "r"), (-.25, 0, "b"), (0, .25, "y"), (0, -.25, "g"))]
@obj("Joystick", "media", "games arcade play")
def _(): bo(0, -1.0, 2.7, 1.0, "k", .6, r=.2); li([(0, -.6), (0, .7)], "s", .13, .35); ba(0, 1.0, .58, "r", .3, (1, .7, 1)); di(-.8, -.95, .24, "y", .15, .56); di(.8, -.95, .24, "b", .15, .56)
@obj("Lucky Dice", "media", "games board play")
def _():
    bo(-.6, .3, 1.7, 1.7, "r", .7, rot=-12, r=.3); bo(.85, -.7, 1.4, 1.4, "w", .85, rot=14, r=.25)
    for a, b in ((-.4, -.4), (.4, .4), (0, 0), (-.4, .4), (.4, -.4)): di(-.6 + a, .3 + b, .14, "w", .04, .68)
    for a, b in ((-.3, -.3), (.3, .3), (0, 0)): di(.85 + a, -.7 + b, .13, "k", .04, .83)
@obj("Transistor Radio", "media", "music news podcast")
def _(): bo(0, -.2, 3, 2, "t", .45, r=.3); di(-.75, -.25, .62, "w", .1, .42); [ri(-.75, -.25, r, .035, "d", .53) for r in (.15, .32, .49)]; bo(.75, .25, 1.05, .5, "y", .08, .43); li([(.55, .05), (.55, .45)], "r", .03, .53); [di(.45 + i * .6, -.6, .2, "w", .16, .42) for i in range(2)]; li([(1.1, .8), (1.6, 1.7)], "s", .05, .15)
@obj("Trumpet", "media", "music jazz brass")
def _(): li([(-1.5, .3), (.7, .3)], "y", .12, .25); po([(0, .14), (.5, .22), (.95, .75), (.95, -.75), (.5, -.22), (0, -.14)], "y", .3, .1, .08, .65, .3); li([(-.9, .3), (-1.1, -.5), (-.7, -.75), (.3, -.75), (.6, -.4), (.4, .3)], "y", .1, .2); [bo(-.45 + i * .3, .5, .18, .7, "s", .3, .1) for i in range(3)]
@obj("Storybook", "media", "reading novel library")
def _(): [po([(0, -1.1), (s * 1.6, -.9), (s * 1.6, 1.1), (0, .9)], "r", .16, r=.08) for s in (-1, 1)]; [po([(0, -.95), (s * 1.42, -.75), (s * 1.42, 1.15), (0, .95)], "w", .14, .14, .05) for s in (-1, 1)]; [li([(s * .3, .5 - i * .35), (s * 1.15, .6 - i * .35)], "d", .035, .3) for s in (-1, 1) for i in range(4)]; bo(.2, -.9, .2, .8, "y", .06, .3)
@obj("Theatre Masks", "media", "drama acting stage")
def _():
    for x, z, c, s, rot in ((-.65, .3, "w", 1, 10), (.75, -.3, "r", -1, -10)):
        po([(-.8, .85), (.8, .85), (.75, -.3), (0, -1.05), (-.75, -.3)], c, .3, .15 * (s < 0), .3, x, z, rot); [ba(x + q * .32, z + .25, .14, "k", .3 + .15 * (s < 0), (1.3, .3, .7)) for q in (-1, 1)]; li([(x - .4, z - .3 + s * .1), (x, z - .4 - s * .15), (x + .4, z - .3 + s * .1)], "k", .07, .32 + .15 * (s < 0))


# ---- Travel
@obj("Paper Plane", "travel", "send flights trips")
def _(): po([(-1.6, .1), (1.6, 1.4), (-.35, -.35)], "w", .1, .1, .03); po([(1.6, 1.4), (-.1, -.3), (.65, -1.4)], "c", .1, .05, .03); po([(-.35, -.35), (1.5, 1.35), (-.3, -1.2)], "s", .08, 0, .02)
@obj("Rocket", "travel", "launch startup space")
def _(): [po([(0, .6), (s * .85, -.7), (s * .85, -1.0), (0, -.7)], "r", .2, r=.08) for s in (-1, 1)]; po([(0, 1.75), (.55, .8), (.55, -.9), (-.55, -.9), (-.55, .8)], "w", .55, r=.3); po([(0, 1.78), (.42, 1.02), (-.42, 1.02)], "r", .6, r=.1); di(0, .25, .32, "s", .1, .52); di(0, .25, .22, "b", .08, .6); po(drop(.6), "o", .3, r=0, z=-1.15, rot=180); po(drop(.35), "y", .4, r=0, z=-1.05, rot=180)
@obj("Sailboat", "travel", "sea holiday sailing")
def _(): po([(-1.5, 0), (1.5, 0), (1.0, -.7), (-1.0, -.7)], "r", .45, r=.12, z=-.6); li([(0, -.6), (0, 1.6)], "n", .07, .2); po([(.12, 1.5), (.12, -.4), (1.3, -.4)], "w", .14, .1); po([(-.12, 1.2), (-.12, -.4), (-1.0, -.4)], "y", .14, .1); li([(x, -1.4 + .1 * math.sin(x * 6)) for x in np.linspace(-1.7, 1.7, 30)], "b", .12, .15)
@obj("Little Car", "travel", "driving road vehicle")
def _(): bo(0, -.35, 3.1, .95, "r", .55, r=.35); bo(-.05, .3, 1.9, 1.0, "r", .5, r=.42); [bo(x, .32, .75, .58, "c", .08, .47, r=.15) for x in (-.5, .4)]; [(di(x, -.85, .45, "k", .6, .1), di(x, -.85, .2, "s", .1, .68)) for x in (-.9, .9)]; ba(1.45, -.3, .16, "y", .3)
@obj("City Bus", "travel", "commute transport")
def _(): bo(0, .1, 3, 2.1, "y", .55, r=.25); [bo(-1.0 + i * .68, .5, .55, .7, "c", .08, .52) for i in range(4)]; bo(0, -.3, 3.02, .14, "k", .57); [(di(x, -.95, .4, "k", .6, .06), di(x, -.95, .17, "s", .08, .64)) for x in (-.9, .9)]; ba(1.35, -.6, .12, "w", .4)
@obj("Bicycle", "travel", "cycling fitness")
def _(): [(ri(x, -.55, .75, .09, "k", .12), di(x, -.55, .1, "s", .14)) for x in (-1, 1)]; li([(-1, -.55), (-.35, .5), (.7, .5), (0, -.55), (-1, -.55)], "t", .08, .15, kind="POLY"); li([(1, -.55), (.6, .95), (1.05, 1.1)], "t", .08, .15, kind="POLY"); li([(0, -.55), (-.45, .75)], "t", .08, .15); bo(-.5, .85, .7, .2, "n", .3); di(0, -.55, .2, "s", .1, .15)
@obj("Hot Air Balloon", "travel", "adventure sky")
def _(): ba(0, .5, 1.2, "r", s=(1, .5, 1)); [ba(0, .5, 1.22, c, 0, (k, .52, 1)) for k, c in ((.68, "y"), (.3, "r"))]; [li([(s * .75, -.4), (s * .28, -1.15)], "n", .03, .15) for s in (-1, 1)]; bo(0, -1.35, .7, .5, "n", .4)
@obj("Camp Tent", "travel", "camping outdoors")
def _(): po([(-1.6, -1.1), (0, 1.4), (1.6, -1.1)], "o", .35, r=.08); po([(-.6, -1.1), (0, .6), (.6, -1.1)], "k", .05, .34, .04); po([(-.6, -1.1), (0, .6), (-.15, -1.1)], "y", .08, .36, .03); li([(-1.8, -1.15), (1.8, -1.15)], "g", .1, .1); li([(0, 1.3), (0, 1.7)], "n", .05, .15)
@obj("Compass", "travel", "explore direction")
def _(): di(0, 0, 1.5, "y", .3); di(0, 0, 1.22, "w", .08, .28); po([(0, .95), (.24, 0), (-.24, 0)], "r", .1, .38, .02, rot=30); po([(0, -.95), (.24, 0), (-.24, 0)], "k", .1, .38, .02, rot=30); di(0, 0, .12, "y", .1, .46); [bo(1.05 * math.cos(R(a)), 1.05 * math.sin(R(a)), .08, .22, "d", .05, .34, rot=90 - a) for a in range(0, 360, 90)]
@obj("Globe", "travel", "world geography languages")
def _(): ba(0, .25, 1.2, "b"); [ba(x, z, r, "g", .42 - .2 * abs(x), (1, .35, k)) for x, z, r, k in ((-.45, .6, .45, .8), (-.2, -.25, .32, 1.3), (.55, .35, .4, .9), (.6, -.3, .25, .7))]; li(arc(0, .25, 1.42, 60, -100), "y", .08, .1); li([(0, -1.2), (0, -1.45)], "y", .1, .15); bo(0, -1.5, 1.2, .2, "n", .5)
@obj("Map Pin", "travel", "places address location")
def _(): po([(0, -1.6)] + arc(0, .5, 1.05, -30, 210, 30), "r", .5, r=.05); di(0, .5, .45, "w", .1, .48); ba(0, -1.6, .5, "d", s=(1.3, .1, .2))
@obj("Passport", "travel", "documents visa id")
def _(): bo(0, 0, 2.2, 3, "b", .3, r=.2); ri(0, .3, .6, .05, "y", .3); li(arc(0, .3, .6, 90, 270, k=1), "y", .03, .3); ba(0, .3, .6, "y", .28, (.4, .04, 1)); li([(-.6, .3), (.6, .3)], "y", .04, .32); [li([(-w, z), (w, z)], "y", .05, .3) for w, z in ((.6, -.75), (.4, -1.0))]
@obj("Palm Island", "travel", "beach holiday summer")
def _(): ba(0, -1.2, 1.5, "y", s=(1, .4, .3)); li([(.1, -1.1), (.0, -.2), (.35, .7)], "n", .13, .25); [po(leaf(.24, 1.3), "g", .14, .25, 0, .35 + .55 * math.cos(R(a)), .8 + .4 * math.sin(R(a)), 90 - a) for a in (-20, 30, 90, 150, 200)]; [ba(.35 + x, .6, .14, "n", .35) for x in (-.12, .15)]; li([(x, -1.5 + .06 * math.sin(x * 7)) for x in np.linspace(-1.7, 1.7, 30)], "b", .12, .3)
@obj("Mountain Peak", "travel", "hiking climbing outdoors")
def _(): po([(-1.7, -1.2), (.55, -1.2), (-.55, .7)], "t", .3, r=.08); po([(-.9, -1.2), (1.7, -1.2), (.4, 1.4)], "d", .45, r=.08); po([(.4, 1.42), (.86, .5), (.62, .3), (.42, .55), (.18, .3), (-.06, .5)], "w", .5, r=.05); di(-1.1, 1.0, .35, "y", .15)
@obj("Anchor", "travel", "sea sailing navy")
def _(): ri(0, 1.25, .28, .11, "b", .15); li([(0, 1.0), (0, -1.2)], "b", .16, .15); li([(-.7, .6), (.7, .6)], "b", .14, .15); li(arc(0, -.1, 1.2, 200, 340), "b", .16, .15); [po([(-.3, 0), (.3, 0), (0, .5)], "b", .3, x=s * 1.18, z=-.6, rot=s * 18) for s in (-1, 1)]
@obj("Lighthouse", "travel", "coast sea guide")
def _(): po([(-.65, -1.4), (.65, -1.4), (.42, .8), (-.42, .8)], "w", .45, r=.05); [bo(0, z, w, .4, "r", .48, r=.04) for z, w in ((-.95, 1.22), (0, 1.02))]; bo(0, 1.0, .75, .45, "y", .4); po([(-.55, 0), (.55, 0), (0, .5)], "r", .45, z=1.2); [po([(0, .1), (s * 1.3, .45), (s * 1.3, -.25), (0, -.1)], "y", .06, r=.02, x=s * .35, z=1.0) for s in (-1, 1)]; ba(0, -1.5, 1.2, "d", s=(1, .4, .2))
@obj("Camper Van", "travel", "road trip holiday")
def _(): bo(0, .1, 3.1, 1.9, "t", .55, r=.4); bo(0, .6, 3.12, .9, "w", .57, r=.35); [bo(x, .55, w, .55, "c", .08, .55) for x, w in ((-1, .6), (-.2, .75), (.8, .8))]; [(di(x, -.85, .42, "k", .6, .08), di(x, -.85, .2, "w", .08, .66)) for x in (-.9, .95)]; bo(-.2, 1.15, 1.9, .15, "n", .4); bo(-.4, 1.35, 1.1, .3, "o", .35)


# ---- Nature and weather
@obj("Smiling Sun", "nature", "summer weather morning")
def _(): [po([(-.22, 0), (.22, 0), (0, .5)], "o", .25, r=.05, x=1.12 * math.cos(R(a)), z=1.12 * math.sin(R(a)), rot=90 - a) for a in range(0, 360, 30)]; ba(0, 0, 1.08, "y"); dots(.12, .38, .1, .5); li([(-.35, -.25), (0, -.48), (.35, -.25)], "n", .05, .55)
@obj("Sleepy Moon", "nature", "night sleep dreams")
def _(): po(arc(0, 0, 1.45, 60, 300, 40) + arc(.65, 0, 1.25, 268, 92, 40), "y", .4, r=0); [po(star(5, r, r * .45), "w", .2, r=.02, x=x, z=z) for x, z, r in ((.8, .6, .3), (1.3, -.3, .2), (.6, -.6, .16))]; li(arc(-.75, .25, .17, 200, 340), "n", .04, .42)
@obj("Storm Cloud", "nature", "weather thunder")
def _(): [ba(x, z, r, "s" if FIN != "toy" else "#aebbd0", .1, (1, .7, 1)) for x, z, r in ((-.95, .4, .65), (0, .75, .85), (.95, .45, .7), (0, .3, .75))]; po([(.2, 0), (-.55, -1.0), (-.05, -.95), (-.3, -1.75), (.6, -.65), (.1, -.7), (.5, 0)], "y", .25, .2, .03)
@obj("Snowflake", "nature", "winter cold christmas")
def _(): [(li([(0, 0), (1.5 * math.cos(R(a)), 1.5 * math.sin(R(a)))], "c", .1, .15), [li([(k * math.cos(R(a)), k * math.sin(R(a))), (k * math.cos(R(a)) + .42 * math.cos(R(a + s * 55)), k * math.sin(R(a)) + .42 * math.sin(R(a + s * 55)))], "c", .08, .15) for k in (.65, 1.05) for s in (-1, 1)]) for a in range(30, 390, 60)]; po(star(6, .35, .3), "w", .3)
@obj("Daisy", "nature", "spring garden flower")
def _(): [ba(.85 * math.cos(R(a)), .85 * math.sin(R(a)), .62, "w", 0, (1, .35, .5), -a) for a in range(0, 360, 36)]; ba(0, 0, .5, "y", .15, (1, .6, 1))
@obj("Tulips", "nature", "spring garden flower")
def _():
    for x, h, c, t in ((-.95, .2, "p", -10), (.95, .1, "y", 10), (0, .7, "r", 0)): li([(x * .4, -1.6), (x, h - .3)], "g", .08, .12); po([(-.5, .5), (-.2, .2), (0, .6), (.2, .2), (.5, .5), (.42, -.3), (0, -.6), (-.42, -.3)], c, .4, r=.12, x=x, z=h + .3, rot=t)
    [po(leaf(.2, 1.4), "g", .12, .1, 0, s * .45, -1.0, s * 25) for s in (-1, 1)]
@obj("Sunflower", "nature", "summer garden flower")
def _(): li([(0, -.2), (0, -1.7)], "g", .1, .1); [po(leaf(.2, .8), "y", .12, .05, 0, .95 * math.cos(R(a)), .4 + .95 * math.sin(R(a)), 90 - a) for a in range(0, 360, 24)]; ba(0, .4, .68, "n", .1, (1, .4, 1)); [ba(.4 * math.sqrt(i / 14) * math.cos(i * 2.4) * 1.3, .4 + .52 * math.sqrt(i / 14) * math.sin(i * 2.4), .06, "k", .36) for i in range(15)]; po(leaf(.26, .9), "g", .1, .05, 0, .5, -1.1, 60)
@obj("Oak Leaf", "nature", "plant autumn garden")
def _():
    po([(0, 1.5)] + [(math.sin(t) * (1.3 if i % 2 == 0 else .75), .15 + 1.25 * math.cos(t)) for i, t in enumerate(np.linspace(.4, 2.75, 9))] + [(0, -.85)] + [(-math.sin(t) * (1.3 if i % 2 == 0 else .75), .15 + 1.25 * math.cos(t)) for i, t in list(enumerate(np.linspace(.4, 2.75, 9)))[::-1]], "g", .2, r=.1); li([(0, 1.2), (0, -1.6)], "l", .06, .22); [li([(0, z), (s * .75, z + .3)], "l", .035, .21) for z in (.6, .1, -.4) for s in (-1, 1)]
@obj("Old Oak", "nature", "forest family tree")
def _(): bo(0, -.95, .5, 1.3, "n", .4); [ba(x, z, r, c, .1, (1, .65, 1)) for x, z, r, c in ((-.8, .2, .75, "g"), (.8, .25, .75, "g"), (0, .8, .9, "g"), (0, .1, .7, "l"))]; [ba(x, z, .13, "r", .6) for x, z in ((-.7, .5), (.6, .1), (.2, 1.1), (-.1, .3))]; ba(0, -1.6, 1.2, "g", s=(1, .3, .15))
@obj("Pine Tree", "nature", "forest christmas winter")
def _(): bo(0, -1.3, .4, .6, "n", .3); [po([(-w, 0), (w, 0), (0, h)], "g", .25 + i * .09, r=.1, z=z) for i, (w, h, z) in enumerate(((1.25, 1.3, -1.05), (1.0, 1.2, -.3), (.72, 1.1, .5)))]
@obj("Toadstool", "nature", "forest autumn mushroom")
def _(): bo(0, -.75, .85, 1.5, "w", .5, r=.35); po(arc(0, 0, 1.45, 0, 180, 24, .95) , "r", .6, r=.1, z=-.15); [di(x, z, r, "w", .08, .57) for x, z, r in ((-.75, .3, .22), (0, .75, .28), (.75, .35, .24), (.1, .15, .15))]; [ba(s * 1.0, -1.45, .3, "g", .1, (1, .4, .8)) for s in (-1, 1)]
@obj("Potted Fern", "nature", "plant home garden")
def _(): po([(-.8, 0), (.8, 0), (.6, -1.1), (-.6, -1.1)], "o", .5, r=.08, z=-.5); bo(0, -.5, 1.8, .3, "o", .58); [po(leaf(.22, 1.5), "g", .14, .15, 0, .75 * math.cos(R(a)), -.2 + .85 * math.sin(R(a)), 90 - a) for a in (25, 55, 90, 125, 155)]
@obj("Acorn", "nature", "autumn forest")
def _(): po([(-.95, .4), (.95, .4), (.8, -.6), (0, -1.5), (-.8, -.6)], "a", .5, r=.35); ba(0, .55, 1.15, "n", .05, (1, .6, .5)); li([(0, 1.0), (.15, 1.55)], "n", .1, .2)
@obj("Scallop Shell", "nature", "beach sea summer")
def _(): po([(0, -1.2)] + [(1.5 * math.cos(R(a)) * (1 if i % 2 else .93), -.3 + 1.5 * math.sin(R(a)) * (1 if i % 2 else .93)) for i, a in enumerate(range(0, 181, 15))], "p", .35, r=.1); [li([(0, -1.05), (1.25 * math.cos(R(a)), -.3 + 1.3 * math.sin(R(a)))], "w", .06, .33) for a in range(20, 170, 28)]; bo(0, -1.25, .9, .35, "p", .4)
@obj("Goldfish", "nature", "pet aquarium sea")
def _(): ba(-.25, 0, 1.1, "o", s=(1.05, .5, .75)); [po(leaf(.3, 1.2), "y", .14, .1, 0, 1.15, s * .4, 90 - s * 40) for s in (-1, 1)]; po([(-.5, 0), (.5, 0), (.1, .55)], "y", .15, .1, x=-.2, z=.72); ba(-.85, .18, .2, "w", .4); ba(-.9, .18, .11, "k", .5); [ba(-1.5 + i * .1, .7 + i * .35, .1, "c", .1) for i in range(3)]; li(arc(-.3, 0, .5, -60, 60), "r", .04, .52)
@obj("Butterfly", "nature", "spring garden")
def _(): [(po(leaf(.62, 1.9), "v", .16, .05, 0, s * .8, .5, s * 50), po(leaf(.45, 1.3), "p", .16, .05, 0, s * .6, -.6, s * 130), di(s * 1.0, .65, .24, "y", .06, .2), di(s * .7, -.7, .16, "w", .06, .2)) for s in (-1, 1)]; ba(0, 0, .85, "k", .15, (.2, .25, 1)); [li([(0, .75), (s * .4, 1.4)], "k", .035, .2) for s in (-1, 1)]
@obj("Paw Print", "nature", "pets dog cat vet")
def _(): po([(0, .45), (.75, -.1), (.95, -.85), (.4, -1.15), (0, -.95), (-.4, -1.15), (-.95, -.85), (-.75, -.1)], "n", .4, r=.35); [ba(x, z, .4, "n", 0, (.75, .5, 1), a) for x, z, a in ((-1.15, .35, -25), (-.42, 1.05, -8), (.42, 1.05, 8), (1.15, .35, 25))]
@obj("Campfire", "nature", "camping warm flame")
def _(): [bo(0, -1.2, 2.5, .38, "n", .35, .1 * i, rot=a, r=.18) for i, a in enumerate((14, -14))]; po(drop(1.35), "r", .25, r=0, z=.25); po(drop(.95), "o", .35, r=0, z=-.05); po(drop(.55), "y", .45, r=0, z=-.35)
@obj("Water Drop", "nature", "rain water hydration")
def _(): po(drop(1.6), "b", .5, r=0); li(arc(0, -.45, .75, 190, 250), "w", .1, .5); ba(.2, -.6, .3, "c", .42, (1, .3, .6))
@obj("Ringed Planet", "nature", "space astronomy")
def _(): ba(0, 0, 1.0, "o"); [ba(0, z, 1.0 * k, "y", .03, (1, .5, .1)) for z, k in ((.35, .93), (-.3, .95))]; li([(1.6 * math.cos(t) - .1 * math.sin(t), .36 * math.sin(t) + .5 * math.cos(t), .1 + .62 * max(0, -math.sin(t)) ** .5) for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)], "v", .1, cyc=True); [po(star(4, .2, .07), "w", .1, r=.01, x=x, z=z) for x, z in ((-1.3, 1.1), (1.3, -1.1), (.9, 1.35))]


# ---- Food and drink
@obj("Red Apple", "food", "fruit healthy school")
def _(): [ba(s * .45, -.15, 1.0, "r", 0, (.85, .55, 1.05)) for s in (-1, 1)]; li([(0, .6), (.12, 1.4)], "n", .08, .25); po(leaf(.26, .9), "g", .12, .25, 0, .55, 1.15, 65)
@obj("Cherries", "food", "fruit summer")
def _(): [(ba(x, z, .68, "r", .05, (1, .6, 1)), ba(x - .22, z + .25, .13, "w", .38), li([(x, z + .5), (x * .6, .6), (.25, 1.45)], "g", .06, .2)) for x, z in ((-.8, -.75), (.75, -.95))]; po(leaf(.34, 1.2), "g", .12, .2, 0, .8, 1.3, 75)
@obj("Pineapple", "food", "fruit tropical summer")
def _(): ba(0, -.45, 1.15, "y", s=(.78, .55, 1)); [li([(s * -.75, -.45 + d - .5), (s * .75, -.45 + d + .5)], "o", .035, .56 - abs(d) * .25) for s in (-1, 1) for d in (-.45, 0, .45)]; [po(leaf(.2, 1.2), "g", .14, .15, 0, .3 * i, 1.05 - abs(i) * .12, i * 22) for i in (-2, -1, 2, 1, 0)]
@obj("Avocado", "food", "healthy green breakfast")
def _(): a = [(math.sin(t) * (1.05 - .3 * math.cos(t)), 1.45 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)]; po(a, "#2f5d2a" if FIN in ("toy", "pop") else "g", .4, r=0); po(a, "l", .12, .36, 0, k=.84); ba(0, -.4, .52, "n", .42, (1, .6, 1))
@obj("Carrot", "food", "vegetable garden healthy")
def _(): po([(-.55, .7), (.55, .7), (.12, -1.6), (-.12, -1.6)], "o", .5, r=.22); [li([(-.4 + i * .15, .3 - i * .5), (.05 + i * .05, .25 - i * .5)], "r", .035, .5) for i in range(3)]; [po(leaf(.18, 1.1), "g", .14, .15, 0, i * .32, 1.15, i * 25) for i in (-1, 1, 0)]
@obj("Fried Egg", "food", "breakfast cooking")
def _(): po([(1.45 * (1 + .13 * math.sin(3 * t + 1)) * math.cos(t), 1.25 * (1 + .12 * math.cos(4 * t)) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 50, endpoint=False)], "w", .2, r=0); ba(.1, .1, .6, "y", .15, (1, .6, 1)); ba(-.1, .32, .12, "w", .48)
@obj("Ice Cream Cone", "food", "dessert summer")
def _(): po([(-.75, 0), (.75, 0), (0, -1.6)], "a", .4, r=.06, z=-.05); [li([(s * .55, -.2), (s * -.15, -1.15)], "n", .03, .4) for s in (-1, 1)]; ba(-.45, .35, .65, "p", .1, (1, .65, 1)); ba(.45, .35, .65, "w", .1, (1, .65, 1)); ba(0, .95, .65, "n", .15, (1, .65, 1)); ba(0, 1.6, .17, "r", .2)
@obj("Cupcake", "food", "dessert party baking")
def _(): po([(-.95, .1), (.95, .1), (.68, -1.3), (-.68, -1.3)], "b", .5, r=.08); [li([(-.7 + i * .35, 0), (-.5 + i * .25, -1.2)], "c", .045, .5) for i in range(5)]; [ba(0, z, r, "p", .1, (1, .6, .5)) for z, r in ((.25, 1.15), (.65, .88), (1.0, .55))]; ba(0, 1.4, .22, "r", .2); [ba(x, z, .06, c, .62 - abs(x) * .2) for x, z, c in ((-.6, .4, "y"), (.5, .3, "b"), (0, .5, "w"), (-.2, .85, "y"), (.3, .8, "g"))]
@obj("Ring Donut", "food", "dessert snack")
def _(): ri(0, 0, .92, .52, "a", .0); ri(0, 0, .92, .46, "p", .14); [bo(.92 * math.cos(R(a)) * (1 + .2 * math.sin(a)), .92 * math.sin(R(a)) * (1 + .2 * math.sin(a)), .07, .24, "wybg"[i % 4], .08, .56, rot=a * 3.7, r=.03) for i, a in enumerate(range(0, 360, 24))]
@obj("Burger", "food", "lunch dinner takeaway")
def _(): po(arc(0, 0, 1.45, 0, 180, 24, .75), "a", .6, r=.12, z=.25); [ba(x, z, .07, "w", .62) for x, z in ((-.7, .7), (0, 1.0), (.65, .75), (-.25, .6), (.3, .6))]; li([(x, .12 + .07 * math.sin(x * 9)) for x in np.linspace(-1.5, 1.5, 40)], "g", .13, .3); bo(0, -.15, 2.9, .22, "y", .62, r=.05); bo(0, -.48, 2.9, .42, "n", .62, r=.2); bo(0, -.98, 2.9, .5, "a", .6, r=.22)
@obj("Popcorn Tub", "food", "movies snack cinema")
def _(): po([(-1.05, .4), (1.05, .4), (.8, -1.6), (-.8, -1.6)], "w", .5, r=.06); [po([(x * 1.0 - .16, .4), (x * 1.0 + .16, .4), (x * .77 + .12, -1.58), (x * .77 - .12, -1.58)], "r", .53, r=.02) for x in (-.8, -.27, .27, .8)]; [ba(x, z, .32, "w" if i % 3 else "y", .15, (1, .7, .9)) for i, (x, z) in enumerate(((-.9, .6), (-.4, .75), (.1, .65), (.6, .75), (.95, .55), (-.6, 1.1), (0, 1.2), (.5, 1.15), (.1, 1.55)))]
@obj("Warm Mug", "food", "coffee tea break")
def _(): bo(-.2, -.4, 1.9, 1.9, "t", .6, r=.25); ri(1.0, -.35, .45, .13, "t", .25); ba(-.2, .5, .85, "n", .3, (1, .3, .12)); [li([(x, .85), (x + .15, 1.1), (x - .1, 1.35), (x + .08, 1.65)], "w", .06, .2) for x in (-.65, -.2, .25)]; po(heart(.35), "w", .08, .58, 0, -.2, -.45)
@obj("Teapot", "food", "tea afternoon")
def _(): ba(0, -.25, 1.15, "b", s=(1, .6, .85)); li([(.9, -.5), (1.35, -.1), (1.6, .5)], "b", .17, .2); li([(-.95, .25), (-1.55, .2), (-1.5, -.6), (-.95, -.75)], "b", .11, .2); ba(0, .6, .62, "w", .1, (1, .6, .35)); ba(0, .9, .16, "y", .2); [ba(.55 * math.cos(R(a)) * .6, -.3 + .33 * math.sin(R(a)), .16, "w", .64, (1, .2, 1)) for a in range(90, 450, 72)]; ba(0, -.3, .13, "y", .68)
@obj("Bubble Tea", "food", "drink cafe")
def _(): po([(-.85, .9), (.85, .9), (.62, -1.55), (-.62, -1.55)], "a", .5, r=.1); bo(0, .95, 1.95, .28, "p", .58); li([(.25, .9), (.55, 1.75)], "r", .11, .25); [ba(x, z, .15, "k", .5) for x, z in ((-.4, -1.25), (0, -1.3), (.38, -1.2), (-.2, -.98), (.22, -.95), (-.45, -.8), (.45, -.75))]
@obj("Layer Cake Slice", "food", "dessert birthday baking")
def _(): [po([(-1.4, z), (1.4, z), (1.4, z + .42), (-1.4, z + .42)], c, d, r=.06) for z, c, d in ((-1.2, "a", .5), (-.78, "r", .52), (-.36, "a", .5), (.06, "w", .56))]; ba(-.7, .75, .32, "r", .2); po(leaf(.1, .35), "g", .08, .35, 0, -.6, 1.1, 40); [ba(x, .55, .2, "w", .2) for x in (0, .5, 1.0)]
@obj("Lemon Slice", "food", "fruit fresh summer")
def _(): di(0, 0, 1.45, "y", .25); di(0, 0, 1.25, "w", .08, .23); [po([(0, .14), (.38, .95), (0, 1.12), (-.38, .95)], "y", .1, .28, .1, rot=a) for a in range(0, 360, 45)]
@obj("Grapes", "food", "fruit vineyard")
def _(): [ba(-.9 + i * .6 + j * .3, .5 - j * .52, .36, "v", .12 * (j % 2) + .1, (1, .8, 1)) for j in range(4) for i in range(4 - j)]; li([(0, .8), (.1, 1.5)], "n", .08, .2); po(star(5, .6, .36), "g", .12, .25, .06, .55, 1.15)
@obj("Pumpkin", "food", "autumn halloween harvest")
def _(): [ba(x, -.2, .95, "o", y, (k, .55, 1)) for x, y, k in ((-.85, 0, .62), (.85, 0, .62), (-.42, .1, .6), (.42, .1, .6), (0, .18, .55))]; li([(0, .6), (-.05, 1.0), (.25, 1.35)], "g", .14, .25); li(arc(.65, .95, .25, 180, -90), "g", .04, .25)
@obj("Noodle Bowl", "food", "dinner ramen")
def _(): po(arc(0, 0, 1.5, 180, 360, 24, .9), "r", .6, r=.08, z=-.1); bo(0, -.1, 3.15, .22, "w", .66); [li([(x + .12 * math.sin(k * 2), .0 + k * .12) for k in range(5)], "y", .07, .3) for x in np.linspace(-1.1, .4, 7)]; ba(.7, .3, .42, "w", .2); ba(.72, .3, .2, "o", .38); [li([(x, .1, .4), (x + 1.0, 1.75, .4)], "n", .06) for x in (-.6, -.35)]; bo(0, -1.45, 1.1, .2, "r", .5)
@obj("Boiled Sweet", "food", "candy treats")
def _(): [po([(0, 0), (s * .85, .6), (s * .7, 0), (s * .85, -.6)], "p", .16, .05, .06, s * .8, 0) for s in (-1, 1)]; ba(0, 0, .95, "r", 0, (1, .6, 1)); [li([(.7 * k * math.cos(R(a + k * 130)), .7 * k * math.sin(R(a + k * 130)), .6 - .2 * k * k) for k in np.linspace(.05, 1, 10)], "w", .07) for a in range(0, 360, 90)]


# ---- Home, family and celebration
@obj("Cosy House", "life", "home family moving")
def _(): bo(0, -.6, 2.3, 1.8, "w", .45, r=.06); po([(-1.6, 0), (1.6, 0), (0, 1.35)], "r", .58, r=.1, z=.2); bo(.75, 1.2, .35, .8, "n", .35); bo(0, -.95, .6, 1.1, "b", .1, .43); ba(.18, -.95, .06, "y", .55); [bo(x, -.45, .5, .5, "y", .08, .43) for x in (-.75, .75)]
@obj("Big Heart", "life", "love family favourites wedding")
def _(): po(heart(1.5), "r", .55, r=0, z=.1); li(arc(-.75, .55, .45, 100, 190), "w", .1, .53)
@obj("Gold Star", "life", "favourites best reward")
def _(): po(star(5, 1.6, .75), "y", .5, r=.14, z=-.08); dots(.1, .32, .1, .5); li([(-.28, -.22), (0, -.4), (.28, -.22)], "n", .05, .52)
@obj("Gift Box", "life", "birthday christmas present")
def _(): bo(0, -.55, 2.5, 1.7, "t", .6, r=.1); bo(0, .45, 2.8, .5, "t", .7, r=.1); bo(0, -.35, .45, 2.1, "y", .74, r=.05); [po(leaf(.36, 1.1), "y", .25, .2, 0, s * .5, 1.05, s * 60) for s in (-1, 1)]; ba(0, .85, .2, "y", .35)
@obj("Party Hat", "life", "birthday celebration")
def _(): po([(-1.05, -1.2), (1.05, -1.2), (0, 1.3)], "v", .5, r=.1); [di(x, z, .17, c, .08, .48) for x, z, c in ((-.45, -.75, "y"), (.4, -.8, "p"), (0, -.25, "l"), (-.15, .4, "o"), (.28, .1, "c"))]; ba(0, 1.35, .3, "y", .2, (1, .8, 1)); li([(x, -1.2 + .07 * math.sin(x * 16)) for x in np.linspace(-1.1, 1.1, 40)], "p", .1, .4)
@obj("Balloon Bunch", "life", "birthday party")
def _(): [(li([(x, z - .6), (0, -1.6)], "d", .025, .1), ba(x, z, .62, c, y, (.88, .7, 1.08)), ba(x - .2, z + .28, .1, "w", y + .4)) for x, z, c, y in ((-.8, .5, "r", .1), (.8, .45, "b", .1), (0, .95, "y", .3))]; po([(-.25, 0), (.25, 0), (0, .3)], "p", .1, r=.03, z=-1.7)
@obj("Crown", "life", "royal best vip")
def _(): po([(-1.4, -.9), (1.4, -.9), (1.55, .9), (.75, .1), (0, 1.25), (-.75, .1), (-1.55, .9)], "y", .4, r=.08); bo(0, -.85, 2.9, .4, "o", .5); [ba(x, z, .18, c, .2) for x, z, c in ((-1.5, 1.0, "r"), (0, 1.35, "b"), (1.5, 1.0, "r"))]; [po([(0, .2), (.2, 0), (0, -.2), (-.2, 0)], c, .1, .48, .02, x, -.85) for x, c in ((-.8, "g"), (0, "r"), (.8, "g"))]
@obj("Trophy", "life", "win awards sport")
def _(): po([(-.95, 1.3), (.95, 1.3), (.75, .1), (0, -.45), (-.75, .1)], "y", .55, r=.2); [ri(s * 1.05, .75, .38, .1, "y", .15) for s in (-1, 1)]; bo(0, -.7, .3, .6, "y", .4); bo(0, -1.2, 1.4, .5, "n", .5); po(star(5, .38, .17), "w", .1, .53, .02, 0, .6)
@obj("Medal", "life", "win awards sport")
def _(): [po([(s * .1, 0), (s * .75, 0), (s * .35, -1.5), (-s * .15, -1.5)], c, .12, .06 * (s > 0), .03, 0, 1.6) for s, c in ((-1, "b"), (1, "r"))]; di(0, -.6, .95, "y", .3, .1); ri(0, -.6, .75, .05, "o", .42); po(star(5, .5, .22), "o", .1, .38, .03, 0, -.62)
@obj("Dumbbell", "life", "gym fitness workout")
def _(): li([(-1.1, 0), (1.1, 0)], "s", .14, .3); [(bo(s * .85, 0, .38, 1.7, "k", .8, r=.12), bo(s * 1.25, 0, .32, 1.2, "r", .65, r=.12)) for s in (-1, 1)]
@obj("Kick Ball", "life", "football soccer sport")
def _(): ba(0, 0, 1.4, "w", 0, (1, .55, 1)); po(star(5, .5, .4), "k", .1, .7, .03); [(po(star(5, .4, .32), "k", .1, .42, .03, 1.05 * math.cos(R(a)), 1.05 * math.sin(R(a))), li([(.42 * math.cos(R(a)), .42 * math.sin(R(a)), .74), (.75 * math.cos(R(a)), .75 * math.sin(R(a)), .6)], "k", .03)) for a in range(90, 450, 72)]
@obj("Hoop Ball", "life", "basketball sport")
def _(): ba(0, 0, 1.4, "o", 0, (1, .55, 1)); li([(x, 0, .77 * math.sqrt(max(0, 1 - (x / 1.4) ** 2)) + .01) for x in np.linspace(-1.35, 1.35, 20)], "k", .045); li([(0, x, .77 * math.sqrt(max(0, 1 - (x / 1.4) ** 2)) + .01) for x in np.linspace(-1.35, 1.35, 20)], "k", .045); [li([(s * (.55 + .35 * (z / 1.2) ** 2 * 1), z, .77 * math.sqrt(max(.02, 1 - ((.55 + .35 * (z / 1.2) ** 2) / 1.4) ** 2 - (z / 1.4) ** 2)) + .01) for z in np.linspace(-1.0, 1.0, 16)], "k", .045) for s in (-1, 1)]
@obj("Umbrella", "life", "rain weather insurance")
def _(): po(arc(0, 0, 1.6, 0, 180, 30) + [(-1.07, .18), (-.53, 0), (0, .18), (.53, 0), (1.07, .18)], "v", .35, r=.04, z=-.05); [li([(0, 1.5), (s * .53, 0)], "p", .035, .34) for s in (-1, 1)]; li([(0, 0), (0, -1.2), (.2, -1.5), (.45, -1.3)], "n", .08, .15); li([(0, 1.5), (0, 1.75)], "n", .06, .15)
@obj("Baby Bottle", "life", "baby family")
def _(): bo(0, -.6, 1.35, 2, "c", .6, r=.3); bo(0, -.95, 1.2, 1.2, "w", .64, r=.25); bo(0, .55, 1.45, .4, "p", .66); ba(0, .95, .42, "a", .15, (1, .7, .8)); ba(0, 1.35, .2, "a", .15); [li([(.3, -.2 - i * .3), (.6, -.2 - i * .3)], "b", .03, .62) for i in range(4)]
@obj("Stethoscope", "life", "health medical doctor")
def _(): li([(-.8, 1.4), (-.85, .3), (0, -.3), (.85, .3), (.8, 1.4)], "b", .1, .15); li([(0, -.2), (0, -1.0), (.6, -1.4), (1.2, -.9)], "b", .1, .15); di(1.2, -.65, .4, "s", .25); di(1.2, -.65, .25, "w", .06, .24); [ba(s * .75, 1.45, .14, "k", .15) for s in (-1, 1)]
@obj("Plaster", "life", "health first aid")
def _(): bo(0, 0, 3.2, 1.15, "e", .22, rot=-35, r=.55); bo(0, 0, 1.0, 1.1, "a", .28, rot=-35, r=.1); [di((i * .26) * .82 + j * .26 * .57, (i * .26) * .57 * 1.0 - j * .26 * .82, .05, "n", .04, .26) for i in (-1, 0, 1) for j in (-1, 0, 1)]
@obj("Happy Tooth", "life", "dentist health")
def _(): po([(-1.15, .9), (-.5, 1.25), (0, 1.0), (.5, 1.25), (1.15, .9), (1.0, -.2), (.7, -1.4), (.3, -1.3), (0, -.5), (-.3, -1.3), (-.7, -1.4), (-1.0, -.2)], "w", .5, r=.25); dots(.35, .4, .1, .5); li([(-.28, .05), (0, -.1), (.28, .05)], "k", .045, .5); [ba(s * .7, .05, .15, "p", .46, (1.2, .2, .8)) for s in (-1, 1)]
@obj("Round Glasses", "life", "reading style vision")
def _(): [(ri(s * .85, 0, .68, .12, "k", .15), di(s * .85, 0, .62, "c", .06)) for s in (-1, 1)]; li(arc(0, 0, .22, 0, 180), "k", .09, .15); [li([(s * 1.5, .15), (s * 1.75, .5)], "k", .1, .15) for s in (-1, 1)]
@obj("T-Shirt", "life", "clothes laundry style")
def _(): po([(-.55, 1.3), (.55, 1.3), (1.6, .7), (1.2, -.05), (.85, .15), (.85, -1.4), (-.85, -1.4), (-.85, .15), (-1.2, -.05), (-1.6, .7)], "y", .3, r=.12); li(arc(0, 1.32, .45, 190, 350), "o", .08, .27); [bo(0, z, 1.68, .16, "b", .33, r=.03) for z in (-.2, -.6)]
@obj("Warm Sock", "life", "clothes winter laundry")
def _(): po([(-.7, 1.5), (.45, 1.5), (.45, -.2), (1.4, -.65), (1.35, -1.3), (.7, -1.5), (-.5, -1.2), (-.7, -.5)], "r", .45, r=.3); bo(-.12, 1.35, 1.3, .5, "w", .55, r=.12); [bo(-.12, z, 1.16, .18, "w", .48, r=.03) for z in (.6, .2)]; ba(1.05, -.98, .45, "w", .1, (1, .85, .9))
@obj("Alarm Clock", "life", "time deadline morning")
def _(): [(ba(s * .8, 1.05, .45, "y", .05, (1, .7, .7), s * 35), li([(s * .7, -.95), (s * 1.05, -1.5)], "k", .11, .15)) for s in (-1, 1)]; di(0, -.05, 1.25, "r", .45); di(0, -.05, 1.0, "w", .08, .43); li([(0, -.05), (0, .6)], "k", .06, .55); li([(0, -.05), (.45, -.25)], "k", .06, .55); di(0, -.05, .1, "r", .1, .5); [ba(.82 * math.cos(R(a)), -.05 + .82 * math.sin(R(a)), .05, "d", .52) for a in range(0, 360, 30)]
@obj("Hourglass", "life", "time waiting deadline")
def _(): po([(-.8, 1.2), (.8, 1.2), (.65, .5), (.12, 0), (.65, -.5), (.8, -1.2), (-.8, -1.2), (-.65, -.5), (-.12, 0), (-.65, .5)], "c", .4, r=.12); po([(-.5, .6), (.5, .6), (0, .08)], "y", .44, r=.05); po([(-.68, -1.1), (.68, -1.1), (0, -.45)], "y", .44, r=.08); [bo(0, z, 2.1, .3, "n", .6, r=.1) for z in (1.35, -1.35)]
@obj("Snow Friend", "life", "winter christmas")
def _(): ba(0, -.8, .95, "w", 0, (1, .6, .9)); ba(0, .45, .68, "w", .05, (1, .7, 1)); bo(0, 1.08, 1.25, .13, "k", .5, .1); bo(0, 1.4, .8, .6, "k", .45, .1); dots(.6, .24, .08, .5); po([(0, .09), (.55, 0), (0, -.09)], "o", .14, .5, .02, 0, .42); bo(0, -.05, 1.1, .24, "r", .6, .05, r=.1); bo(.35, -.4, .26, .7, "r", .2, .5, 8); [ba(0, z, .08, "k", .58) for z in (-.6, -.95)]; [li([(s * .8, -.4), (s * 1.55, .2)], "n", .05, .1) for s in (-1, 1)]


# ---- School, science and tech
@obj("Jigsaw Piece", "learn", "puzzle games solution")
def _(): bo(0, -.15, 2, 2, "b", .4, r=.12); di(0, 1.05, .42, "b", .4); di(1.15, -.15, .42, "b", .4); di(-.85, -.15, .38, "w", .05, .37); di(0, -1.0, .36, "w", .05, .37)
@obj("Toy Blocks", "learn", "kids nursery play")
def _(): [(bo(x, z, 1.25, 1.25, c, .7, r=.12), bo(x, z, .95, .95, "w", .05, .68, r=.08)) for x, z, c in ((-.7, -.8, "r"), (.7, -.8, "b"), (0, .5, "y"))]; po(star(5, .34, .15), "r", .08, .72, .02, -.7, -.8); di(.7, -.8, .28, "b", .08, .72); po(heart(.3), "y", .08, .72, 0, 0, .5)
@obj("Graduation Cap", "learn", "school university study")
def _(): po([(-.95, .15), (.95, .15), (.85, -.75), (0, -1.0), (-.85, -.75)], "k", .4, r=.15); po([(0, 1.1), (1.75, .4), (0, -.3), (-1.75, .4)], "k", .16, .38, .05); di(0, .4, .12, "y", .1, .52); li([(0, .4), (1.1, .2), (1.2, -.6)], "y", .045, .58); bo(1.2, -.8, .2, .45, "y", .15, .5)
@obj("Backpack", "learn", "school travel")
def _(): ri(0, 1.3, .3, .09, "k", .1); bo(0, -.1, 2.2, 2.8, "g", .5, r=.7); bo(0, -.75, 1.6, 1.1, "l", .7, r=.25); li([(-.65, -.45), (.65, -.45)], "k", .04, .72); bo(.5, -.55, .1, .25, "y", .08, .72); li([(-.8, .35), (0, .6), (.8, .35)], "k", .04, .5); [bo(s * .6, .3, .2, .5, "n", .1, .48) for s in (-1, 1)]
@obj("Lab Flask", "learn", "science chemistry")
def _(): po([(-.38, 1.4), (.38, 1.4), (.38, .4), (1.3, -1.3), (-1.3, -1.3), (-.38, .4)], "c", .35, r=.15); po([(-.75, -.35), (.75, -.35), (1.2, -1.22), (-1.2, -1.22)], "g", .4, r=.12); bo(0, 1.45, 1.0, .22, "w", .42); [ba(x, z, r, "l", .4) for x, z, r in ((-.3, -.7, .16), (.35, -.9, .12), (.1, -.1, .1), (0, .4, .08))]
@obj("Atom", "learn", "science physics")
def _(): [li([(1.5 * math.cos(t) * math.cos(R(a)) - .52 * math.sin(t) * math.sin(R(a)), 1.5 * math.cos(t) * math.sin(R(a)) + .52 * math.sin(t) * math.cos(R(a)), .15 + .05 * i) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)], c, .065, cyc=True) for i, (a, c) in enumerate(((0, "b"), (60, "t"), (120, "v")))]; ba(0, 0, .36, "r", .2, (1, .8, 1)); [ba(1.5 * math.cos(R(a)), 1.5 * math.sin(R(a)), .16, "y", .2) for a in (0, 60, 120)]
@obj("DNA Helix", "learn", "science biology")
def _(): Z = np.linspace(-1.6, 1.6, 40); [li([(s * .7 * math.sin(z * 2.4), z, .35 + s * .22 * math.cos(z * 2.4)) for z in Z], c, .13) for s, c in ((1, "b"), (-1, "r"))]; [li([(.7 * math.sin(z * 2.4), z, .3), (-.7 * math.sin(z * 2.4), z, .3)], "y", .06) for z in np.linspace(-1.45, 1.45, 11) if abs(math.sin(z * 2.4)) > .25]
@obj("Horseshoe Magnet", "learn", "science physics attract")
def _(): po(arc(0, .1, 1.35, 0, 180, 24) + [(-1.35, -.7), (-.6, -.7), (-.6, .1)] + arc(0, .1, .6, 180, 0, 20)[1:] + [(.6, -.7), (1.35, -.7)], "r", .5, r=0); [bo(s * .975, -.95, .76, .6, "s", .52, r=.05) for s in (-1, 1)]; [li([(s * .975 + d, -1.4), (s * .975 + d * 1.5, -1.7)], "y", .05) for s in (-1, 1) for d in (-.3, 0, .3)]
@obj("Telescope", "learn", "space astronomy stars")
def _(): bo(.1, .5, .8, 2.3, "b", .55, .1, rot=60, r=.1); bo(1.05, 1.05, 1.05, .35, "y", .62, .1, rot=60); bo(-1.05, -.15, .55, .6, "k", .45, .1, rot=60); [li([(0, .2), (x, -1.6)], "n", .09, .15) for x in (-.9, 0, .9)]; [po(star(4, .24, .08), "y", .1, r=.01, x=x, z=z) for x, z in ((-1.2, 1.2), (-.5, 1.5))]
@obj("Tin Robot", "learn", "ai robots automation")
def _(): li([(0, 1.2), (0, 1.55)], "s", .06, .2); ba(0, 1.65, .16, "r", .2); bo(0, .65, 1.9, 1.15, "s", .55, r=.22); [(di(s * .42, .7, .25, "k", .08, .53), di(s * .42, .7, .14, "l", .08, .59)) for s in (-1, 1)]; bo(0, .28, .8, .13, "r", .06, .54, r=.05); bo(0, -.8, 1.6, 1.4, "t", .55, r=.2); di(-.35, -.6, .18, "y", .1, .53); di(.15, -.6, .18, "r", .1, .53); bo(0, -1.1, 1.0, .25, "w", .06, .54); [bo(s * 1.1, -.7, .35, 1.1, "s", .4, r=.17) for s in (-1, 1)]
@obj("Desktop Screen", "learn", "computer code work")
def _(): bo(0, .3, 3.1, 2.1, "k", .3, r=.18); bo(0, .35, 2.8, 1.75, "b", .06, .28, r=.08); [li([(-1.15 + a, .9 - i * .33), (-1.15 + a + w, .9 - i * .33)], c, .055, .36) for i, (a, w, c) in enumerate(((0, .9, "y"), (.3, 1.2, "w"), (.3, .7, "l"), (.6, 1.1, "p"), (0, .5, "y")))]; bo(0, -.95, .4, .5, "s", .2); bo(0, -1.3, 1.5, .2, "s", .5)
@obj("Pocket Phone", "learn", "mobile apps")
def _(): bo(0, 0, 1.75, 3.2, "k", .3, r=.3); bo(0, 0, 1.55, 2.95, "w", .05, .28, r=.22); [bo(-.45 + i * .45, .95 - j * .5, .34, .34, "roygtbvpl"[(i + j * 3) % 9], .08, .31, r=.1) for i in range(3) for j in range(4)]; bo(0, -1.15, 1.2, .38, "s", .06, .31, r=.15)
@obj("Server Rack", "learn", "backup hosting database")
def _(): bo(0, 0, 2.5, 3.2, "k", .45, r=.15); [(bo(0, .98 - i * .65, 2.2, .52, "d", .12, .42, r=.06), [ba(.6 + j * .22, .98 - i * .65, .065, "lyg"[(i + j) % 3], .54) for j in range(3)], [li([(-.9, .98 - i * .65 + d), (.2, .98 - i * .65 + d)], "k", .025, .54) for d in (-.1, .02, .14)]) for i in range(4)]
@obj("Code Brackets", "learn", "programming developer")
def _(): [li([(s * .65, 1.05), (s * 1.6, 0), (s * .65, -1.05)], "b", .19, .25, kind="POLY") for s in (-1, 1)]; li([(.35, 1.25), (-.35, -1.25)], "o", .16, .25)
@obj("Friendly Bug", "learn", "testing fixes issues")
def _(): [li([(s * .5, z), (s * 1.3, z + a), (s * 1.55, z + a - .3)], "k", .07, .15) for s in (-1, 1) for z, a in ((.3, .4), (-.2, .05), (-.7, -.2))]; ba(0, -.25, 1.05, "g", .1, (.85, .6, 1.1)); li([(0, .6), (0, -1.35)], "k", .04, .68); ba(0, .95, .6, "k", .1, (1, .7, .75)); [ba(s * .25, 1.05, .16, "w", .45) for s in (-1, 1)]; [ba(s * .25, 1.05, .08, "k", .54) for s in (-1, 1)]; [di(s * .45, z, .17, "l", .06, .58) for s in (-1, 1) for z in (.1, -.6)]
@obj("Speech Bubble", "learn", "chat messages feedback")
def _(): bo(.35, -.35, 2.3, 1.6, "y", .3, r=.5); po([(0, 0), (.7, 0), (.65, -.6)], "y", .28, r=.05, x=.5, z=-1.0); bo(-.35, .55, 2.5, 1.65, "b", .35, .15, r=.5); po([(0, 0), (.7, 0), (.05, -.6)], "b", .33, .15, .05, -1.2, -.15); [ba(-.95 + i * .6, .55, .17, "w", .5) for i in range(3)]
@obj("Globe Lamp", "learn", "study desk reading")
def _(): bo(-.1, -1.45, 1.6, .25, "k", .5); li([(-.1, -1.4), (-.75, -.2), (.2, .8)], "s", .09, .25, kind="POLY"); ba(-.75, -.2, .15, "k", .25); po([(-.35, .35), (.35, .35), (.85, -.6), (-.85, -.6)], "r", .5, r=.15, x=.55, z=.85, rot=-25); ba(.35, .25, .35, "y", .3)
@obj("Terrarium", "learn", "plant science nature")
def _(): bo(0, -.1, 2.3, 2.6, "c", .15, r=.8); ba(0, -1.05, 1.05, "n", .1, (1, .5, .35)); [ba(x, -.75, r, "g", .3, (1, .7, .8)) for x, r in ((-.6, .35), (.55, .4), (0, .3))]; li([(0, -.7), (.05, .4)], "g", .06, .3); [po(leaf(.18, .7), "l", .1, .28, 0, s * .32, z, s * 55) for s, z in ((-1, .1), (1, .35), (-1, .6))]; bo(0, 1.35, 1.2, .35, "a", .4); ri(0, -.1, 0.01, .01, "c")


# ---------------------------------------------------------------- finishes for objects
def slug(s): return "-".join("".join(ch if ch.isalnum() else " " for ch in s.lower()).split())


COLS = ["#ff6a55", "#3f7cff", "#ffc53d", "#21b08a", "#9a72ff", "#ff8fb8", "#17323f", "#f3ead8", "#ff9a3d", "#66c7f2", "#b7dd3f", "#7b2f55"]


def backdrop(kind, a, b, c):
    def f(x, z):
        t, r = np.arctan2(z - 2.12, x), np.hypot(x, z - 2.12)
        if kind == 0: return [a, (np.clip(np.sin(t * 12) * r * 40, 0, 1), b)]
        if kind == 1: return [a] + [(aa(R2 - r) if 0 else aa(r - R2), k) for R2, k in ((3.9, b), (3.0, a), (2.2, b))]
        if kind == 2: return [a, (band(x + z, 1.1, .5), b)]
        if kind == 3:
            xx, zz = (x + (np.floor(z / .6) % 2) * .35) % .7 - .35, z % .6 - .3; return [a, (aa(np.hypot(xx, zz) - .13), b)]
        if kind == 4: return [a, (((np.floor(x / .87) + np.floor(z / .87)) % 2 == 0) * 1., b)]
        if kind == 5: return [a, (aa(1.6 + .25 * np.sin(x * 2.4) - z) * -1 + 1, b)]
        if kind == 6: return [a, (aa(np.minimum(np.abs((x % .8) - .4), np.abs((z % .8) - .4)) - .025), b)]
        return [a, (aa(z - 1.35), b), (aa(np.abs(z - 1.35) - .06), c)]
    return f


FINISH = {"toy": ("{}", ""), "pop": ("Pop {}", "pattern bright"), "gold": ("Golden {}", "gold luxury"), "carved": ("Carved {}", "tonal minimal"), "neon": ("Neon {}", "glow dark night")}


def make_object(name, col, fn, fin, i):
    def go():
        global FIN, CACHE, TINT, CX, CZ, CK
        FIN, CACHE, CX, CZ, CK = fin, {}, 0, 2.14, 1.17
        a, b, c = COLS[i % 12], COLS[(i + 5) % 12], COLS[(i + 8) % 12]
        if fin == "toy": h = ["#ffe3d3", "#d6e6ff", "#fff0c2", "#d3f1e2", "#e6dcff", "#ffdbe7", "#e9f5c0", "#d2f0f7"][i % 8]; folder(mat(h, .55, coat=.1), mat(shade(h, .86), .55), paper="#ffffff")
        elif fin == "pop": pa, pb = [("#ffd23f", "#ffb61e"), ("#ff7a5c", "#ff5f40"), ("#4a86ff", "#2f6bf0"), ("#ffb3cd", "#ff97bb"), ("#46c9a5", "#27b28b"), ("#a788ff", "#8e6bfa"), ("#fff3dc", "#ffdfae"), ("#24324f", "#304269")][(i * 3 + 1) % 8]; folder(mat(img=art(backdrop((i * 5 + 2) % 8, pa, pb, "#ffffff")), rough=.4, coat=.4), mat(shade(pb, .85), .4, coat=.4))
        elif fin == "gold": h = ["#0f3b30", "#1a2450", "#4a1024", "#19191c", "#0d3c4a", "#3b1d52"][i % 6]; folder(mat(h, .22, coat=.9), mat(shade(h, .8), .25, coat=.8), paper="#f4e6c4"); tube([(x, -T - .01, z) for x, z in inner(.22)], .03, mat("#f7c04f", .2, 1), True, kind="POLY")
        elif fin == "carved": TINT = ["#e9dfcd", "#c7d6c4", "#e7b9a5", "#b9c8dd", "#d8c3e0", "#e8cf94", "#9fb8b0", "#d6d6d3"][i % 8]; folder(mat(TINT, .62, coat=.1), mat(shade(TINT, .88), .62), paper="#fbf8f1")
        else: folder(mat("#12131c", .28, coat=.7), mat("#0c0d14", .35, coat=.5), paper=mat("#2a2d45", .6)); 
        fn()
    return go


for i, (name, (col, tags, fn)) in enumerate(OBJ.items()):
    for fin, (fmt, extra) in FINISH.items():
        k = slug(fmt.format(name)); D[k] = make_object(name, col, fn, fin, i); META[k] = (fmt.format(name), col, tags + " " + extra, slug(name), fin)


# ---------------------------------------------------------------- pals
def pal(name, coats, build, tags=""):
    for j, (label, c) in enumerate(coats):
        def go(c=c):
            global FIN, CACHE, CX, CZ, CK
            FIN, CACHE, CX, CZ, CK = "toy", {}, 0, 0, 1
            f, b = folder(mat(c[0], .7, sheen=.4, coat=.1), mat(shade(c[0], .82), .7, sheen=.3), paper=None, bevel=.17); build(c)
        n = f"{label} {name}".strip(); k = slug(n); D[k] = go; META[k] = (n, "pal", tags + " animal cute", slug(name), "")


def ears(kind, c, inner_="#ffc9c2", x=2.9):
    for s in (-1, 1):
        if kind == "round": di(s * x, 4.75, .72, c, .34, -.3); di(s * x, 4.75, .42, inner_, .1, .02)
        if kind == "point": po([(-.8, 0), (.8, 0), (s * .3, 1.3)], c, .34, -.3, .18, s * x, 4.5); po([(-.42, 0), (.42, 0), (s * .16, .72)], inner_, .1, .02, .1, s * x, 4.6)
        if kind == "long": bo(s * x * .8, 5.1, .95, 1.7, c, .34, -.3, s * 14, .46); bo(s * x * .8, 5.1, .48, 1.2, inner_, .1, .02, s * 14, .23)
        if kind == "flop": bo(s * 3.7, 3.4, 1.1, 2.2, c, .3, .05, s * -12, .5)
def cheek(z=1.7, x=2.0, c="#ff9d9d"): [ba(s * x, z, .34, c, 0, (1.2, .12, .75)) for s in (-1, 1)]
def mouth(z=1.6, w=.3, c="k", y=.02): li([(-w, z + .18), (0, z), (w, z + .18)], c, .05, y)
def wsm(z, c="k", y=.02): [li([(0, z + .15), (s * .15, z), (s * .4, z + .02), (s * .48, z + .2)], c, .045, y) for s in (-1, 1)]


def p_bear(c): ears("round", c[0], c[1]); ba(0, 1.75, .95, c[1], .02, (1.15, .4, .8)); ba(0, 2.15, .27, "k", .35, (1.3, .6, .8)); wsm(1.55, "k", .42); dots(2.75, 1.25, .2, .05); cheek(1.95, 2.2)
def p_panda(c): ears("round", c[1], c[1]); [ba(s * 1.25, 2.6, .62, c[1], 0, (.85, .15, 1.1), s * 25) for s in (-1, 1)]; dots(2.65, 1.2, .2, .12, "w"); [ba(s * 1.2, 2.65, .11, "k", .22) for s in (-1, 1)]; ba(0, 2.05, .2, c[1], .05, (1.3, .6, .8)); wsm(1.6); cheek(1.8, 2.2)
def p_fox(c): ears("point", c[0], c[1]); [po([(0, 0), (s * 4.1, 0), (s * 4.1, 1.7), (s * 1.8, 1.9), (s * .5, 1.0)], c[1], .08, 0, .3, 0, .2) for s in (-1, 1)]; ba(0, 1.5, .27, "k", .12, (1.2, .7, .85)); dots(2.55, 1.35, .19, .06); mouth(.95, .3, "k", .1)
def p_pig(c): ears("point", c[0], c[1]); di(0, 1.9, .8, c[1], .28); [ba(s * .28, 1.9, .14, c[2], .27, (.8, .3, 1.2)) for s in (-1, 1)]; dots(2.9, 1.35, .18, .04); mouth(.75, .35); cheek(1.7, 2.1)
def p_bunny(c): ears("long", c[0], c[1]); ba(0, 2.05, .2, c[1], .05, (1.2, .6, .8)); dots(2.55, 1.2, .2, .04); wsm(1.55); [bo(s * .13, 1.35, .22, .34, "w", .1, .02, r=.05) for s in (-1, 1)]; cheek(1.75, 2.1)
def p_dog(c): ears("flop", c[1]); ba(-1.25, 2.7, .75, c[1], 0, (1, .08, 1)); ba(0, 1.65, .85, "w", .02, (1.2, .35, .75)); ba(0, 2.05, .28, "k", .3, (1.3, .6, .8)); dots(2.75, 1.2, .2, .07); wsm(1.45, "k", .34); bo(0, 1.05, .42, .5, "p", .12, .2, r=.2)
def p_penguin(c): po([(-2.6, 0.1), (2.6, 0.1), (2.7, 2.3), (1.4, 3.5), (0, 2.9), (-1.4, 3.5), (-2.7, 2.3)], c[1], .1, 0, .7); dots(2.5, 1.1, .2, .1); po([(-.4, .15), (.4, .15), (0, -.42)], "o", .3, .06, .08, 0, 2.05); cheek(1.75, 1.75); [bo(s * 4.2, 2.0, .55, 2.4, c[0], .3, 0, s * -8, .25) for s in (-1, 1)]
def p_octopus(c): ba(0, 3.4, 0.01, c[0]); dots(2.8, .9, .26, .05); mouth(2.05, .32); cheek(2.2, 1.7); [(li([(x, 1.2, .05), (x + .1, .7, .25), (x - .15, .2, .3), (x + .25, -.12, .4)], c[0], .3), ba(x + .25, -.12, .3, c[0], .4, (1, 1, 1)), [ba(x + dx, z, .1, c[1], .52) for dx, z in ((.05, .75), (-.05, .35))]) for x in np.linspace(-3.6, 3.6, 7)]
def p_dino(c): [po([(-.55, 0), (.55, 0), (0, .85)], c[1], .3, -.35, .1, x, z) for x, z in ((-3.2, 4.7), (-2.1, 4.75), (2.1, 4.75), (3.2, 4.7))]; dots(2.8, 1.3, .22, .05); [ba(s * .3, 2.1, .08, "k", .02) for s in (-1, 1)]; li([(-2.0, 1.55), (-.8, 1.15), (.8, 1.15), (2.0, 1.55)], "k", .06, .03); [po([(-.16, 0), (.16, 0), (0, -.32)], "w", .08, .05, .03, x, 1.2) for x in (-.8, .8)]; [di(x, z, r, c[1], .05) for x, z, r in ((-3.3, 3.4, .35), (3.4, 1.0, .4), (-3.5, .9, .25), (3.2, 3.5, .22))]
def p_robot(c): [(bo(s * 1.4, 2.7, 1.3, 1.0, "k", .12, 0, r=.2), bo(s * 1.4, 2.7, .55, .55, c[1], .1, .1, r=.12)) for s in (-1, 1)]; bo(0, 1.2, 2.6, .7, "s", .12, 0, r=.15); [bo(-.95 + i * .47, 1.2, .1, .55, "k", .05, .1, r=.03) for i in range(5)]; [cyl(.35, .4, (s * 4.45, 0, 2.2), paint("s"), rot=(0, 90, 0)) for s in (-1, 1)]; li([(0, 4.3, -.2), (0, 5.6, -.2)], "s", .08); ba(0, 5.7, .25, c[1], -.2, (1, 1, 1)); [ba(x, z, .13, "s", 0) for x in (-3.8, 3.8) for z in (.6, 4.0)]
def p_ghost(c): dots(2.75, .95, .28, .04); ba(0, 1.85, .32, "k", 0, (.9, .3, 1.2)); cheek(2.1, 1.7, c[1]); [ba(x, .12, .62, c[0], -.15, (1, .55, .8)) for x in np.linspace(-3.6, 3.6, 7)]
def p_shark(c): po([(-.9, 0), (.9, 0), (.55, 1.5)], c[0], .3, -.4, .2, 0, 4.2); po([(-4.1, .1), (4.1, .1), (4.1, 1.3), (0, 1.75), (-4.1, 1.3)], "w", .06, 0, .3); po([(-1.9, 1.75), (1.9, 1.75), (1.3, .7), (-1.3, .7)], "#7a1f33", .06, .05, .3); [po([(-.2, 0), (.2, 0), (0, -.4)], "w", .1, .1, .03, x, 1.78) for x in np.linspace(-1.4, 1.4, 7)]; dots(2.9, 1.9, .2, .04); [li([(s * 3.5, 2.6 - i * .02), (s * 3.45, 1.9)], shade(c[0], .7), .05) if i == 0 else li([(s * (3.5 - .3 * i), 2.6), (s * (3.45 - .3 * i), 1.9)], shade(c[0], .7), .05) for s in (-1, 1) for i in range(3)]
def p_hedgehog(c): random.seed(3); [po([(-.24, 0), (.24, 0), (0, .85)], c[1] if (i + j) % 2 else shade(c[1], .8), .16, .03 * (4 - j), .05, x + (j % 2) * .22, z, x * 7) for j, z in enumerate((4.0, 3.55, 3.1)) for i, x in enumerate(np.linspace(-3.7, 3.6, 17)) if not (abs(x) < 1.6 and z > 3.7)]; dots(2.35, 1.1, .2, .05); ba(0, 1.8, .3, "k", .15); mouth(1.2, .35); cheek(1.6, 2.0)
def p_axolotl(c): [(li([(s * 3.9, 2.6 + d), (s * (4.7 - abs(d) * .3), 2.6 + d * 2.4)], c[1], .16, 0), [ba(s * (4.0 + t * .6), 2.6 + d * (1 + 1.3 * t) + .22, .15, c[1], 0) for t in (.2, .6, 1)]) for s in (-1, 1) for d in (-.55, 0, .55)]; dots(2.6, 1.9, .17, .03); li([(-1.0, 1.95), (0, 1.65), (1.0, 1.95)], "k", .05, .02); cheek(1.95, 2.5, c[1]); [ba(x, z, .07, c[1], 0) for x, z in ((-.5, 3.3), (.6, 3.5), (0, 3.0))]
def p_chick(c): [ba(x, z, r, c[0], -.2, (.7, .7, 1.2), a) for x, z, r, a in ((-2.6, 4.9, .4, -20), (-2.3, 5.1, .45, 0), (-2.0, 4.9, .4, 20))]; po([(-.5, 0), (0, .35), (.5, 0), (0, -.35)], "o", .35, .05, .08, 0, 1.95); dots(2.6, 1.15, .22, .04); cheek(1.8, 1.9); [po(leaf(.42, 1.5), shade(c[0], .85), .16, .02, 0, s * 3.5, 1.7, s * 15) for s in (-1, 1)]
def p_tiger(c): ears("round", c[0], c[1]); [po([(0, .18), (s * -1.2, .05), (0, -.18)], "k", .06, 0, .04, s * 4.05, z) for s in (-1, 1) for z in (3.4, 2.6, 1.8, 1.0)]; [bo(x, 3.75 - abs(x) * .2, .22, .75, "k", .06, 0, r=.1) for x in (-.55, 0, .55)]; ba(0, 1.6, .85, "w", .02, (1.25, .35, .75)); ba(0, 2.0, .26, "p", .3, (1.3, .6, .8)); wsm(1.4, "k", .34); dots(2.7, 1.25, .2, .04)
def p_koala(c): [(ba(s * 3.4, 4.2, 1.05, c[0], 0, (1, .4, 1)), ba(s * 3.4, 4.15, .6, c[1], .32, (1, .3, 1))) for s in (-1, 1)]; ba(0, 2.1, .62, "k", .05, (.8, .5, 1.25)); dots(2.6, 1.35, .2, .04); mouth(1.05, .3); cheek(1.7, 2.1)
def p_cow(c): ears("flop", c[1], x=3); [po([(-.25, 0), (.25, 0), (-s * .12, .7)], "a", .25, -.3, .1, s * 2.0, 4.65) for s in (-1, 1)]; [ba(x, z, r, c[1], 0, (1.2, .06, .9)) for x, z, r in ((-1.6, 3.0, .85), (2.6, 1.0, .6))]; ba(0, 1.45, 1.05, "p", .02, (1.3, .35, .7)); [ba(s * .4, 1.55, .13, "#b0506e", .36, (.8, .4, 1.2)) for s in (-1, 1)]; [ba(s * 1.35, 2.8, .3, "w", 0, (1, .2, 1)) for s in (-1, 1)]; dots(2.8, 1.35, .19, .08); mouth(.98, .4, "#b0506e", .33)
def p_unicorn(c): ears("point", c[0], "p"); cyl(.34, 1.7, (0, .0, 5.0), paint("y"), rot=(0, 0, 0), r2=.04); [ba(x, z, r, k, -.1, (1, .7, 1)) for x, z, r, k in ((-1.5, 4.7, .5, "p"), (-.9, 4.55, .45, "v"), (1.0, 4.55, .45, "c"), (1.6, 4.7, .5, "l"))]; [(li(arc(s * 1.3, 2.75, .32, 200, 340), "k", .06, .03)) for s in (-1, 1)]; ba(0, 1.6, .7, shade(c[0], .93), .02, (1.2, .2, .7)); [ba(s * .22, 1.72, .05, "k", .14) for s in (-1, 1)]; mouth(1.32, .28, "k", .15); cheek(1.95, 2.1)
def p_snail(c): di(1.9, 2.6, 1.55, c[1], .5); li([(1.9 + r * math.cos(t), 2.6 + r * math.sin(t)) for t, r in zip(np.linspace(0, 14, 60), np.linspace(1.3, .08, 60))], "w", .09, .5); [(li([(-2.4 + s * .45, 4.4, -.1), (-2.4 + s * .7, 5.4, -.1)], c[0], .12), ba(-2.4 + s * .7, 5.5, .26, "w", -.1, (1, 1, 1)), ba(-2.4 + s * .68, 5.5, .13, "k", .1, (1, 1, 1))) for s in (-1, 1)]; li([(-2.9, 2.3), (-2.4, 2.0), (-1.9, 2.3)], "k", .06, .02); [ba(-2.4 + s * 1.0, 2.4, .25, "p", 0, (1.2, .12, .8)) for s in (-1, 1)]
def p_turtle(c): [plate([(.62 * math.cos(R(a)), .62 * math.sin(R(a))) for a in range(0, 360, 60)], .16, paint(c[1] if (i + j) % 2 else shade(c[1], 1.15)), ((i - 3) * 1.0, -T - .06, .75 + j * 1.14 + (i % 2) * .57), .06) for i in range(7) for j in range(3) if not (abs(i - 3) < 2 and j > 0)]; ba(0, 3.0, 1.2, c[0], .1, (1.05, .5, .95)); dots(3.1, .5, .16, .62); mouth(2.55, .25, "k", .66)


pal("Bear", (("Honey", ("#b9763f", "#f2d9b0")), ("Polar", ("#f4f4f1", "#dfe7ee")), ("Cocoa", ("#6d4329", "#d9b48c")), ("Berry", ("#e58aa8", "#ffe1ea"))), p_bear, "brown")
pal("Panda", (("", ("#fbfaf5", "#232326")), ("Red", ("#d9622f", "#fff0dc")), ("Midnight", ("#c8d5f7", "#27336b"))), p_panda)
pal("Fox", (("Autumn", ("#ef7a2d", "#fff5e6")), ("Arctic", ("#e8eef4", "#ffffff")), ("Plum", ("#7a4a8c", "#f3e3f7")), ("Silver", ("#6b7480", "#e9edf1"))), p_fox, "forest")
pal("Piglet", (("Pink", ("#ffb0c0", "#ff8da6", "#a83f5c")), ("Truffle", ("#8d6a5a", "#b98d79", "#4a3028")), ("Peach", ("#ffc59b", "#ffa56b", "#a0552b"))), p_pig, "farm")
pal("Bunny", (("Cream", ("#fff4e2", "#ffb9c6")), ("Lilac", ("#cdb8f5", "#f3e9ff")), ("Mocha", ("#a87b5c", "#e8cdb4")), ("Mint", ("#b4e6cf", "#effff7"))), p_bunny, "easter spring")
pal("Puppy", (("Biscuit", ("#e9c490", "#a8693a")), ("Snowy", ("#f7f5f0", "#3a3b40")), ("Ginger", ("#e58c45", "#fbe7cf")), ("Blueberry", ("#7f9de8", "#3a55a8"))), p_dog, "pet dog")
pal("Penguin", (("Harbour", ("#22335c", "#fbfbf8")), ("Rosy", ("#e0718f", "#fff2f5")), ("Emerald", ("#157a63", "#f2fff9"))), p_penguin, "winter")
pal("Octopus", (("Coral", ("#ff7a66", "#ffd0c4")), ("Violet", ("#8a63f0", "#d9ccff")), ("Teal", ("#17a39b", "#b9f1ea")), ("Sunny", ("#ffc233", "#fff0bd"))), p_octopus, "sea")
pal("Dino", (("Fern", ("#5cba55", "#ffb52e")), ("Lava", ("#e6503a", "#ffd23f")), ("Sky", ("#59b3f2", "#ff8a5c")), ("Grape", ("#8b5fd6", "#b9ea3c"))), p_dino, "dinosaur kids")
pal("Bolt Bot", (("Mint", ("#7fd6b8", "#b9ea3c")), ("Copper", ("#d98a5a", "#ffd23f")), ("Cobalt", ("#3f6df0", "#8fe3ff"))), p_robot, "robot ai")
pal("Ghost", (("Shy", ("#f6f4fb", "#ffc2cf")), ("Pumpkin", ("#ff9540", "#ffd2a8")), ("Mint", ("#b6f0d8", "#ffb9c6")), ("Midnight", ("#59629c", "#ff9dbb"))), p_ghost, "halloween spooky")
pal("Shark", (("Reef", ("#4f7f9f", "#fff")), ("Bubblegum", ("#ff8fb8", "#fff")), ("Tiger", ("#7d8a5a", "#fff"))), p_shark, "sea ocean")
pal("Hedgehog", (("Bramble", ("#f0cfa4", "#7a4c30")), ("Heather", ("#f3d9e4", "#7a5aa8")), ("Moss", ("#e8e6bf", "#4f7a3a"))), p_hedgehog, "forest garden")
pal("Axolotl", (("Blossom", ("#ffc4d4", "#f0608f")), ("Golden", ("#ffe08a", "#f0932b")), ("Lagoon", ("#8fd8e6", "#2f7fc9"))), p_axolotl, "water")
pal("Chick", (("Butter", ("#ffd84d", "")), ("Marshmallow", ("#fff1f4", "")), ("Sky", ("#a9dcff", ""))), p_chick, "easter farm bird")
pal("Tiger Cub", (("Amber", ("#f59331", "#ffe2bd")), ("White", ("#f3f3f0", "#ffc9c2")), ("Rose", ("#f59ab0", "#ffe3ea"))), p_tiger, "jungle wild")
pal("Koala", (("Gum Tree", ("#9aa7b4", "#e9dfe4")), ("Lavender", ("#b7a6dd", "#f1e6ff")), ("Sage", ("#a3b89a", "#eef3dc"))), p_koala, "australia")
pal("Cow", (("Meadow", ("#fbf8f1", "#2b2b2e")), ("Caramel", ("#f3dcbc", "#a8602f")), ("Blueberry", ("#dfe8ff", "#4a63b8"))), p_cow, "farm")
pal("Unicorn", (("Cloud", ("#fdfbff", "#ffdbe7")), ("Dusk", ("#a99bf0", "#e4dcff")), ("Rose", ("#ffc0d3", "#fff0f4"))), p_unicorn, "magic rainbow")
pal("Snail", (("Garden", ("#d9c58a", "#c9663a")), ("Berry", ("#f2b9c9", "#8a3f7a")), ("Pond", ("#a8d9c4", "#1f7f8a"))), p_snail, "garden slow")
pal("Turtle", (("Lagoon", ("#7ccf8a", "#1f8f7a")), ("Desert", ("#d9b56a", "#8a5a2f")), ("Coral", ("#ffa98f", "#d9486a"))), p_turtle, "sea")


# ---------------------------------------------------------------- scenes
def scene(name, tags, col="world"):
    def w(f):
        def go():
            global FIN, CACHE, CX, CZ, CK
            FIN, CACHE, CX, CZ, CK = "toy", {}, 0, 0, 1; random.seed(5); f()
        k = slug(name); D[k] = go; META[k] = (name, col, tags, k, ""); return f
    return w


def hill(top, c, w=4.18, y=0, d=.14):
    pts = [(-w + .62, .04), (w - .62, .04), (w - .3, .1), (w - .08, .3)] + [(x, .32 + (top - .32) * math.cos(x / w * math.pi / 2)) for x in np.linspace(w, -w, 30)][1:-1] + [(-w + .08, .3), (-w + .3, .1)]
    return po(pts, c, d, y, 0)


def base(c, back=None, paper="#fbfaf6", **kw): return folder(mat(c, **{"rough": .45, "coat": .2, **kw}), mat(back or shade(c, .8), .5, coat=.2), paper=paper)


@scene("Football Pitch", "sport grass green", "media")
def _():
    folder(mat(img=art(lambda x, z: ["#3fa650", (band(x, 1.6), "#4db85e")]), rough=.9), mat("#2b7a3a", .8)); w = "w"
    li([(-4, .4), (4, .4), (4, 4.2), (-4, 4.2)], w, .035, .0, True, "POLY"); li([(0, .4), (0, 4.2)], w, .035, 0, kind="POLY"); ri(0, 2.3, .75, .035, w, 0); [li([(s * 4, 1.3), (s * 2.9, 1.3), (s * 2.9, 3.3), (s * 4, 3.3)], w, .035, 0, kind="POLY") for s in (-1, 1)]; ba(.9, 2.0, .24, "w", .15, (1, 1, 1))
    [ba(s * x, z, .2, c, .15, (1, 1, 1)) for s, c in ((-1, "r"), (1, "b")) for x, z in ((1.3, 3.4), (1.6, 1.2), (2.5, 2.3))]
@scene("Tennis Court", "sport clay", "media")
def _(): base("#d9683c", rough=.9, coat=0); bo(0, 2.3, 7.4, 3.3, "#3f73c9", .03, 0, r=.05); li([(-3.2, 1.0), (3.2, 1.0), (3.2, 3.6), (-3.2, 3.6)], "w", .035, .04, True, "POLY"); li([(-1.8, 2.3), (1.8, 2.3)], "w", .03, .04); [li([(x, 1.0), (x, 3.6)], "w", .03, .04, kind="POLY") for x in (-1.8, 1.8)]; [li([(0, .7 + i * .2, .05), (0, .7 + i * .2, .4)], "s", .02) for i in range(17)]; bo(0, 2.3, .06, 3.5, "w", .1, .38); ba(1.1, 1.6, .24, "l", .2, (1, 1, 1))
@scene("Chess Board", "strategy games", "media")
def _():
    folder(mat(img=art(lambda x, z: ["#ecd6ac", (((np.floor(x / .9) + np.floor(z / .9)) % 2 == 0) * 1., "#7a4a2b")]), rough=.35, coat=.5), mat("#5b3420", .4, coat=.4))
    for x, z, c, t in ((-3.1, 1.3, "w", 0), (-1.3, 2.2, "w", 1), (.45, 1.3, "w", 2), (2.3, 3.1, "k", 0), (3.2, 2.2, "k", 1), (-2.2, 3.1, "k", 2)): di(x, z - .3, .38, c, .2, .1); po([(-.24, -.3), (.24, -.3), (.12, .35), (-.12, .35)], c, .4, .1, .05, x, z); (ba(x, z + .5, .24, c, .3, (1, .8, 1)) if t == 0 else po([(-.3, 0), (.3, 0), (.3, .4), (.1, .25), (-.1, .25), (-.3, .4)], c, .4, .1, .03, x, z + .3) if t == 1 else po([(0, .5), (.25, 0), (-.25, 0)], c, .4, .1, .06, x, z + .32))
@scene("Billiard Table", "games pool snooker", "media")
def _(): base("#157a4c", "#5b3420", rough=1, coat=0, sheen=.6); li(inner(.12), "n", .19, .05, True, "POLY"); [di(x, z, .28, "k", .1, .12) for x, z in ((-4.0, .4), (4.0, .4), (-4.0, 4.3), (4.0, 4.3), (0, .22), (0, 4.0))]; [ba(1.3 + i * .48, 2.3 + (j - i / 2) * .52, .24, "yrbvogpk"[(i + j * 2) % 8], .2, (1, 1, 1)) for i in range(4) for j in range(i + 1)]; ba(-1.6, 2.2, .24, "w", .2, (1, 1, 1)); li([(-4.0, 1.7, .3), (-2.0, 2.15, .3)], "a", .06)
@scene("Dartboard", "games pub target", "media")
def _():
    base("#26262a"); cx = 2.25
    for i in range(20):
        for r0, r1, a, b in ((0, 1.9, "k", "w"), (1.72, 1.9, "r", "g"), (1.1, 1.25, "r", "g")): po([(r0 * math.cos(R(i * 18 + d)), r0 * math.sin(R(i * 18 + d))) for d in (0, 9, 18)][:: (1 if r0 else 3)] + [(r1 * math.cos(R(i * 18 + d)), r1 * math.sin(R(i * 18 + d))) for d in (18, 9, 0)], a if i % 2 else b, .08 if r0 else .06, .05 if r0 else 0, 0, 0, cx)
    di(0, cx, .32, "g", .12); di(0, cx, .16, "r", .16); [(li([(x, z, .15), (x + .5, z + .3, 1.0)], "s", .05), po([(-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2)], c, .08, 1.0, .03, x + .55, z + .33, 20)) for x, z, c in ((.1, 2.3, "o"), (-.8, 3.0, "b"))]
@scene("Domino Row", "games tiles", "media")
def _():
    base("#e5533d"); 
    for i, (a, b) in enumerate(((1, 5), (3, 2), (6, 4), (0, 3))):
        x = -2.9 + i * 1.95; r = (-5, 3, -2, 6)[i]; bo(x, 2.1, 1.45, 2.8, "w", .3, 0, r, .18); bo(x, 2.1, 1.1, .05, "k", .03, .28, r)
        for n, dz in ((a, .68), (b, -.68)):
            for dx, dy in [[], [(0, 0)], [(-1, 1), (1, -1)], [(-1, 1), (0, 0), (1, -1)], [(-1, 1), (1, -1), (1, 1), (-1, -1)], [(-1, 1), (1, -1), (1, 1), (-1, -1), (0, 0)], [(-1, 1), (1, -1), (1, 1), (-1, -1), (-1, 0), (1, 0)]][n]: u, v = dx * .33, dz + dy * .33; di(x + u * math.cos(R(r)) + v * math.sin(R(r)), 2.1 - u * math.sin(R(r)) + v * math.cos(R(r)), .11, "k", .03, .28)
@scene("Toy Xylophone", "music kids rainbow", "media")
def _(): base("#fff1d6"); [li([(-3.9, 2.2 + s * 1.2, .08), (3.9, 2.2 + s * .75, .08)], "n", .12) for s in (-1, 1)]; [(bo(-3.5 + i * 1.0, 2.2, .82, 3.5 - i * .22, "royglbvp"[i], .2, .12, r=.15), [di(-3.5 + i * 1.0, 2.2 + s * (1.2 - i * .06), .1, "w", .08, .3) for s in (-1, 1)]) for i in range(8)]; li([(.4, 1.0, .55), (2.6, 2.4, .6)], "n", .08); ba(2.7, 2.45, .3, "r", .55, (1, 1, 1))
@scene("Pinball Lane", "games arcade retro", "media")
def _(): base("#27307a", "#e8392f", coat=.8); [(di(x, z, .55, c, .3), di(x, z, .35, "w", .12, .28), ri(x, z, .55, .07, "y", .2)) for x, z, c in ((-1.6, 3.2, "r"), (1.4, 3.3, "p"), (0, 2.2, "t"))]; [bo(s * 1.0, .75, 1.5, .3, "o", .25, .05, s * 24, .15) for s in (-1, 1)]; li([(-3.9, 1.2), (-3.9, 3.9), (-2.8, 4.3)], "s", .08, .15); li([(3.9, .5), (3.9, 3.9), (2.8, 4.3)], "s", .08, .15); [po(star(5, .3, .13), "y", .1, 0, .02, x, z) for x, z in ((-2.9, 1.9), (2.8, 1.9), (-2.9, .7), (2.8, .7))]; ba(.4, 1.3, .26, "s", .2, (1, 1, 1))
@scene("Solar System", "space planets astronomy")
def _(): base("#14183a", "#232a5c", coat=.6); random.seed(4); [ba(x, z, random.uniform(.02, .05), "w", 0) for x, z in spread(60, .35, .2)]; ba(-4.0, 2.2, 1.3, "y", 0, (1, .4, 1)) if 0 else ba(-3.2, 2.2, .9, "y", 0, (1, .5, 1)); [(li([q for q in arc(-3.2, 2.2, r, -58, 58, 60) if inside(q[0], q[1], .18)], "#5a64ad", .022, 0, kind="POLY"), ba(-3.2 + r * math.cos(R(a)), 2.2 + r * math.sin(R(a)), q, c, .1, (1, .8, 1))) for r, a, q, c in ((1.5, 30, .16, "s"), (2.3, -25, .26, "o"), (3.2, 15, .3, "b"), (4.2, -18, .24, "r"), (5.6, 10, .55, "a"), (6.7, -13, .4, "c"))]; ri(-3.2 + 5.6 * math.cos(R(10)), 2.2 + 5.6 * math.sin(R(10)), .8, .06, "e", .1)
@scene("Northern Lights", "night winter mountains sky")
def _():
    def f(x, z):
        out = ["#0d1b3f"]
        for k, (c, o) in enumerate((("#2ee6a0", 0), ("#48c8ff", .8), ("#b066ff", 1.5))): v = z - 2.1 - o * .5 - .35 * np.sin(x * 1.1 + k * 1.7); out.append((np.where(v > 0, np.exp(-v * 1.3), np.exp(v * 9)) * (.55 + .3 * np.sin(x * 9 + 3 * np.sin(x * 2))), c))
        return out
    folder(mat(img=art(f), rough=.35, coat=.5, emit=.35), mat("#142a55", .5)); [po([(-w, 0), (w, 0), (0, h)], c, .2, y, .08, x, .1) for x, w, h, c, y in ((-2.6, 1.6, 1.9, "#31508f", 0), (.6, 2.2, 1.6, "#31508f", 0), (2.9, 1.2, 2.0, "#26407a", .08), (-.9, 1.6, 1.4, "#26407a", .1))]; [po([(-.2, 0), (.2, 0), (0, .8)], "w", .2, .22, .03, x, .1) for x in (-3.7, -3.2, 1.7, 2.1, 3.6)]
@scene("Tulip Fields", "flowers spring farm")
def _(): base("#a9ddff", "#7fc3ee"); [(bo(0, 2.55 - i * .5, 8.2, .55, "g" if i % 2 else "l", .12 + i * .09, 0, r=.2), [ba(-3.85 + j * .39 + (i % 2) * .2, 2.75 - i * .5, .17, "rpyov"[i], .16 + i * .09, (.85, .8, 1.15)) for j in range(20)]) for i in range(5)]; bo(2.6, 3.25, .55, 1.1, "n", .2, 0, r=.05); [bo(2.6 + .55 * math.cos(R(a)), 3.8 + .55 * math.sin(R(a)), .16, 1.0, "w", .08, .2, 90 - a, .03) for a in (25, 115, 205, 295)]
@scene("Coral Reef", "sea fish ocean")
def _():
    base("#0f7fb8", "#0b5f91", coat=.7); hill(.75, "a"); [(li([(x, .4), (x + d, 1.2), (x + d * 1.6, 1.8)], c, .13, .15), li([(x, .6), (x - d, 1.1), (x - d * 1.2, 1.5)], c, .11, .15), li([(x, .5), (x, 1.6)], c, .13, .2)) for x, d, c in ((-3.2, .4, "p"), (1.9, .35, "o"), (3.4, .3, "r"))]; [ba(x, .6, r, c, .1, (1, .7, .8)) for x, r, c in ((-1.9, .5, "v"), (.4, .45, "y"), (-.9, .3, "t"))]
    for x, z, k, c in ((-1.6, 2.9, 1, "y"), (1.0, 2.4, .8, "o"), (2.9, 3.4, .7, "p"), (-3.2, 3.6, .6, "l")): ba(x, z, .42 * k, c, .15, (1.2, .5, .8)); po([(0, 0), (.4 * k, .3 * k), (.4 * k, -.3 * k)], c, .12, .1, .04, x + .42 * k, z); ba(x - .25 * k, z + .08, .06, "k", .36)
    [ba(x, z, .08, "c", .1) for x, z in ((0, 3.3), (.1, 3.6), (-.1, 3.0))]
@scene("Treasure Map", "travel pirate adventure", "travel")
def _(): base("#ecd29a", "#b98a4a", rough=.95, coat=0, bump=.3, bscale=4); po([(1.9 * math.cos(t) * (1 + .15 * math.sin(3 * t)), 1.25 * math.sin(t) * (1 + .15 * math.cos(2 * t))) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)], "#d8b06a", .05, 0, 0, .6, 2.2); [bo(-2.9 + i * .52, 1.0 + .55 * math.sin(i * .9) + i * .12, .3, .1, "r", .05, .05, -20 * math.cos(i * .9), .04) for i in range(9)]; [bo(2.2, 2.6, .75, .17, "r", .08, .05, a, .05) for a in (45, -45)]; [po([(-.3, 0), (.3, 0), (0, .55)], "n", .1, .04, .05, x, z) for x, z in ((-.1, 2.6), (.4, 2.75))]; di(-3.2, 3.5, .5, "w", .06); po([(0, .45), (.12, 0), (0, -.45), (-.12, 0)], "r", .06, .05, .01, -3.2, 3.5)
@scene("Race Track", "cars speed", "travel")
def _(): base("#4fae5c", rough=.9, coat=0); tr = [(3.2 * math.cos(t), 2.1 + 1.25 * math.sin(t) + .28 * math.cos(2 * t)) for t in np.linspace(0, 2 * math.pi, 50, endpoint=False)]; li(tr, "w", .5, -.28, True); li(tr, "d", .44, -.2, True); [bo(x, z, .3, .06, "w", .03, .24, a, .02) for x, z, a in ((-.7, 3.06, 0), (.7, 3.06, 0), (1.2, .72, 0))]; [(bo(x, z, .75, .4, c, .22, .22, a, .15), bo(x, z, .3, .3, "k", .08, .42, a, .08)) for x, z, a, c in ((0, 3.07, 0, "r"), (-2.9, 1.75, 75, "y"), (.1, .57, 0, "b"))]
@scene("Circus Tent", "show carnival", "life")
def _(): folder(mat(img=art(lambda x, z: ["#fff3dc", (band(x * 3 / (3.2 + (z - 4.75) * -.25), .95), "#e8392f")]), rough=.6, coat=.2), mat("#b82a22", .6), paper=None); [ba(-3.9 + i * .87, 3.35, .44, "y" if i % 2 else "b", 0, (1, .4, .8)) for i in range(10)]; po([(-1.1, 0), (1.1, 0), (0, 2.6)], "#3a1420", .06, 0, .1, 0, .1); [po([(0, 0), (s * .9, 0), (0, 2.4)], "y", .12, .05, .06, s * .55, .1) for s in (-1, 1)]; li([(-3.4, 4.6, -.3), (-3.4, 5.7, -.3)], "n", .06); po([(0, 0), (.9, -.22), (0, -.45)], "b", .06, -.32, .03, -3.35, 5.7)
@scene("Fireplace", "cosy home winter", "life")
def _():
    base("#8f3f2c", "#5f281b", rough=.9, coat=0, paper=None); [bo((-4.0 + i * 1.0 + (j % 2) * .5) * .945, .35 + j * .5, .87, .42, random.choice(("#a84f38", "#b85c42", "#96432f")), .08, 0, r=.04) for j in range(7) for i in range(9) if -4.0 <= -4.0 + i * 1.0 + (j % 2) * .5 <= 4.0 and not (j == 0 and i in (0, 8))]
    bo(0, 1.35, 3.9, 2.4, "#1a1010", .12, .02, r=.3); bo(0, 3.7, 8.2, .4, "n", .5, 0, r=.08); [po(drop(h), c, .15, y, 0, x, .4 + h * .75) for x, h, c, y in ((-.7, .8, "r", .12), (.6, .9, "r", .12), (0, 1.1, "o", .18), (-.4, .55, "y", .28), (.35, .6, "y", .28))]; [bo(0, .45, 2.4, .26, "#6b3d22", .25, .15, a, .12) for a in (7, -7)]; [po([(-.3, .8), (.25, .8), (.25, .1), (.6, -.15), (.4, -.45), (-.3, -.3)], c, .18, .3, .12, x, 2.85) for x, c in ((-2.9, "r"), (2.7, "g"))]
@scene("Washing Machine", "laundry home chores", "life")
def _(): base("#f4f5f6", "#d3d7dc", coat=.6); bo(0, 3.75, 7.6, .7, "#dfe3e8", .08, 0, r=.12) if 0 else [di(x, 3.75, .26, "s", .18) for x in (-3.4, -2.7)]; bo(2.8, 3.75, 1.7, .5, "k", .08, 0, r=.1); li([(2.3, 3.75), (3.2, 3.75)], "l", .05, .1); di(0, 1.95, 1.7, "s", .2); di(0, 1.95, 1.4, "#2f6f9f", .1, .15); [ba(x, z, r, c, .22, (1.2, .4, .8), a) for x, z, r, c, a in ((-.5, 1.4, .5, "r", 20), (.45, 1.5, .5, "y", -30), (0, 1.9, .42, "p", 60), (-.6, 2.1, .3, "w", 0))]; [ba(x, z, r, "c", .3) for x, z, r in ((.3, 2.6, .18), (.7, 2.4, .12), (-.2, 2.75, .1), (.0, 2.4, .09))]; li(arc(0, 1.95, 1.1, 110, 160), "w", .07, .3)
@scene("Bath Time", "bathroom duck bubbles", "life")
def _():
    folder(mat(img=art(lambda x, z: ["#d9f1fb", (aa(np.minimum(np.abs((x % .72) - .36), np.abs((z % .72) - .36)) - .02), "#ffffff")]), rough=.2, coat=.8), mat("#8fcbe6", .3, coat=.6), paper=None); bo(0, 1.05, 7.4, 1.6, "w", .7, 0, r=.7); bo(0, 1.8, 7.9, .35, "w", .85, 0, r=.17); random.seed(2); [ba(random.uniform(-3.2, 3.2), 2.1 + random.uniform(0, .45), random.uniform(.2, .42), "w", .3, (1, .8, 1)) for _ in range(26)]
    ba(1.6, 2.55, .75, "y", .45, (1.15, .7, .75)); ba(1.1, 3.25, .5, "y", .5, (1, .8, 1)); po([(-.35, .05), (0, .16), (0, -.14)], "o", .25, .6, .04, .75, 3.2); ba(.98, 3.38, .08, "k", .9)
@scene("Curtain Window", "home morning", "life")
def _(): base("#f6dcc3", "#d9a67c"); bo(0, 2.2, 4.6, 3.4, "w", .15, 0, r=.08); bo(0, 2.2, 4.2, 3.0, "c", .06, .12, r=.04); di(.9, 2.9, .45, "y", .06, .15); [ba(x, z, r, "w", .16, (1, .2, .7)) for x, z, r in ((-1.0, 2.8, .4), (-.6, 2.95, .4), (-.3, 2.75, .35))]; ba(0, .8, 2.0, "g", .15, (1, .1, .35)); bo(0, 2.2, .14, 3.1, "w", .1, .15); bo(0, 2.2, 4.3, .14, "w", .1, .15); [[li([(s * (1.2 + i * .32), 3.9), (s * (1.5 + i * .3), 2.4), (s * (2.0 + i * .16), 1.7), (s * (1.75 + i * .24), .5)], "r" if i % 2 else "#c92f2a", .2, .3) for i in range(5)] for s in (-1, 1)]; li([(-3.4, 4.0), (3.4, 4.0)], "n", .1, .42)
@scene("Cuckoo Clock", "time forest wood", "life")
def _(): base("#7a4a2b", "#5a3219", paper=None); [bo(-3.7 + i * .92, 2.3, .86, 4.4 if abs(-3.7 + i * .92) > 1.5 else 3.7, "#8d5833" if i % 2 else "#7f4d2b", .06, 0, r=.05) for i in range(9)]; [po(leaf(.4, 1.5), "g", .18, .05, 0, s * x, z, s * a) for s in (-1, 1) for x, z, a in ((1.9, 3.5, 60), (2.5, 2.7, 100), (2.3, 1.7, 130))]; di(0, 1.75, 1.2, "w", .2, .05); [bo(.95 * math.cos(R(a)), 1.75 + .95 * math.sin(R(a)), .07, .22, "n", .05, .24, 90 - a, .02) for a in range(0, 360, 30)]; li([(0, 1.75), (.3, 2.4)], "k", .06, .3); li([(0, 1.75), (-.45, 1.5)], "k", .06, .3); bo(0, 3.55, 1.1, .85, "k", .06, .05, r=.3); ba(0, 3.45, .33, "r", .3, (1, .9, 1)); po([(-.12, .08), (.12, .08), (0, -.2)], "y", .3, .5, .03, 0, 3.45); [ba(s * .13, 3.58, .05, "k", .6) for s in (-1, 1)]
@scene("Sewing Box", "craft buttons thread", "life")
def _(): base("#f3b9b0", "#cf8378", rough=.9, coat=0, bump=.2, btex="wave", bscale=18); [(di(x, z, r, c, .16), ri(x, z, r * .82, .05, c, .16), [ba(x + dx * r * .25, z + dz * r * .25, r * .12, "k", .13) for dx in (-1, 1) for dz in (-1, 1)]) for x, z, r, c in ((-3.0, 3.3, .6, "t"), (-1.7, 1.0, .75, "y"), (3.2, .95, .6, "v"), (-3.3, 1.4, .42, "r"))]; [(bo(x, 2.6, .95, 1.25, c, .5, .05, r=.12), [bo(x, 2.6 + s * .72, 1.15, .22, "a", .6, .02, r=.08) for s in (-1, 1)], [bo(x, 2.15 + i * .15, .97, .03, shade(INK[c], .8), .52, .05, r=.01) for i in range(7)]) for x, c in ((.3, "b"), (1.7, "r"))]; li([(.75, 2.2, .5), (1.2, 1.0, .1), (2.2, 1.3, .05), (2.6, 2.4, .05), (3.4, 3.3, .1)], "r", .03); li([(3.2, 2.7, .1), (3.6, 3.9, .1)], "s", .04)
@scene("Paint Set", "art colours craft", "work")
def _(): base("#2b2c33", "#1a1b20", coat=.6, paper="#ffffff"); [(bo(-3.35 + i * 1.12, 3.1 - j * 1.15, .92, .92, "w", .1, 0, r=.14), ba(-3.35 + i * 1.12, 3.1 - j * 1.15, .43, c, .05, (1, .25, 1))) for j, row in enumerate(("royglbv", "ptcnaek")) for i, c in enumerate(row)]; li([(-3.4, .7, .15), (1.5, .7, .15)], "r", .11); bo(1.75, .7, .55, .26, "s", .26, .02, r=.05); po(leaf(.16, .9), "n", .2, .05, 0, 2.4, .7, 90)
@scene("Pencil Pot", "stationery school desk", "work")
def _(): base("#fff0d0", "#e7c684", paper=None); [(li([(x, 2.0, .2), (x + t, 4.4, .2)], c, .17), po([(-.17, 0), (.17, 0), (0, .4)], "a", .3, .06, .02, x + t * 1.03, 4.4, t * 20), ) for x, t, c in ((-1.0, -.35, "r"), (-.5, -.1, "b"), (.05, .1, "g"), (.6, .2, "v"), (1.05, .45, "o"))]; po([(-1.6, 1.25), (1.6, 1.25), (1.35, -1.25), (-1.35, -1.25)], "t", .7, 0, .2, 0, 1.6); bo(0, 1.6, 2.4, .9, "w", .06, .68, r=.15); dots(1.68, .45, .11, .75); mouth(1.38, .22, "k", .75); bo(-3.0, 1.2, 1.4, .8, "p", .35, 0, -10, .2); bo(3.1, 1.0, 1.0, 1.0, "y", .3, 0, 10, .15)
@scene("Stage Curtain", "theatre show performance", "media")
def _(): base("#3a0f18", "#5a1220", paper=None); [[bo(s * (1.35 + i * .56), 2.2, .54, 4.2, "#c4202c" if i % 2 else "#a81824", .3, 0, r=.25) for i in range(5)] for s in (-1, 1)]; [ba(-3.6 + i * 1.03, 3.75, .62, "#d92a36", .2, (1, .5, .8)) for i in range(8)]; [ba(-3.6 + i * 1.03, 3.32, .1, "y", .5) for i in range(8)]; bo(0, .32, 8.2, .45, "a", .55, 0, r=.05); po([(-1.0, 0), (1.0, 0), (.3, 3.2), (-.3, 3.2)], "#ffe9a8", .02, 0, .05, 0, .5); li([(0, .5), (0, 1.75)], "k", .05, .3); ba(0, 1.95, .26, "s", .3, (.9, .9, 1.1))
@scene("Vegetable Patch", "garden food growing", "nature")
def _(): base("#7a4d2e", "#5a3720", rough=1, coat=0, bump=.6, bscale=6, paper=None); [bo(0, 3.6 - j * 1.35, 8.1, .3, "#8f5f3b", .18, 0, r=.14) for j in range(3)]; [([po(leaf(.16, .8), "g", .1, .15, 0, x + d * .2, 4.05 - j * 1.35, d * 28) for d in (-1, 0, 1)], ba(x, 3.6 - j * 1.35, .3, c, .2, (.8, .7, .9))) for j, c in enumerate("orv") for x in np.linspace(-3.6, 3.6, 7) if not (j == 0 and abs(x) < 1.6)]
@scene("Bee Hives", "honey meadow summer", "nature")
def _(): base("#bfe6ff", "#8fcdf0"); hill(1.0, "g"); [([ba(x, .95 + i * .5, w, "y" if i % 2 else "o", .2, (1, .6, .32)) for i, w in enumerate((1.0, 1.05, .95, .75, .45))], ba(x, 1.3, .24, "k", .72, (1, .3, 1))) for x in (-2.3, 2.0)]; [(ba(x, z, .22, "y", .3, (1.3, .8, 1)), ba(x + .05, z, .2, "k", .32, (.3, .85, 1)), [ba(x + d, z + .22, .15, "w", .35, (.7, .4, 1)) for d in (-.08, .1)]) for x, z in ((-.2, 2.6), (.5, 3.3), (-3.3, 3.7), (3.4, 3.5))]; [ba(x, .75, .14, c, .35) for x, c in ((-.7, "p"), (-.2, "w"), (.4, "r"), (3.5, "p"), (-3.8, "w"))]
@scene("Haunted Hill", "halloween spooky night")
def _(): base("#4a2f7a", "#2b1a4d", paper=mat("#ff9a3d", .6)); di(2.2, 3.0, 1.0, "#ffe7a0", .06); hill(1.35, "#1c1230"); bo(-1.2, 1.9, 1.5, 1.6, "#1c1230", .3, .1, r=.04); po([(-1.0, 0), (1.0, 0), (0, 1.2)], "#1c1230", .34, .1, .04, -1.2, 2.6); bo(-2.3, 2.1, .8, 2.2, "#241740", .28, .08, r=.04); po([(-.6, 0), (.6, 0), (0, 1.0)], "#1c1230", .3, .1, .04, -2.3, 3.1); [bo(x, z, .3, .42, "y", .06, .38, r=.1) for x, z in ((-1.5, 2.1), (-.9, 2.1), (-2.3, 2.6))]; [po([(0, .1), (.25, .3), (.6, .1), (.3, .05), (0, -.15), (-.3, .05), (-.6, .1), (-.25, .3)], "#1c1230", .08, .1, .03, x, z) for x, z in ((1.7, 3.3), (2.7, 2.7), (.6, 3.4))]; [(ba(x, .9, .35, "o", .3, (1.15, .7, .9)), [ba(x + s * .12, .95, .05, "k", .56) for s in (-1, 1)]) for x in (.8, 2.9)]
@scene("Desert Rail", "canyon sunset cactus", "travel")
def _(): folder(mat(img=art(lambda x, z: ["#ffd08a", (np.clip((z - 1.6) / 2.4, 0, 1), "#ff7d5c")]), rough=.6), mat("#b8463a", .6), paper="#fff0cf"); di(.3, 2.7, .85, "#fff0b8", .05); [bo(x, 1.4 + h / 2, w, h, c, d, 0, r=.12) for x, w, h, c, d in ((-3.2, 1.5, 2.0, "#c9523a", .2), (-2.2, 1.2, 1.3, "#b04330", .28), (3.1, 1.7, 1.6, "#c9523a", .2), (2.2, .9, 2.1, "#d9654a", .15))]; hill(1.45, "#e59a55", d=.3); [li([(-4.1, z, .45), (4.1, z, .45)], "s", .05) for z in (.55, .95)]; [bo(-3.8 + i * .63, .75, .14, .75, "n", .1, .34, r=.03) for i in range(13)]
@scene("Hopscotch", "playground kids chalk", "media")
def _(): base("#6d7078", "#4f5259", rough=1, coat=0, bump=.4, bscale=12); [(li([(x - .5, z - .5), (x + .5, z - .5), (x + .5, z + .5), (x - .5, z + .5)], c, .05, 0, True, "POLY")) for x, z, c in ((-3.2, 2.2, "w"), (-2.1, 2.75, "p"), (-2.1, 1.65, "y"), (-1.0, 2.2, "c"), (.1, 2.75, "l"), (.1, 1.65, "p"), (1.2, 2.2, "w"), (2.3, 2.75, "y"), (2.3, 1.65, "c"))]; li(arc(2.85, 2.2, 1.0, -85, 85), "w", .05, 0); ba(-1.0, 2.1, .25, "r", .05, (1.2, .5, .9)); po(star(5, .4, .17), "y", .04, 0, .02, 3.3, 2.2)
@scene("Peg Board", "colour toy dots", "media")
def _(): base("#fdfbf5", "#d9d5ca", coat=.5); [di(-3.6 + i * .6, .5 + j * .6, .22, ("roygtbvp"[int(abs(i - 6) + abs(j - 3)) % 8]), .28) for i in range(13) for j in range(7) if inside(-3.6 + i * .6, .5 + j * .6, .25)]
@scene("Marble Run", "toy kids games", "media")
def _(): base("#d8eefc", "#7fb8dd"); [bo(x, 2.05, .24, 3.9 - .0, "a", .2, 0, r=.08) for x in (-2.7, 2.7)]; [(li([(-3.4, z, .3), (3.0, z - .5, .3)] if i % 2 == 0 else [(3.4, z, .3), (-3.0, z - .5, .3)], c, .14)) for i, (z, c) in enumerate(((3.75, "r"), (2.8, "y"), (1.85, "g"), (.95, "b")))]; [ba(x, z, .23, c, .4, (1, 1, 1)) for x, z, c in ((-2.4, 3.95, "v"), (.8, 2.9, "o"), (-1.0, 2.0, "p"), (1.6, .95, "t"))]
@scene("Clothes Line", "laundry summer home", "life")
def _(): base("#8fd0ff", "#5fb0e8"); [ba(x, z, r, "w", 0, (1.3, .2, .7)) for x, z, r in ((-2.8, .9, .5), (-2.2, 1.05, .5), (2.6, .75, .45), (3.1, .9, .45))]; li([(-4.2, 3.6), (0, 3.25), (4.2, 3.6)], "w", .04, .15); [po([(-.35, .55), (.35, .55), (.8, .25), (.6, -.1), (.42, 0), (.42, -.85), (-.42, -.85), (-.42, 0), (-.6, -.1), (-.8, .25)], c, .14, .1, .06, x, 2.8) for x, c in ((-2.8, "r"), (.9, "y"))]; po([(-.5, .5), (.5, .5), (.6, -1.1), (.08, -1.1), (0, 0), (-.08, -1.1), (-.6, -1.1)], "b", .14, .1, .06, -.9, 2.75); [po([(-.18, .5), (.22, .5), (.22, -.2), (.5, -.4), (.3, -.65), (-.18, -.5)], "p", .14, .1, .08, x, 2.85) for x in (2.5, 3.3)]; [bo(x, 3.3, .1, .35, "a", .12, .25, r=.03) for x in (-3.0, -2.6, -1.2, -.6, .7, 1.1, 2.5, 3.3)]
@scene("Vending Nook", "snacks machine", "food")
def _(): base("#e0364a", "#a81f33", coat=.7, paper=None); bo(-.9, 2.15, 5.6, 3.4, "#1b1d28", .1, 0, r=.15); [(bo(-.9, 1.05 + j * 1.0, 5.3, .08, "s", .4, .05, r=.03), [bo(-3.1 + i * .73, 1.42 + j * 1.0, .5, .62, "yrgbopt"[(i + j * 3) % 7], .28, .08, r=.1) for i in range(7)]) for j in range(3) if True]; bo(3.1, 2.9, 1.2, 1.0, "k", .08, 0, r=.1); li([(2.75, 3.0), (3.4, 3.0)], "l", .05, .1); [di(2.75 + (i % 3) * .35, 2.0 - (i // 3) * .32, .11, "w", .12) for i in range(9)]; bo(3.1, .7, 1.2, .45, "k", .06, 0, r=.08)


# ---------------------------------------------------------------- patterns
PALS = [("Citrus", "#ffd23f", "#ff8a2b", "#fff6dc", "#3a8f4d"), ("Lagoon", "#0f5f78", "#2fc0b6", "#f3f0d9", "#ffb347"), ("Berry", "#7a1f4f", "#ff6f9f", "#ffe1ea", "#ffb52e"), ("Forest", "#174a38", "#6fae58", "#f1ead0", "#e2683c"),
        ("Dusk", "#2b2d6b", "#8f6cf0", "#ffd3c2", "#ff7d6b"), ("Clay", "#c65d3b", "#f0b48a", "#fff1e0", "#2f5f66"), ("Mono", "#1d1d20", "#8c8f96", "#f6f5f1", "#d3fa72"), ("Sorbet", "#ffb8c9", "#ffe39a", "#fffaf0", "#7fcfc0")]
PAT = {}
def sx(i): return (i * .7548777 + .13) % 1 * 9 - 4.5
def sz(i): return (i * .5698403 + .41) % 1 * 5 - .1


def pat(name, tags=""):
    def w(f): PAT[name] = (tags, f); return f
    return w


def tile(x, z, p, q=None): q = q or p; return (x + 50 * p) % p - p / 2, (z + 50 * q) % q - q / 2


@pat("Sunburst", "rays retro")
def _(x, z, a, b, c, d): t = np.arctan2(z, x); r = np.hypot(x, z); return [a, (np.clip(np.sin(t * 22) * r * 60, 0, 1), b), (aa(r - 1.1), d), (aa(r - .85), c)]
@pat("Scallops", "waves scales")
def _(x, z, a, b, c, d):
    out = [a]
    for j in range(12, -2, -1):
        xx, _ = tile(x + (j % 2) * .5, z, 1.0); r = np.hypot(xx, z - j * .42)
        out += [(aa(r - .5), a), (aa(r - .44), b), (aa(r - .3), c), (aa(r - .15), d)]
    return out
@pat("Herringbone", "zigzag woven")
def _(x, z, a, b, c, d): k = np.floor(x / .72); v = np.where(k % 2 == 0, z + x, z - x); return [a, (aa(np.abs(tile(v, v, .72)[0]) - .2), b), (aa(np.abs(tile(x, z, .72)[0]) - .02) * 0 + (np.floor(v / .72) % 4 == 0) * aa(np.abs(tile(v, v, .72)[0]) - .2), d)]
@pat("Retro Arches", "seventies")
def _(x, z, a, b, c, d):
    xx, _ = tile(x, z, 1.74); zz = z % 1.6; r = np.where(zz > .8, np.hypot(xx, zz - .8), np.abs(xx)); return [c, (aa(r - .8), a), (aa(r - .62), b), (aa(r - .44), d), (aa(r - .26), c)]
@pat("Half Moons", "bauhaus geometric")
def _(x, z, a, b, c, d): i, j = np.floor(x / .95), np.floor(z / .95); u, v = tile(x + .475, z + .475, .95); u, v = (x / .95 - i - .5) * .95, (z / .95 - j - .5) * .95; k = (i * 3 + j * 5) % 4; h = np.where(k == 0, u, np.where(k == 1, v, np.where(k == 2, -u, -v))); r = np.hypot(u, v); m = (i + j) % 3; return [c, (((i + j) % 2 == 0) * 1., a), (aa(r - .42) * (h > 0), b), (aa(r - .42) * (h <= 0) * (m == 0), d)]
@pat("Terrazzo Pop", "speckle chips")
def _(x, z, a, b, c, d):
    out = [c]; g = np.random.default_rng(5)
    for i in range(120): px, pz, t, s = sx(i), sz(i), g.uniform(0, 3), g.uniform(.1, .26); u, v = (x - px) * np.cos(t) + (z - pz) * np.sin(t), -(x - px) * np.sin(t) + (z - pz) * np.cos(t); out.append((aa(np.maximum(np.abs(u) + .4 * np.abs(v) - s, np.abs(v) - s * .7)), [a, b, d][i % 3]))
    return out
@pat("Folk Hearts", "love scandinavian")
def _(x, z, a, b, c, d): j = np.floor(z / 1.0); u, v = tile(x + (j % 2) * .55, z - .5, 1.1, 1.0); u, v = u / .36, (v + .03) / .36 if False else (z % 1.0 - .5) / .36; h = (u * u + v * v - 1) ** 3 - u * u * v ** 3 * 1.0; return [a, (np.clip(-h * 40, 0, 1), c), (np.clip(-((u / .55) ** 2 + (v / .55) ** 2 - 1) ** 3 * 40 + (u / .55) ** 2 * (v / .55) ** 3 * 40, 0, 1), d)]
@pat("Argyle", "diamonds knit")
def _(x, z, a, b, c, d): u, v = tile(x, z, 1.45, 1.9); m = np.abs(u) / .725 + np.abs(v) / .95; i = np.floor((x + 50) / 1.45); return [a, (np.clip((1 - m) * 90, 0, 1), b), (np.clip((1 - m) * 90, 0, 1) * (i % 2), d), (aa(np.abs(np.abs(tile(x + .725, z, 1.45)[0]) / .725 - np.abs(tile(x, z + .95, 1.45, 1.9)[1]) / .95) * .6 - .012), c)]
@pat("Contour Lines", "map topographic")
def _(x, z, a, b, c, d): h = np.sin(x * .9 + .5) + np.cos(z * 1.3 + x * .4) + .6 * np.sin(x * 1.7 - z * 1.1); g = np.hypot(*np.gradient(h)) * 230 + 1e-3; return [a, (np.clip((h + .2) / 3, 0, 1) * .6, b)] + [(aa(np.abs(h - k * .3) / g - .018), c) for k in range(-9, 10)]
@pat("Pixel Hills", "eight bit games")
def _(x, z, a, b, c, d): X, Z = np.floor(x / .24) * .24, np.floor(z / .24) * .24; return [c, (aa(np.hypot(X - 2.4, Z - 3.6) - .55), d), ((Z < 2.4 + .8 * np.sin(X * 1.1)) * 1., b), ((Z < 1.2 + .6 * np.sin(X * 1.9 + 2)) * 1., a)]
@pat("Bubbles", "circles rings")
def _(x, z, a, b, c, d):
    out = [a]; g = np.random.default_rng(8)
    for i in range(60): r = g.uniform(.15, .5); q = np.hypot(x - sx(i), z - sz(i)); out += [(aa(q - r), [b, c, d][i % 3]), (aa(np.abs(q - r * .7) - .025), a)]
    return out
@pat("Lattice", "trellis moroccan")
def _(x, z, a, b, c, d): r = np.minimum(np.abs(np.hypot(*tile(x, z, 1.2)) - .52), np.abs(np.hypot(*tile(x + .6, z + .6, 1.2)) - .52)); return [a, (aa(r - .07), c), (aa(np.hypot(*tile(x + .6, z, .6 * 2)) - .1), d), (aa(np.hypot(*tile(x, z, 1.2)) - .17), b)]
@pat("Brush Strokes", "painted art")
def _(x, z, a, b, c, d):
    out = [c]; g = np.random.default_rng(3)
    for i in range(26): px, pz = -4 + (i % 7) * 1.35 + g.uniform(-.2, .2), .5 + (i // 7) * 1.2 + g.uniform(-.2, .2); t = g.uniform(-.7, .7); u, v = (x - px) * np.cos(t) + (z - pz) * np.sin(t), -(x - px) * np.sin(t) + (z - pz) * np.cos(t); out.append((aa(np.maximum(np.abs(u) - .5 - .06 * np.sin(v * 60), np.abs(v + .06 * np.sin(u * 5)) - .17)) , [a, b, d][i % 3]))
    return out
@pat("Little Leaves", "botanical garden")
def _(x, z, a, b, c, d):
    out = [a]
    for s, col in ((1, b), (-1, d)): j = np.floor(z / .8); u, v = tile(x + (j % 2) * .45 + s * .2, z, .9, .8); v = z % .8 - .4; p = u * .8 + s * v * .6; q = -s * u * .6 + v * .8; out += [(aa((p / .32) ** 2 * .1 + np.abs(q) - .1), col), (aa(np.maximum(np.abs(q) - .012, np.abs(p) - .28)), c)]
    return out
@pat("Night Stars", "stars sky")
def _(x, z, a, b, c, d):
    out = [a]; g = np.random.default_rng(12)
    for i in range(64): u, v, r = x - sx(i), z - sz(i), g.uniform(.2, .55); out.append((np.clip((r ** .5 - np.abs(u) ** .5 - np.abs(v) ** .5) * 60, 0, 1) if True else 0, [c, d, b][i % 3]))
    return out
@pat("Weave", "basket woven")
def _(x, z, a, b, c, d): u, v = x / .5, z / .5; o = (np.floor(u) + np.floor(v)) % 2 == 0; fu, fv = u % 1 - .5, v % 1 - .5; return [a, (np.clip((.42 - np.where(o, np.abs(fv), np.abs(fu))) * 60, 0, 1), b), (o * np.clip((.42 - np.abs(fv)) * 60, 0, 1), c), (np.clip((.06 - np.where(o, np.abs(fv), np.abs(fu))) * 60, 0, 1), d)]
@pat("Mountains", "peaks outdoors")
def _(x, z, a, b, c, d): f = lambda p, o, h: np.abs((x + o) % p - p / 2) * h; return [c, (aa(np.hypot(x - 2.2, z - 3.6) - .55), d), (aa(z - 3.7 + f(2.6, .3, 1.3)), b), (aa(z - 2.5 + f(1.9, 1, 1.0)), a), (aa(z - 1.3 + f(1.3, .2, .8)), b)]
@pat("Memory Tiles", "geometric mosaic")
def _(x, z, a, b, c, d): p = .72; i, j = np.floor(x / p), np.floor(z / p); u, v = x / p - i, z / p - j; k = (i * 7 + j * 11 + i * j) % 4; m1 = np.where(k == 0, u + v < 1, np.where(k == 1, u > v, np.where(k == 2, np.hypot(u, v) < .92, np.abs(u - .5) + np.abs(v - .5) < .45))); q = (i + 2 * j) % 3; return [c, (m1 * (q == 0), a), (m1 * (q == 1), b), (m1 * (q == 2), d)]
for name, (tags, fn) in PAT.items():
    for pn, *cs in PALS:
        def go(fn=fn, cs=cs):
            random.seed(1); folder(mat(img=art(lambda x, z: fn(x, z, *cs)), rough=.42, coat=.35), mat(cs[0], .45, coat=.3), paper=shade(cs[2], 1.0))
        n = f"{pn} {name}"; k = slug(n); D[k] = go; META[k] = (n, "print", f"pattern {tags}", slug(name), "")


# ---------------------------------------------------------------- materials
HUES = [("Cherry", "#d42a3c"), ("Apricot", "#ff9a5c"), ("Honey", "#f2b431"), ("Pistachio", "#a9cf6b"), ("Pine", "#1f6b4a"), ("Glacier", "#8fd0e8"), ("Navy", "#22397f"), ("Violet", "#7f58e0"), ("Rose", "#f08fb0"), ("Oat", "#e3d3b8")]
MATS = {}


def stuff(name, col, tags=""):
    def w(f): MATS[name] = (col, tags, f); return f
    return w


@stuff("Knit", "soft", "wool winter cosy")
def _(c):
    f, _ = folder(mat(c, 1, sheen=.7), mat(shade(c, .8), 1, sheen=.5), bevel=.16)
    def q(x, z, d): p = .4; u = (x / p) % 1 - .5; v = (z / .33 - np.abs(u) * 1.5) % 1 - .5; return .18 * np.sqrt(np.clip(1 - (np.abs(np.abs(u) - .25) / .25) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (np.abs(v) / .5) ** 2, .02, 1))
    sculpt(f, q, fade=.12, voxel=.028)
@stuff("Quilt", "soft", "padded cosy")
def _(c):
    f, _ = folder(mat(c, .5, sheen=.5, coat=.1), mat(shade(c, .8), .6), bevel=.16)
    def q(x, z, d): u, v = (x + z) / 1.2, (x - z) / 1.2; e = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v))); return .32 * np.sqrt(np.clip(e / .5, 0, 1))
    sculpt(f, q, fade=.2)
@stuff("Leather", "soft", "stitched classic")
def _(c): l = lambda k: mat(shade(c, k), .45, coat=.2, bump=.35, btex="voronoi", bscale=11); f, _ = folder(l(.85), l(.65), paper="#f6ecd8", bevel=.15); stitches(mat("#f5e3bd", .7), .26, .28); plate(rounded([(-.6, -2.0, .5), (.6, -2.0, .5), (.6, .6, .1), (-.6, .6, .1)]), .16, l(.72), (0, -T - .06, 4.1), .06); cyl(.25, .16, (0, -T - .18, 2.7), mat("#e2b04e", .2, 1), bevel=.06)
@stuff("Balloon", "soft", "foil party shiny")
def _(c): balloon(c)
@stuff("Velvet", "soft", "luxury button")
def _(c):
    f, _ = folder(mat(shade(c, .8), .9, sheen=1), mat(shade(c, .6), .9, sheen=1), bevel=.18); P = [(x * 1.45 + (j % 2) * .725, .85 + j * 1.1) for j in range(4) for x in range(-3, 4)]; P = [p for p in P if inside(*p, .3)]
    def q(x, z, d):
        m = np.full(len(x), 9.)
        for a, b in P: m = np.minimum(m, np.hypot(x - a, z - b))
        return .34 * np.sqrt(np.clip(m / .7, 0, 1))
    sculpt(f, q, fade=.3); [ball(.1, (a, -T - .05, b), mat("#e9b949", .2, 1), seg=16) for a, b in P]
@stuff("Glass", "glass", "clear see through")
def _(c): glass(shade(c, 1.15), .04, .75)
@stuff("Jelly", "glass", "wobbly sweet")
def _(c): m = lambda: mat(c, .08, trans=.8, absorb=.8, coat=1); f, _ = folder(m(), m(), paper=None, bevel=.19); pillow(f, .38, .9)
@stuff("Glazed Ceramic", "stone", "glossy pottery")
def _(c): m = lambda k: mat(ramp=[(.3, shade(c, .7 * k)), (.5, shade(c, k)), (.75, shade(c, 1.25))], scale=.5, detail=5, distort=1.2, rough=.08, coat=1, bump=.05, bscale=2); f, _ = folder(m(1), m(.85), paper="#f4eddf", bevel=.17); pillow(f, .14, .8); tube([(x, -T - .08, z) for x, z in inner(.45)], .035, mat("#5b3b26", .5), True, kind="POLY")
@stuff("Anodised", "metal", "brushed aluminium")
def _(c): m = lambda k: mat(shade(c, k), .3, 1, bump=.08, bscale=3, bstretch=(.3, 1, 60)); f, _ = folder(m(1.15), m(.95)); [cyl(.14, .06, (x, -T - .01, z), mat("#e8ebef", .25, 1), bevel=.02) for x in (-3.8, 3.8) for z in (.55, 4.2)]
@stuff("Mosaic", "stone", "tiles bathroom")
def _(c):
    folder(mat("#f3efe6", .9), mat(shade(c, .7), .4, coat=.5)); random.seed(7); ms = [mat(shade(c, k), .12, coat=1) for k in (.7, .85, 1, 1.12, 1.25)]; base_ = rect(.5, .5, .1, 0, 0, ms[0], r=.06, bevel=.03)
    base_.hide_render = True
    for i in range(-8, 9):
        for j in range(9):
            x, z = i * .54, .32 + j * .54
            if inside(x, z, .2): o = copy(base_, (x, -T - .04, z), m=random.choice(ms)); o.hide_render = False
@stuff("Marbled", "stone", "swirl paper ink")
def _(c): m = lambda: mat(ramp=[(.25, shade(c, .55)), (.42, c), (.5, "#fff6e4"), (.56, shade(c, 1.3)), (.8, shade(c, .8))], scale=.38, detail=3, distort=3.2, rough=.25, coat=.6); folder(m(), m())
@stuff("Sequin", "metal", "sparkle party glitter")
def _(c):
    folder(mat(shade(c, .5), .6), mat(shade(c, .7), .3, .6, coat=.5)); random.seed(9); ms = [mat(shade(c, k), .16, .9) for k in (.8, 1, 1.2)]; b0 = cyl(.21, .03, (0, 0, 0), ms[0], bevel=.008, v=20); b0.hide_render = True
    for j in range(17):
        for i in range(-13, 14):
            x, z = i * .32 + (j % 2) * .16, 4.45 - j * .26
            if inside(x, z, .14): o = copy(b0, (x, -T - .05 - j * .001, z), (R(90 + random.uniform(-14, 14)), 0, R(random.uniform(-14, 14))), 1, random.choice(ms)); o.hide_render = False
for name, (col, tags, fn) in MATS.items():
    for hn, h in HUES:
        n = f"{hn} {name}"; k = slug(n)
        if k in D: continue
        D[k] = lambda fn=fn, h=h: fn(h); META[k] = (n, col, tags + " material", slug(name), "")
