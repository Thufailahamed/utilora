/* eslint-disable @typescript-eslint/no-unused-vars -- build.ts picks the helpers an effect needs */
// Helpers shared by the originals. The build copies only the ones an effect
// uses into its code, so every effect stays a single file.

// @kit lerp
const lerp = (a, b, t) => a + (b - a) * t;

// @kit clamp
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// @kit span
// Part of a 0-1 progress, stretched back to 0-1.
const span = (p, a, b) => clamp((p - a) / (b - a));

// @kit smooth
const smooth = (t) => t * t * (3 - 2 * t);

// @kit out
const out = (t) => 1 - (1 - t) ** 4;

// @kit one
const one = (s, root = document) => root.querySelector(s);

// @kit all
const all = (s, root = document) => [...root.querySelectorAll(s)];

// @kit still
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// @kit frame
// Calls fn(seconds, delta) on every frame. Time stands still for people who
// prefer reduced motion; input still works.
const frame = (fn) => {
  let last = performance.now();
  let time = 0;
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) time += dt;
    fn(time, dt);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

// @kit scrub
// Eased scroll progress (0-1) through a section taller than the screen.
const scrub = (section, fn, soft = 0.12) => {
  let p = 0;
  frame(() => {
    const box = section.getBoundingClientRect();
    const goal = clamp(-box.top / (box.height - innerHeight));
    const was = p;
    p = still ? goal : lerp(p, goal, soft);
    fn(p, p - was);
  });
};

// @kit pointer
// Smoothed pointer: x and y in pixels, nx and ny from -1 to 1.
const pointer = (soft = 0.12) => {
  const m = {
    x: innerWidth / 2,
    y: innerHeight / 2,
    nx: 0,
    ny: 0,
    vx: 0,
    vy: 0,
    tx: innerWidth / 2,
    ty: innerHeight / 2,
    moved: false,
  };
  addEventListener("pointermove", (e) => {
    m.tx = e.clientX;
    m.ty = e.clientY;
    m.moved = true;
  });
  frame(() => {
    m.vx = (m.tx - m.x) * soft;
    m.vy = (m.ty - m.y) * soft;
    m.x += m.vx;
    m.y += m.vy;
    m.nx = (m.x / innerWidth) * 2 - 1;
    m.ny = (m.y / innerHeight) * 2 - 1;
  });
  return m;
};

// @kit drag
// Drag with inertia. x and y grow without limit; vx and vy are the speed.
// Arrow keys move it too.
const drag = (area, friction = 0.94) => {
  const d = { x: 0, y: 0, vx: 0, vy: 0, down: false };
  let px = 0;
  let py = 0;
  area.style.cursor = "grab";
  area.style.touchAction = "none";
  area.style.userSelect = "none";
  area.addEventListener("dragstart", (e) => e.preventDefault());
  area.addEventListener("pointerdown", (e) => {
    d.down = true;
    px = e.clientX;
    py = e.clientY;
    area.style.cursor = "grabbing";
  });
  addEventListener("pointermove", (e) => {
    if (!d.down) return;
    d.vx = e.clientX - px;
    d.vy = e.clientY - py;
    d.x += d.vx;
    d.y += d.vy;
    px = e.clientX;
    py = e.clientY;
  });
  const up = () => {
    d.down = false;
    area.style.cursor = "grab";
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener("keydown", (e) => {
    const step = {
      ArrowLeft: [22, 0],
      ArrowRight: [-22, 0],
      ArrowUp: [0, 22],
      ArrowDown: [0, -22],
    }[e.key];
    if (!step) return;
    e.preventDefault();
    [d.vx, d.vy] = step;
  });
  frame(() => {
    if (d.down) return;
    d.x += d.vx;
    d.y += d.vy;
    d.vx *= friction;
    d.vy *= friction;
  });
  return d;
};

// @kit split
// Wraps every letter or word in a span. Screen readers get the whole text.
const split = (el, by = "letters") => {
  const text = el.textContent.trim().replace(/\s+/g, " ");
  const parts = [];
  el.textContent = "";
  const spoken = document.createElement("span");
  spoken.textContent = text;
  spoken.style.cssText =
    "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
  const shown = document.createElement("span");
  shown.setAttribute("aria-hidden", "true");
  el.append(spoken, shown);
  text.split(" ").forEach((word, i) => {
    if (i) shown.append(" ");
    const w = document.createElement("span");
    w.style.cssText = "display:inline-block;white-space:nowrap";
    shown.append(w);
    if (by === "words") {
      w.textContent = word;
      parts.push(w);
    } else
      for (const letter of word) {
        const s = document.createElement("span");
        s.style.display = "inline-block";
        s.textContent = letter;
        w.append(s);
        parts.push(s);
      }
  });
  return parts;
};

// @kit hover
// Adds the class "on" while the pointer or keyboard focus is on an element.
const hover = (el, fn = () => {}) => {
  const set = (on) => () => {
    el.classList.toggle("on", on);
    fn(on);
  };
  el.addEventListener("pointerenter", set(true));
  el.addEventListener("pointerleave", set(false));
  el.addEventListener("focus", set(true));
  el.addEventListener("blur", set(false));
};

// @kit canvas2d
// Full-size canvas that follows its element and the screen density.
const canvas2d = (el) => {
  const c = el.getContext("2d");
  const fit = () => {
    const ratio = Math.min(2, devicePixelRatio);
    c.w = el.clientWidth;
    c.h = el.clientHeight;
    el.width = c.w * ratio;
    el.height = c.h * ratio;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  fit();
  addEventListener("resize", fit);
  return c;
};

// @kit shader
// Draws a fragment shader over a canvas. Pictures arrive as tex0, tex1 and so
// on, with their width / height in ratio0, ratio1. Returns draw(uniforms).
const shader = (el, code, pictures = []) => {
  const gl = el.getContext("webgl", { preserveDrawingBuffer: true });
  if (!gl) return () => {};
  const compile = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  };
  const program = gl.createProgram();
  compile(
    gl.VERTEX_SHADER,
    "attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}",
  );
  compile(
    gl.FRAGMENT_SHADER,
    `precision highp float;varying vec2 uv;uniform float ratio,time;
${pictures.map((_, i) => `uniform sampler2D tex${i};uniform float ratio${i};`).join("")}
// Reads a picture the way CSS object-fit: cover shows it.
vec4 cover(sampler2D t,float r,vec2 p){
  vec2 s=ratio>r?vec2(1.,r/ratio):vec2(ratio/r,1.);
  return texture2D(t,(p-.5)*s+.5);
}
${code}`,
  );
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(
    gl.getAttribLocation(program, "p"),
    2,
    gl.FLOAT,
    false,
    0,
    0,
  );
  const at = (name) => gl.getUniformLocation(program, name);
  let waiting = pictures.length;
  pictures.forEach((src, i) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(at(`tex${i}`), i);
      gl.uniform1f(at(`ratio${i}`), img.width / img.height);
      waiting--;
    };
    img.src = src;
  });
  return (values = {}) => {
    if (waiting) return;
    const size = Math.min(1.5, devicePixelRatio);
    const w = Math.round(el.clientWidth * size);
    const h = Math.round(el.clientHeight * size);
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform1f(at("ratio"), w / h);
    for (const [name, v] of Object.entries(values)) {
      const list = [].concat(v);
      gl[`uniform${list.length}f`](at(name), ...list);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};
