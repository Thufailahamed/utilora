/** Shared motion primitives for the homepage and footer. No dependencies. */

export function motionOff() {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reduceMotion === "true"
  );
}

/** Calls `change` when `el` enters or leaves the screen. */
export function onScreen(el: Element, change: (visible: boolean) => void) {
  const observer = new IntersectionObserver(([entry]) =>
    change(Boolean(entry?.isIntersecting)),
  );
  observer.observe(el);
  return () => observer.disconnect();
}

/**
 * Letters inside `root` gain weight near the pointer and relax when it leaves.
 * Uses the weight axis of Geist, so the shapes stay true at every step.
 */
export function pressLetters(root: HTMLElement, rest: number, peak: number) {
  const letters = Array.from(
    root.querySelectorAll<HTMLElement>("[data-letter]"),
    (el) => ({ el, weight: rest }),
  );
  let x = -1e4;
  let y = -1e4;
  let raf = 0;
  const frame = () => {
    const em = parseFloat(getComputedStyle(root).fontSize);
    // Read every position first, then write, to lay out once per frame.
    const near = letters.map(({ el }) => {
      const box = el.getBoundingClientRect();
      const away = Math.hypot(
        box.left + box.width / 2 - x,
        box.top + box.height / 2 - y,
      );
      return Math.max(0, 1 - away / (em * 1.7)) ** 1.5;
    });
    let busy = false;
    letters.forEach((letter, i) => {
      const gap = rest + (peak - rest) * near[i]! - letter.weight;
      if (Math.abs(gap) < 1) return;
      busy = true;
      letter.weight += gap * 0.16;
      letter.el.style.fontWeight = letter.weight.toFixed(0);
    });
    raf = busy ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || motionOff()) return;
    x = event.clientX;
    y = event.clientY;
    wake();
  };
  const leave = () => {
    x = y = -1e4;
    wake();
  };
  root.addEventListener("pointermove", move, { passive: true });
  root.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(raf);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerleave", leave);
  };
}

type DragState = { x: number; y: number; vx: number; vy: number };

/**
 * Drag with inertia. `move` receives an absolute offset and returns the offset
 * it accepted, so callers own their bounds. A drag never triggers the click of
 * the link underneath.
 */
export function dragWithInertia(
  el: HTMLElement,
  options: {
    start: () => { x: number; y: number };
    move: (state: DragState) => { x: number; y: number };
    grab?: () => void;
    release?: (state: DragState) => boolean | void;
    settle?: () => void;
    touch?: boolean;
  },
) {
  let pointer: number | null = null;
  let dragging = false;
  let moved = false;
  let raf = 0;
  let last = { x: 0, y: 0, t: 0 };
  let origin = { x: 0, y: 0 };
  const state: DragState = { x: 0, y: 0, vx: 0, vy: 0 };

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || pointer !== null) return;
    if (event.pointerType === "touch" && !options.touch) return;
    if ((event.target as Element).closest("[data-no-drag]")) return;
    cancelAnimationFrame(raf);
    pointer = event.pointerId;
    dragging = moved = false;
    Object.assign(state, options.start(), { vx: 0, vy: 0 });
    origin = { x: event.clientX - state.x, y: event.clientY - state.y };
    last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
  };
  const drag = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    const x = event.clientX - origin.x;
    const y = event.clientY - origin.y;
    if (!dragging) {
      if (Math.hypot(x - state.x, y - state.y) < 5) return;
      dragging = moved = true;
      el.setPointerCapture(event.pointerId);
      el.classList.add("is-dragging");
      options.grab?.();
    }
    const dt = Math.max(8, event.timeStamp - last.t);
    const blend = Math.min(1, dt / 60);
    state.vx += (((event.clientX - last.x) / dt) * 16.7 - state.vx) * blend;
    state.vy += (((event.clientY - last.y) / dt) * 16.7 - state.vy) * blend;
    last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    state.x = x;
    state.y = y;
    options.move(state);
  };
  const coast = () => {
    state.vx *= 0.94;
    state.vy *= 0.94;
    const wanted = { x: state.x + state.vx, y: state.y + state.vy };
    state.x = wanted.x;
    state.y = wanted.y;
    const kept = options.move(state);
    // Bounce softly off whatever edge refused the movement.
    if (kept.x !== wanted.x) state.vx *= -0.45;
    if (kept.y !== wanted.y) state.vy *= -0.45;
    state.x = kept.x;
    state.y = kept.y;
    if (Math.hypot(state.vx, state.vy) > 0.15)
      raf = requestAnimationFrame(coast);
    else options.settle?.();
  };
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    // The click that follows a drag lands right away; do not eat a later one.
    setTimeout(() => (moved = false), 0);
    if (!dragging) return;
    dragging = false;
    el.classList.remove("is-dragging");
    if (event.timeStamp - last.t > 90) state.vx = state.vy = 0;
    if (options.release?.(state)) return;
    if (motionOff()) options.settle?.();
    else raf = requestAnimationFrame(coast);
  };
  const click = (event: MouseEvent) => {
    if (!moved) return;
    moved = false;
    event.preventDefault();
    event.stopPropagation();
  };
  const noNativeDrag = (event: Event) => event.preventDefault();

  // Move and up sit on the window: a fast flick leaves the element before
  // the drag threshold is met and capture starts.
  el.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", drag);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  el.addEventListener("click", click, true);
  el.addEventListener("dragstart", noNativeDrag);
  return () => {
    cancelAnimationFrame(raf);
    el.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", drag);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    el.removeEventListener("click", click, true);
    el.removeEventListener("dragstart", noNativeDrag);
  };
}
