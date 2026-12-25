"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Palette } from "lucide-react";
import {
  patternSvg,
  previewUrl,
  svgUri,
  type ImageBrief,
  type ListedBrief,
} from "@utilora/tool-registry/design";
import {
  HeroCopy,
  PauseButton,
  useFrames,
  type Copy,
  type Draw,
} from "./hero-parts";

type PatternBrief = Extract<ListedBrief, { body: string }>;
/* ---------- Textures: a wall lit by a lamp ---------- */

const VERTEX = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 R;
uniform vec3 L;
uniform vec3 O;
uniform float S;
uniform sampler2D A;
uniform sampler2D B;
out vec4 c;
const float TILE = 460.;
vec3 lit(sampler2D t, vec2 p) {
  vec2 uv = p / TILE;
  vec3 raw = texture(t, uv).rgb;
  float e = 1.4 / 512.;
  // Brightness stands in for height, so grain and joints catch the light.
  vec3 k = vec3(.3333);
  float hx = dot(texture(t, uv + vec2(e, 0.)).rgb - texture(t, uv - vec2(e, 0.)).rgb, k);
  float hy = dot(texture(t, uv + vec2(0., e)).rgb - texture(t, uv - vec2(0., e)).rgb, k);
  vec3 n = normalize(vec3(-hx * 3.2, -hy * 3.2, 1.));
  vec3 to = vec3(L.xy - p, 190.);
  float d = length(to);
  to /= d;
  float fall = 1. / (1. + pow(d / 520., 3.));
  float shine = pow(max(dot(n, normalize(to + vec3(0., 0., 1.))), 0.), 46.);
  vec3 base = raw * raw;
  vec3 col = base * (.07 + 1.75 * max(dot(n, to), 0.) * fall * vec3(1.06, 1., .92));
  col += shine * fall * .1 * L.z;
  // Pale materials stop short of white, so the headline stays readable.
  return sqrt(col / (1. + col * 1.3));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, R.y * S - gl_FragCoord.y) / S;
  float edge = smoothstep(O.z, O.z - 3., distance(p, O.xy));
  c = vec4(mix(lit(A, p), lit(B, p), edge), 1.);
}`;

export function TextureHero({
  items,
  ...copy
}: Copy & { items: ImageBrief[] }) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const paint = useRef<Draw>(() => {});
  const show = useRef<(index: number, x?: number, y?: number) => void>(
    () => {},
  );
  const draw = useCallback<Draw>((dt, p) => paint.current(dt, p), []);
  const once = useFrames(stage, playing, draw);
  const item = items[at]!;

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl2", { antialias: false });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    // The plain picture behind the canvas stays when this fails.
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(gl.getAttribLocation(program, "a"));
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const [R, L, O, scale] = [
      uniform("R"),
      uniform("L"),
      uniform("O"),
      uniform("S"),
    ];
    gl.uniform1i(uniform("B"), 1);

    let gone = false;
    let time = 0;
    let latest = 0;
    let open = { x: 0, y: 0, r: 1e5 };
    let shown: WebGLTexture | undefined;
    const loaded = new Map<number, Promise<WebGLTexture>>();
    const load = (index: number) => {
      let ready = loaded.get(index);
      if (!ready) {
        ready = (async () => {
          const image = new Image();
          image.src = previewUrl("textures", items[index]!);
          await image.decode();
          const texture = gl.createTexture();
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            image,
          );
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.LINEAR_MIPMAP_LINEAR,
          );
          return texture;
        })();
        loaded.set(index, ready);
      }
      return ready;
    };
    show.current = (index, x = 0, y = 0) => {
      latest = index;
      load(index).then(
        (texture) => {
          if (gone || latest !== index) return;
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, shown ?? texture);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          open = { x, y, r: shown ? 0 : 1e5 };
          shown = texture;
          once();
        },
        () => loaded.delete(index),
      );
    };
    paint.current = (dt, p) => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!shown || !w || !h) return;
      const s = Math.min(1.25, devicePixelRatio, 1600 / w);
      const [width, height] = [Math.round(w * s), Math.round(h * s)];
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
        gl.viewport(0, 0, width, height);
      }
      time += dt;
      // No time passes in a single frame, so the new material is just there.
      open.r = dt ? Math.min(1e5, open.r * (1 + dt * 3.4) + dt * 520) : 1e5;
      const idleX = w * (0.5 + 0.38 * Math.cos(time * 0.45 + 2.6));
      const idleY = h * (0.5 + 0.34 * Math.sin(time * 0.62 + 0.4));
      gl.uniform2f(R, w, h);
      gl.uniform1f(scale, s);
      gl.uniform3f(
        L,
        idleX + (p.x - idleX) * p.near,
        idleY + (p.y - idleY) * p.near,
        1,
      );
      gl.uniform3f(O, open.x, open.y, open.r);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      el.dataset.ready = "";
    };
    show.current(0);
    return () => {
      gone = true;
      paint.current = () => {};
      show.current = () => {};
      // The canvas can be used again after a strict-mode remount.
      for (const texture of loaded.values())
        texture.then((t) => gl.deleteTexture(t)).catch(() => {});
      gl.deleteProgram(program);
    };
  }, [items, once]);

  return (
    <div className="grad-screen">
      <section
        ref={stage}
        className="grad-stage lamp"
        aria-labelledby="hero-title"
        style={
          {
            "--material": `url(${previewUrl("textures", item)})`,
          } as CSSProperties
        }
      >
        <canvas ref={canvas} aria-hidden="true" />
        <HeroCopy {...copy} />
        <div className="grad-stage-bar">
          <div role="group" aria-label="Wall material">
            {items.map((g, i) => (
              <button
                key={g.id}
                className="lamp-ball"
                aria-pressed={i === at}
                aria-label={`Show ${g.name}`}
                title={g.name}
                style={{
                  backgroundImage: `url(${previewUrl("textures", g)})`,
                }}
                onClick={(event) => {
                  if (i === at) return;
                  const ball = event.currentTarget.getBoundingClientRect();
                  const box = stage.current!.getBoundingClientRect();
                  setAt(i);
                  show.current(
                    i,
                    ball.left + ball.width / 2 - box.left,
                    ball.top + ball.height / 2 - box.top,
                  );
                }}
              />
            ))}
          </div>
          <Link href={`/design/textures/${item.id}`}>{item.name}</Link>
          <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
        </div>
      </section>
    </div>
  );
}

/* ---------- Patterns: a quilt that turns its patches ---------- */

const CLOTHS = [
  ["#1b1b1f", "#d3fa72", "#ff6b4a", "#f7f3e8", "#5b4bff"],
  ["#0f3d3e", "#ffd166", "#ef476f", "#e9f5ee", "#1fb39a"],
  ["#2a1a5e", "#ff9ecb", "#ffd23f", "#f4efff", "#ff5d3b"],
  ["#12263f", "#7cc6fe", "#f7b32b", "#fdf6e3", "#e4572e"],
  ["#3b0d2c", "#ffb3a7", "#c8f560", "#fff1ec", "#d81e5b"],
];
const PATCHES = 60;

export function PatternHero({
  items,
  ...copy
}: Copy & { items: PatternBrief[] }) {
  const stage = useRef<HTMLElement>(null);
  const [cloth, setCloth] = useState(0);
  const [playing, setPlaying] = useState(true);
  const quilt = useRef({ wait: 1, under: -1 });
  const count = items.length;

  const draw = useCallback<Draw>(
    (dt, p) => {
      if (!dt) return;
      const cells = [
        ...stage.current!.querySelectorAll<HTMLElement>(".quilt-patch"),
      ].filter((cell) => cell.offsetWidth);
      if (!cells.length) return;
      const turn = (cell: HTMLElement) => {
        const turns = Number(cell.dataset.turns ?? 0) + 1;
        cell.dataset.turns = `${turns}`;
        const face = cell.firstElementChild!.children[turns % 2] as HTMLElement;
        const next = Math.floor(Math.random() * count);
        face.style.background = `var(--p${next})`;
        cell.style.setProperty("--turn", `${turns * 180}deg`);
      };
      const state = quilt.current;
      const size = cells[0]!.offsetWidth;
      let under = -1;
      cells.forEach((cell, i) => {
        const dx = p.x - cell.offsetLeft - size / 2;
        const dy = p.y - cell.offsetTop - size / 2;
        if (p.near > 0.3 && Math.max(Math.abs(dx), Math.abs(dy)) < size / 2)
          under = i;
        const near =
          p.near * Math.max(0, 1 - Math.hypot(dx, dy) / (size * 2.4)) ** 2;
        const value = near < 0.01 ? "0" : near.toFixed(2);
        if (cell.style.getPropertyValue("--near") !== value)
          cell.style.setProperty("--near", value);
      });
      if (under >= 0 && under !== state.under) turn(cells[under]!);
      state.under = under;
      state.wait -= dt;
      if (state.wait < 0) {
        state.wait = 0.55;
        turn(cells[Math.floor(Math.random() * cells.length)]!);
      }
    },
    [count],
  );
  useFrames(stage, playing, draw);

  const colors = CLOTHS[cloth]!;
  const patches = Object.fromEntries(
    items.map((pattern, i) => {
      // Each patch starts on another colour, so neighbours stay apart.
      const own = pattern.colors.map((_, n) => colors[(i + n * 2) % 5]!);
      const svg = patternSvg(pattern, own, Math.max(1, 44 / pattern.width));
      return [`--p${i}`, `url("${svgUri(svg)}")`];
    }),
  );
  return (
    <section
      ref={stage}
      className="quilt"
      aria-labelledby="hero-title"
      style={patches as CSSProperties}
    >
      <HeroCopy {...copy}>
        <button
          className="hero-ghost"
          onClick={() => setCloth((cloth + 1) % CLOTHS.length)}
        >
          <Palette size={18} aria-hidden="true" /> New colours
        </button>
        <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
      </HeroCopy>
      {Array.from({ length: PATCHES }, (_, i) => (
        <span
          key={i}
          className="quilt-patch"
          aria-hidden="true"
          style={{ "--i": i } as CSSProperties}
        >
          <span>
            <i style={{ background: `var(--p${(i * 7) % count})` }} />
            <i style={{ background: `var(--p${(i * 5 + 3) % count})` }} />
          </span>
        </span>
      ))}
    </section>
  );
}

/* ---------- Wallpapers: screens that light the room ---------- */

export function WallpaperHero({
  items,
  ...copy
}: Copy & { items: ImageBrief[] }) {
  const stage = useRef<HTMLElement>(null);
  const [[at, before], setAt] = useState<[number, number?]>([0]);
  const [playing, setPlaying] = useState(true);
  const time = useRef(0);
  const draw = useCallback<Draw>((dt, p) => {
    const el = stage.current!;
    time.current += dt;
    const idleX = Math.sin(time.current * 0.4) * 0.35;
    const idleY = Math.cos(time.current * 0.3) * 0.25;
    const x = (p.x / el.clientWidth) * 2 - 1;
    const y = (p.y / el.clientHeight) * 2 - 1;
    el.style.setProperty("--px", (idleX + (x - idleX) * p.near).toFixed(4));
    el.style.setProperty("--py", (idleY + (y - idleY) * p.near).toFixed(4));
  }, []);
  useFrames(stage, playing, draw);
  const item = items[at]!;
  // The last picture stays underneath while the new one fades in.
  const layers = before === undefined ? [at] : [before, at];
  const picture = (wide: 500 | 1280) =>
    layers.map((i) => (
      <img
        key={items[i]!.id}
        src={previewUrl("wallpapers", items[i]!, wide)}
        alt=""
        decoding="async"
      />
    ));
  return (
    <div className="grad-screen">
      <section
        ref={stage}
        className="grad-stage room"
        aria-labelledby="hero-title"
      >
        <div className="room-glow" aria-hidden="true">
          {picture(500)}
        </div>
        <HeroCopy {...copy} />
        <div className="room-desk" aria-hidden="true">
          <span className="room-screen is-tablet">{picture(1280)}</span>
          <span className="room-screen is-monitor">{picture(1280)}</span>
          <span className="room-screen is-phone">{picture(1280)}</span>
        </div>
        <div className="grad-stage-bar">
          <div role="group" aria-label="Wallpaper on the screens">
            {items.map((g, i) => (
              <button
                key={g.id}
                aria-pressed={i === at}
                aria-label={`Show ${g.name}`}
                onClick={() => i !== at && setAt([i, at])}
              >
                <img src={previewUrl("wallpapers", g, 500)} alt="" />
              </button>
            ))}
          </div>
          <Link href={`/design/wallpapers/${item.id}`}>
            <span>{item.name}</span>
            <small>by {item.author}</small>
          </Link>
          <PauseButton playing={playing} toggle={() => setPlaying(!playing)} />
        </div>
      </section>
    </div>
  );
}
