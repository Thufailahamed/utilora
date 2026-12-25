"use client";

import Link from "next/link";
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ImagePlus, Sparkles } from "lucide-react";
import {
  previewUrl,
  svgUri,
  vectorSvg,
  type FontBrief,
  type ImageBrief,
  type Vector,
} from "@utilora/tool-registry/design";
import { motionOff } from "@/components/home/motion";
import { loadFont } from "@/lib/design-browser";
import { FontSample } from "./art";
import {
  HeroCopy,
  PauseButton,
  useFrames,
  type Copy,
  type Draw,
} from "./hero-parts";

/* ---------- Icons: a field that swells and takes colour ---------- */

const RAINBOW = ["#5b4bff", "#ff6b4a", "#14a37f", "#e0449b", "#e39b12"];
const INKS: [name: string, colors: string[]][] = [
  ["Every colour", RAINBOW],
  ["Violet", ["#5b4bff"]],
  ["Coral", ["#ff6b4a"]],
  ["Green", ["#14a37f"]],
  ["Pink", ["#e0449b"]],
  ["Amber", ["#e39b12"]],
];

export function IconHero({ items, ...copy }: Copy & { items: Vector[] }) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ink, setInk] = useState(0);
  const [playing, setPlaying] = useState(true);
  const sprites = useRef<HTMLImageElement[]>([]);
  const tint = useRef<HTMLCanvasElement>(null);
  const time = useRef(0);
  const colors = INKS[ink]![1];

  const draw = useCallback<Draw>(
    (dt, p) => {
      const el = canvas.current!;
      const { clientWidth: w, clientHeight: h } = el;
      const icons = sprites.current;
      if (!icons.length || !w) return;
      time.current += dt;
      const s = Math.min(2, devicePixelRatio);
      if (el.width !== Math.round(w * s) || el.height !== Math.round(h * s)) {
        el.width = Math.round(w * s);
        el.height = Math.round(h * s);
      }
      tint.current ??= Object.assign(document.createElement("canvas"), {
        width: 160,
        height: 160,
      });
      const brush = tint.current.getContext("2d")!;
      const c = el.getContext("2d")!;
      c.setTransform(s, 0, 0, s, 0, 0);
      c.clearRect(0, 0, w, h);
      const gap = w < 760 ? 62 : 84;
      const reach = gap * 3.1;
      const base = gap * 0.34;
      const columns = Math.ceil(w / gap);
      const rows = Math.ceil(h / gap);
      const lit: [x: number, y: number, near: number, index: number][] = [];
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
          const x = (column + 0.5) * gap + (w - columns * gap) / 2;
          const y = (row + 0.5) * gap + (h - rows * gap) / 2;
          const index = (row * 17 + column * 5) % icons.length;
          const near =
            p.near * Math.max(0, 1 - Math.hypot(x - p.x, y - p.y) / reach) ** 2;
          if (near > 0.01) {
            lit.push([x, y, near, index]);
            continue;
          }
          // A slow swell crosses the field while nothing touches it.
          const swell = Math.sin(
            time.current * 1.3 - column * 0.45 - row * 0.3,
          );
          const size = base * (1 + 0.16 * swell);
          c.globalAlpha = 0.5 + 0.22 * swell;
          c.drawImage(icons[index]!, x - size / 2, y - size / 2, size, size);
        }
      // The nearest icon is drawn last, on top of its neighbours.
      lit.sort((a, b) => a[2] - b[2]);
      for (const [x, y, near, index] of lit) {
        const away = Math.hypot(x - p.x, y - p.y) || 1;
        const push = Math.sin(Math.min(1, away / reach) * Math.PI) * gap * 0.5;
        const size = base * (1 + near * 2.3);
        const left = x + ((x - p.x) / away) * push * p.near - size / 2;
        const top = y + ((y - p.y) / away) * push * p.near - size / 2;
        c.globalAlpha = 0.5 * (1 - Math.min(1, near * 5));
        c.drawImage(icons[index]!, left, top, size, size);
        brush.globalCompositeOperation = "copy";
        brush.drawImage(icons[index]!, 0, 0, 160, 160);
        brush.globalCompositeOperation = "source-in";
        brush.fillStyle = colors[index % colors.length]!;
        brush.fillRect(0, 0, 160, 160);
        c.globalAlpha = Math.min(1, near * 5);
        c.drawImage(tint.current, left, top, size, size);
      }
    },
    [colors],
  );
  const once = useFrames(stage, playing, draw);

  useEffect(() => {
    let live = true;
    Promise.allSettled(
      items.map(async (vector) => {
        const image = new Image();
        // Mid grey reads on both themes; colour is added near the pointer.
        image.src = svgUri(vectorSvg(vector, { color: "#8a8a86", size: 160 }));
        await image.decode();
        return image;
      }),
    ).then((all) => {
      if (!live) return;
      sprites.current = all.flatMap((r) =>
        r.status === "fulfilled" ? [r.value] : [],
      );
      canvas.current!.dataset.ready = "";
      once();
    });
    return () => {
      live = false;
    };
  }, [items, once]);

  return (
    <section
      ref={stage}
      className="open-stage field"
      aria-labelledby="hero-title"
    >
      <canvas ref={canvas} aria-hidden="true" />
      <HeroCopy {...copy}>
        <div className="field-inks" role="group" aria-label="Icon colour">
          {INKS.map(([name, [first, ...rest]], i) => (
            <button
              key={name}
              aria-label={name}
              title={name}
              aria-pressed={i === ink}
              onClick={() => setInk(i)}
            >
              <span
                style={{
                  background: rest.length
                    ? `conic-gradient(${[first, ...rest, first].join(",")})`
                    : first,
                }}
              />
            </button>
          ))}
        </div>
        <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
      </HeroCopy>
    </section>
  );
}

/* ---------- Illustrations: stickers to throw around ---------- */

type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  spin: number;
};

export function StickerHero({
  items,
  ...copy
}: Copy & { items: { set: string; vector: Vector }[] }) {
  const stage = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(true);
  const world = useRef({ bodies: [] as Body[], w: 0, h: 0, held: -1, time: 0 });
  const hand = useRef({ x: 0, y: 0 });

  const draw = useCallback<Draw>(
    (dt, p) => {
      const el = stage.current!;
      const pieces = el.querySelectorAll<HTMLElement>(".sticker");
      const block = el.querySelector<HTMLElement>(".grad-stage-copy")!;
      const { clientWidth: w, clientHeight: h } = el;
      if (!w) return;
      const state = world.current;
      const { bodies } = state;
      const size = w < 760 ? 34 : Math.min(66, 40 + w / 70);
      const copyBox = {
        left: block.offsetLeft - 8,
        right: block.offsetLeft + block.offsetWidth + 8,
        top: block.offsetTop - 8,
        bottom: block.offsetTop + block.offsetHeight + 8,
      };
      // Too narrow for a sticker beside the copy: close the gap to the edges.
      if (copyBox.left < size * 2.5) {
        copyBox.left = -1e4;
        copyBox.right = 1e4;
      }
      // The second box keeps the breadcrumb clear.
      const boxes = [
        copyBox,
        { left: -1e4, right: 250, top: -1e4, bottom: 72 },
      ];
      /** Keeps bodies inside the stage, off the copy and off each other. */
      const separate = () => {
        bodies.forEach((a, i) => {
          for (const b of bodies.slice(i + 1)) {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const away = Math.hypot(dx, dy) || 0.01;
            const deep = a.r + b.r - away;
            if (deep <= 0) continue;
            const [nx, ny] = [dx / away, dy / away];
            a.x -= nx * deep * 0.5;
            a.y -= ny * deep * 0.5;
            b.x += nx * deep * 0.5;
            b.y += ny * deep * 0.5;
            const hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (hit <= 0) continue;
            a.vx -= nx * hit * 0.85;
            a.vy -= ny * hit * 0.85;
            b.vx += nx * hit * 0.85;
            b.vy += ny * hit * 0.85;
            a.spin -= hit * 0.12;
            b.spin += hit * 0.12;
          }
        });
        for (const b of bodies) {
          for (const box of boxes) {
            const cx = Math.max(box.left, Math.min(box.right, b.x));
            const cy = Math.max(box.top, Math.min(box.bottom, b.y));
            let nx = b.x - cx;
            let ny = b.y - cy;
            let away = Math.hypot(nx, ny);
            if (away < b.r) {
              if (!away) {
                // Inside the copy: leave by the nearest side.
                const sides = [
                  [b.x - box.left, -1, 0],
                  [box.right - b.x, 1, 0],
                  [b.y - box.top, 0, -1],
                  [box.bottom - b.y, 0, 1],
                ] as const;
                const side = [...sides].sort((m, n) => m[0] - n[0])[0]!;
                nx = side[1];
                ny = side[2];
                away = -side[0];
              } else {
                nx /= away;
                ny /= away;
              }
              b.x += nx * (b.r - away);
              b.y += ny * (b.r - away);
              const into = b.vx * nx + b.vy * ny;
              if (into < 0) {
                b.vx -= nx * into * 1.7;
                b.vy -= ny * into * 1.7;
              }
            }
          }
          if (b.x < b.r || b.x > w - b.r) {
            b.x = Math.max(b.r, Math.min(w - b.r, b.x));
            b.vx *= -0.7;
          }
          if (b.y < b.r || b.y > h - b.r) {
            b.y = Math.max(b.r, Math.min(h - b.r, b.y));
            b.vy *= -0.7;
          }
        }
      };

      if (state.w !== w || state.h !== h) {
        const free = w * h - block.offsetWidth * block.offsetHeight;
        const count = Math.max(
          8,
          Math.min(items.length, Math.round(free / 23e3)),
        );
        state.w = w;
        state.h = h;
        state.held = -1;
        state.bodies.length = 0;
        // The golden angle spreads them evenly around the copy.
        for (let i = 0; i < count; i++) {
          const turn = i * 2.39996;
          const out = 0.34 + 0.16 * ((i * 7) % 5) * 0.25;
          bodies.push({
            x: w * (0.5 + Math.cos(turn) * out * 1.3),
            y: h * (0.5 + Math.sin(turn) * out * 1.2),
            vx: 0,
            vy: 0,
            r: size * (0.82 + ((i * 5) % 7) * 0.06),
            angle: ((i * 37) % 50) - 25,
            spin: 0,
          });
        }
        for (let i = 0; i < 160; i++) separate();
        el.dataset.ready = "";
      }

      state.time += dt;
      bodies.forEach((b, i) => {
        if (!dt) return;
        if (i === state.held) {
          // A held sticker chases the hand, so letting go throws it.
          b.vx = (hand.current.x - b.x) * 14;
          b.vy = (hand.current.y - b.y) * 14;
        } else {
          const drift = state.time * 0.5 + i * 1.7;
          b.vx += Math.cos(drift) * 16 * dt;
          b.vy += Math.sin(drift * 1.2) * 16 * dt;
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const away = Math.hypot(dx, dy) || 1;
          const reach = b.r + 60;
          if (state.held < 0 && p.near > 0.3 && away < reach) {
            const force = (1 - away / reach) * 1500 * dt;
            b.vx += (dx / away) * force;
            b.vy += (dy / away) * force;
          }
          const calm = Math.exp(-dt * 0.9);
          b.vx *= calm;
          b.vy *= calm;
        }
        b.spin *= Math.exp(-dt * 1.6);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.spin * dt + b.vx * dt * 0.12;
      });
      if (dt) separate();
      pieces.forEach((piece, i) => {
        const b = bodies[i];
        piece.hidden = !b;
        if (!b) return;
        piece.style.width = piece.style.height = `${b.r * 1.7}px`;
        piece.style.transform = `translate(${(b.x - b.r * 0.85).toFixed(1)}px, ${(b.y - b.r * 0.85).toFixed(1)}px) rotate(${b.angle.toFixed(1)}deg)`;
      });
    },
    [items.length],
  );
  const once = useFrames(stage, playing, draw);

  const point = (event: React.PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    hand.current = {
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    };
  };
  const drop = () => {
    world.current.held = -1;
    delete stage.current!.dataset.held;
  };
  return (
    <section
      ref={stage}
      className="open-stage toss"
      aria-labelledby="hero-title"
      onPointerDown={(event) => {
        const piece = (event.target as HTMLElement).closest(".sticker");
        if (!piece || event.button) return;
        point(event);
        piece.setPointerCapture(event.pointerId);
        world.current.held = Number(piece.getAttribute("data-at"));
        stage.current!.dataset.held = "";
      }}
      onPointerMove={(event) => world.current.held >= 0 && point(event)}
      onPointerUp={drop}
      onPointerCancel={drop}
    >
      {items.map(({ vector }, i) => (
        <img
          key={i}
          className="sticker"
          data-at={i}
          src={svgUri(vectorSvg(vector, { size: 160 }))}
          alt=""
          draggable={false}
        />
      ))}
      <HeroCopy {...copy}>
        <button
          className="hero-ghost"
          onClick={() => {
            const still = !playing || motionOff();
            const { bodies, w, h } = world.current;
            for (const b of bodies)
              if (still) {
                b.x = Math.random() * w;
                b.y = Math.random() * h;
              } else {
                const turn = Math.random() * Math.PI * 2;
                b.vx = Math.cos(turn) * 900;
                b.vy = Math.sin(turn) * 900;
                b.spin = (Math.random() - 0.5) * 500;
              }
            if (still) once();
          }}
        >
          <Sparkles size={18} aria-hidden="true" /> Shake them
        </button>
        <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
      </HeroCopy>
    </section>
  );
}

/* ---------- Fonts: a headline that cannot settle on one ---------- */

const CARDS = [
  ["#d3fa72", "#1b1b1f"],
  ["#5b4bff", "#ffffff"],
  ["#ff7a5c", "#1b1b1f"],
  ["#1b1b1f", "#d3fa72"],
  ["#ffb3d9", "#3b0d2c"],
  ["#0f3d3e", "#ffd166"],
  ["#f3e9d2", "#1b1b1f"],
];

export function FontHero({ items, ...copy }: Copy & { items: FontBrief[] }) {
  const stage = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(true);
  const faces = useRef<string[]>([]);
  const state = useRef({ wait: 0, over: -1, first: true });

  const draw = useCallback<Draw>((dt, p) => {
    const ready = faces.current;
    if (!ready.length) return;
    const letters = [
      ...stage.current!.querySelectorAll<HTMLElement>("[data-glyph]"),
    ];
    const s = state.current;
    const dress = (letter: HTMLElement, face: string) => {
      letter.style.fontFamily = `"${face}", sans-serif`;
      if (dt)
        letter.animate(
          [
            { transform: "translateY(0.16em) scaleY(0.72) rotate(-5deg)" },
            { transform: "none" },
          ],
          { duration: 420, easing: "cubic-bezier(0.3, 1.6, 0.5, 1)" },
        );
    };
    if (s.first) {
      s.first = false;
      letters.forEach((letter, i) =>
        dress(letter, ready[(i * 5 + 1) % ready.length]!),
      );
    }
    if (!dt) return;
    const any = () => ready[Math.floor(Math.random() * ready.length)]!;
    let over = -1;
    if (p.near > 0.3) {
      const box = stage.current!.getBoundingClientRect();
      over = letters.findIndex((letter) => {
        const b = letter.getBoundingClientRect();
        const [x, y] = [p.x + box.left, p.y + box.top];
        return x > b.left && x < b.right && y > b.top && y < b.bottom;
      });
    }
    if (over >= 0 && over !== s.over) dress(letters[over]!, any());
    s.over = over;
    s.wait -= dt;
    if (s.wait < 0) {
      s.wait = 0.38;
      dress(letters[Math.floor(Math.random() * letters.length)]!, any());
    }
  }, []);
  const once = useFrames(stage, playing, draw);

  useEffect(() => {
    let live = true;
    Promise.allSettled(items.map(loadFont)).then((all) => {
      if (!live) return;
      faces.current = all.flatMap((r) =>
        r.status === "fulfilled" ? [r.value] : [],
      );
      once();
    });
    return () => {
      live = false;
    };
  }, [items, once]);

  const words = copy.title.split(" ");
  // Two lines of similar length, whatever the letters measure.
  const half = Math.ceil(words.length / 2);
  return (
    <section
      ref={stage}
      className="open-stage type"
      aria-labelledby="hero-title"
    >
      <HeroCopy
        {...copy}
        heading={
          <>
            <span className="sr-only">{copy.title}</span>
            {[words.slice(0, half), words.slice(half)].map((line, i) => (
              <span key={i} className="type-line" aria-hidden="true">
                {line.map((word, j) => (
                  <Fragment key={j}>
                    {j > 0 && " "}
                    <span>
                      {Array.from(word, (letter, k) => (
                        <span key={k} data-glyph>
                          {letter}
                        </span>
                      ))}
                    </span>
                  </Fragment>
                ))}
              </span>
            ))}
          </>
        }
      >
        <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
      </HeroCopy>
      <ul className="type-fan" aria-label="Featured fonts">
        {items.slice(0, CARDS.length).map((font, i) => (
          <li
            key={font.id}
            style={
              {
                "--at": i - 3,
                "--far": Math.abs(i - 3),
                background: CARDS[i]![0],
                color: CARDS[i]![1],
              } as CSSProperties
            }
          >
            <Link href={`/design/fonts/${font.id}`}>
              <FontSample font={font} text="Aa" size={92} />
              <span>{font.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Mockups: your picture on every device ---------- */

const SHOTS: [name: string, src: string][] = [
  ["Carnival", "carnival-liquid"],
  ["Orchid", "orchid-horizon"],
  ["Lagoon", "lagoon-beams"],
  ["Magma", "magma-ember"],
  ["Jade", "jade-silk"],
].map(([name, id]) => [name!, `/gradients/previews/${id}.webp`]);

function Device({ item, shot }: { item: ImageBrief; shot: string }) {
  const s = item.screen!;
  const percent = (n: number) => `${n * 100}%`;
  // Drawn frames are see-through and go above the picture. Photographed ones
  // go below it, with a mask for their corners and camera.
  const above = s.r !== undefined;
  const frame = (
    <img src={previewUrl("mockups", item)} alt="" className="device-frame" />
  );
  return (
    <span
      className={`device is-${item.kind.toLowerCase()}`}
      style={{ aspectRatio: `${item.width} / ${item.height}` }}
    >
      {!above && frame}
      <span
        className="device-screen"
        style={{
          left: percent(s.x),
          top: percent(s.y),
          width: percent(s.w),
          height: percent(s.h),
          borderRadius: s.round ? "50%" : undefined,
        }}
      >
        <img key={shot} src={shot} alt="" />
        {s.mask && <img src={s.mask} alt="" className="device-mask" />}
      </span>
      {above && frame}
    </span>
  );
}

export function MockupHero({ items, ...copy }: Copy & { items: ImageBrief[] }) {
  const stage = useRef<HTMLElement>(null);
  const [shot, setShot] = useState(SHOTS[0]![1]);
  const [own, setOwn] = useState("");
  const [status, say] = useState("");
  const [playing, setPlaying] = useState(true);
  const time = useRef(0);
  const draw = useCallback<Draw>((dt, p) => {
    const el = stage.current!;
    time.current += dt;
    const idleX = Math.sin(time.current * 0.5) * 0.4;
    const idleY = Math.cos(time.current * 0.4) * 0.4;
    const x = (p.x / el.clientWidth) * 2 - 1;
    const y = (p.y / el.clientHeight) * 2 - 1;
    el.style.setProperty("--px", (idleX + (x - idleX) * p.near).toFixed(4));
    el.style.setProperty("--py", (idleY + (y - idleY) * p.near).toFixed(4));
    el.style.setProperty("--bob", Math.sin(time.current * 0.9).toFixed(4));
  }, []);
  useFrames(stage, playing, draw);
  useEffect(() => () => URL.revokeObjectURL(own), [own]);

  async function choose(file?: File) {
    if (!file) return;
    if (file.size > 16_000_000 || !/^image\/(png|jpeg|webp)$/.test(file.type))
      return say("Choose a PNG, JPEG or WebP under 16 MB.");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
    } catch {
      URL.revokeObjectURL(url);
      return say("This picture did not open. Try another file.");
    }
    setOwn(url);
    setShot(url);
    say("Your picture is on every screen. It was not uploaded.");
  }

  return (
    <section
      ref={stage}
      className="open-stage desk"
      aria-labelledby="hero-title"
    >
      <div className="desk-glow" aria-hidden="true">
        <img key={shot} src={shot} alt="" />
      </div>
      <HeroCopy {...copy}>
        <label className="hero-ghost dsn-file">
          <ImagePlus size={18} aria-hidden="true" /> Try your screenshot
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
        <div className="desk-shots" role="group" aria-label="Screen picture">
          {SHOTS.map(([name, src]) => (
            <button
              key={src}
              aria-label={name}
              title={name}
              aria-pressed={shot === src}
              onClick={() => setShot(src)}
            >
              <img src={src} alt="" />
            </button>
          ))}
        </div>
        <p role="status" className="hero-note">
          {status}
        </p>
      </HeroCopy>
      <div className="desk-devices" aria-hidden="true">
        {items.map((item) => (
          <Device key={item.id} item={item} shot={shot} />
        ))}
      </div>
    </section>
  );
}
