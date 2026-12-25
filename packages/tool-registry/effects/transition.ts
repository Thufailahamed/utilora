// Turns one GL Transitions shader into a small slideshow. The build, the
// gallery and the settings panel all use this, so they show the same code.
import type { EffectCode, EffectOption } from "./index.ts";

const number = (s: string | undefined) => {
  const n = Number(s);
  return s !== undefined && s.trim() !== "" && Number.isFinite(n)
    ? n
    : undefined;
};

type Uniform = { type: string; name: string; value: number[]; hint: string };

/** Uniforms of a shader with the defaults given in its comments. */
function uniforms(glsl: string): Uniform[] {
  const lines = glsl.split("\n");
  return lines.flatMap((line, i) => {
    const m = line.match(
      /^\s*uniform\s+(float|int|bool|vec2|vec3|vec4|ivec2)\s+(\w+)\s*;?\s*\/?\/?(.*)$/,
    );
    if (!m) return [];
    const [, type, name, rest] = m as unknown as string[];
    const text = rest!.match(/=\s*([^;]+)/)?.[1]?.trim() ?? "";
    const list = text.includes("(")
      ? text.slice(text.indexOf("(") + 1, text.lastIndexOf(")")).split(",")
      : [text];
    const size = Number(type!.match(/\d/)?.[0] ?? 1);
    let value = list.map((v) =>
      v.trim() === "true" ? 1 : v.trim() === "false" ? 0 : (number(v) ?? NaN),
    );
    if (value.length === 1) value = Array<number>(size).fill(value[0]!);
    if (value.length !== size || value.some(Number.isNaN)) return [];
    return [{ type: type!, name: name!, value, hint: lines[i - 1] ?? "" }];
  });
}

/** Number and yes/no settings that a person can change. */
export function transitionOptions(glsl: string): EffectOption[] {
  return uniforms(glsl).flatMap(({ type, name, value, hint }) => {
    if (type !== "float" && type !== "int" && type !== "bool") return [];
    const range = hint.match(/@range\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/);
    const at = value[0]!;
    const min = number(range?.[1]) ?? Math.min(0, at * 2);
    const max = number(range?.[2]) ?? Math.max(1, at * 2);
    const label = name.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/_/g, " ");
    return [
      {
        name,
        label: label[0]!.toUpperCase() + label.slice(1).toLowerCase(),
        type,
        value: at,
        min: Math.min(min, at),
        max: Math.max(max, at),
      },
    ];
  });
}

/** Header fields of a collected shader. */
export function transitionHeader(glsl: string) {
  const field = (name: string) =>
    glsl
      .match(new RegExp(`^//\\s*${name}:\\s*(.+)$`, "im"))?.[1]
      ?.trim()
      .replace(/\s+/g, " ") ?? "";
  return {
    author: field("Author"),
    license: field("License"),
    description: field("Description"),
    tags: field("Tags")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    preview: number(field("Preview")) ?? 0.5,
  };
}

/** True when the runner can supply everything the shader needs. */
export const canRunTransition = (glsl: string) => {
  const declared = [...glsl.matchAll(/^\s*uniform\s+\w+\s+(\w+)/gm)].length;
  return (
    transitionHeader(glsl).license === "MIT" &&
    uniforms(glsl).length === declared
  );
};

/** Four pictures for one transition. Each effect starts with another pair. */
export function transitionPictures(id: string, all: readonly string[]) {
  let n = 7;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return [0, 5, 10, 15].map((step) => all[(n + step) % all.length]!);
}

const RUNNER = `const canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: false });
const program = gl.createProgram();
const compile = (type, source) => {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program, s);
};
compile(gl.VERTEX_SHADER, "attribute vec2 a_at;varying vec2 v_at;void main(){v_at=a_at*.5+.5;gl_Position=vec4(a_at,0,1);}");
compile(gl.FRAGMENT_SHADER, \`precision highp float;
varying vec2 v_at;
uniform float progress, ratio, fromRatio, toRatio;
uniform sampler2D fromPicture, toPicture;
// Reads a picture the way CSS object-fit: cover shows it.
vec4 coverPicture(sampler2D t, float r, vec2 p) {
  vec2 s = ratio > r ? vec2(1.0, r / ratio) : vec2(ratio / r, 1.0);
  return texture2D(t, (p - 0.5) * s + 0.5);
}
vec4 getFromColor(vec2 p) { return coverPicture(fromPicture, fromRatio, p); }
vec4 getToColor(vec2 p) { return coverPicture(toPicture, toRatio, p); }
\${transition}
void main() { gl_FragColor = transition(v_at); }\`);
gl.linkProgram(program);
gl.useProgram(program);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
const corner = gl.getAttribLocation(program, "a_at");
gl.enableVertexAttribArray(corner);
gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
const at = (name) => gl.getUniformLocation(program, name);

const load = async (src) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { texture, ratio: img.width / img.height };
};

let slides = [];
let n = 0;
let progress = 0;
const draw = () => {
  if (!slides.length) return;
  const size = Math.min(1.5, devicePixelRatio);
  canvas.width = canvas.clientWidth * size;
  canvas.height = canvas.clientHeight * size;
  gl.viewport(0, 0, canvas.width, canvas.height);
  const pair = [slides[n % slides.length], slides[(n + 1) % slides.length]];
  ["from", "to"].forEach((side, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, pair[i].texture);
    gl.uniform1i(at(side + "Picture"), i);
    gl.uniform1f(at(side + "Ratio"), pair[i].ratio);
  });
  gl.uniform1f(at("ratio"), canvas.width / canvas.height);
  gl.uniform1f(at("progress"), progress);
  for (const [name, [type, ...values]] of Object.entries(settings)) gl["uniform" + type](at(name), ...values);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

let running = false;
const next = () => {
  if (running) return;
  running = true;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    progress = t * t * (3 - 2 * t);
    if (t === 1) {
      n++;
      progress = 0;
      running = false;
    }
    draw();
    if (running) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
addEventListener("resize", draw);
document.querySelector("button").addEventListener("click", next);
Promise.all(pictures.map(load)).then((list) => {
  slides = list;
  draw();
});`;

const KIND: Record<string, string> = {
  float: "1f",
  int: "1i",
  bool: "1i",
  vec2: "2f",
  vec3: "3f",
  vec4: "4f",
  ivec2: "2i",
};

export function transitionCode(
  glsl: string,
  pictures: readonly string[],
  values: Record<string, number> = {},
): EffectCode {
  const settings = uniforms(glsl)
    .map(
      ({ type, name, value }) =>
        `  ${name}: ["${KIND[type]}", ${(name in values ? [values[name]] : value).join(", ")}],`,
    )
    .join("\n");
  const shader = glsl
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${")
    // A closing tag inside a comment would end the script early.
    .replace(/<\//g, "<\\/");
  return {
    html: `<button data-tap aria-label="Next picture"><canvas></canvas></button>`,
    css: `button{display:block;width:100%;height:100vh;padding:0;border:0;background:none}
button:focus-visible{outline:4px solid #d3fa72;outline-offset:-4px}
canvas{display:block;width:100%;height:100%}`,
    js: `const pictures = [
${pictures.map((p) => `  "${p}",`).join("\n")}
];
const duration = 1500; // Milliseconds
const settings = {${settings ? `\n${settings}\n` : ""}};
const transition = \`${shader}\`;

${RUNNER}`,
  };
}
