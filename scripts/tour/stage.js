/* eslint-disable @typescript-eslint/no-unused-vars -- classic scripts that share one page scope */
/* Loads pictures, then draws one motion-blurred frame at a time. */
const sheetOf = (w, h, draw) => {
  const canvas = new OffscreenCanvas(w, h);
  const keep = c;
  c = canvas.getContext("2d");
  c.imageSmoothingQuality = "high";
  draw(w, h);
  c = keep;
  return canvas;
};
const load = async (src) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return createImageBitmap(image);
};
/** Scenery behind a subject in focus: soft in the distance, sharp at its feet. */
function place(im, fy, zoom, feet) {
  const far = sheetOf(1300, 867, () => {
    c.filter = "blur(4.5px)";
    cover(im, -12, -12, 1324, 891, 0.5, fy, zoom);
  });
  const near = sheetOf(2600, 1734, (w, h) => {
    cover(im, 0, 0, w, h, 0.5, fy, zoom);
    const g = c.createLinearGradient(0, h * feet, 0, h * (feet + 0.12));
    g.addColorStop(0, "#0000");
    g.addColorStop(1, "#000");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  return sheetOf(2600, 1734, (w, h) => {
    c.drawImage(far, 0, 0, w, h);
    c.drawImage(near, 0, 0);
  });
}
let meta;
let scale;
let view;
let sum;
async function prepare(o) {
  scale = o.scale;
  loadIcons(o.icons);
  meta = o.meta;
  await Promise.all(
    Object.entries(o.pictures).map(async ([name, src]) => {
      img[name] = await load(src);
    }),
  );
  makeDogs();
  img.onBeach = place(img.beach, 0.9, 1.05, 0.68);
  img.onSnow = place(img.snow, 0.8, 1, 0.66);
  img.onPatio = place(img.patio, 1, 1, 0.72);
  img.onPool = place(img.pool, 1, 1.02, 0.72);
  await Promise.all(
    ["600 40px Geist", "600 40px GMono"].map((f) =>
      document.fonts.load(f, "abc"),
    ),
  );
  makeLeaves();
  view = new OffscreenCanvas(W * scale, H * scale);
  c = view.getContext("2d", { alpha: false });
  c.imageSmoothingQuality = "high";
  spare = new OffscreenCanvas(W * scale, H * scale).getContext("2d");
  spare.imageSmoothingQuality = "high";
  sum = new OffscreenCanvas(W * scale, H * scale).getContext("2d", {
    alpha: false,
    colorType: "float16",
  });
}
const QUICK = ["whip", "slide", "page", "rise", "thud", "cut"];
/** Blur steps this frame needs: many in a fast move, few when nearly still. */
function stepsFor(name, t, shutter) {
  if (
    films[name].events.some(
      ([at, kind]) => QUICK.includes(kind) && t > at - 0.4 && t < at + 0.75,
    )
  )
    return 14;
  const views = [t, t + shutter].map((at) => {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    films[name].draw(at);
    return seen;
  });
  const [a, b] = views;
  const moved =
    ((Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) * W) / a[2] +
    Math.abs(Math.log(b[2] / a[2])) * 960;
  return cl(Math.ceil(moved / 3), 4, 14);
}
async function shoot(name, t, passes, shutter, quality, type = "image/jpeg") {
  passes ||= stepsFor(name, t, shutter);
  for (let i = 0; i < passes; i++) {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.globalAlpha = 1;
    // Never blur across a cut: the shutter only looks back inside the frame.
    films[name].draw(Math.max(0, t + (i / passes) * shutter));
    sum.globalAlpha = 1 / (i + 1);
    sum.drawImage(view, 0, 0);
  }
  const blob = await sum.canvas.convertToBlob({ type, quality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}
