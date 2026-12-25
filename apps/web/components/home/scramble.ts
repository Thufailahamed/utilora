/** Letters under the pointer flip to coloured symbols and settle back. */
const GLYPHS = "!@#$%^&*><+?";
const SCRAMBLE_COLORS = [
  "var(--hm-violet)",
  "var(--hm-sky)",
  "var(--hm-yellow)",
  "var(--hm-orange)",
  "var(--hm-green)",
];

type Cell = {
  box: HTMLElement;
  glyph: HTMLElement;
  original: string;
  scrambled: boolean;
  color: string;
  timer: number;
  left: number;
  shift: number;
};

/**
 * Letters inside `[data-scramble]` turn into coloured glyphs around the
 * pointer and settle back when it leaves. Neighbours glide to their new place.
 */
export function createScrambler() {
  const cells = new WeakMap<Element, Cell[]>();
  const touched = new Set<Element>();
  const at = { x: -1e4, y: -1e4 };
  let raf = 0;
  let quiet = 0;

  const pick = <T>(list: ArrayLike<T>, not?: T): T => {
    let value: T;
    do value = list[Math.floor(Math.random() * list.length)]!;
    while (value === not && list.length > 1);
    return value;
  };
  const read = (root: Element) => {
    let list = cells.get(root);
    if (!list) {
      list = Array.from(root.querySelectorAll<HTMLElement>(".hm-ch"), (box) => {
        const glyph = box.firstElementChild as HTMLElement;
        return {
          box,
          glyph,
          original: glyph.textContent ?? "",
          scrambled: false,
          color: "",
          timer: 0,
          left: box.offsetLeft,
          shift: 0,
        };
      });
      cells.set(root, list);
    }
    return list;
  };

  const glide = () => {
    let busy = false;
    for (const root of touched) {
      if (!root.isConnected) {
        touched.delete(root);
        continue;
      }
      const list = read(root);
      const lefts = list.map((cell) => cell.box.offsetLeft);
      list.forEach((cell, i) => {
        cell.shift = (cell.shift + cell.left - lefts[i]!) * 0.76;
        cell.left = lefts[i]!;
        if (Math.abs(cell.shift) < 0.1) cell.shift = 0;
        else busy = true;
        const next = cell.shift ? `translateX(${cell.shift.toFixed(1)}px)` : "";
        if (cell.box.style.transform !== next) cell.box.style.transform = next;
      });
    }
    quiet = busy ? 0 : quiet + 1;
    raf = quiet < 14 ? requestAnimationFrame(glide) : 0;
  };
  const wake = () => {
    quiet = 0;
    if (!raf) raf = requestAnimationFrame(glide);
  };

  const set = (cell: Cell, on: boolean) => {
    cell.scrambled = on;
    clearTimeout(cell.timer);
    cell.timer = window.setTimeout(
      () => {
        if (on) cell.color = pick(SCRAMBLE_COLORS, cell.color);
        cell.glyph.textContent = on
          ? pick(GLYPHS, cell.glyph.textContent ?? "")
          : cell.original;
        cell.glyph.style.color = on ? cell.color : "";
        cell.glyph.animate(
          [
            { transform: `translateY(${on ? -0.09 : 0.06}em)` },
            { transform: "none" },
          ],
          { duration: 280, easing: "cubic-bezier(.33,0,.2,1)" },
        );
        wake();
      },
      Math.random() * (on ? 70 : 150),
    );
  };

  return {
    /** Returns true while the pointer is over scrambled text. */
    move(x: number, y: number) {
      const reroll = Math.hypot(x - at.x, y - at.y) > 16;
      let over = false;
      for (const root of document.querySelectorAll("[data-scramble]")) {
        const area = root.getBoundingClientRect();
        const size = area.bottom < 0 || area.top > innerHeight ? 0 : 1;
        const known = cells.get(root);
        const near =
          size &&
          x > area.left - 60 &&
          x < area.right + 60 &&
          y > area.top - 40 &&
          y < area.bottom + 40;
        if (!near) {
          if (touched.has(root))
            known?.forEach((cell) => cell.scrambled && set(cell, false));
          continue;
        }
        const em = parseFloat(getComputedStyle(root).fontSize);
        const list = read(root);
        const spots = list.map((cell) => {
          const r = cell.box.getBoundingClientRect();
          return [r.left + r.width / 2 - x, r.top + r.height / 2 - y] as const;
        });
        const active = spots.some(
          ([dx, dy]) => Math.abs(dx) < em * 0.6 && Math.abs(dy) < em * 0.55,
        );
        if (active) {
          over = true;
          touched.add(root);
        }
        list.forEach((cell, i) => {
          const [dx, dy] = spots[i]!;
          const inside =
            active && (dx / (em * 1.7)) ** 2 + (dy / (em * 1.3)) ** 2 < 1;
          if (inside ? !cell.scrambled || reroll : cell.scrambled)
            set(cell, inside);
        });
      }
      if (reroll) Object.assign(at, { x, y });
      return over;
    },
    dispose() {
      cancelAnimationFrame(raf);
      for (const root of touched)
        cells.get(root)?.forEach((cell) => {
          clearTimeout(cell.timer);
          cell.glyph.textContent = cell.original;
          cell.glyph.style.color = "";
          cell.box.style.transform = "";
        });
    },
  };
}
