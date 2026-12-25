// Utilora Studio: original procedural gradients. One small shader per family and
// one palette per design. The same code renders the library files
// (scripts/gradients/studio.ts), live motion and native-size exports in the
// browser, so every surface shows the same artwork.
import { oklab, STUDIO_FAMILIES } from "./index.ts";

export type StudioFamily = (typeof STUDIO_FAMILIES)[number]["slug"];

/** Five stops each, ordered from shadow to highlight. */
const NIGHT: Record<string, string> = {
  Peony: "#0b0208 #5c0f3a #d92f7f #f79ac4 #fff4f8",
  Cobalt: "#02030d #0a1f8f #2f5bff #9db8ff #f3f6ff",
  Coral: "#0d0403 #6b1712 #f0503c #ffa98f #fff1ea",
  Orchid: "#05020f #2a1c9e #8a4dff #e3a8ff #fff3fd",
  Jade: "#010a08 #06463b #12a67f #8df0c4 #f3fff6",
  Marigold: "#0c0501 #6e2503 #f07a0a #ffcb62 #fffbe6",
  Glacier: "#01060d #0b3a63 #2d9bd8 #a4e3f7 #f6fdff",
  Magma: "#080104 #4b0a3f #d8264d #ff8b3d #ffeeb0",
  Citrus: "#040702 #2f4a06 #8fbf1a #d9f56b #fbffe4",
  Dusk: "#04040f #26306f #a24b9e #ff8f7a #ffe6c4",
  Lagoon: "#01070f #06416e #0fa3a8 #8be8b0 #f8ffd9",
  Rosewood: "#070304 #3d1a22 #9c4a4f #e0a38f #fbeee2",
  Ultraviolet: "#030110 #2207a8 #7a1cff #ff4fd8 #ffe3f6",
  Champagne: "#080604 #4a3521 #a98254 #e6cda0 #fffaf0",
  Steel: "#030405 #1f2a36 #5f7488 #b7c6d3 #ffffff",
};
const DAY: Record<string, string> = {
  Sorbet: "#ff8fa8 #ffb58a #ffe3b0 #ffd0e6 #fff7f2",
  Meadow: "#5fa46a #a9cf7e #e8efb2 #bfdcf2 #fbfdf4",
  Powder: "#7fa6e8 #a9c8f5 #d9e6fb #f3d9ec #ffffff",
  Lilac: "#8f7be8 #bda6f3 #e6cdf7 #ffd9e4 #fffafd",
  Apricot: "#f2743f #ffa667 #ffd09b #ffeacb #fffaf2",
  Seafoam: "#2fa99a #7fd3bd #c3efd7 #e6f6f2 #ffffff",
  Opal: "#79b9d6 #b9a5e6 #f6bfd3 #ffe5bd #f5fff8",
  Dune: "#b98a63 #d9b48c #efd8b8 #e9dcd3 #fffcf6",
  Riviera: "#1f6fe0 #55b7ee #b5ecec #ffe9b8 #ffb48c",
  Blossom: "#d84a86 #f48db2 #ffc6d6 #ffe7e4 #fffaf8",
  Limeade: "#6fb52c #b6e04f #e8f9a0 #fdf6b8 #ffffff",
  Porcelain: "#8e9bb0 #bcc6d4 #dfe5ec #f2ece6 #ffffff",
};
const SPECTRUM: Record<string, string> = {
  Carnival: "#3a1cc9 #e0269b #ff6a3c #ffc845 #7ee0c0",
  Tropic: "#05516e #10a7a0 #8fdc6a #ffd94a #ff6f59",
  Prism: "#2b2bd6 #1fb6e8 #86efac #ffe066 #ff5c8a",
  Candy: "#7b5cff #ff7ad9 #ffb199 #ffe9a8 #9be7ff",
  Reef: "#0a2a6b #1277c9 #35d0c0 #ff9a76 #ff4f7b",
  Festival: "#24104f #7a1fd1 #ff3d7f #ff9b2f #ffe95c",
};
const ALL = { ...NIGHT, ...DAY, ...SPECTRUM };

const PICKS: Record<StudioFamily, string> = {
  beams:
    "Peony Cobalt Coral Orchid Jade Marigold Glacier Magma Dusk Ultraviolet Champagne Lagoon",
  silk: "Orchid Rosewood Glacier Champagne Jade Magma Steel Lilac Meadow Blossom Riviera Dusk",
  dither:
    "Cobalt Peony Citrus Coral Orchid Steel Marigold Lagoon Ultraviolet Dusk Glacier Festival",
  liquid:
    "Carnival Tropic Prism Candy Reef Festival Opal Riviera Sorbet Ultraviolet Lagoon Dusk",
  horizon:
    "Coral Glacier Dusk Marigold Orchid Jade Peony Cobalt Steel Magma Citrus Champagne",
  mist: "Sorbet Meadow Powder Lilac Apricot Seafoam Opal Dune Riviera Blossom Limeade Porcelain",
  ember:
    "Coral Marigold Magma Cobalt Peony Jade Orchid Rosewood Glacier Citrus Steel Ultraviolet",
  reeded:
    "Magma Riviera Cobalt Candy Peony Tropic Dusk Opal Jade Marigold Festival Lilac",
  bloom:
    "Prism Ultraviolet Candy Reef Magma Cobalt Festival Opal Peony Lagoon Carnival Dusk",
  borealis:
    "Jade Lagoon Orchid Glacier Citrus Ultraviolet Peony Cobalt Dusk Reef Magma Steel",
  halo: "Ultraviolet Dusk Glacier Coral Orchid Jade Marigold Peony Festival Cobalt Champagne Lagoon",
  foil: "Candy Opal Prism Lilac Carnival Powder Sorbet Reef Blossom Seafoam Apricot Riviera",
};

export type StudioDesign = {
  id: string;
  name: string;
  family: StudioFamily;
  colors: string[];
  seed: number;
};

/** Interleaved by family, so any slice shows a varied set. */
export const STUDIO_DESIGNS: StudioDesign[] = Array.from(
  { length: 12 },
  (_, n) =>
    STUDIO_FAMILIES.map((f, i) => {
      const palette = PICKS[f.slug].split(" ")[n]!;
      return {
        id: `${palette.toLowerCase()}-${f.word.toLowerCase()}`,
        name: `${palette} ${f.word}`,
        family: f.slug,
        colors: ALL[palette]!.split(" "),
        seed: 1 + n * 7 + i * 3,
      };
    }),
).flat();

export const studioDesign = (id: string) =>
  STUDIO_DESIGNS.find((d) => d.id === id);

const HEAD = `
precision highp float;
uniform vec2 R;
uniform float T;
uniform float S;
uniform vec3 C[5];
uniform vec3 M;
uniform vec2 V;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float rnd(float n) { return hash(vec2(S * 1.37 + n * 5.11, n * 3.7 + S)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * .55 + noise(p * 2.03 + 17.) * .28 + noise(p * 4.1 + 41.) * .17;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 ramp(float x) {
  x = clamp(x, 0., 1.) * 4.;
  vec3 c = mix(C[0], C[1], smoothstep(0., 1.15, x));
  c = mix(c, C[2], smoothstep(.85, 2.15, x));
  c = mix(c, C[3], smoothstep(1.85, 3.15, x));
  return mix(c, C[4], smoothstep(2.85, 4., x));
}
vec3 srgb(vec3 c) {
  float L = c.x + .3963377774 * c.y + .2158037573 * c.z;
  float M = c.x - .1055613458 * c.y - .0638541728 * c.z;
  float N = c.x - .0894841775 * c.y - 1.291485548 * c.z;
  vec3 v = vec3(L * L * L, M * M * M, N * N * N);
  v = vec3(dot(v, vec3(4.0767416621, -3.3077115913, .2309699292)),
           dot(v, vec3(-1.2684380046, 2.6097574011, -.3413193965)),
           dot(v, vec3(-.0041960863, -.7034186147, 1.707614701)));
  v = clamp(v, 0., 1.);
  return mix(v * 12.92, 1.055 * pow(max(v, .0001), vec3(1. / 2.4)) - .055, step(.0031308, v));
}
`;

// Each body reads uv (0..1) and p (centred, short side = 1) and sets c in OKLab.
// g is the grain strength.
const BODY: Record<StudioFamily, string> = {
  beams: `
    float e = 1. - uv.y;
    float x = p.x * (2.2 + rnd(1.) * 1.6);
    float b = noise(vec2(x * 1.5 + S, T * .8)) * .5 + noise(vec2(x * 3.6 + S * 2., 9. + T)) * .35 + noise(vec2(x * 8. + S, 20. + T)) * .15;
    float wide = noise(vec2(p.x * 1.1 + S * 3., T * .5));
    float v = e * (.62 + .3 * wide) + (b - .5) * .95 * smoothstep(0., .55, e) * smoothstep(1.35, .5, e);
    v = pow(smoothstep(.16, 1.04, v), 1.12);
    c = ramp(v); g = .03;`,
  silk: `
    p = rot(rnd(1.) * 1.6 - .8) * p * (1.05 + rnd(2.) * .35);
    vec2 q = p + .75 * vec2(noise(p * .9 + S + T * .3), noise(p * .9 + S + 31. - T * .3));
    float w = q.y * 1.25 + .42 * sin(q.x * 1.9 + rnd(3.) * 6. + T);
    float f = sin(w * 5.2 + 3.2 * noise(vec2(q.x * .55, q.y * 1.3) + S * 3.));
    float s = noise(vec2(q.x * 1.1 + S, w * 16.)) * .6 + noise(vec2(q.x * 1.6, w * 38. + S)) * .4;
    float v = .47 + .38 * f + (s - .5) * .26 * (.4 + .6 * noise(q * 2. + 7.));
    c = ramp(v);
    c.x += .05 * pow(.5 + .5 * f, 8.); g = .02;`,
  dither: `
    float px = max(1., floor(min(R.x, R.y) / 300. + .5));
    vec2 cell = floor(gl_FragCoord.xy / px);
    uv = (cell + .5) * px / R;
    p = (uv - .5) * R / min(R.x, R.y);
    float line = .2 * sin(p.x * (1.5 + rnd(1.)) + rnd(2.) * 6. + T) + (rnd(3.) - .5) * .7 * p.x;
    float d = line - p.y + .25 * (noise(p * 1.6 + S + T * .4) - .5);
    float v = smoothstep(-.14, .72, d);
    v += .16 * smoothstep(.3, .0, abs(d - .02)) * noise(vec2(p.x * 3. + S, T));
    float m = 0.;
    vec2 k = cell;
    float a = .25;
    for (int i = 0; i < 3; i++) {
      vec2 o = mod(k, 2.);
      m += a * mod(o.x * 2. + o.y * 3., 4.);
      k = floor(k / 2.);
      a *= .25;
    }
    v = floor(v * 9. + m * .985) / 9.;
    c = ramp(v); g = 0.;`,
  liquid: `
    vec2 q = rot(rnd(1.) * 6.28) * p * (1.75 + rnd(2.) * .5) + S;
    for (int i = 1; i < 6; i++) {
      float n = float(i);
      q.x += .66 / n * cos(n * 1.4 * q.y + T + rnd(n) * 6.);
      q.y += .66 / n * cos(n * 1.2 * q.x - T * .7 + rnd(n + 9.) * 6.);
    }
    float v = .5 + .5 * sin(q.x * 1.5 + q.y * 1.05);
    float e = .5 + .5 * sin(q.x * 2.6 - q.y * 1.9 + 1.);
    c = ramp(clamp(v * .86 + .14 * e, 0., 1.));
    c.x += .1 * (e - .5) * smoothstep(1., .5, c.x);
    c.yz *= 1.06; g = .03;`,
  horizon: `
    float side = rnd(1.) < .5 ? -1. : 1.;
    vec2 o = vec2(side * (.05 + .5 * rnd(2.)), -1.72 + rnd(3.) * .3);
    float a = atan(p.x - o.x, p.y - o.y);
    float d = length(p - o) - 1.42 + .012 * (noise(vec2(a * 3. + S, T)) - .5);
    float lit = .38 + .85 * noise(vec2(a * 2.6 + S * 2., 3. + T * .7));
    float air = exp(-max(d, 0.) * (4.8 - 2.6 * lit));
    float body = exp(min(d, 0.) * 13.);
    float v = lit * .84 * air * body + .3 * lit * exp(-abs(d) * 30.);
    v += .12 * (fbm(vec2(a * 5., d * 6. - T) + S) - .5) * air * step(0., d) * smoothstep(0., .1, d);
    c = ramp(v); g = .03;`,
  mist: `
    vec2 q = p + .7 * vec2(fbm(p * 1.4 + S + T * .4), fbm(p * 1.4 + S + 50. - T * .4)) - .35;
    vec3 sum = vec3(0);
    float t = 0.;
    for (int i = 0; i < 5; i++) {
      float n = float(i);
      vec2 o = vec2(rnd(n * 2.) - .5, rnd(n * 2. + 1.) - .5) * vec2(1.55, 1.05);
      o += .06 * vec2(sin(T * 1.3 + n), cos(T + n * 2.));
      float w = exp(-dot(q - o, q - o) * 9.) + .0015;
      vec3 k = i == 0 ? C[0] : i == 1 ? C[1] : i == 2 ? C[2] : i == 3 ? C[3] : C[4];
      sum += k * w; t += w;
    }
    c = sum / t; g = .085;`,
  ember: `
    p = rot(-.25 - rnd(1.) * 1.) * p;
    if (rnd(5.) > .5) p.x = -p.x;
    float bend = (rnd(6.) * .75 - .15) * p.x * p.x + .12 * sin(p.x * (1.5 + 1.5 * rnd(7.)) + rnd(8.) * 6. + T);
    float d = p.y + bend + .3 * rnd(2.);
    float n = noise(p * 1.4 + S + T * .5);
    float wide = 1.5 + 1.8 * rnd(3.);
    float v = .98 * exp(-pow(max(-d, 0.) * wide, 2.)) * exp(-pow(max(d, 0.) * 7., 2.));
    float e = d - .24 - .22 * rnd(4.) - .12 * n;
    v += .62 * exp(-pow(max(-e, 0.) * 5., 2.)) * exp(-pow(max(e, 0.) * 11., 2.)) * smoothstep(.95, -.5, p.x);
    v *= .42 + .9 * n;
    v *= smoothstep(1.25, -.35, p.x * .8);
    c = ramp(v); g = .11;`,
  reeded: `
    float n = 13. + floor(rnd(1.) * 12.);
    float f = fract(p.x * n) - .5;
    vec2 q = p;
    q.x = (floor(p.x * n) + .5) / n + f * -.32;
    q.y += .12 * f * f;
    q = rot(rnd(2.) * 1.2 - .6) * q;
    float d = .5 + .5 * sin(q.x * 2.6 + rnd(3.) * 6. + 1.6 * noise(q * 1.3 + S) * 2. + T);
    float v = mix(d, 1. - uv.y, .38) + .22 * (noise(q * 2. + S + T) - .5);
    c = ramp(smoothstep(.1, .95, v));
    c.x += .055 * smoothstep(.2, .5, f) - .075 * smoothstep(-.25, -.5, f); g = .03;`,
  bloom: `
    vec2 o = vec2(rnd(1.) - .5, rnd(2.) - .5) * vec2(.7, .4);
    vec2 q = p - o;
    float r = length(q);
    float a = atan(q.y, q.x) + r * (1.4 * rnd(3.) - .7);
    vec2 u = vec2(cos(a), sin(a));
    float n = noise(u * 2.4 + S + T * .6) * .65 + noise(u * 5.2 + S * 2. - T) * .35;
    float h = noise(u * 1.9 + S * 3. + r * .6);
    float light = smoothstep(.2, .72, n) * exp(-r * .8) * 1.7;
    c = ramp(.15 + .68 * smoothstep(.15, .85, h));
    c.yz *= 1.25;
    float k = clamp(light, 0., 1.);
    c = vec3(mix(.12, c.x, k), c.yz * sqrt(k));
    c = mix(c, vec3(.985, 0., .005), exp(-r * r * 22.) * .9 + .12 * exp(-r * 5.) * n); g = .05;`,
  borealis: `
    float v = 0., h = 0.;
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float x = p.x * (1. + .25 * n);
      float y = p.y + .3 - .17 * n - .3 * (noise(vec2(x * 1.7 + S + n * 9., T * .6 + n)) - .5) - .08 * sin(x * 3. + n * 2. + S);
      float ray = noise(vec2(x * 9. + 2. * noise(vec2(x * 2., T)) + n * 5. + S, T)) * .6 + noise(vec2(x * 26. + S, n + T * 1.5)) * .4;
      float k = smoothstep(-.035, .035, y) * exp(-max(y, 0.) * (5.2 - 3. * ray)) * (.35 + .9 * ray);
      v += k * (.78 - .16 * n);
      h += k * y;
    }
    float glow = .16 * exp(-abs(p.y + .3) * 3.);
    c = ramp(clamp(v, 0., 1.) * .86 + glow);
    c.yz *= 1. + .25 * clamp(h * 3., 0., 1.); g = .035;`,
  halo: `
    vec2 q = p - vec2((rnd(1.) - .5) * .5, (rnd(2.) - .5) * .2);
    float a = atan(q.y, q.x);
    vec2 u = vec2(cos(a), sin(a));
    float r = length(q) + .028 * (noise(u * 1.4 + S + T) - .5);
    float w = .045 + .11 * noise(u * 1.2 + S * 2. - T * .5);
    float d = r - .3 - .1 * rnd(3.);
    float ring = d < 0. ? exp(d / w * 1.9) * smoothstep(0., .22, length(q)) : exp(-d * d / (w * w * .32));
    float k = noise(u * 1.3 + S * 4. + T * .4);
    float v = ring * (.42 + .7 * k);
    c = ramp(v + .1 * exp(-r * 2.));
    vec3 tint = ramp(.35 + .6 * noise(u * 1.8 + S * 5. - T));
    c = mix(c, tint, .5 * ring * (1. - .6 * v)); g = .04;`,
  foil: `
    p = rot(rnd(1.) * 1.8 - .9) * p;
    vec2 q = p + .5 * vec2(fbm(p * 1.3 + S + T * .3), fbm(p * 1.3 + S + 20.));
    float h = q.y * 1.1 + .9 * noise(q * vec2(.9, 1.7) + S * 2. + T * .3) + .16 * sin(q.x * 4. + S);
    float v = pow(.5 + .5 * sin(h * 10.), .7);
    float s = .5 + .5 * sin(h * 23. + 1.5 + q.x * 2.);
    c = ramp(v * .85 + .15 * s);
    c.x += .1 * pow(s, 5.) - .06 * pow(1. - v, 3.); g = .025;`,
};

export const studioFragment = (family: StudioFamily) => `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / R;
  vec2 p = (gl_FragCoord.xy - .5 * R) / min(R.x, R.y);
  vec3 c = vec3(0);
  float g = 0.;
  float near = 0.;
  // Files and exports never set a pointer, so they skip this.
  if (M.z > 0.) {
    vec2 away = p - M.xy;
    near = M.z * exp(-dot(away, away) * 9.);
    p -= near * (away * .5 + V);
    uv = p * min(R.x, R.y) / R + .5;
  }
  { ${BODY[family]} }
  c.x += .07 * near;
  vec3 o = srgb(c);
  float n = hash(gl_FragCoord.xy + S) - .5;
  gl_FragColor = vec4(o + n * (g + .008), 1.);
}`;

/** Position (centred, short side 1, y up), strength 0 to 1, and velocity. */
export type StudioPointer = {
  x: number;
  y: number;
  near: number;
  vx: number;
  vy: number;
};

export type StudioRenderer = {
  draw(design: StudioDesign, seconds: number, pointer?: StudioPointer): void;
  dispose(): void;
};

/**
 * WebGL renderer for one canvas. Structural types keep this module free of the
 * DOM library. Returns null when WebGL is unavailable.
 */
export function studioRenderer(canvas: {
  width: number;
  height: number;
  getContext(type: "webgl", options?: object): unknown;
}): StudioRenderer | null {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    preserveDrawingBuffer: true,
  }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!gl) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const programs = new Map<StudioFamily, any>();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const program = (family: StudioFamily) => {
    const known = programs.get(family);
    if (known) return known;
    const made = gl.createProgram();
    for (const [type, source] of [
      [
        gl.VERTEX_SHADER,
        "attribute vec2 a; void main() { gl_Position = vec4(a, 0, 1); }",
      ],
      [gl.FRAGMENT_SHADER, studioFragment(family)],
    ] as const) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(`${family}: ${gl.getShaderInfoLog(shader)}`);
    }
    gl.bindAttribLocation(made, 0, "a");
    gl.linkProgram(made);
    programs.set(family, made);
    return made;
  };
  return {
    draw(design, seconds, pointer) {
      const p = program(design.family);
      gl.useProgram(p);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const at = (name: string) => gl.getUniformLocation(p, name);
      gl.uniform2f(at("R"), canvas.width, canvas.height);
      gl.uniform1f(at("T"), seconds * 0.12);
      gl.uniform1f(at("S"), design.seed);
      gl.uniform3f(
        at("M"),
        pointer?.x ?? 0,
        pointer?.y ?? 0,
        pointer?.near ?? 0,
      );
      gl.uniform2f(at("V"), pointer?.vx ?? 0, pointer?.vy ?? 0);
      gl.uniform3fv(at("C"), design.colors.flatMap(oklab));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
