/* Nine vertical loops for the homepage, drawn on a 540 x 960 canvas.
   Every scene is a pure function of time, so frames render in any order.
   Runs in the browser page that render.mjs opens. */
const W = 540;
const H = 960;
const LENGTH = 6;
const TAU = Math.PI * 2;

// ---- Time helpers
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const out = (k) => 1 - (1 - k) ** 4;
const inn = (k) => k ** 3;
const both = (k) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
const back = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const spring = (k) =>
  k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.5 * k) * Math.cos(11 * k);
const rand = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const tint = (a, b, k) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], clamp(k)))).join()})`;
};

// ---- Drawing helpers
function at(c, x, y, { rot = 0, sx = 1, sy = sx } = {}, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sx, sy);
  draw();
  c.restore();
}
function box(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, r));
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
}
function disc(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
function shadow(c, y, blur, color, draw) {
  c.save();
  c.shadowColor = color;
  // Canvas shadows ignore the transform, so they are scaled by hand.
  c.shadowOffsetY = y * window.RATIO;
  c.shadowBlur = blur * window.RATIO;
  draw();
  c.restore();
}
function font(c, size, weight = 600, mono = false, tight = -0.055) {
  c.font = `${weight} ${size}px ${mono ? "ReelMono" : "Reel"}`;
  c.letterSpacing = `${mono ? 0 : size * tight}px`;
}
function say(c, text, x, y, size, color, o = {}) {
  font(c, size, o.weight ?? 600, o.mono, o.tight);
  c.textAlign = o.align ?? "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = color;
  c.fillText(text, x, y);
}
/** A line whose letters rise out of a slot, then leave through the top. */
function rise(c, text, x, y, size, color, t, from, to, o = {}) {
  if (t < from || t > to + 0.7) return;
  font(c, size, o.weight ?? 600, false, o.tight);
  const total = c.measureText(text).width;
  let left = o.align === "left" ? x : x - total / 2;
  c.save();
  c.beginPath();
  c.rect(0, y - size * 0.86, W, size * 1.1);
  c.clip();
  c.fillStyle = color;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  [...text].forEach((letter, i) => {
    const enter = out(seg(t, from + i * 0.028, from + i * 0.028 + 0.55));
    const leave = inn(seg(t, to + i * 0.018, to + i * 0.018 + 0.35));
    const dy = (1 - enter) * size * 1.15 - leave * size * 1.15;
    at(c, left, y + dy, { rot: (1 - enter) * 0.18 }, () =>
      c.fillText(letter, 0, 0),
    );
    left = left + c.measureText(letter).width;
  });
  c.restore();
}
/** The Utilora asterisk, drawn as three round bars. */
function star(c, x, y, r, color, rot = 0.24) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.strokeStyle = color;
  c.lineWidth = r * 0.52;
  c.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    c.rotate(TAU / 6);
    c.beginPath();
    c.moveTo(0, -r * 0.78);
    c.lineTo(0, r * 0.78);
    c.stroke();
  }
  c.restore();
}
function mark(c, color, y = 908) {
  font(c, 27, 640);
  const w = c.measureText("utilora").width;
  star(c, W / 2 - w / 2 - 8, y - 9, 10, color);
  say(c, "utilora", W / 2 + 10, y, 27, color, { weight: 640 });
}
/** Digits that roll like an odometer. `value` may sit between two digits. */
function reel(c, value, x, y, size, color, base = 10) {
  c.save();
  c.beginPath();
  c.rect(x - size, y - size * 0.82, size * 2, size * 0.94);
  c.clip();
  const low = Math.floor(value);
  const k = value - low;
  say(c, String(((low % base) + base) % base), x, y - k * size, size, color);
  say(
    c,
    String((((low + 1) % base) + base) % base),
    x,
    y + (1 - k) * size,
    size,
    color,
  );
  c.restore();
}

/** Layered hills under a low sun. Used by two scenes. */
function hills(c, w, h, t) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#2b4bd8");
  sky.addColorStop(0.3, "#8f7af0");
  sky.addColorStop(0.5, "#ff9f8a");
  sky.addColorStop(0.66, "#ffd9a0");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const sx = w * 0.62;
  const sy = h * 0.42 + Math.sin((t / LENGTH) * TAU) * h * 0.012;
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, w * 0.75);
  glow.addColorStop(0, "#fff3cfee");
  glow.addColorStop(0.25, "#ffdf9f77");
  glow.addColorStop(1, "#ffdf9f00");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  disc(c, sx, sy, w * 0.13, "#fff6dc");
  const ranges = [
    [0.5, 0.05, "#d98aa8", "#f2b3a0", 1.3],
    [0.56, 0.06, "#a266ad", "#d987a0", 2.1],
    [0.64, 0.055, "#6a4aa6", "#a263a6", 3.4],
    [0.73, 0.05, "#3c3388", "#6d4aa0", 5.2],
    [0.83, 0.045, "#1c1c56", "#3a2f7d", 8.4],
  ];
  ranges.forEach(([base, tall, low, high, seed], i) => {
    const drift = Math.sin((t / LENGTH) * TAU + seed) * w * 0.01 * (i + 1);
    const top = (x) => {
      const u = (x + drift) / w;
      return (
        h *
        (base -
          tall *
            (Math.sin(u * 4.2 + seed) * 0.62 +
              Math.sin(u * 9.7 + seed * 2.3) * 0.28 +
              Math.sin(u * 23 + seed * 5) * 0.08))
      );
    };
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 3; x += 3) c.lineTo(x, top(x));
    c.lineTo(w, h);
    const fill = c.createLinearGradient(
      0,
      h * (base - tall),
      0,
      h * (base + 0.2),
    );
    fill.addColorStop(0, high);
    fill.addColorStop(1, low);
    c.fillStyle = fill;
    c.fill();
    if (i < 3) return;
    // Pines on the two nearest ranges.
    c.fillStyle = low;
    for (let n = 0; n < 26; n++) {
      const x = ((n + rand(n + seed)) / 26) * w;
      const s = h * (0.02 + rand(n * 3 + seed) * 0.028) * (i === 4 ? 1.6 : 1);
      const y = top(x) + s * 0.12;
      c.beginPath();
      c.moveTo(x, y - s);
      c.lineTo(x + s * 0.24, y);
      c.lineTo(x - s * 0.24, y);
      c.fill();
    }
  });
}

// ---------------------------------------------------------------- Merge PDF
function sheet(c, kind) {
  shadow(c, 16, 30, "#5a090055", () =>
    box(c, -132, -174, 264, 348, 14, "#fffdf8"),
  );
  const line = (y, w, color = "#d9d3c8") => box(c, -104, y, w, 9, 4.5, color);
  if (kind === 0) {
    say(c, "Sales", -106, -118, 40, "#1a1a19", { align: "left" });
    [58, 96, 78, 132, 168].forEach((h, i) =>
      box(c, -104 + i * 44, 92 - h, 32, h, 7, i === 4 ? "#f23a1d" : "#ffc2ae"),
    );
    line(116, 208);
    line(136, 142);
  }
  if (kind === 1) {
    c.save();
    box(c, -110, -152, 220, 190, 9);
    c.clip();
    c.translate(-110, -152);
    hills(c, 220, 190, 0);
    c.restore();
    line(62, 208, "#1a1a19");
    line(86, 190);
    line(106, 204);
    line(126, 120);
  }
  if (kind === 2) {
    say(c, "Notes", -106, -118, 40, "#1a1a19", { align: "left" });
    [0, 1, 2, 3].forEach((i) => {
      const y = -78 + i * 50;
      box(c, -104, y, 28, 28, 8, i < 3 ? "#0eac81" : "#e6e0d4");
      if (i < 3) {
        c.strokeStyle = "#fff";
        c.lineWidth = 4;
        c.lineCap = c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-97, y + 14);
        c.lineTo(-92, y + 19);
        c.lineTo(-83, y + 9);
        c.stroke();
      }
      box(c, -64, y + 9, [150, 118, 162, 96][i], 10, 5, "#d9d3c8");
    });
  }
}
function merge(c, t) {
  c.fillStyle = "#f23a1d";
  c.fillRect(0, 0, W, H);
  const ring = seg(t, 2.72, 3.5);
  if (ring > 0 && ring < 1) {
    c.strokeStyle = `rgba(255,255,255,${(1 - ring) * 0.7})`;
    c.lineWidth = 26 * (1 - ring);
    c.beginPath();
    c.arc(270, 540, 120 + out(ring) * 330, 0, TAU);
    c.stroke();
  }
  rise(c, "Three files.", 270, 166, 84, "#fff", t, 0.1, 2.3);
  rise(c, "One PDF.", 270, 172, 108, "#fff", t, 2.72, 5.1);
  const join = both(seg(t, 2.1, 2.76));
  const hit = seg(t, 2.72, 3.5);
  const squash = hit > 0 ? Math.exp(-5 * hit) * Math.sin(hit * 16) * 0.09 : 0;
  const away = inn(seg(t, 5.15, 5.75));
  // Order of the pile once merged: pages move to the back one by one.
  const turns = [3.35, 4.05];
  const start = [
    [166, 416, -0.17, -330, 380, -1.2],
    [396, 520, 0.16, 860, 470, 1.1],
    [236, 684, -0.06, 200, 1260, 0.6],
  ];
  const order = [2, 1, 0]
    .map((i) => {
      // depth 0 is the top of the pile
      let depth = i;
      let lift = 0;
      turns.forEach((start) => {
        const k = seg(t, start, start + 0.55);
        if (k === 0) return;
        if (depth === 0) {
          lift = Math.sin(k * Math.PI);
          depth = k < 0.5 ? 0 : 2;
        } else depth -= 1;
      });
      return { i, depth, lift };
    })
    .sort((a, b) => b.depth - a.depth);
  for (const { i, depth, lift } of order) {
    const [x, y, r, fx, fy, fr] = start[i];
    const k = spring(seg(t, 0.25 + i * 0.22, 1.5 + i * 0.22));
    const bob = Math.sin(t * 2.2 + i * 2) * 7 * (1 - join);
    const px = mix(mix(fx, x, k), 270 + depth * 7, join) + lift * 250;
    const py =
      mix(mix(fy, y, k) + bob, 540 + depth * 9, join) - lift * 60 + away * 800;
    const rot =
      mix(mix(fr, r, k), (depth - 1) * 0.022, join) + lift * 0.34 + away * 0.5;
    const s = mix(1, 1.24, join);
    at(c, px, py, { rot, sx: s * (1 + squash), sy: s * (1 - squash) }, () =>
      sheet(c, i),
    );
  }
  const slap = seg(t, 2.95, 3.25);
  if (slap > 0) {
    const s = mix(2.6, 1, out(slap));
    c.save();
    c.globalAlpha = clamp(slap * 3);
    at(c, 420, 770 + away * 800, { rot: -0.18 + away, sx: s }, () => {
      shadow(c, 8, 16, "#5a090055", () =>
        box(c, -70, -41, 140, 82, 22, "#171716"),
      );
      say(c, "PDF", -1, 19, 54, "#fff", { weight: 720 });
    });
    c.restore();
  }
  mark(c, "#fff");
}

// ---------------------------------------------------------- Image compressor
function shrink(c, t) {
  c.fillStyle = "#f4ecdd";
  c.fillRect(0, 0, W, H);
  rise(c, "Same picture.", 270, 146, 80, "#1c1c56", t, 1.35, 4.75);
  rise(c, "Smaller file.", 270, 740, 80, "#1c1c56", t, 2.35, 4.75);
  // A weight bar that loses most of its load.
  const show = out(seg(t, 2.3, 2.8)) * (1 - inn(seg(t, 4.7, 5)));
  if (show > 0) {
    const load = mix(1, 0.24, both(seg(t, 2.95, 4)));
    at(c, 270, 806, { sx: show, sy: show }, () => {
      box(c, -190, -20, 380, 40, 20, "#e2d6c0");
      box(c, -190, -20, 380 * load, 40, 20, "#f0603c");
      disc(c, -190 + 380 * load - 20, 0, 13, "#fff");
    });
  }
  const k = both(seg(t, 0.75, 1.65)) * (1 - both(seg(t, 4.95, 5.85)));
  const w = mix(W, 372, k);
  const h = mix(H, 452, k);
  const x = 270;
  const y = mix(480, 412, k);
  const tip = Math.sin(seg(t, 0.75, 1.65) * Math.PI) * -0.07;
  const nod = spring(seg(t, 2.95, 4.4));
  const s = 1 - 0.07 * nod * (1 - both(seg(t, 4.95, 5.85)));
  at(c, x, y, { rot: tip + k * 0.025 * nod, sx: s }, () => {
    shadow(c, 24 * k, 44 * k, "#1c1c5644", () =>
      box(c, -w / 2, -h / 2, w, h, 34 * k, "#2b4bd8"),
    );
    c.save();
    box(c, -w / 2, -h / 2, w, h, 34 * k);
    c.clip();
    // Keep the picture's own proportions while the frame closes in.
    const zoom = Math.max(w / W, h / H) * 1.02;
    c.scale(zoom, zoom);
    c.translate(-W / 2, -H / 2);
    hills(c, W, H, t);
    c.restore();
    // Corner handles while the frame is being pulled in.
    const grip = Math.sin(clamp(k * 1.05) * Math.PI) ** 0.5;
    c.strokeStyle = `rgba(255,255,255,${clamp(grip) * 0.95})`;
    c.lineWidth = 7;
    c.lineCap = "round";
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const cx = a * (w / 2 - 26);
      const cy = b * (h / 2 - 26);
      c.beginPath();
      c.moveTo(cx, cy - b * 34);
      c.lineTo(cx, cy);
      c.lineTo(cx - a * 34, cy);
      c.stroke();
    }
  });
  mark(c, tint("#ffffff", "#1c1c56", k * 1.4));
}

// ------------------------------------------------------------------ QR code
function qr(c, t) {
  c.fillStyle = "#c9f658";
  c.fillRect(0, 0, W, H);
  const grid = window.QR;
  const n = grid.length;
  const cell = 400 / n;
  const ox = 270 - 200;
  ["Point.", "Scan.", "Done."].forEach((word, i) =>
    rise(
      c,
      word,
      270,
      806,
      118,
      "#171716",
      t,
      1.35 + i * 1.15,
      i === 2 ? 4.95 : 2.2 + i * 1.15,
    ),
  );
  const pulse = (d) => {
    // Two colour waves run out from the middle. Always dark on light.
    const wave = (start) => {
      const r = (t - start) * 17;
      return Math.exp(-((d - r) ** 2) / 7) * (t > start ? 1 : 0);
    };
    return wave(1.7) + wave(3.7);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!grid[y][x]) continue;
      const id = y * n + x;
      const dx = x - (n - 1) / 2;
      const dy = y - (n - 1) / 2;
      const d = Math.hypot(dx, dy);
      const wait = 0.05 + d * 0.035 + rand(id) * 0.14;
      const k = out(seg(t, wait, wait + 0.95));
      const drop = 4.95 + rand(id + 9) * 0.28 + (n - y) * 0.004;
      const fall = Math.max(0, t - drop);
      const angle = Math.atan2(dy, dx) + (1 - k) * 2.6;
      const far = d * cell + (1 - k) * (520 + rand(id + 3) * 260);
      const px =
        270 + Math.cos(angle) * far + fall * (rand(id + 5) - 0.5) * 220;
      const py = 452 + Math.sin(angle) * far + fall * fall * 2100 - fall * 160;
      const p = clamp(pulse(d));
      const s = (0.2 + 0.8 * k) * (1 + p * 0.1);
      at(
        c,
        px,
        py,
        {
          rot:
            (1 - k) * 4 * (rand(id + 7) - 0.5) +
            fall * 5 * (rand(id + 8) - 0.5),
          sx: s,
        },
        () =>
          box(
            c,
            -cell / 2 - 0.4,
            -cell / 2 - 0.4,
            cell + 0.8,
            cell + 0.8,
            cell * (0.12 + (1 - k) * 0.38),
            tint("#171716", "#5a2be0", p),
          ),
      );
    }
  // Viewfinder
  const seen = back(seg(t, 1.1, 1.65)) * (1 - inn(seg(t, 4.6, 4.95)));
  if (seen > 0.01) {
    const reach =
      mix(330, 238, seen) - Math.sin(seg(t, 3.55, 3.95) * Math.PI) * 14;
    c.save();
    c.globalAlpha = clamp(seen);
    c.strokeStyle = "#171716";
    c.lineWidth = 11;
    c.lineCap = c.lineJoin = "round";
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      c.beginPath();
      c.moveTo(270 + a * reach, 452 + b * (reach - 58));
      c.arcTo(
        270 + a * reach,
        452 + b * reach,
        270 + a * (reach - 58),
        452 + b * reach,
        32,
      );
      c.lineTo(270 + a * (reach - 58), 452 + b * reach);
      c.stroke();
    }
    c.restore();
  }
  const scan = seg(t, 2.35, 3.5);
  if (scan > 0 && scan < 1) {
    const y = 452 + Math.sin((scan * 1.5 - 0.25) * TAU * 0.667) * -205;
    const beam = c.createLinearGradient(0, y - 46, 0, y + 46);
    beam.addColorStop(0, "#5a2be000");
    beam.addColorStop(0.5, "#5a2be066");
    beam.addColorStop(1, "#5a2be000");
    c.fillStyle = beam;
    c.fillRect(ox - 18, y - 46, 436, 92);
    box(c, ox - 18, y - 3, 436, 6, 3, "#5a2be0");
  }
  mark(c, "#171716");
}

// -------------------------------------------------------- Compound interest
const MONTHLY = 200;
const RATE = 0.05 / 12;
const grown = (years) => (MONTHLY * ((1 + RATE) ** (years * 12) - 1)) / RATE;
function compound(c, t) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0a3b2c");
  bg.addColorStop(1, "#052018");
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const leave = seg(t, 5.05, 5.75);
  const years = 30 * (0.02 + 0.98 * both(seg(t, 0.35, 3.7)) ** 0.9);
  const total = grown(years);
  const shown = 1 - inn(clamp(leave * 1.4));
  // The scale widens as the pile gets taller.
  const top = Math.max(9000, total * 1.02);
  const base = 806;
  const tall = 470;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = "#ffffff12";
    c.fillRect(34, base - (tall * (i + 1)) / 4, W - 68, 2);
  }
  const slot = (W - 68) / 30;
  for (let i = 0; i < 30; i++) {
    const k = clamp(years - i);
    if (!k) continue;
    const down = 1 - inn(seg(leave, i * 0.02, 0.35 + i * 0.02));
    const value = grown(Math.min(i + 1, years));
    const paid = MONTHLY * 12 * Math.min(i + 1, years);
    const pop = out(k) * down;
    const h = (value / top) * tall * pop;
    const p = (paid / top) * tall * pop;
    const x = 34 + i * slot;
    box(c, x + 1.6, base - h, slot - 3.2, h, 5, "#c9f658");
    box(c, x + 1.6, base - p, slot - 3.2, p, 5, "#1f8f63");
  }
  // Head of the curve
  if (leave < 0.25) {
    const x = 34 + clamp(years, 0, 30) * slot - slot / 2;
    const y = base - (total / top) * tall;
    const beat = 1 + Math.sin(t * 7) * 0.08;
    disc(c, x, y - 2, 26 * beat, "#c9f65833");
    disc(c, x, y - 2, 11, "#fff");
  }
  c.save();
  c.globalAlpha = shown;
  const drift = (1 - shown) * -40;
  say(
    c,
    `Year ${Math.min(30, Math.ceil(years))}`,
    36,
    128 + drift,
    34,
    "#c9f658",
    { align: "left", weight: 560, tight: -0.03 },
  );
  say(
    c,
    Math.round(total).toLocaleString("en-US"),
    32,
    232 + drift,
    116,
    "#fff",
    { align: "left", weight: 600, tight: -0.065 },
  );
  c.restore();
  const key = out(seg(t, 3.7, 4.2)) * shown;
  if (key > 0) {
    c.save();
    c.globalAlpha = key;
    const row = (x, color, label, value) => {
      box(c, x, 272, 18, 18, 6, color);
      say(c, label, x + 27, 288, 23, "#ffffffb0", {
        align: "left",
        weight: 500,
        tight: -0.02,
      });
      say(c, value, x, 326, 34, "#fff", { align: "left" });
    };
    row(36, "#1f8f63", "Paid in", (72000).toLocaleString("en-US"));
    row(
      210,
      "#c9f658",
      "Interest",
      Math.round(grown(30) - 72000).toLocaleString("en-US"),
    );
    c.restore();
  }
  say(c, "200 a month at 5% a year, for 30 years", 270, 850, 23, "#ffffffb0", {
    weight: 480,
    tight: -0.02,
  });
  mark(c, "#fff");
}

// ----------------------------------------------------------------- Pomodoro
function dial(c, seconds, paper, ink, wedge, back, shake) {
  c.fillStyle = back;
  c.fillRect(0, 0, W, H);
  const cx = 270 + shake;
  const cy = 420;
  shadow(c, 26, 50, "#00000038", () => disc(c, cx, cy, 218, paper));
  c.save();
  c.translate(cx, cy);
  for (let i = 0; i < 60; i++) {
    c.save();
    c.rotate((i / 60) * TAU);
    box(c, -2.5, -204, 5, i % 5 ? 13 : 25, 2.5, i % 5 ? `${ink}66` : ink);
    c.restore();
  }
  const sweep = (seconds / 3600) * TAU;
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 166, -Math.PI / 2, -Math.PI / 2 + sweep);
  c.closePath();
  c.fillStyle = wedge;
  c.fill();
  c.save();
  c.rotate(sweep);
  box(c, -5, -178, 10, 190, 5, ink);
  c.restore();
  disc(c, 0, 0, 25, ink);
  disc(c, 0, 0, 9, paper);
  c.restore();
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const digits = [
    Math.floor(m / 10) + (m % 10 === 9 && s > 59 ? s - 59 : 0),
    (m % 10) + (s > 59 ? s - 59 : 0),
    Math.floor(s / 10) + (s % 10 > 9 ? (s % 10) - 9 : 0),
    s % 10,
  ];
  const y = 812;
  [102, 200, 340, 438].forEach((x, i) =>
    reel(c, digits[i], x + shake, y, 164, paper, i === 2 ? 6 : 10),
  );
  disc(c, 270 + shake, y - 80, 11, paper);
  disc(c, 270 + shake, y - 28, 11, paper);
}
function pomodoro(c, t) {
  const work = 1500 * (1 - both(seg(t, 0.35, 3)));
  const buzz = seg(t, 2.95, 3.45);
  const shake = buzz > 0 && buzz < 1 ? Math.sin(t * 75) * 13 * (1 - buzz) : 0;
  const focus = (left, sh) => {
    dial(c, left, "#fff3e6", "#3b0d05", "#ff4a22", "#e8330f", sh);
    say(c, "Focus", 270, 134, 84, "#fff3e6");
    mark(c, "#fff3e6");
  };
  focus(work, shake);
  const wipe = (k, draw) => {
    if (k <= 0) return;
    c.save();
    c.beginPath();
    c.arc(270, 420, k * 720, 0, TAU);
    c.clip();
    draw();
    c.restore();
  };
  wipe(both(seg(t, 3.25, 3.95)), () => {
    dial(
      c,
      300 * (1 - both(seg(t, 3.95, 5.2))),
      "#eefbdc",
      "#0b2f23",
      "#c9f658",
      "#0d8a63",
      0,
    );
    say(c, "Break", 270, 134, 84, "#eefbdc");
    mark(c, "#eefbdc");
  });
  wipe(both(seg(t, 5.25, 5.95)), () => focus(1500, 0));
}

// --------------------------------------------------------------------- JSON
const PRETTY = [
  ["{", "p"],
  ['  "name": ', "k", '"Utilora"', "s", ",", "p"],
  ['  "tidy": ', "k", "true", "b", ",", "p"],
  ['  "price": ', "k", "0", "n", ",", "p"],
  ['  "tools": ', "k", "[", "p"],
  ["    ", "p", '"merge"', "s", ",", "p"],
  ["    ", "p", '"resize"', "s", ",", "p"],
  ["    ", "p", '"convert"', "s"],
  ["  ]", "p", ",", "p"],
  ['  "account": ', "k", "null", "b"],
  ["}", "p"],
];
const INK = {
  p: "#8f88b8",
  k: "#cbb8ff",
  s: "#c9f658",
  b: "#ff8f5a",
  n: "#7cc4ff",
};
const LETTERS = (() => {
  const list = [];
  PRETTY.forEach((parts, row) => {
    let col = 0;
    for (let i = 0; i < parts.length; i += 2)
      for (const ch of parts[i]) {
        if (ch !== " ") list.push({ ch, row, col, ink: INK[parts[i + 1]] });
        col++;
      }
  });
  return list;
})();
function json(c, t) {
  const bg = c.createRadialGradient(270, 380, 40, 270, 420, 700);
  bg.addColorStop(0, "#2c1f63");
  bg.addColorStop(1, "#110c26");
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  rise(c, "Messy in.", 270, 158, 104, "#fff", t, 0.02, 1.25);
  rise(c, "Tidy out.", 270, 158, 104, "#c9f658", t, 1.95, 4.75);
  const size = 28;
  const cw = 16.8;
  const lh = 45;
  const panel = out(seg(t, 1.6, 2.4)) * (1 - inn(seg(t, 4.75, 5.3)));
  c.save();
  c.globalAlpha = panel;
  at(c, 270, 530, { sx: mix(0.92, 1, panel) }, () => {
    box(c, -238, -286, 476, 572, 30, "#0b0819b8");
    ["#ff6a4d", "#ffc62e", "#35c98f"].forEach((color, i) =>
      disc(c, -204 + i * 24, -254, 7.5, color),
    );
  });
  c.restore();
  // A reading bar runs down the tidy lines.
  const read = seg(t, 2.9, 4.6);
  if (read > 0 && read < 1)
    box(c, 44, 305 + Math.floor(read * 11) * lh, 452, lh - 3, 10, "#ffffff12");
  const count = LETTERS.length;
  LETTERS.forEach((letter, i) => {
    const wait = (i / count) * 0.55 + rand(i) * 0.12;
    const k =
      both(seg(t, 1.2 + wait, 2.05 + wait)) *
      (1 - both(seg(t, 4.75 + wait * 0.7, 5.4 + wait * 0.7)));
    // Raw state: one crumpled run of characters.
    const per = 17;
    const wob = t * TAU * (1 / LENGTH);
    const rx =
      62 +
      (i % per) * 25.5 +
      Math.sin(wob + i * 1.7) * 9 +
      (rand(i + 40) - 0.5) * 16;
    const ry =
      372 +
      Math.floor(i / per) * 64 +
      Math.cos(wob * 2 + i * 2.1) * 9 +
      (rand(i + 80) - 0.5) * 26;
    const x = mix(rx, 64 + letter.col * cw + cw / 2, k);
    const y =
      mix(ry, 334 + letter.row * lh, k) -
      Math.sin(k * Math.PI) * (40 + rand(i + 5) * 90);
    const rot =
      (1 - k) * (rand(i + 20) - 0.5) * 1.5 +
      Math.sin(k * Math.PI) * (rand(i) - 0.5) * 3;
    at(c, x, y, { rot, sx: mix(1.42, 1, k) }, () =>
      say(c, letter.ch, 0, 0, size, tint("#f4f0ff", letter.ink, k), {
        mono: true,
        weight: 600,
      }),
    );
  });
  mark(c, "#fff");
}

// -------------------------------------------------------------- Word counter
const WORDS = ["Write", "it in", "seven", "words", "or", "fewer."];
// One beat for each word; "it in" holds two.
const BEATS = [0.15, 0.62, 1.09, 1.56, 2.03, 2.5, 2.97];
const LINE_BEAT = [0, 1, 3, 4, 5, 6];
function words(c, t) {
  const flip = seg(t, 3.42, 3.8) - seg(t, 5.0, 5.35);
  const paper = "#ffc81f";
  const ink = "#171716";
  c.fillStyle = paper;
  c.fillRect(0, 0, W, H);
  const draw = (fore) => {
    let y = 44;
    WORDS.forEach((word, i) => {
      font(c, 100, 760, false, -0.07);
      const wide = c.measureText(word).width + 6;
      const full = Math.min(486 / wide, 1.26);
      const size = 100 * full;
      const height = size * 0.86;
      const at0 = BEATS[LINE_BEAT[i]];
      const k = back(seg(t, at0, at0 + 0.3));
      const leave = inn(seg(t, 5.2 + i * 0.05, 5.6 + i * 0.05));
      const side = i % 2 ? 1 : -1;
      if (t >= at0) {
        c.save();
        c.beginPath();
        c.rect(0, y - 4, W, height + size * 0.2);
        c.clip();
        const text = i === 1 && t < BEATS[2] ? "it" : word;
        const beat = Math.exp(-Math.max(0, t - at0) * 7) * 0.2;
        at(
          c,
          27 + leave * side * 620,
          y + size * 0.76 + (1 - k) * height,
          { sx: 1, sy: 1 + beat },
          () =>
            say(c, text, 0, 0, size, fore, {
              align: "left",
              weight: Math.round(mix(300, 760, clamp(k))),
              tight: -0.07,
            }),
        );
        c.restore();
      }
      y += height + 2;
    });
  };
  draw(ink);
  if (flip > 0) {
    c.save();
    c.beginPath();
    c.arc(440, 800, both(flip) * 1100, 0, TAU);
    c.clip();
    c.fillStyle = ink;
    c.fillRect(0, 0, W, H);
    draw(paper);
    c.restore();
  }
  // Counter
  const passed = BEATS.filter((beat) => t >= beat).length;
  const last = BEATS[passed - 1] ?? 0;
  const roll = passed ? passed - 1 + out(seg(t, last, last + 0.26)) : 0;
  const gone = both(seg(t, 5.25, 5.75));
  const bump =
    1 + Math.exp(-Math.max(0, t - last) * 9) * 0.14 * (passed ? 1 : 0);
  const on = both(clamp(flip));
  at(c, 440, 800, { sx: bump }, () => {
    disc(c, 0, 0, 72, tint(ink, paper, on));
    c.save();
    c.beginPath();
    c.arc(0, 0, 72, 0, TAU);
    c.clip();
    reel(c, roll * (1 - gone), 0, 30, 96, tint(paper, ink, on));
    c.restore();
  });
  say(c, "words", 350, 818, 46, tint(ink, paper, on), {
    align: "right",
    weight: 600,
  });
  mark(c, tint(ink, paper, on), 924);
}

// -------------------------------------------------------------------- Units
function track(c, t) {
  c.fillStyle = "#d8401f";
  c.fillRect(0, 0, W, H);
  const cx = 270;
  const cy = 480;
  const path = (inset) => {
    const w = 500 - inset * 2;
    const h = 880 - inset * 2;
    box(c, cx - w / 2, cy - h / 2, w, h, w / 2);
  };
  const lanes = 5;
  const lane = 27;
  c.save();
  path(0);
  const rubber = c.createLinearGradient(0, 0, W, H);
  rubber.addColorStop(0, "#f4683d");
  rubber.addColorStop(1, "#e24c25");
  c.fillStyle = rubber;
  c.fill();
  c.restore();
  c.strokeStyle = "#ffffffd0";
  c.lineWidth = 3;
  for (let i = 0; i <= lanes; i++) {
    path(i * lane);
    c.stroke();
  }
  path(lanes * lane);
  const grass = c.createLinearGradient(0, 180, 0, 780);
  grass.addColorStop(0, "#0f9b6c");
  grass.addColorStop(1, "#0b7d57");
  c.fillStyle = grass;
  c.fill();
  c.save();
  path(lanes * lane + 2);
  c.clip();
  for (let i = 0; i < 12; i += 2) {
    c.fillStyle = "#ffffff0c";
    c.fillRect(0, 100 + i * 66, W, 66);
  }
  c.restore();
  // Finish line
  for (let i = 0; i < lanes * 2; i++)
    for (let j = 0; j < 2; j++)
      if ((i + j) % 2 === 0) {
        c.fillStyle = "#fff";
        c.fillRect(20 + (i * lane) / 2, 474 + j * 13.5, 13.5, 13.5);
      }
  // Where a runner is after `u` laps in a lane.
  const spot = (u, n) => {
    const r = 250 - (n + 0.5) * lane;
    const straight = 380;
    const around = TAU * r + straight * 2;
    let d = (((u % 1) + 1) % 1) * around;
    if (d < straight / 2) return [cx - r, cy - d];
    d -= straight / 2;
    if (d < Math.PI * r) {
      const a = Math.PI + d / r;
      return [cx + Math.cos(a) * r, cy - straight / 2 + Math.sin(a) * r];
    }
    d -= Math.PI * r;
    if (d < straight) return [cx + r, cy - straight / 2 + d];
    d -= straight;
    if (d < Math.PI * r) {
      const a = d / r;
      return [cx + Math.cos(a) * r, cy + straight / 2 + Math.sin(a) * r];
    }
    d -= Math.PI * r;
    return [cx - r, cy + straight / 2 - d];
  };
  [
    [3, 2, "#c9f658", 0],
    [1, 2, "#171716", 0.31],
    [4, 1, "#ffc81f", 0.62],
  ].forEach(([n, laps, color, from]) => {
    const u = from + (t / LENGTH) * laps;
    for (let i = 34; i > 0; i--) {
      const [x, y] = spot(u - i * 0.0052 * laps, n);
      c.globalAlpha = (1 - i / 35) * 0.42;
      disc(c, x, y, 10.5 * (1 - i / 60), color);
    }
    c.globalAlpha = 1;
    const [x, y] = spot(u, n);
    shadow(c, 5, 9, "#4a0f0066", () => disc(c, x, y, 12, color));
  });
  // Distance in both units, always the same distance.
  const miles = 26.2 * both(seg(t, 0.35, 3.3)) * (1 - both(seg(t, 5.2, 5.9)));
  const done = spring(seg(t, 3.25, 4.2)) * (1 - seg(t, 5, 5.3));
  say(c, miles.toFixed(1), 270, 398, 88, "#fff");
  say(c, "miles", 270, 436, 31, "#ffffffc8", { weight: 520, tight: -0.03 });
  at(c, 270, 490, { rot: t * (TAU / LENGTH) * 2 }, () =>
    star(c, 0, 0, 16, "#c9f658", 0),
  );
  at(c, 270, 590, { sx: 1 + done * 0.09 }, () => {
    say(c, (miles * 1.609344).toFixed(1), 0, 0, 88, "#c9f658");
    say(c, "kilometres", 0, 38, 31, "#ffffffc8", { weight: 520, tight: -0.03 });
  });
  mark(c, "#fff", 756);
}

// ------------------------------------------------------------ Audio trimmer
function audio(c, t) {
  c.fillStyle = "#ff6cb0";
  c.fillRect(0, 0, W, H);
  const beat = Math.abs(Math.sin(t * TAU * 1)) ** 6;
  // Speaker rings behind the clip.
  for (let i = 5; i > 0; i--)
    disc(
      c,
      270,
      500,
      78 * i + beat * 16 * (i / 3),
      i % 2 ? "#ff5aa5" : "#ff7dba",
    );
  rise(c, "Keep the", 270, 144, 96, "#3a0626", t, 0.1, 4.85);
  rise(c, "good bit.", 270, 228, 96, "#3a0626", t, 0.24, 4.95);
  const n = 34;
  const gap = 15.2;
  const cut = both(seg(t, 1.35, 2.35));
  const grow = both(seg(t, 5.2, 5.85));
  const l = mix(0, 10, cut);
  const r = mix(n, 25, cut);
  const slide = both(seg(t, 2.6, 3.1)) * (1 - grow);
  const wide = 1 + slide * 0.62;
  const mid = mix(n / 2, 17.5, slide);
  const px = (i) => 270 + (i - mid) * gap * wide;
  const showL = mix(l, 0, grow);
  const showR = mix(r, n, grow);
  // Clip body
  shadow(c, 18, 36, "#7a0a4a55", () =>
    box(
      c,
      px(showL) - 13,
      500 - 128,
      px(showR) - px(showL) + 26,
      256,
      40,
      "#3a0626",
    ),
  );
  const play = seg(t, 3.15, 4.95);
  for (let i = 0; i < n; i++) {
    const level =
      0.24 +
      0.76 *
        Math.abs(Math.sin(i * 0.83 + 0.6) * Math.cos(i * 0.31)) *
        (0.5 + 0.5 * rand(i + 2)) *
        (i > 9 && i < 26 ? 1.35 : 0.8);
    const inside = i + 0.5 > l && i + 0.5 < r;
    const dance = 1 + Math.sin(t * TAU * 2 + i * 0.9) * 0.13;
    const x = px(i + 0.5);
    if (inside || grow > 0) {
      const back0 = inside ? 1 : out(seg(grow, 0.35 + rand(i) * 0.2, 1));
      const h = clamp(level, 0, 1) * 190 * dance * back0;
      const done = play > 0 && play < 1 && (i + 0.5 - 10) / 15 < play;
      box(
        c,
        x - 4.2 * wide,
        500 - h / 2,
        8.4 * wide,
        h,
        4.2 * wide,
        done ? "#c9f658" : "#ffc4df",
      );
    } else {
      // Trimmed bars tumble off the clip.
      const when =
        i < 17 ? 1.35 + reaches(i / 10) : 1.35 + reaches((n - i) / 9);
      const f = Math.max(0, t - when);
      if (f > 1.6) continue;
      const h = clamp(level, 0, 1) * 190;
      const dir = i < 17 ? -1 : 1;
      at(
        c,
        x + dir * f * 130 * rand(i + 4),
        500 - f * 190 + f * f * 1150,
        { rot: dir * f * (2 + rand(i) * 4) },
        () => box(c, -4.2, -h / 2, 8.4, h, 4.2, "#3a0626"),
      );
    }
  }
  // Handles
  const hold = 1 - back(seg(t, 2.6, 2.95)) + out(seg(t, 5.45, 5.9));
  if (hold > 0.02)
    [
      [px(showL) - 13, 1],
      [px(showR) + 13, -1],
    ].forEach(([x, dir]) =>
      at(c, clamp(x, 14, W - 14), 500, { sx: clamp(hold, 0, 1.2) }, () => {
        shadow(c, 6, 12, "#7a0a4a66", () =>
          box(c, -13, -146, 26, 292, 13, "#c9f658"),
        );
        c.strokeStyle = "#3a0626";
        c.lineWidth = 4.5;
        c.lineCap = c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-3 * dir, -9);
        c.lineTo(4 * dir, 0);
        c.lineTo(-3 * dir, 9);
        c.stroke();
      }),
    );
  if (play > 0 && play < 1) {
    const x = px(mix(10, 25, play));
    box(c, x - 3, 500 - 152, 6, 304, 3, "#fff");
    disc(c, x, 500 - 152, 11, "#fff");
  }
  // Clock of the kept part
  const secs = mix(34, 15, cut) + grow * 19;
  const label = play > 0 && play < 1 ? play * 15 : secs;
  say(
    c,
    `0:${String(Math.round(label)).padStart(2, "0")}`,
    270,
    742,
    74,
    "#3a0626",
  );
  mark(c, "#3a0626");
}
/** Moment, after the cut starts, when the handle passes this share of the way. */
function reaches(share) {
  let k = 0;
  while (k < 1 && both(k) < share) k += 0.01;
  return k;
}

window.SCENES = {
  merge,
  shrink,
  qr,
  compound,
  pomodoro,
  json,
  words,
  track,
  audio,
};

/** Draws one frame with real motion blur: several moments averaged. */
window.drawFrame = (name, frame, fps, samples = 5) => {
  const canvas = document.querySelector("canvas");
  const c = canvas.getContext("2d");
  const pad = (window.PAD ??= new OffscreenCanvas(canvas.width, canvas.height));
  const p = pad.getContext("2d");
  for (let i = 0; i < samples; i++) {
    const t = (frame + i / samples) / fps;
    p.setTransform(window.RATIO, 0, 0, window.RATIO, 0, 0);
    p.globalAlpha = 1;
    window.SCENES[name](p, t % LENGTH);
    c.globalAlpha = 1 / (i + 1);
    c.drawImage(pad, 0, 0);
  }
};
