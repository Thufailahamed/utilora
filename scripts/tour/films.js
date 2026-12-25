/* eslint-disable @typescript-eslint/no-unused-vars -- classic scripts that share one page scope */
/* The five tour films. Each one is a single camera move through real
   photographs: into a screen, through a picture, and back out again. */
const CLOUD = "#f7f7f7";
const NIGHT = "#191918";
const GREY = "#8b8a82";
const LAKE_SIZES = ["643.8 KB", "308.4 KB"];

/** Turns the last shot into a backdrop for the closing line and the name. */
function finish(t, lines, from, name, focus = 0.85) {
  defocus(
    S(t, from - 0.3, from + 0.5, soft) * focus +
      S(t, name - 0.3, name + 0.4, soft) * (1 - focus),
  );
  lens();
  if (lines)
    headline(lines, W / 2, H / 2 - 20, 138, "#fff", t, from, {
      al: "center",
      to: name - 0.35,
    });
  logo(t - name);
}

// ---- The phone in the hand. Its interface is 390 x 804.
const phoneScale = () => meta.phone.w / 390;
function onPhone(ux, uy, uw, level = 1) {
  const { mid, ang } = meta.phone;
  const x = (ux - 195) * phoneScale();
  const y = (uy - 402) * phoneScale();
  return [
    mid[0] + x * Math.cos(ang) - y * Math.sin(ang),
    mid[1] + x * Math.sin(ang) + y * Math.cos(ang),
    uw * phoneScale(),
    -ang * level,
  ];
}
function phoneShot(v, ui, finger) {
  const { mid, w, h, ang } = meta.phone;
  const s = phoneScale();
  through(v, () => {
    c.drawImage(img.phone, 0, 0);
    masked(
      () =>
        put(mid[0], mid[1], { rot: ang, s }, () => {
          c.translate(-195, -402);
          ui();
        }),
      () => c.drawImage(img.screen, 0, 0),
    );
    // Glass picks up a little of the daylight.
    put(mid[0], mid[1], { rot: ang }, () => {
      const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      g.addColorStop(0, "rgba(255,255,255,.10)");
      g.addColorStop(0.35, "rgba(255,255,255,.02)");
      g.addColorStop(1, "rgba(30,30,40,.05)");
      path(-w / 2, -h / 2, w, h, 118);
      c.clip();
      c.fillStyle = g;
      c.fillRect(-w / 2, -h / 2, w, h);
      const [dx, dy, press = 0, alone] = finger;
      if (dy > 330) return;
      if (alone) {
        // Only the pointing finger reaches up; its neighbour stays below.
        c.beginPath();
        c.rect(-w / 2 + (dx + 135) * s, -h, w * 2, h * 2);
        c.clip();
      }
      c.translate(dx * s, dy * s + press * 9);
      c.rotate(-ang);
      c.translate(-mid[0], -mid[1]);
      drop(16 - press * 10, 34 - press * 16, 0.34, () =>
        c.drawImage(img.finger, 0, 0),
      );
    });
  });
}

const FOUND = [
  ["minimize-2", "Universal image compressor", "Image", "#ffe0d3"],
  ["file-text", "Compress PDF", "PDF", "#e2ecff"],
  ["archive", "GZIP compressor", "Files", "#ece4ff"],
  ["images", "Bulk image compressor", "Image", "#ffe0d3"],
];
const START = [
  ["qr-code", "QR code generator", "Generators", "#e7f6cf"],
  ["percent", "Tip Calculator", "Finance", "#fff0c7"],
  ["file-text", "Merge PDF", "PDF", "#e2ecff"],
  ["ruler", "Unit converter", "Converters", "#dcf3ea"],
  ["braces", "JSON formatter and validator", "Developer", "#ece4ff"],
];
const ROLL = [
  "lake",
  "beach",
  "corgi",
  "snow",
  "patio",
  "pool",
  "dinner",
  "runner",
  "desk",
];
const HERO = [16, 128, 358, 239];
function statusBar() {
  say("9:41", 34, 32, 14, INK, { w: 640, ls: -0.02 });
  box(341, 21, 21, 11, INK, 3);
}
function toolRow([name, title, group, tone], y, on) {
  box(16, y, 358, 62, on ? "#ecebe6" : "#fff", 16);
  edge(16, y, 358, 62, "#e6e5df", 1, 16);
  box(26, y + 10, 42, 42, tone, 12);
  icon(name, 47, y + 31, 21);
  say(title, 80, y + 29, 15.5, INK, { w: 600, ls: -0.03 });
  say(group, 80, y + 46, 12, MUTED, { w: 480, ls: -0.01 });
  icon("arrow-right", 351, y + 31, 16, GREY);
}
const TYPED = "compress";
const typedAt = (i) => 2.05 + i * 0.115;
function searchHome(t) {
  box(0, 0, 390, 804, CLOUD);
  mark(31, 77, 25, INK);
  say("utilora", 46, 85, 23, INK, { w: 700, ls: -0.06 });
  const n = [...TYPED].filter((_, i) => t >= typedAt(i)).length;
  drop(3, 12, 0.07, () => box(16, 108, 358, 54, "#fff", 17));
  edge(16, 108, 358, 54, INK, 1.8, 17);
  icon("search", 40, 135, 19);
  say(
    n ? TYPED.slice(0, n) : "Search every tool",
    60,
    141.5,
    18,
    n ? INK : GREY,
    { w: 520, ls: -0.03 },
  );
  if (Math.sin(t * 7) > -0.3 || (n && n < 8))
    box(
      61 + (n ? wide(TYPED.slice(0, n), 18, { w: 520, ls: -0.03 }) : 0),
      124,
      1.8,
      22,
      INK,
    );
  const swap = S(t, 2.35, 2.75, out);
  put(0, -14 * swap, { a: 1 - swap }, () =>
    START.forEach((r, i) => toolRow(r, 182 + i * 70)),
  );
  if (swap > 0)
    FOUND.forEach((r, i) => {
      const k = out(seg(t, 2.45 + i * 0.07, 2.95 + i * 0.07));
      put(0, 24 * (1 - k), { a: k }, () =>
        toolRow(r, 182 + i * 70, i === 0 && t > 3.68),
      );
    });
  keyboard(t);
}
function keyboard(t) {
  box(0, 540, 390, 264, "#d5d7dc");
  ["qwertyuiop", "asdfghjkl", "zxcvbnm"].forEach((row, j) => {
    const x0 = 195 - (row.length * 38) / 2;
    [...row].forEach((ch, i) => {
      const at = [...TYPED].findIndex(
        (q, n) => q === ch && t >= typedAt(n) - 0.02 && t < typedAt(n) + 0.09,
      );
      box(
        x0 + i * 38 + 3,
        551 + j * 53,
        32,
        42,
        at >= 0 ? "#b4b7be" : "#fff",
        6,
      );
      say(ch, x0 + i * 38 + 19, 579 + j * 53, 21, INK, {
        w: 440,
        ls: 0,
        al: "center",
      });
    });
  });
  box(98, 710, 194, 42, "#fff", 6);
}
function toolHead(title) {
  box(0, 0, 390, 804, CLOUD);
  put(28, 78, { rot: Math.PI }, () => icon("arrow-right", 0, 0, 20));
  say(title, 50, 84.5, 18, INK, { w: 640, ls: -0.04 });
}
/** Where the camera looks while the photograph fills the frame. */
function heroCam(t) {
  const [x, y, w, h] = HERO;
  const full = [x + w / 2, y + h * 0.52, w * 0.98];
  return cam(
    t,
    full,
    [6.5, 7.6, [x + w * 0.42, y + h * 0.68, w * 0.5], soft],
    [7.75, 8.45, full, soft],
  );
}
/** Both sides are the same photograph; the right one is the compressed file. */
function heroPhoto(t, x, y, w, h, r) {
  const line = key(
    t,
    1.02,
    [5.85, 7.0, 0.34, soft],
    [7.05, 8.2, 0.6, soft],
    [8.35, 8.9, -0.04, io],
  );
  const lx = x + w * line;
  c.save();
  path(x, y, w, h, r);
  c.clip();
  c.drawImage(img.lakeCompressed, x, y, w, h);
  c.save();
  c.beginPath();
  c.rect(x, y, w * line, h);
  c.clip();
  c.drawImage(img.lake, x, y, w, h);
  c.restore();
  if (t > 5.6 && t < 9) {
    // Labels hold their place on the lens, whatever the zoom.
    const [cx, cy, cw] = heroCam(t);
    const s = cw / 1920;
    box(lx - 2.5 * s, y, 5 * s, h, "#fff");
    put(lx, cy + 60 * s, { s }, () => {
      drop(4, 22, 0.32, () => disc(0, 0, 46, "#fff"));
      icon("chevrons-left-right", 0, 0, 52);
    });
    const gone = 1 - S(t, 8.3, 8.55);
    const label = (name, size, right, a) =>
      put(
        cx + (right ? 1 : -1) * 890 * s,
        cy - 470 * s,
        { s, a: a * gone },
        () => {
          const tw = wide(size, 78, { w: 660 }) + 72;
          const left = right ? -tw : 0;
          box(left, 0, tw, 168, right ? LIME : "rgba(23,23,22,.86)", 38);
          say(name, left + 36, 56, 32, right ? "#3f4b1f" : "#d8d7d0", {
            w: 540,
            ls: -0.01,
          });
          say(size, left + 35, 132, 78, right ? INK : "#fff", { w: 660 });
        },
      );
    label("Original", LAKE_SIZES[0], false, S(t, 5.75, 6.05));
    label("Compressed", LAKE_SIZES[1], true, S(t, 6.05, 6.4));
  }
  c.restore();
}
function searchTool(t) {
  toolHead("Compress an image");
  const grid = 1 - S(t, 4.95, 5.25);
  put(0, 0, { a: grid }, () => {
    say("Choose a photo", 16, 118, 14, MUTED, { w: 520, ls: -0.02 });
    ROLL.forEach((name, i) => {
      if (name !== "lake")
        framed(
          img[name],
          16 + (i % 3) * 121,
          130 + Math.floor(i / 3) * 121,
          116,
          116,
          10,
        );
    });
  });
  const k = S(t, 4.9, 5.4, io);
  const box4 = [
    mix(16, HERO[0], k),
    mix(130, HERO[1], k),
    mix(116, HERO[2], k),
    mix(116, HERO[3], k),
  ];
  if (k < 1) framed(img.lake, ...box4, mix(10, 16, k));
  else heroPhoto(t, ...HERO, 16);
  const done = S(t, 5.2, 5.6);
  put(0, 0, { a: done }, () => {
    say("lake.jpg", 18, 402, 19, INK, { w: 640, ls: -0.04 });
    say("2400 × 1600", 372, 402, 14, MUTED, { w: 500, ls: -0.01, al: "right" });
    box(16, 420, 358, 84, "#fff", 16);
    edge(16, 420, 358, 84, "#e6e5df", 1, 16);
    say(LAKE_SIZES[0], 32, 470, 20, GREY, { w: 560 });
    icon("arrow-right", 137, 463, 17, GREY);
    say(LAKE_SIZES[1], 156, 470.5, 24, INK, { w: 680 });
    box(290, 446, 68, 33, LIME, 11);
    say("−52%", 324, 468, 17, INK, { w: 660, ls: -0.03, al: "center" });
    const press = S(t, 10.15, 10.25) * (1 - S(t, 10.35, 10.5));
    const saved = t > 10.3;
    put(195, 554, { s: 1 - 0.03 * press }, () => {
      box(-179, -30, 358, 60, saved ? LIME : INK, 18);
      icon(saved ? "check" : "download", -62, 0, 20, saved ? INK : "#fff", 2.4);
      say(saved ? "Saved" : "Save photo", -42, 6.5, 18, saved ? INK : "#fff", {
        w: 600,
        ls: -0.03,
      });
    });
  });
}
films.search = {
  length: 13.6,
  still: 0.3,
  events: [
    [0.95, "rise"],
    ...[...TYPED].map((_, i) => [typedAt(i), "type"]),
    [2.45, "slide"],
    [3.7, "click"],
    [3.78, "slide"],
    [4.85, "click"],
    [5.0, "rise"],
    [5.85, "slide"],
    [6.3, "pop"],
    [8.7, "whip"],
    [10.2, "click"],
    [10.3, "yes"],
    [12.0, "logo"],
  ],
  draw(t) {
    const hero = onPhone(...heroCam(t).slice(0, 3));
    const v = cam(
      t,
      [1795, 1150, 3560, 0],
      [-1, 1.2, [1795, 1160, 3440, 0], lin],
      [0.95, 2.05, onPhone(195, 210, 560)],
      [3.05, 3.55, onPhone(195, 262, 600)],
      [4.95, 5.75, hero],
      [8.55, 9.7, [1600, 1165, 3190, 0]],
      [9.7, 13.6, [1540, 1175, 3070, 0], lin],
    );
    const tap = (at) => S(t, at - 0.12, at) * (1 - S(t, at + 0.04, at + 0.22));
    // The finger's own offset from where the photograph caught it.
    const at = key(
      t,
      [0, 0],
      [0.9, 1.55, [10, 340], inn],
      [3.05, 3.55, [-60, -348], out],
      [3.95, 4.05, [-70, -330]],
      [4.2, 4.75, [-140, -372], out],
      [5.0, 5.3, [-60, 340], inn],
      [8.9, 9.7, [0, 0], out],
    );
    if (t < 0.9) at[1] = 5 * Math.sin(t * 5);
    phoneShot(v, () => {
      const k = S(t, 3.78, 4.2, out);
      if (k < 1) put(-120 * k, 0, {}, () => searchHome(t));
      if (k > 0)
        put(390 * (1 - k), 0, {}, () => {
          if (k < 1) drop(0, 30, 0.25, () => box(0, 0, 390, 804, CLOUD));
          searchTool(t);
        });
      statusBar();
    }, [...at, tap(3.72) + tap(4.86) + tap(10.24), t > 1.5 && t < 5.4]);
    lens();
    headline(
      ["Every tool is", "one search away."],
      100,
      510,
      95,
      "#fff",
      t,
      9.55,
      { to: 11.65, shade: 0.35 },
    );
    if (t > 11.6) finish(t, null, 11.9, 12.0);
  },
};

// ---- The laptop in the café. Its interface is 1440 x 900.
const LAP = { x: 806, y: 401, s: 898 / 1440 };
const onLaptop = (ux, uy, uw) => [
  LAP.x + ux * LAP.s,
  LAP.y + uy * LAP.s,
  uw * LAP.s,
  0,
];
function laptopShot(v, glow, ui) {
  through(v, () => {
    c.drawImage(img.laptop, 0, 0);
    // The screen lights the keys below it.
    put(1255, 1030, { sx: 1, sy: 0.32 }, () => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 520);
      g.addColorStop(0, glow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.globalCompositeOperation = "screen";
      c.fillStyle = g;
      c.fillRect(-520, 0, 1040, 520);
    });
    put(LAP.x, LAP.y, { s: LAP.s }, () => {
      path(0, 0, 1440, 900, 10);
      c.clip();
      ui();
      const g = c.createLinearGradient(0, 0, 1100, 900);
      g.addColorStop(0, "rgba(255,255,255,.055)");
      g.addColorStop(0.5, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 1440, 900);
    });
  });
}
function appBar(trail) {
  box(0, 0, 1440, 900, CLOUD);
  box(0, 0, 1440, 72, "#fff");
  box(0, 71, 1440, 1.5, "#e4e3dd");
  mark(48, 36, 30, INK);
  say("utilora", 68, 46, 29, INK, { w: 700, ls: -0.06 });
  say(trail, 196, 45, 21, MUTED, { w: 500, ls: -0.02 });
}
const SHOT = [48, 112, 1020, 680];
const PLACES = ["checker", "onBeach", "onSnow", "onPatio", "onPool", "field"];
const TINTS = {
  onBeach: "#cfe2ff",
  onSnow: "#c3d6f5",
  onPatio: "#dfe6e8",
  onPool: "#ffd9a0",
};
const dogs = {};
function makeDogs() {
  for (const [place, color] of Object.entries(TINTS))
    dogs[place] = sheetOf(2400, 1600, (w, h) => {
      c.drawImage(img.dog, 0, 0);
      c.globalCompositeOperation = "source-atop";
      c.globalAlpha = 0.16;
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "multiply";
      c.globalAlpha = 0.22;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "destination-in";
      c.globalAlpha = 1;
      c.drawImage(img.dog, 0, 0);
    });
  dogs.shade = sheetOf(1200, 800, () => {
    const paw = (x, y, rx, ry, a, b) => {
      c.filter = `blur(${b}px)`;
      c.fillStyle = `rgba(14,16,20,${a})`;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, TAU);
      c.fill();
    };
    paw(545, 684, 210, 24, 0.42, 16);
    paw(452, 698, 48, 9, 0.75, 6);
    paw(638, 681, 46, 9, 0.75, 6);
    paw(518, 661, 34, 7, 0.55, 5);
  });
}
/** The photograph, drawn in its own 2400 x 1600 pixels. */
function dogPhoto(t) {
  c.beginPath();
  c.rect(0, 0, 2400, 1600);
  c.clip();
  const sweep = S(t, 3.55, 4.55, soft);
  if (sweep <= 0 || t > 9.76) return c.drawImage(img.corgi, 0, 0);
  const p = key(
    t,
    0,
    ...[5.3, 6.3, 7.3, 8.3, 9.3].map((at, i) => [at, at + 0.42, i + 1, glide]),
  );
  const low = Math.floor(p);
  for (const i of [low, low + 1]) {
    if (i > 5 || Math.abs(i - p) >= 1) continue;
    put((i - p) * 2400, 0, {}, () => {
      if (i === 0) checker(0, 0, 2400, 1600, 62);
      else c.drawImage(img[PLACES[i]], -4, -4, 2408, 1608);
    });
  }
  const near = Math.round(p);
  const settled = 1 - cl(Math.abs(p - near) * 2.4);
  if (near > 0 && near < 5)
    put(0, 0, { a: settled }, () => c.drawImage(dogs.shade, 0, 0, 2400, 1600));
  c.drawImage(img.dog, 0, 0);
  const tint = dogs[PLACES[near]];
  if (tint) put(0, 0, { a: settled }, () => c.drawImage(tint, 0, 0));
  if (t > 9.58)
    put(0, 0, { a: S(t, 9.58, 9.76, lin) }, () => c.drawImage(img.corgi, 0, 0));
  if (sweep < 1) {
    const x = 2500 * sweep - 50;
    c.save();
    c.beginPath();
    c.rect(x, 0, 2500, 1600);
    c.clip();
    c.drawImage(img.corgi, 0, 0);
    c.restore();
    const g = c.createLinearGradient(x - 420, 0, x, 0);
    g.addColorStop(0, "rgba(211,250,114,0)");
    g.addColorStop(1, "rgba(211,250,114,.62)");
    c.fillStyle = g;
    c.fillRect(x - 420, 0, 420, 1600);
    box(x - 5, 0, 10, 1600, "#fff");
  }
}
function cutoutPage(t) {
  appBar("Image  /  Remove background");
  const [x, y, w, h] = SHOT;
  c.save();
  path(x, y, w, h, 14);
  c.clip();
  c.translate(x, y);
  c.scale(w / 2400, w / 2400);
  dogPhoto(t);
  c.restore();
  const px = 1104;
  say("Remove", px, 150, 40, INK, { w: 660 });
  say("background", px, 192, 40, INK, { w: 660 });
  say("corgi.jpg", px, 246, 22, INK, { w: 560, ls: -0.02 });
  say("2400 × 1600", px, 276, 20, MUTED, { w: 480, ls: -0.01 });
  say("New background", px, 352, 20, MUTED, { w: 520, ls: -0.02 });
  const on = t < 5.3 ? -1 : Math.floor(t - 5.3);
  ["beach", "snow", "patio", "pool"].forEach((name, i) => {
    const bx = px + (i % 2) * 148;
    const by = 370 + Math.floor(i / 2) * 112;
    framed(img[name], bx, by, 136, 100, 12);
    if (on === i) edge(bx - 4, by - 4, 144, 108, INK, 4, 15);
  });
  const press = S(t, 3.32, 3.4) * (1 - S(t, 3.46, 3.6));
  const work = seg(t, 3.5, 4.55);
  button(
    px,
    640,
    284,
    78,
    work >= 1 ? "Removed" : work > 0 ? "Removing…" : "Remove background",
    {
      press,
      fill: work,
    },
  );
  say("Runs in your browser.", px, 756, 18, MUTED, { w: 480, ls: -0.01 });
  const m = key(
    t,
    [820, 700],
    [2.35, 3.2, [px + 176, 690], soft],
    [4.5, 5.2, [px + 60, 860], soft],
  );
  arrow(m[0], m[1], 1.9, press);
}
films.cutout = {
  length: 13.4,
  still: 6.05,
  events: [
    [0.7, "rise"],
    [3.36, "click"],
    [3.55, "dissolve"],
    [4.55, "yes"],
    [4.65, "slide"],
    ...[5.3, 6.3, 7.3, 8.3, 9.3].map((t) => [t, "whip"]),
    [11.8, "logo"],
  ],
  draw(t) {
    const [x, y, w, h] = SHOT;
    const full = onLaptop(x + w / 2, y + h * 0.505, w * 0.985);
    const v = cam(
      t,
      onLaptop(x + w * 0.41, y + h * 0.39, w * 0.4),
      [-0.8, 2.1, [1210, 760, 2130, 0], (k) => soft(soft(k))],
      [2.2, 3.15, onLaptop(740, 455, 1500)],
      [4.5, 5.25, full],
      [5.3, 9.6, onLaptop(x + w * 0.49, y + h * 0.51, w * 0.93), lin],
      [9.6, 13.4, onLaptop(x + w / 2, y + h * 0.505, w * 0.985), soft],
    );
    laptopShot(v, "rgba(190,205,190,.5)", () => cutoutPage(t));
    lens();
    headline(
      ["Same dog.", "Any background."],
      1110,
      520,
      104,
      "#fff",
      t,
      9.75,
      { to: 11.45, shade: 0.4 },
    );
    if (t > 11.4) finish(t, null, 11.7, 11.8);
  },
};

// ---- Paper on a desk
const PW = 300;
const PH = 424;
/** One printed page, 300 x 424, lying with its centre at 0, 0. */
function paper(kind, n) {
  c.translate(-PW / 2, -PH / 2);
  box(0, 0, PW, PH, "#fbfaf7", 1.5);
  const rows = (y, count) => {
    for (let i = 0; i < count; i++)
      box(30, y + i * 13, [240, 226, 234, 180][i % 4], 4, "#cfcec8", 2);
  };
  if (kind === "cover") {
    cover(img.patio, 0, 0, PW, 190, 0.5, 0.75);
    say("Garden", 28, 262, 46, INK, { w: 680, ls: -0.06 });
    say("proposal", 28, 305, 46, INK, { w: 680, ls: -0.06 });
    say("Terrace, planting and pool", 29, 336, 13, MUTED, {
      w: 480,
      ls: -0.01,
    });
  } else if (kind === "quote") {
    say("Quote", 28, 62, 34, INK, { w: 660 });
    [
      ["Paving", "1,920"],
      ["Planting", "640"],
      ["Lighting", "310"],
      ["Labour, 6 days", "1,740"],
    ].forEach(([a, b], i) => {
      say(a, 28, 116 + i * 40, 15, INK, { w: 480, ls: -0.02 });
      say(b, 272, 116 + i * 40, 15, INK, { w: 580, ls: -0.01, al: "right" });
      box(28, 129 + i * 40, 244, 1, "#dbdad4");
    });
    say("Total", 28, 306, 19, INK, { w: 640, ls: -0.03 });
    say("4,610", 272, 307, 24, INK, { w: 680, ls: -0.04, al: "right" });
    rows(342, 3);
  } else if (kind === "plan") {
    say("The pool", 28, 62, 34, INK, { w: 660 });
    cover(img.pool, 28, 84, 244, 163, 0.5, 0.5);
    rows(272, 7);
  } else {
    say("Terms", 28, 62, 34, INK, { w: 660 });
    rows(94, 8);
    rows(214, 6);
    c.strokeStyle = "#2b3f9e";
    c.lineWidth = 1.7;
    c.lineCap = c.lineJoin = "round";
    put(34, 330, { s: 1.5 }, () =>
      c.stroke(
        new Path2D(
          "M0 8C8-14 17-12 11 4s7 5 14-7 7 2 5 8 9 2 14-6 5 9 12 2 9-2 14 0 14-4 24-6",
        ),
      ),
    );
    box(28, 356, 160, 1, INK);
    say("Signed", 28, 372, 10, MUTED, { w: 480, ls: 0 });
  }
  if (n) say(String(n), 272, 406, 10, MUTED, { w: 520, ls: 0, al: "right" });
  c.save();
  c.globalCompositeOperation = "multiply";
  path(0, 0, PW, PH, 1.5);
  c.clip();
  c.drawImage(img.paper, 0, 0, PW, PH);
  c.restore();
}
/** A sheet above the desk. Higher sheets throw a wider, softer shadow. */
function sheetAt(x, y, rot, lift, kind, n) {
  put(x + lift * 10, y - lift * 26, { rot, s: 1 + lift * 0.14 }, () => {
    drop(3 + lift * 46, 9 + lift * 60, 0.34 - lift * 0.12, () =>
      box(-PW / 2, -PH / 2, PW, PH, "#fbfaf7", 1.5),
    );
    paper(kind, n);
  });
}
const leaves = {};
const makeLeaves = () =>
  BOOK.forEach((kind, i) => {
    leaves[kind] = sheetOf(PW * 4, PH * 4, () => {
      c.scale(4, 4);
      c.translate(PW / 2, PH / 2);
      paper(kind, i + 1);
    });
  });
/** A page turning about its left edge; `k` runs from 0 to 1. The free edge
    trails behind the spine, so the sheet bends and comes nearer the lens. */
function turning(x, y, k, kind) {
  const N = 40;
  const a = k * Math.PI;
  const up = Math.sin(a);
  const step = PW / N;
  const im = leaves[kind];
  put(x - PW / 2, y, {}, () => {
    let px = 0;
    let pz = 0;
    const strips = [];
    for (let i = 0; i < N; i++) {
      const bend = a - up * 0.95 * (i / N - 0.25);
      const nx = px + step * Math.cos(bend);
      const nz = pz + step * Math.max(0, Math.sin(bend));
      strips.push([px, nx, 1 + pz / 1500, 1 + nz / 1500, bend]);
      px = nx;
      pz = nz;
    }
    // What the page hangs over, it darkens.
    const reach =
      Math.max(...strips.map((s) => Math.abs(s[1]))) * Math.sign(px || 1);
    c.save();
    c.filter = `blur(${(4 + 16 * up) * (c.getTransform().a / 2)}px)`;
    c.fillStyle = `rgba(20,18,10,${0.34 - 0.1 * up})`;
    c.fillRect(
      Math.min(0, reach),
      -PH / 2 + 4,
      Math.abs(reach) + 6 * up,
      PH + 4 + 8 * up,
    );
    c.restore();
    strips.forEach(([x0, x1, s0, s1, bend], i) => {
      const s = (s0 + s1) / 2;
      const w = x1 - x0;
      // Shade goes into the paint itself: a second coat would show the joins.
      const light = 1 - (w > 0 ? 0.28 : 0.18) * Math.abs(Math.sin(bend));
      if (w > 0) {
        c.filter = `brightness(${light})`;
        c.drawImage(
          im,
          (i * im.width) / N,
          0,
          im.width / N,
          im.height,
          x0 * s,
          (-PH / 2) * s,
          w * s + 0.6,
          PH * s,
        );
        c.filter = "none";
      } else {
        c.fillStyle = `rgb(${244 * light},${243 * light},${238 * light})`;
        c.fillRect(x1 * s - 0.6, (-PH / 2) * s, 1.2 - w * s, PH * s);
      }
    });
  });
}
function tag(x, y, label, a, color = INK) {
  if (a <= 0) return;
  const w = wide(label, 21, { w: 560, ls: -0.02 }) + 34;
  put(x, y + (1 - a) * 12, { a }, () => {
    drop(4, 14, 0.2, () => box(-w / 2, -20, w, 40, color, 13));
    say(label, 0, 7, 21, color === INK ? "#fff" : INK, {
      w: 560,
      ls: -0.02,
      al: "center",
    });
  });
}
const DOC = [1420, 770];
const BOOK = ["cover", "quote", "plan", "terms"];
const TURNS = [6.55, 7.05, 9.15];
films.merge = {
  length: 13.8,
  still: 3.2,
  events: [
    [0.42, "thud"],
    [0.86, "thud"],
    [1.3, "thud"],
    [1.95, "slide"],
    [2.5, "pop"],
    [3.4, "click"],
    [3.5, "whip"],
    [4.1, "impact"],
    [4.6, "rise"],
    [6.0, "slide"],
    ...TURNS.map((t) => [t + 0.05, "page"]),
    [7.55, "rise"],
    [9.0, "whip"],
    [9.95, "page"],
    [12.2, "logo"],
  ],
  draw(t) {
    const [dx, dy] = DOC;
    const v = cam(
      t,
      [1235, 790, 2300, 0],
      [-0.6, 2.4, [1420, 800, 1500, 0], soft],
      [2.4, 4.4, [1420, 800, 1420, 0], lin],
      [4.5, 5.45, [dx, dy - PH / 2 + 95, PW * 0.97, 0]],
      [5.45, 6.0, [dx, dy - PH / 2 + 95, PW * 0.9, 0], lin],
      [6.0, 6.7, [dx - 30, dy, 860, 0]],
      [7.5, 8.3, [dx, dy - PH / 2 + 165, 236, 0]],
      [8.3, 8.95, [dx + 3, dy - PH / 2 + 164, 220, 0], lin],
      [8.95, 9.8, [dx - 60, dy, 1150, 0]],
      [9.8, 13.8, [dx, dy, 1000, 0], soft],
    );
    through(v, () => {
      c.drawImage(img.desk, 0, 0);
      if (t < 4.1) loosePages(t);
      else boundPages(t);
    });
    lens();
    if (t > 10.1) finish(t, ["Three files in.", "One PDF out."], 10.45, 12.2);
  },
};
function loosePages(t) {
  const row = S(t, 1.9, 2.5, io);
  const join = S(t, 3.5, 4.1, io);
  const [dx, dy] = DOC;
  // [page, number, lands at, loose x, y, tilt, column]
  const pages = [
    ["terms", 4, 1.0, 1650, 830, 0.16, 1],
    ["plan", 3, 0.56, 1392, 700, 0.03, 0],
    ["quote", 2, 0.56, 1385, 690, 0.07, 0],
    ["cover", 1, 0.12, 1130, 830, -0.11, -1],
  ];
  pages.forEach(([kind, n, at, x, y, rot, col], i) => {
    const fall = out(seg(t, at, at + 0.36));
    if (t < at) return;
    const lift =
      (1 - fall) * 1.5 +
      Math.sin(row * Math.PI) * 0.35 +
      Math.sin(join * Math.PI) * (0.5 + 0.3 * (3 - i));
    const px = mix(
      mix(
        x + (1 - fall) * 160,
        dx + col * 338 + (kind === "plan" ? 7 : 0),
        row,
      ),
      dx,
      join,
    );
    const py = mix(
      mix(y - (1 - fall) * 190, 740 + (kind === "plan" ? 6 : 0), row),
      dy,
      join,
    );
    const angle = mix(
      mix(rot - (1 - fall) * 0.25, kind === "plan" ? 0.02 : 0, row),
      0,
      join,
    );
    put(0, 0, { a: Math.min(1, fall * 4) }, () =>
      sheetAt(px, py, angle, lift, kind, 0),
    );
  });
  const shown = 1 - S(t, 3.45, 3.62);
  ["cover.pdf", "quote.pdf", "terms.pdf"].forEach((name, i) =>
    tag(
      dx + (i - 1) * 338,
      985,
      name,
      out(seg(t, 2.42 + i * 0.09, 2.8 + i * 0.09)) * shown,
    ),
  );
  const press = S(t, 3.33, 3.4) * (1 - S(t, 3.42, 3.52));
  put(0, 0, { a: S(t, 2.6, 2.9, out) * shown }, () =>
    drop(6, 18, 0.22, () =>
      button(dx - 125, 1050, 250, 72, "Merge 3 files", {
        press,
        bg: LIME,
        color: INK,
      }),
    ),
  );
  const m = key(t, [1850, 1240], [2.55, 3.25, [dx + 62, 1092], soft]);
  put(0, 0, { a: shown * S(t, 2.5, 2.6) }, () => arrow(m[0], m[1], 1.9, press));
}
function boundPages(t) {
  const [dx, dy] = DOC;
  const shut = t > 9.9;
  const k = TURNS.map((at, i) =>
    shut
      ? 1 - S(t, 9.9 + (2 - i) * 0.09, 10.25 + (2 - i) * 0.09, soft)
      : S(t, at, at + 0.55, soft),
  );
  const top = k.findIndex((q) => q < 1);
  const open = top < 0 ? 3 : top;
  const under = Math.min(3, open + (k[open] > 0 ? 1 : 0));
  // The pile that has not been read yet, then the one that has.
  for (let i = 3; i > under; i--)
    put(dx + i * 1.2, dy + i * 1.2, {}, () =>
      drop(4, 12, 0.22, () => box(-PW / 2, -PH / 2, PW, PH, "#f4f3ee", 1.5)),
    );
  sheetAt(dx, dy, 0, 0, BOOK[under], under + 1);
  for (let i = 0; i < 3; i++) if (k[i] >= 1) turning(dx, dy, 1, BOOK[i]);
  for (let i = 2; i >= 0; i--)
    if (k[i] > 0 && k[i] < 1) turning(dx, dy, k[i], BOOK[i]);
  const a = out(seg(t, 4.12, 4.5)) * (1 - S(t, 6.4, 6.6));
  tag(dx, dy + PH / 2 + 34, "proposal.pdf  ·  4 pages", a, LIME);
}

// ---- Numbers from ordinary days
const CARD_X = 1130;
const CARD_W = 650;
const ASKS = [
  {
    from: 0.75,
    icon: "percent",
    tool: "Tip Calculator",
    rows: [
      ["Dinner", "$240.00"],
      ["Tip", "18%"],
    ],
    label: "Leave",
    h: 480,
  },
  {
    from: 3.55,
    icon: "ruler",
    tool: "Unit converter",
    rows: [
      ["From", "Miles"],
      ["Distance", "26.2 mi"],
    ],
    label: "Kilometres",
    h: 480,
  },
  {
    from: 6.55,
    icon: "landmark",
    tool: "Compound Interest",
    rows: [
      ["Start with", "$10,000"],
      ["For 10 years at", "5%"],
    ],
    label: "You have",
    h: 640,
  },
];
const SAVED = [
  10000, 10511.62, 11049.41, 11614.72, 12208.95, 12833.59, 13490.18, 14180.36,
  14905.85, 15668.47, 16470.09,
];
const money = (v) =>
  `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Year reached, 0 to 10, while the plant grows. */
const years = (t) => 10 * S(t, 7.35, 9.1, soft);
function savedAt(y) {
  const i = Math.min(9, Math.floor(y));
  return mix(SAVED[i], SAVED[i + 1], y - i);
}
function answer(i, t) {
  if (i === 0) return money(43.2 * S(still(t), 1.75, 2.4, out));
  if (i === 1)
    return `${(42.1648 * S(still(t), 4.45, 5.3, out)).toFixed(4)} km`;
  return money(savedAt(years(still(t))));
}
function askCard(t) {
  const show = out(seg(t, 0.75, 1.3)) * (1 - S(t, 9.9, 10.25, inn));
  if (show <= 0) return;
  const h = key(t, 480, [6.6, 7.1, 640, io]);
  const y = 540 - h / 2;
  put(0, (1 - show) * 90, { a: show }, () => {
    drop(26, 70, 0.34, () => box(CARD_X, y, CARD_W, h, "#fbfbf9", 40));
    c.save();
    path(CARD_X, y, CARD_W, h, 40);
    c.clip();
    ASKS.forEach((a, j) => {
      const come = j === 0 ? 1 : out(seg(t, a.from + 0.12, a.from + 0.6));
      const go =
        j === 2 ? 0 : S(t, ASKS[j + 1].from, ASKS[j + 1].from + 0.2, inn);
      if (come <= 0 || go >= 1) return;
      put(
        CARD_X + 44,
        y + (1 - come) * 70 - go * 70,
        { a: come * (1 - go) },
        () => {
          const w = CARD_W - 88;
          box(0, 40, 58, 58, LIME, 17);
          icon(a.icon, 29, 69, 28, INK, 2.2);
          say(a.tool, 76, 79, 30, INK, { w: 620, ls: -0.035 });
          a.rows.forEach(([name, value], r) => {
            const k = out(
              seg(t, a.from + 0.35 + r * 0.2, a.from + 0.85 + r * 0.2),
            );
            say(name, 0, 165 + r * 66, 30, MUTED, { w: 480, ls: -0.02 });
            put(w + (1 - k) * 24, 165 + r * 66, { a: k }, () =>
              say(value, 0, 0, 32, INK, { w: 580, ls: -0.03, al: "right" }),
            );
            box(0, 188 + r * 66, w, 1.5, "#e4e3dd");
          });
          const at = a.from + (j === 2 ? 0.7 : 0.85);
          const up = out(seg(t, at, at + 0.45));
          put(0, (1 - up) * 24, { a: up }, () => {
            say(a.label, 0, 312, 26, MUTED, { w: 500, ls: -0.02 });
            const text = answer(j, t);
            const size = Math.min(
              92,
              (92 * w) / wide(text, 92, { w: 680, ls: -0.055 }),
            );
            say(text, -2, 396, size, INK, { w: 680, ls: -0.055 });
            if (j === 2) {
              const yr = years(t);
              SAVED.forEach((v, n) => {
                const g = out(cl(yr - n + 1));
                const bw = (w - 10 * 8) / 11;
                const bh = 46 + ((v - 10000) / 6470.09) * 98;
                box(
                  n * (bw + 8),
                  594 - bh * g,
                  bw,
                  bh * g,
                  n === 10 ? LIME : "#dddcd4",
                  7,
                );
              });
            }
          });
        },
      );
    });
    c.restore();
  });
}
function coinsShot(v, grown) {
  through(v, () => {
    c.drawImage(img.coins, 0, 0);
    put(
      848,
      806,
      { s: grown, rot: 0.02 * Math.sin(grown * 9) * (1 - grown) },
      () => c.drawImage(img.plant, -848, -806),
    );
  });
}
films.number = {
  length: 13.6,
  still: 2.9,
  events: [
    [0.05, "slide"],
    [0.75, "pop"],
    [1.75, "count"],
    [2.35, "yes"],
    [3.55, "whip"],
    [4.45, "count"],
    [5.25, "yes"],
    [6.55, "whip"],
    [7.35, "work"],
    [7.9, "count"],
    [8.6, "count"],
    [9.1, "yes"],
    [9.9, "slide"],
    [12.0, "logo"],
  ],
  draw(t) {
    const pan = S(t, 3.5, 3.95, glide);
    const tilt = S(t, 6.5, 6.95, glide);
    if (pan < 1)
      put(pan * W, 0, {}, () =>
        through(
          cam(
            t,
            [1693, 826, 620, 0.1],
            [-0.7, 2.0, [1190, 800, 2250, 0], soft],
            [2.0, 4, [1230, 800, 2160, 0], lin],
          ),
          () => c.drawImage(img.dinner, 0, 0),
        ),
      );
    if (pan > 0 && tilt < 1)
      put((pan - 1) * W, -tilt * H, {}, () =>
        through(
          cam(t, [1452, 551, 1840, 0], [3.5, 7, [1330, 551, 1740, 0], lin]),
          () => c.drawImage(img.runner, 0, 0),
        ),
      );
    if (tilt > 0)
      put(0, (1 - tilt) * H, {}, () =>
        coinsShot(
          cam(
            t,
            [1190, 840, 2330, 0],
            [6.6, 9.6, [1130, 850, 2060, 0], soft],
            [9.6, 13.6, [1180, 830, 2180, 0], soft],
          ),
          mix(0.32, 1, years(t) / 10),
        ),
      );
    lens();
    askCard(t);
    headline(
      ["Ask once.", "Get the number."],
      1000,
      470,
      112,
      "#fff",
      t,
      10.1,
      { to: 11.65, shade: 0.4 },
    );
    if (t > 11.6) finish(t, null, 11.9, 12.0);
  },
};

// ---- An agent with the same tools
const ASK = "Make this photo smaller for the web";
function chat(t) {
  box(0, 0, 1440, 900, CLOUD);
  box(0, 0, 1440, 66, "#fff");
  box(0, 65, 1440, 1.5, "#e4e3dd");
  icon("bot", 44, 33, 28);
  say("Your agent", 70, 42, 23, INK, { w: 620, ls: -0.03 });
  box(1188, 15, 220, 36, "#eef6da", 18);
  disc(1210, 33, 5, "#5f9a1f");
  say("utilora-local", 1226, 40, 18, INK, { mono: 1, w: 500 });
  put(0, -50 * S(t, 2.72, 3, inn), { a: 1 - S(t, 2.72, 2.95) }, () => {
    mark(720, 300, 76, INK);
    say("What are we working on?", 720, 420, 62, INK, { w: 640, al: "center" });
    ["image_compressor", "pdf_merge", "convert_units"].forEach((id, i) => {
      const x = 398 + [0, 262, 432][i];
      const w = [246, 154, 212][i];
      box(x, 474, w, 52, "#fff", 26);
      edge(x, 474, w, 52, "#dfded7", 1.5, 26);
      say(id, x + w / 2, 507, 20, MUTED, { mono: 1, w: 500, al: "center" });
    });
  });
  const sent = out(seg(t, 2.75, 3.15));
  if (sent > 0)
    put(0, (1 - sent) * 120, { a: sent }, () => {
      framed(img.lake, 1130, 96, 210, 140, 18);
      const w = wide(ASK, 25, { w: 500, ls: -0.02 }) + 52;
      box(1340 - w, 250, w, 62, INK, 22);
      say(ASK, 1366 - w, 290, 25, "#fff", { w: 500, ls: -0.02 });
    });
  const call = out(seg(t, 3.2, 3.55));
  const ready = t > 4.1;
  if (call > 0)
    put(0, (1 - call) * 30, { a: call }, () => {
      box(100, 336, 610, 64, "#fff", 18);
      edge(100, 336, 610, 64, "#dfded7", 1.5, 18);
      if (ready) {
        disc(134, 368, 14, LIME);
        icon("check", 134, 368, 17, INK, 3);
      } else {
        c.beginPath();
        c.arc(134, 368, 12, t * 9, t * 9 + 4.4);
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.stroke();
      }
      say("image_compressor", 164, 376, 23, INK, { mono: 1, w: 560 });
      say("quality: 60", 690, 376, 21, MUTED, { mono: 1, w: 440, al: "right" });
    });
  const card = out(seg(t, 4.1, 4.6));
  if (card > 0)
    put(0, (1 - card) * 40, { a: card }, () => {
      drop(8, 30, 0.1, () => box(100, 420, 1020, 370, "#fff", 24));
      framed(img.lakeCompressed, 116, 436, 508, 338, 14);
      say("lake.jpg", 660, 486, 26, INK, { w: 620, ls: -0.03 });
      say("2400 × 1600, unchanged", 660, 520, 21, MUTED, {
        w: 480,
        ls: -0.015,
      });
      const k = S(t, 4.4, 5.2, out);
      say(
        `${mix(643.8, 308.4, S(still(t), 4.4, 5.2, out)).toFixed(1)} KB`,
        657,
        636,
        80,
        INK,
        {
          w: 680,
          ls: -0.055,
        },
      );
      box(660, 672, 430, 16, "#e6e5de", 8);
      box(660, 672, 430 * mix(1, 0.479, k), 16, "#a5d83a", 8);
      say("was 643.8 KB", 660, 736, 23, MUTED, { w: 500, ls: -0.02 });
      box(996, 706, 94, 44, LIME, 14);
      say("−52%", 1043, 736, 22, INK, { w: 660, ls: -0.03, al: "center" });
    });
  const n = Math.floor(ASK.length * seg(t, 1.55, 2.6));
  drop(4, 20, 0.08, () => box(100, 812, 1240, 68, "#fff", 24));
  edge(100, 812, 1240, 68, "#d8d7d0", 1.5, 24);
  const typing = t < 2.75;
  if (typing) framed(img.lake, 114, 824, 66, 44, 9);
  say(
    typing ? (n ? ASK.slice(0, n) : "") : "Message your agent",
    typing ? 196 : 128,
    855,
    25,
    typing ? INK : GREY,
    { w: 480, ls: -0.02 },
  );
  if (typing)
    box(
      198 + wide(ASK.slice(0, n), 25, { w: 480, ls: -0.02 }),
      830,
      2.5,
      32,
      INK,
    );
  disc(1306, 846, 23 - 3 * hit(t, 2.72), INK);
  icon("arrow-up", 1306, 846, 24, "#fff", 2.6);
}
const WAYS = [
  [
    "MCP server",
    "plug",
    [
      "{",
      '  "mcpServers": {',
      '    "utilora-local": {',
      '      "command": "node",',
      '      "args": [".../mcp-server/index.ts"]',
      "    }",
      "  }",
      "}",
    ],
  ],
  [
    "REST API",
    "globe",
    [
      "curl -X POST \\",
      '  "$URL/api/v1/tools/',
      '      image_compressor/execute" \\',
      '  -H "Authorization: Bearer $KEY" \\',
      "  -d @photo.json",
    ],
  ],
  [
    "TypeScript SDK",
    "code-xml",
    [
      "const client =",
      "  new UtiloraClient(url, key);",
      "",
      "await client.execute(",
      '  "image_compressor",',
      "  { bytes, quality: 60 },",
      ");",
    ],
  ],
  [
    "CLI",
    "terminal",
    [
      "$ utilora tools execute \\",
      "    image_compressor \\",
      "    --input photo.json",
    ],
  ],
];
const CUTS = [6.5, 7.5, 8.5, 9.5];
function codeScreen(i, t) {
  const [title, glyph, lines] = WAYS[i];
  const s = t - CUTS[i] + 0.16;
  box(0, 0, 1440, 900, NIGHT);
  box(90, 84, 78, 78, LIME, 22);
  icon(glyph, 129, 123, 42, INK, 2.2);
  say(title, 192, 144, 58, "#fff", { w: 640 });
  lines.forEach((line, n) => {
    const k = out(seg(s, n * 0.035, n * 0.035 + 0.3));
    const known = /image_compressor|utilora-local/.test(line);
    put(90 + (1 - k) * 30, 270 + n * 70, { a: k }, () =>
      say(line, 0, 0, 44, known ? LIME : "#e9e8e2", { mono: 1, w: 480 }),
    );
  });
}
films.agent = {
  length: 13.8,
  still: 5.5,
  events: [
    [0.5, "rise"],
    ...[...Array(11).keys()].map((i) => [1.56 + i * 0.095, "type"]),
    [2.72, "click"],
    [3.2, "pop"],
    [3.4, "work"],
    [4.1, "yes"],
    [4.4, "count"],
    [5.8, "slide"],
    ...CUTS.map((t) => [t, "cut"]),
    [12.2, "logo"],
  ],
  draw(t) {
    const v = cam(
      t,
      [1190, 760, 2300, 0],
      [-0.4, 1.6, onLaptop(720, 470, 1500), (k) => soft(soft(k))],
      [1.6, 2.6, onLaptop(700, 520, 1380), soft],
      [2.6, 3.3, onLaptop(720, 440, 1450), soft],
      [4.15, 5.0, onLaptop(610, 590, 1120)],
      [5.0, 5.7, onLaptop(612, 592, 1070), lin],
      [5.7, 6.45, [1255, 715, 1420, 0]],
      [6.5, 10.4, [1255, 735, 1290, 0], lin],
      [10.4, 13.8, [1240, 755, 1900, 0], soft],
    );
    const i = CUTS.filter((at) => t >= at).length - 1;
    laptopShot(v, i < 0 ? "rgba(205,210,205,.5)" : "rgba(150,175,90,.3)", () =>
      i < 0 ? chat(t) : codeScreen(i, t),
    );
    lens();
    if (t > 10.1) finish(t, ["Your agent gets", "the same tools."], 10.5, 12.2);
  },
};
