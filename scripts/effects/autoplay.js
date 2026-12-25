// Plays an effect inside a preview: it scrolls, moves, drags or clicks until a
// person does something, and starts again after a short rest.
(() => {
  const mode = "MODE";
  let rest = 0;
  let t = 0;
  let last = performance.now();
  let wait = 0.7;
  let turn = 0;
  let down = false;
  let over = null;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // The browser does not know the pointer that this script imitates.
  for (const name of ["setPointerCapture", "releasePointerCapture"]) {
    const real = Element.prototype[name];
    Element.prototype[name] = function (id) {
      try {
        real.call(this, id);
      } catch {}
    };
  }
  for (const type of [
    "pointermove",
    "pointerdown",
    "wheel",
    "touchstart",
    "keydown",
  ])
    addEventListener(
      type,
      (e) => {
        if (e.isTrusted) rest = performance.now() + 3500;
      },
      { passive: true, capture: true },
    );
  // The page around the preview sends new settings, or asks for a pause.
  addEventListener("message", ({ data }) => {
    if (!Array.isArray(data)) return;
    const [name, value] = data;
    rest = performance.now() + 3500;
    if (name === "pause") rest = value ? Infinity : 0;
    else if (typeof settings !== "undefined") {
      if (name === "progress") {
        running = false;
        requestAnimationFrame(() => ((progress = value), draw()));
      } else if (settings[name]) {
        settings[name][1] = value;
        draw();
      }
    }
  });
  const fire = (target, type, x, y, bubbles = true) =>
    target?.dispatchEvent(
      new PointerEvent(type, {
        clientX: x,
        clientY: y,
        bubbles,
        pointerId: 9,
        pointerType: "mouse",
        isPrimary: true,
      }),
    );
  const chain = (el) => {
    const list = [];
    for (; el; el = el.parentElement) list.push(el);
    return list;
  };
  // CSS cannot be told that the pointer is over something, so the preview gives
  // every :hover rule a class that does the same.
  if (mode === "hover" || mode === "pointer") {
    const visit = (rules) => {
      for (const r of rules || []) {
        if (r.selectorText?.includes(":hover"))
          try {
            r.selectorText += `,${r.selectorText.replaceAll(":hover", ".fx-hover")}`;
          } catch {}
        if (r.cssRules?.length) visit(r.cssRules);
      }
    };
    for (const sheet of document.styleSheets) visit(sheet.cssRules);
  }
  const mouse = (target, type, x, y, bubbles = true, relatedTarget = null) =>
    target?.dispatchEvent(
      new MouseEvent(type, {
        clientX: x,
        clientY: y,
        bubbles,
        cancelable: true,
        relatedTarget,
      }),
    );
  const point = (x, y) => {
    const next = x === null ? null : document.elementFromPoint(x, y);
    if (next !== over) {
      const now = chain(next);
      const was = chain(over);
      was
        .filter((e) => !now.includes(e))
        .forEach((e) => {
          e.classList.remove("fx-hover");
          fire(e, "pointerleave", x, y, false);
          mouse(e, "mouseleave", x, y, false);
        });
      now
        .filter((e) => !was.includes(e))
        .forEach((e) => {
          e.classList.add("fx-hover");
          fire(e, "pointerenter", x, y, false);
          mouse(e, "mouseenter", x, y, false);
        });
      // Libraries such as React listen to these two instead.
      fire(over, "pointerout", x, y);
      mouse(over, "mouseout", x, y, true, next);
      fire(next, "pointerover", x, y);
      mouse(next, "mouseover", x, y, true, over);
      over = next;
    }
    if (x === null) return;
    fire(next || document, "pointermove", x, y);
    mouse(next || document, "mousemove", x, y);
  };
  /** The part that scrolls: the page, or the tallest box inside it. */
  let box;
  const scroller = () => {
    const room = (e) => e.scrollHeight - e.clientHeight;
    const page = document.scrollingElement;
    if (!box?.isConnected || room(box) < 40) {
      box = page;
      for (const e of document.querySelectorAll("body *"))
        if (
          room(e) > Math.max(60, room(box)) &&
          /auto|scroll/.test(getComputedStyle(e).overflowY)
        )
          box = e;
    }
    return box;
  };
  /** What there is to see, without boxes that only hold the rest. */
  const content = () => {
    let l = Infinity;
    let t = Infinity;
    let r = 0;
    let b = 0;
    const root = document.getElementById("root") || document.body;
    for (const e of root.querySelectorAll(":scope > *, :scope > * > *")) {
      const q = e.getBoundingClientRect();
      if (q.width < 8 || q.height < 8 || q.width > innerWidth * 0.96) continue;
      l = Math.min(l, q.left);
      t = Math.min(t, q.top);
      r = Math.max(r, q.right);
      b = Math.max(b, q.bottom);
    }
    return r > l
      ? [
          Math.max(0, l),
          Math.max(0, t),
          Math.min(innerWidth, r),
          Math.min(innerHeight, b),
        ]
      : [0, 0, innerWidth, innerHeight];
  };
  const TAPS =
    'button:not([disabled]),summary,label,[role="button"],[role="tab"],[role="switch"],input[type="checkbox"],input[type="radio"]';
  const taps = () => {
    const marked = document.querySelectorAll("[data-tap]");
    if (marked.length) return [...marked];
    const list = [...document.querySelectorAll(TAPS)];
    // A label and the box inside it are one switch.
    return list.filter(
      (e) =>
        !(
          e.control &&
          list.includes(e.control) &&
          e.control.getClientRects().length
        ) && !list.some((o) => o !== e && o.contains(e)),
    );
  };
  const plays = [];
  if (mode === "replay")
    setTimeout(() => plays.push(...document.getAnimations()), 60);
  const step = (now) => {
    requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (now < rest) return;
    t += dt;
    const w = innerWidth;
    const h = innerHeight;
    if (mode === "scroll") {
      const box = scroller();
      const max = box.scrollHeight - box.clientHeight;
      const length = Math.max(5, Math.min(11, (max / h) * 1.7));
      const k = (t / length) % 2;
      const p = k < 1 ? k : 2 - k;
      box.scrollTo({ top: max * p * p * (3 - 2 * p), behavior: "instant" });
    } else if (mode === "pointer") {
      point(
        w * (0.5 + 0.36 * Math.sin(t * 1.15)),
        h * (0.5 + 0.3 * Math.sin(t * 1.9 + 0.6)),
      );
    } else if (mode === "hover") {
      // Over the middle, then off again, a little to the side each time.
      const [l, y0, r, b] = content();
      const side = [0.5, 0.3, 0.7][Math.floor(t / 3.2) % 3];
      if (t % 3.2 > 0.5 && t % 3.2 < 2.3)
        point(l + (r - l) * side, (y0 + b) / 2);
      else if (over) point(null, null);
    } else if (mode === "replay" && t > 4) {
      t = 0;
      for (const a of plays) {
        a.currentTime = 0;
        a.play();
      }
    } else if (mode === "drag") {
      const k = t % 2.4;
      const side = Math.floor(t / 2.4) % 3 === 2 ? -1 : 1;
      const p = Math.min(1, k / 0.9);
      const x = w * (0.5 + side * (0.26 - 0.52 * p * p * (3 - 2 * p)));
      const y = h * (0.5 + 0.06 * Math.sin(t * 3));
      if (k < 0.9) {
        if (!down) fire(document.elementFromPoint(x, y), "pointerdown", x, y);
        else
          fire(
            document.elementFromPoint(x, y) || document,
            "pointermove",
            x,
            y,
          );
        down = true;
      } else if (down) {
        fire(document, "pointerup", x, y);
        down = false;
      }
    } else if (mode === "click" && t > wait) {
      const targets = taps().filter(
        (e) => e.getClientRects().length || e.type === "checkbox",
      );
      const el = targets[turn++ % targets.length];
      if (el) {
        const b = el.getBoundingClientRect();
        for (const type of ["down", "up"]) {
          fire(el, `pointer${type}`, b.x + b.width / 2, b.y + b.height / 2);
          mouse(el, `mouse${type}`, b.x + b.width / 2, b.y + b.height / 2);
        }
        el.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            clientX: b.x + b.width / 2,
            clientY: b.y + b.height / 2,
          }),
        );
      }
      wait = t + Number(document.body.dataset.pace || 2.2);
    }
  };
  requestAnimationFrame(step);
})();
