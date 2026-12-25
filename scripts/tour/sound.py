"""Original score and sound design for the tour films, all synthesised.

python3 scripts/tour/sound.py events.json outdir   (needs numpy)
Cues come from the films themselves, so sound and picture cannot drift."""
import json
import sys
import wave
import numpy as np

SR = 48000
films = json.load(open(sys.argv[1]))
# key shift, chord loop, drop (first full beat), style of the lead
BEDS = {
    "search": (0, [([53, 60, 63, 67], 29), ([49, 56, 60, 65], 25), ([56, 60, 63, 70], 32), ([51, 58, 63, 65], 27)], 5.0),
    "cutout": (3, [([49, 56, 60, 63], 25), ([53, 60, 63, 68], 29), ([51, 58, 62, 67], 27), ([56, 60, 63, 67], 32)], 5.5),
    "merge": (-2, [([53, 57, 60, 64], 29), ([57, 60, 64, 67], 33), ([50, 57, 60, 65], 26), ([55, 58, 62, 65], 31)], 3.5),
    "number": (2, [([56, 60, 63, 67], 32), ([53, 60, 63, 68], 29), ([49, 56, 60, 65], 25), ([51, 58, 63, 67], 27)], 3.5),
    "agent": (-3, [([53, 60, 63, 67], 29), ([56, 60, 63, 70], 32), ([51, 58, 63, 65], 27), ([49, 56, 60, 65], 25)], 6.5),
}


def tt(d):
    return np.arange(int(d * SR)) / SR


def filt(x, lo=None, hi=None, o=2):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones(len(f))
    if hi:
        g /= np.sqrt(1 + (f / hi) ** (2 * o))
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * o))
    return np.fft.irfft(X * g, len(x))


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def compose(name, length, events):
    rng = np.random.default_rng(len(name) * 7)
    noise = rng.standard_normal
    N = int(SR * length)
    mus, dr, fx, send = (np.zeros((N, 2)) for _ in range(4))
    shift, chords, drop = BEDS[name]
    logo = next(t for t, k in events if k == "logo")

    def add(bus, t, x, g=1.0, pan=0.0, rv=0.0):
        i = int(max(0, t) * SR)
        x = x[: max(0, N - i)]
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.414
        bus[i : i + len(x)] += x * g
        if rv:
            send[i : i + len(x)] += x * g * rv

    def tone(f, d, decay, bend=0.0):
        t = tt(d)
        return np.sin(2 * np.pi * np.cumsum(f * (1 + bend * np.exp(-t * 30))) / SR) * np.exp(-t * decay)

    def saw(f, d, det=0.0):
        p = (f * 2 ** (det / 1200) * tt(d) + rng.random()) % 1
        return 2 * p - 1

    def pluck(m, d=0.5, br=9):
        t = tt(d)
        x = sum(np.sin(2 * np.pi * hz(m) * k * t + k) * np.exp(-t * (5 + k * br)) / k**0.9 for k in range(1, 9))
        return x * np.minimum(1, t / 0.002)

    def pad(ms, d, cut, a=0.02, r=0.1):
        t = tt(d)
        x = np.zeros((len(t), 2))
        for m in ms:
            for j, dt in enumerate((-9, -3, 4, 10)):
                x[:, j % 2] += saw(hz(m), d, dt)
        e = np.minimum(1, t / a) * np.minimum(1, (d - t) / r)
        return np.stack([filt(x[:, i], 110, cut) for i in (0, 1)], 1) * e[:, None] / len(ms)

    def whoosh(d, up=True, peak=0.6):
        t = tt(d)
        k = t / d
        env = np.where(k < peak, (k / peak) ** 2.2, ((1 - k) / (1 - peak)) ** 1.6)
        x = noise(len(t))
        a, b = filt(x, 300, 1500), filt(x, 1800, 9000)
        return (a * (1 - k) + b * k * 0.9 if up else a * k + b * (1 - k) * 0.9) * env

    def snap(f=190.0, bright=9000, d=0.045):
        t = tt(d)
        return filt(noise(len(t)), 1500, bright) * np.exp(-t * 260) + 0.5 * np.sin(2 * np.pi * f * t) * np.exp(-t * 110)

    t = tt(0.4)
    kick = np.tanh(1.7 * (np.sin(2 * np.pi * (46 * t + 104 / 38 * (1 - np.exp(-38 * t)))) * np.exp(-7.5 * t) + 0.3 * filt(noise(len(t)), 2500) * np.exp(-t * 260)))
    t = tt(0.25)
    n = filt(noise(len(t)), 900, 7500)
    clap = 0.6 * n * sum(np.exp(-np.abs(t - d) * (190 if d < 0.02 else 21)) * (t >= d) for d in (0, 0.011, 0.022))
    t = tt(0.05)
    hat = filt(noise(len(t)), 7500) * np.exp(-t * 95)
    t = tt(0.2)
    ohat = filt(noise(len(t)), 7000) * np.exp(-t * 19)
    t = tt(1.8)
    boom = np.tanh(1.6 * np.sin(2 * np.pi * (36 * t + 2.6 * (1 - np.exp(-22 * t)))) * np.exp(-t * 2.8)) + 0.35 * filt(noise(len(t)), 120, 2600) * np.exp(-t * 8)

    # Bars are counted back from the drop, so the full beat lands on the cut.
    grid = drop % 0.5
    beats = np.arange(grid, logo - 0.01, 0.5)
    kicks = []
    for b in beats:
        n = round((b - drop) * 2)
        ch, root = chords[(n // 4) % 4]
        ch = [m + shift for m in ch]
        root += shift
        full = b >= drop - 0.01
        if n % 4 == 0 or b == beats[0]:
            d = min((4 - n % 4) * 0.5, logo - b)
            add(mus, b, pad(ch, d + 0.04, 2700 if full else 900), 0.2 if full else 0.15, rv=0.22)
        if full or n % 2 == 0:
            kicks.append(b)
            add(dr, b, kick, 0.88 if full else 0.5)
        for s in range(4):
            q = b + s * 0.125
            step = (n * 4 + s) % 16
            if q >= logo:
                continue
            if full or s % 2 == 0:
                add(dr, q, hat, (0.09 if s % 2 else 0.055) * (0.8 + 0.4 * rng.random()), 0.25 * (-1) ** s)
            if (full and step % 3 != 1) or (not full and step % 4 == 2):
                note = ch[[0, 2, 1, 3, 2, 1, 3, 2][step % 8]] + 12 + (12 if step in (6, 14) else 0)
                add(mus, q, pluck(note, 0.42, 11), 0.095, 0.5 * np.sin(step * 1.7), 0.45)
        if full:
            add(dr, b + 0.25, ohat, 0.08, 0.1, 0.12)
            if n % 2:
                add(dr, b, clap, 0.38, 0, 0.18)
            for s, o in ((0, 0), (1, 0), (1.5, 12 if n % 2 else 0)):
                q = b + s * 0.25
                if q < logo:
                    t = tt(0.24)
                    f = hz(root + o)
                    x = np.tanh(2.2 * (np.sin(2 * np.pi * f * t) + 0.35 * filt(saw(f * 2, 0.24), None, 700)))
                    add(mus, q, x * np.minimum(1, t / 0.004) * np.exp(-t * 5.5), 0.28 if s else 0.15)
    d = min(1.4, drop)
    k = tt(d) / d
    add(fx, drop - d, filt(noise(len(k)), 900, 9000) * k**3, 0.15)
    # The logo resolves on the home chord.
    ch, root = chords[0]
    tail = length - logo
    add(mus, logo, pad([m + shift for m in (root + 12, *ch, ch[0] + 24)], tail, 2100, 0.01, tail * 0.7), 0.27, rv=0.4)
    add(mus, logo, np.sin(2 * np.pi * hz(root + shift) * tt(tail)) * np.exp(-tt(tail) * 1.6), 0.34)
    for i, m in enumerate((ch[0] + 24, ch[2] + 24, ch[3] + 24, ch[0] + 36)):
        add(mus, logo + 0.12 + i * 0.125, pluck(m + shift, 1.3, 7), 0.13, (-1) ** i * 0.35, 0.8)

    scale = [60, 63, 65, 67, 70, 72, 75, 77]
    count = {}
    for at, kind in events:
        i = count[kind] = count.get(kind, -1) + 1
        side = rng.uniform(-0.35, 0.35)
        note = hz(scale[i % 8] + 24 + shift)
        if kind == "tick":
            add(fx, at, tone(note, 0.09, 60), 0.085, side, 0.15)
            add(fx, at, snap(), 0.13, side)
        elif kind == "step":
            add(fx, at, tone(hz(scale[i % 8] + 12 * (i // 8) + 12 + shift), 0.16, 26), 0.13, side, 0.25)
        elif kind == "type":
            add(fx, at, snap(170 + 60 * rng.random(), 7000), 0.26, side * 0.6, 0.04)
        elif kind == "key":
            add(fx, at, snap(120, 5200, 0.07), 0.6, side)
            add(fx, at, tone(hz(scale[i % 8] + 12 + shift), 0.22, 18), 0.15, side, 0.3)
            add(fx, at + 0.08, snap(260), 0.2, side)
        elif kind == "click":
            add(fx, at, snap(), 0.55)
            add(fx, at + 0.07, snap(260), 0.32)
            add(fx, at + 0.02, tone(note, 0.3, 14), 0.07, 0, 0.5)
        elif kind == "grab":
            add(fx, at, snap(240), 0.4)
            add(fx, at, tone(420, 0.16, 16, -0.4), 0.16, 0, 0.15)
        elif kind == "drop":
            add(fx, at, tone(150, 0.2, 20, 0.8), 0.45)
            add(fx, at, snap(140, 6000), 0.4)
        elif kind == "thud":
            add(fx, at, tone(120 + i * 18, 0.2, 18, 1.0), 0.55, side)
            add(fx, at, filt(noise(int(0.08 * SR)), 700, 5200) * np.exp(-tt(0.08) * 60), 0.35, side)
        elif kind == "page":
            t = tt(0.24)
            add(fx, at, filt(noise(len(t)), 1400, 8000) * np.sin(np.pi * t / 0.24) ** 2, 0.22, side, 0.1)
        elif kind in ("pop", "yes"):
            add(fx, at, tone(note / 2, 0.2, 18, -0.35), 0.2, side, 0.35)
            if kind == "yes":
                add(fx, at + 0.09, tone(note, 0.4, 9), 0.13, side, 0.5)
        elif kind == "no":
            add(fx, at, tone(196, 0.16, 14), 0.24)
            add(fx, at + 0.11, tone(147, 0.24, 12), 0.24, 0, 0.2)
        elif kind == "whip":
            add(fx, at - 0.02, whoosh(0.48, i % 2 == 0, 0.5), 0.24, 0.4 * (-1) ** i, 0.12)
        elif kind == "rise":
            add(fx, at, whoosh(0.6, True, 0.55), 0.2, 0, 0.15)
        elif kind == "slide":
            add(fx, at - 0.05, whoosh(0.6, i % 2 == 0, 0.5), 0.13, 0.3 * (-1) ** i)
        elif kind == "cut":
            add(fx, at - 0.12, whoosh(0.24, True, 0.55), 0.2, side)
            add(fx, at, tone(note / 2, 0.25, 14), 0.12, side, 0.35)
            add(fx, at, snap(110, 5000, 0.06), 0.4)
        elif kind == "impact":
            add(fx, at, boom, 0.5, 0, 0.22)
        elif kind == "burst":
            add(fx, at, boom, 0.38, 0, 0.2)
            add(fx, at, whoosh(0.8, False, 0.12), 0.32, 0, 0.3)
        elif kind == "pad":
            add(fx, at, whoosh(1.0, True, 0.6), 0.09, 0, 0.4)
        elif kind in ("dissolve", "scramble", "count", "work", "shuffle", "roll", "wire", "logo"):
            n, d, g = {"dissolve": (70, 1.0, 0.03), "scramble": (30, 0.75, 0.045), "count": (24, 0.7, 0.05), "work": (12, 0.5, 0.045), "shuffle": (14, 0.35, 0.05), "roll": (46, 1.15, 0.05), "wire": (30, 0.8, 0.04), "logo": (10, 0.35, 0.05)}[kind]
            for j in range(n):
                k = j / n
                if kind == "roll":
                    k = 0.5 + 0.5 * np.sign(k - 0.5) * abs(2 * k - 1) ** 0.4
                f = 1300 + 1700 * rng.random() if kind in ("scramble", "dissolve", "logo") else 1100 + 1500 * j / n
                add(fx, at + k * d, tone(f, 0.06, 70), g, rng.uniform(-0.8, 0.8), 0.3)
            if kind == "wire":
                t = tt(0.85)
                add(fx, at, np.sin(2 * np.pi * np.cumsum(180 + 620 * (t / 0.85) ** 2) / SR) * np.sin(np.pi * t / 0.85) ** 2, 0.09, 0, 0.35)
        else:
            raise ValueError(kind)

    duck = np.ones(N)
    dip = 1 - 0.6 * np.exp(-tt(0.34) * 11) * (1 - tt(0.34) / 0.34)
    for b in kicks:
        i = int(b * SR)
        m = min(len(dip), N - i)
        duck[i : i + m] = np.minimum(duck[i : i + m], dip[:m])
    mus *= duck[:, None]
    L = int(1.9 * SR)
    t = np.arange(L) / SR
    wet = np.zeros((N, 2))
    for ch in (0, 1):
        ir = filt(noise(L), 250, 6500) * np.exp(-t * 3.4) * np.minimum(1, t / 0.012)
        ir /= np.sqrt((ir**2).sum())
        wet[:, ch] = np.fft.irfft(np.fft.rfft(send[:, ch], N + L) * np.fft.rfft(ir, N + L), N + L)[:N]
    mix = mus * 0.85 + dr * 0.72 + fx * 0.9 + wet * 0.42
    for ch in (0, 1):
        X = np.fft.rfft(filt(mix[:, ch], 30, None))
        f = np.fft.rfftfreq(N, 1 / SR)
        db = -5 / (1 + (f / 135) ** 4) + 3 / (1 + (900 / np.maximum(f, 1)) ** 3)
        mix[:, ch] = np.fft.irfft(X * 10 ** (db / 20), N)
    mix = np.tanh(mix * 1.3)
    clock = np.arange(N) / SR
    mix *= (np.minimum(1, (length - clock) / 0.5) * np.minimum(1, clock / 0.004))[:, None]
    mix *= 0.89 / np.abs(mix).max()
    with wave.open(f"{sys.argv[2]}/{name}.wav", "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype("<i2").tobytes())


for film, data in films.items():
    compose(film, data["length"], data["events"])
    print(film, data["length"])
