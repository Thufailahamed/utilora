/* eslint-disable @typescript-eslint/no-unused-vars -- classic scripts that share one page scope */
/* Drawing kit for the homepage tour films. Everything is a pure function of
   time on a 1920 x 1080 canvas, so frames render in any order. */
const W = 1920;
const H = 1080;
const TAU = Math.PI * 2;
const INK = "#171716";
const PAPER = "#f3f2ee";
const CARD = "#fdfdfb";
const LINE = "#dcdbd4";
const MUTED = "#77766e";
const LIME = "#d3fa72";
const ORANGE = "#ff6937";
const SKY = "#9fd0ff";
const VIOLET = "#7c4bef";
const LILAC = "#cbb8ff";
const YELLOW = "#ffc62e";
const GREEN = "#2fc79b";
const BLUE = "#425bff";
let c;
const films = {};
const img = {};

// ---- Time
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => cl((t - a) / (b - a));
/** Holds a changing number still for one frame, so digits never smear. */
const still = (t) => Math.floor(t * 60 + 0.001) / 60;
const lin = (k) => k;
const out = (k) => 1 - (1 - k) ** 4;
const inn = (k) => k ** 3;
const io = (k) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
const soft = (k) => k * k * (3 - 2 * k);
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const spring = (k) =>
  k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(10 * k) * (1 - k);
const S = (t, a, b, e = io) => e(seg(t, a, b));
/** A bump that rises at `a` and is gone by `a + d`. */
const hit = (t, a, d = 0.3) => (t < a ? 0 : Math.exp((-5 * (t - a)) / d));
const rnd = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Value that moves through `[from, to, value, ease]` steps. */
function key(t, value, ...steps) {
  let v = value;
  for (const [a, b, w, e = io] of steps) {
    const k = e(seg(t, a, b));
    if (t > a)
      v = Array.isArray(v) ? v.map((q, i) => mix(q, w[i], k)) : mix(v, w, k);
  }
  return v;
}

// ---- Shapes
function put(x, y, o, draw) {
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.s !== undefined || o.sx !== undefined)
    c.scale(o.sx ?? o.s, o.sy ?? o.s ?? 1);
  if (o.a !== undefined) c.globalAlpha *= cl(o.a);
  draw();
  c.restore();
}
function path(x, y, w, h, r) {
  c.beginPath();
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  c.roundRect(x, y, Math.max(0, w), Math.max(0, h), rr);
}
function box(x, y, w, h, fill, r = 0) {
  path(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
function edge(x, y, w, h, color, lw = 2, r = 0) {
  path(x, y, w, h, r);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.stroke();
}
function disc(x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
function drop(y, blur, alpha, draw) {
  // Canvas shadows ignore the transform, so scale them by hand.
  const m = c.getTransform();
  const s = Math.hypot(m.a, m.b);
  c.save();
  c.shadowColor = `rgba(20,18,10,${alpha})`;
  c.shadowOffsetY = y * s;
  c.shadowBlur = blur * s;
  draw();
  c.restore();
}
const fillAll = (color) => {
  c.fillStyle = color;
  c.fillRect(-10, -10, W + 20, H + 20);
};

// ---- Type
function font(size, o = {}) {
  c.font = `${o.w ?? 560} ${size}px ${o.mono ? "GMono" : "Geist"}`;
  c.letterSpacing = `${(o.ls ?? (o.mono ? -0.02 : -0.045)) * size}px`;
}
function wide(text, size, o) {
  font(size, o);
  return c.measureText(text).width;
}
function say(text, x, y, size, color = INK, o = {}) {
  font(size, o);
  c.textAlign = o.al ?? "left";
  c.textBaseline = "alphabetic";
  c.fillStyle = color;
  c.fillText(text, x, y);
}
/** Lines whose words rise into focus one after another, then lift away. */
function headline(lines, x, y, size, color, t, from, o = {}) {
  const f = { w: 600, ls: -0.055 };
  const gone = S(t, o.to ?? 1e9, (o.to ?? 1e9) + 0.35, inn);
  if (t < from || gone >= 1) return;
  let n = 0;
  lines.forEach((line, i) => {
    let left = x - (o.al === "center" ? wide(line, size, f) / 2 : 0);
    for (const word of line.split(" ")) {
      const k = out(seg(t, from + n * 0.075, from + n * 0.075 + 0.75));
      n++;
      put(
        left,
        y + i * size * 1.04 + (1 - k) * size * 0.6 - gone * 60,
        { a: k * (1 - gone) },
        () => {
          if (o.shade)
            drop(0, size * 0.35, o.shade, () =>
              say(word, 0, 0, size, color, f),
            );
          else say(word, 0, 0, size, color, f);
        },
      );
      left += wide(`${word} `, size, f);
    }
  });
}
/** A digit column that rolls to `value`. */
function reel(value, x, y, size, color, o = {}) {
  const low = Math.floor(value);
  const k = value - low;
  c.save();
  c.beginPath();
  c.rect(x - size * 0.4, y - size * 0.8, size * 0.8, size * 0.9);
  c.clip();
  const at = (n, dy) =>
    say(String(((n % 10) + 10) % 10), x, y + dy, size, color, {
      ...o,
      al: "center",
    });
  at(low, -k * size);
  at(low + 1, (1 - k) * size);
  c.restore();
}

// ---- Icons
const icons = {};
function loadIcons(data) {
  for (const [name, nodes] of Object.entries(data)) {
    const p = new Path2D();
    for (const [tag, a] of nodes) {
      const n = (v) => Number(a[v] ?? 0);
      if (tag === "path") p.addPath(new Path2D(a.d));
      if (tag === "circle") {
        const q = new Path2D();
        q.arc(n("cx"), n("cy"), n("r"), 0, TAU);
        p.addPath(q);
      }
      if (tag === "rect") {
        const q = new Path2D();
        q.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx"));
        p.addPath(q);
      }
      if (tag === "line") {
        const q = new Path2D();
        q.moveTo(n("x1"), n("y1"));
        q.lineTo(n("x2"), n("y2"));
        p.addPath(q);
      }
      if (tag === "polyline" || tag === "polygon") {
        const q = new Path2D(`M${a.points}${tag === "polygon" ? "z" : ""}`);
        p.addPath(q);
      }
    }
    icons[name] = p;
  }
}
function icon(name, x, y, size, color = INK, lw = 2) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = lw;
  c.strokeStyle = color;
  c.stroke(icons[name]);
  c.restore();
}
function mark(x, y, size, color, rot = 0) {
  put(x, y, { rot: rot + (15 * Math.PI) / 180 }, () =>
    icon("asterisk", 0, 0, size, color, 4.4),
  );
}

// ---- Camera. A view is [centre x, centre y, width, tilt] in photo pixels.
const glide = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
/** Moves through `[from, to, view, ease]` steps. Width changes by ratio and the
    centre follows it, so every zoom travels straight at its target. */
function cam(t, view, ...steps) {
  let v = view;
  for (const [a, b, next, e = glide] of steps) {
    if (t <= a) continue;
    const k = e(seg(t, a, b));
    const width = v[2] * (next[2] / v[2]) ** k;
    const far = Math.abs(next[2] / v[2] - 1) > 0.02;
    const m = far ? (width - v[2]) / (next[2] - v[2]) : k;
    v = [
      mix(v[0], next[0], m),
      mix(v[1], next[1], m),
      width,
      mix(v[3] ?? 0, next[3] ?? 0, k),
    ];
  }
  // A camera held by hand is never quite still.
  const f = v[2] * 0.0011;
  return [
    v[0] + f * (Math.sin(t * 1.7) + 0.6 * Math.sin(t * 2.9 + 1)),
    v[1] + f * (Math.sin(t * 1.3 + 2) + 0.6 * Math.sin(t * 3.3)),
    v[2],
    v[3] ?? 0,
  ];
}
let seen;
const through = (v, draw) => {
  seen = v;
  put(W / 2, H / 2, { rot: v[3], s: W / v[2] }, () => {
    c.translate(-v[0], -v[1]);
    draw();
  });
};

// ---- Pictures
/** Fills a box with a picture. `fx` and `fy` choose which part stays. */
function cover(im, x, y, w, h, fx = 0.5, fy = 0.5, zoom = 1) {
  const s = Math.max(w / im.width, h / im.height) * zoom;
  const sw = w / s;
  const sh = h / s;
  c.drawImage(
    im,
    (im.width - sw) * fx,
    (im.height - sh) * fy,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}
function framed(im, x, y, w, h, r, ...rest) {
  c.save();
  path(x, y, w, h, r);
  c.clip();
  cover(im, x, y, w, h, ...rest);
  c.restore();
}
let spare;
/** Draws something, then keeps only what the mask covers. */
function masked(draw, mask) {
  const keep = c;
  c = spare;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.setTransform(keep.getTransform());
  c.save();
  draw();
  c.restore();
  c.save();
  c.globalCompositeOperation = "destination-in";
  mask();
  c.restore();
  c = keep;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(spare.canvas, 0, 0);
  c.restore();
}
/** Pulls focus away from everything drawn so far and darkens it. */
function defocus(k, blur = 26, dark = 0.42) {
  if (k <= 0) return;
  spare.setTransform(1, 0, 0, 1, 0, 0);
  spare.drawImage(c.canvas, 0, 0);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const w = c.canvas.width;
  const h = c.canvas.height;
  c.filter = `blur(${((blur * k * w) / W).toFixed(2)}px)`;
  const g = 0.03 * k;
  c.drawImage(spare.canvas, -w * g, -h * g, w * (1 + 2 * g), h * (1 + 2 * g));
  c.restore();
  c.fillStyle = `rgba(16,16,14,${dark * k})`;
  c.fillRect(0, 0, W, H);
}
/** Lens falloff, very light. */
function lens() {
  const g = c.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1180);
  g.addColorStop(0, "rgba(10,10,8,0)");
  g.addColorStop(1, "rgba(10,10,8,.15)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}
/** The name, over whatever the film ended on. */
function logo(t) {
  if (t <= 0) return;
  const size = 168;
  const o = { w: 760, ls: -0.075 };
  const w = wide("utilora", size, o);
  const x = W / 2 - (w + 124) / 2;
  const k = out(seg(t, 0, 0.8));
  const m = out(seg(t, 0.12, 0.9));
  put(0, 0, { a: k }, () =>
    mark(x + 44, H / 2 + 6, 146 * mix(0.6, 1, k), LIME, (1 - k) * 2.4),
  );
  c.save();
  c.beginPath();
  c.rect(x + 100, 0, w + 60, H);
  c.clip();
  put(x + 114 - (1 - m) * 150, H / 2 + 58, { a: m }, () =>
    say("utilora", 0, 0, size, "#fff", o),
  );
  c.restore();
}

// ---- Interface
/** The arrow a computer shows. Its tip sits on x, y. */
function arrow(x, y, s, press = 0) {
  put(x, y, { s: s * (1 - 0.14 * press) }, () => {
    c.beginPath();
    for (const [px, py] of [
      [0, 0],
      [0, 17],
      [3.9, 13.4],
      [6.4, 19.3],
      [9, 18.2],
      [6.5, 12.4],
      [11.9, 12.4],
    ])
      c.lineTo(px, py);
    c.closePath();
    c.lineJoin = "round";
    drop(1.5, 3, 0.4, () => {
      c.strokeStyle = "#fff";
      c.lineWidth = 2.6;
      c.stroke();
    });
    c.fillStyle = "#111";
    c.fill();
  });
}
function button(x, y, w, h, label, o = {}) {
  put(x + w / 2, y + h / 2, { s: 1 - 0.035 * (o.press ?? 0) }, () => {
    box(-w / 2, -h / 2, w, h, o.bg ?? INK, h * 0.28);
    if (o.fill) {
      c.save();
      path(-w / 2, -h / 2, w, h, h * 0.28);
      c.clip();
      box(-w / 2, -h / 2, w * o.fill, h, LIME);
      c.restore();
    }
    say(
      label,
      0,
      h * 0.13,
      h * 0.36,
      o.fill > 0.5 ? INK : (o.color ?? "#fff"),
      { w: 580, al: "center" },
    );
  });
}
function checker(x, y, w, h, s = 26) {
  box(x, y, w, h, "#fff");
  c.fillStyle = "#e3e2dc";
  c.beginPath();
  for (let j = 0; j * s < h; j++)
    for (let i = j % 2; i * s < w; i += 2)
      c.rect(
        x + i * s,
        y + j * s,
        Math.min(s, w - i * s),
        Math.min(s, h - j * s),
      );
  c.fill();
}
