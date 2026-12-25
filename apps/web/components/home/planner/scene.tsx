"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  bounds,
  findRooms,
  length,
  openingPose,
  project,
  wallBlocks,
  type Floor,
  type Item,
  type Plan,
  type Point,
} from "@utilora/tool-registry/home/plan";
import {
  disposeTree,
  hasWebgl,
  isLowPower,
  loadModel,
  makeRenderer,
  THREE,
  addReflections,
} from "@/lib/home-3d";
import { isHex, textureUrl } from "./catalog";

const SLAB = 0.25;
const EYE = 1.6;
export type SceneHandle = { image: () => Promise<Blob | null> };

/** Materials that belong to one build of the scene. */
function painter(redraw: () => void) {
  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  return (finish: string | undefined, fallback: string) => {
    const key = finish ?? fallback;
    let m = cache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ roughness: 0.85 });
      if (isHex(key)) m.color.set(key);
      else {
        const map = loader.load(textureUrl(key), redraw);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.colorSpace = THREE.SRGBColorSpace;
        // Shapes use metres as texture coordinates. One tile covers 2 m.
        map.repeat.set(0.5, 0.5);
        m.map = map;
      }
      cache.set(key, m);
    }
    return m;
  };
}
/** Box with metre-based texture coordinates, so finishes keep their scale. */
function block(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < uv!.count; i++) {
    const [x, y, z] = [p!.getX(i), p!.getY(i), p!.getZ(i)];
    if (Math.abs(n!.getY(i)) > 0.5) uv!.setXY(i, x, z);
    else if (Math.abs(n!.getX(i)) > 0.5) uv!.setXY(i, z, y);
    else uv!.setXY(i, x, y);
  }
  return g;
}

function buildFloor(
  floor: Floor,
  paint: ReturnType<typeof painter>,
  shared: {
    wood: THREE.Material;
    glass: THREE.Material;
    ceiling: THREE.Material;
  },
) {
  const group = new THREE.Group();
  const add = (
    mesh: THREE.Mesh,
    parent: THREE.Object3D = group,
    cast = true,
  ) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rooms = findRooms(floor);
  for (const r of rooms) {
    // Shapes are drawn in x and y, then laid flat: y on paper becomes z.
    const shape = new THREE.Shape(
      r.outline.map(([x, y]) => new THREE.Vector2(x, -y)),
    );
    const flat = new THREE.ShapeGeometry(shape);
    flat.rotateX(-Math.PI / 2);
    add(new THREE.Mesh(flat, paint(r.label?.floor, "#cdbfa8")), group, false);
  }
  for (const w of floor.walls) {
    const holder = new THREE.Group();
    holder.position.set(w.a[0], 0, w.a[1]);
    holder.rotation.y = -Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
    for (const b of wallBlocks(floor, w)) {
      const g = block(b.w, b.h, w.t);
      g.translate(b.x + b.w / 2, b.y + b.h / 2, 0);
      add(new THREE.Mesh(g, paint(w.color, "#f1eee8")), holder);
    }
    for (const o of floor.openings.filter((x) => x.wall === w.id)) {
      if (o.kind === "window") {
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(o.w, o.h, 0.02),
          shared.glass,
        );
        pane.position.set(o.at, o.sill + o.h / 2, 0);
        holder.add(pane);
        const bar = (bw: number, bh: number, x: number, y: number) =>
          add(
            new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.06), shared.wood),
            holder,
          ).position.set(o.at + x, o.sill + y, 0);
        bar(o.w, 0.05, 0, 0.025);
        bar(o.w, 0.05, 0, o.h - 0.025);
        for (const x of [-o.w / 2 + 0.025, 0, o.w / 2 - 0.025])
          bar(0.05, o.h, x, o.h / 2);
      } else {
        // Hung on the same side as the arc in the drawing, and left open.
        const hinge = new THREE.Group();
        hinge.position.set(o.at - o.w / 2, 0, 0);
        hinge.rotation.y = (o.flip ? 1 : -1) * 1.35;
        const leaf = new THREE.BoxGeometry(o.w - 0.04, o.h - 0.02, 0.04);
        leaf.translate(o.w / 2, o.h / 2, 0);
        add(new THREE.Mesh(leaf, shared.wood), hinge);
        holder.add(hinge);
      }
    }
    // Outer walls know which way is out, so the 3D view can open them up.
    const len = length(w.a, w.b) || 1;
    const normal = [(w.a[1] - w.b[1]) / len, (w.b[0] - w.a[0]) / len] as const;
    const mid = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2] as const;
    const sides = [1, -1].map((k) => {
      const d = k * (w.t / 2 + 0.06);
      const [x, y] = [mid[0] + normal[0] * d, mid[1] + normal[1] * d];
      return rooms.some((r) => inside(r.outline, x, y));
    });
    if (sides[0] !== sides[1]) {
      const k = sides[0] ? -1 : 1;
      holder.userData.out = {
        x: normal[0] * k,
        z: normal[1] * k,
        at: [mid[0], mid[1]],
      };
      group.userData.outer ??= [];
      group.userData.outer.push(holder);
    }
    group.add(holder);
  }
  // Ceilings are only shown while walking.
  const ceiling = new THREE.Group();
  for (const r of rooms) {
    const flat = new THREE.ShapeGeometry(
      new THREE.Shape(r.outline.map(([x, y]) => new THREE.Vector2(x, y))),
    );
    flat.rotateX(Math.PI / 2);
    flat.translate(0, floor.height, 0);
    add(new THREE.Mesh(flat, shared.ceiling), ceiling);
  }
  // An unseen lid stops sunlight from leaking in above the walls.
  const all = bounds(floor);
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(all.w, 0.1, all.h),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  lid.position.set(all.x + all.w / 2, floor.height + 0.05, all.y + all.h / 2);
  add(lid, ceiling);
  ceiling.visible = false;
  group.userData.ceiling = ceiling;
  group.add(ceiling);
  return group;
}
function inside(outline: Point[], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [a, b] = [outline[i]!, outline[j]!];
    if (
      a[1] > y !== b[1] > y &&
      x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
    )
      hit = !hit;
  }
  return hit;
}
function placeItem(i: Item, content: THREE.Object3D) {
  const holder = new THREE.Group();
  const box = new THREE.Box3().setFromObject(content);
  const size = box.getSize(new THREE.Vector3());
  const middle = box.getCenter(new THREE.Vector3());
  content.position.sub(new THREE.Vector3(middle.x, box.min.y, middle.z));
  holder.add(content);
  holder.scale.set(
    i.w / Math.max(size.x, 1e-3),
    i.h / Math.max(size.y, 1e-3),
    i.d / Math.max(size.z, 1e-3),
  );
  holder.position.set(i.x, i.up ?? 0, i.y);
  holder.rotation.y = (-i.rot * Math.PI) / 180;
  return holder;
}
/** True when a person can stand there. Doors are open; windows are not. */
export function canStand(floor: Floor, p: Point) {
  return floor.walls.every((w) => {
    const on = project(p, w.a, w.b);
    if (on.distance > w.t / 2 + 0.22) return true;
    const at = on.t * length(w.a, w.b);
    return floor.openings.some(
      (o) =>
        o.kind === "door" &&
        o.wall === w.id &&
        Math.abs(o.at - at) < o.w / 2 - 0.12,
    );
  });
}

export function PlanScene({
  plan,
  index,
  mode,
  hour,
  lamps,
  cutaway,
  ref,
}: {
  plan: Plan;
  index: number;
  mode: "orbit" | "walk";
  hour: number;
  lamps: boolean;
  /** Hides the outer walls between you and the rooms. */
  cutaway: boolean;
  ref?: React.Ref<SceneHandle>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  type World = {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    sun: THREE.DirectionalLight;
    sky: THREE.HemisphereLight;
    ask: () => void;
    keys: Set<string>;
    look: { yaw: number; pitch: number };
    low: boolean;
    shown?: THREE.Object3D;
  };
  const world = useRef<World>(undefined);
  const live = useRef({ mode, cutaway, floor: plan.floors[index]!, base: 0 });
  const base = plan.floors
    .slice(0, index)
    .reduce((n, f) => n + f.height + SLAB, 0);
  live.current = { mode, cutaway, floor: plan.floors[index]!, base };

  useImperativeHandle(ref, () => ({
    image: () =>
      new Promise((done) => {
        const w = world.current;
        if (!w) return done(null);
        w.renderer.render(w.scene, w.camera);
        w.renderer.domElement.toBlob(done, "image/png");
      }),
  }));

  // One renderer for the life of the view.
  useEffect(() => {
    const el = canvas.current!;
    if (!hasWebgl()) {
      setNotice(
        "This browser cannot show 3D. The 2D plan and every export still work.",
      );
      return;
    }
    const low = isLowPower();
    const renderer = makeRenderer(el, low);
    const scene = new THREE.Scene();
    addReflections(renderer, scene);
    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
    const controls = new OrbitControls(camera, el);
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 1;
    controls.maxDistance = 120;
    const sun = new THREE.DirectionalLight("#fff", 3);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    const sky = new THREE.HemisphereLight("#fff", "#998f80", 1);
    scene.add(sun, sun.target, sky);
    let frame = 0;
    let last = 0;
    const keys = new Set<string>();
    const look = { yaw: 0, pitch: 0 };
    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (live.current.mode === "walk") {
        const turn =
          (keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0);
        look.yaw += turn * dt * 1.8;
        const ahead =
          (keys.has("w") || keys.has("ArrowUp") ? 1 : 0) -
          (keys.has("s") || keys.has("ArrowDown") ? 1 : 0);
        const side = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0);
        const speed = 1.7 * dt;
        const [s, c] = [Math.sin(look.yaw), Math.cos(look.yaw)];
        const p = camera.position;
        const dx = (-s * ahead + c * side) * speed;
        const dz = (-c * ahead - s * side) * speed;
        const f = live.current.floor;
        // Each axis on its own, so you slide along a wall.
        if (canStand(f, [p.x + dx, p.z])) p.x += dx;
        if (canStand(f, [p.x, p.z + dz])) p.z += dz;
        p.y = live.current.base + EYE;
        camera.rotation.set(look.pitch, look.yaw, 0, "YXZ");
        if (keys.size) ask();
      }
      const walking = live.current.mode === "walk";
      const { outer = [], ceiling } = world.current?.shown?.userData ?? {};
      if (ceiling) ceiling.visible = walking;
      for (const wall of outer as THREE.Object3D[]) {
        const { x, z, at } = wall.userData.out;
        const facing =
          (camera.position.x - at[0]) * x + (camera.position.z - at[1]) * z;
        wall.visible = walking || !live.current.cutaway || facing < 0.2;
      }
      renderer.render(scene, camera);
    };
    const ask = () => {
      frame ||= requestAnimationFrame(tick);
    };
    controls.addEventListener("change", ask);
    const watch = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = el.parentElement!;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      ask();
    });
    watch.observe(el.parentElement!);
    const name = (e: KeyboardEvent) =>
      e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const press = (e: KeyboardEvent) => {
      if (live.current.mode !== "walk" || e.ctrlKey || e.metaKey) return;
      if (!/^(w|a|s|d|Arrow\w+)$/.test(name(e))) return;
      e.preventDefault();
      keys.add(name(e));
      ask();
    };
    const release = (e: KeyboardEvent) => keys.delete(name(e));
    const clear = () => keys.clear();
    let held: Point | undefined;
    const hold = (e: PointerEvent) => {
      if (live.current.mode !== "walk") return;
      held = [e.clientX, e.clientY];
      el.setPointerCapture(e.pointerId);
    };
    const turn = (e: PointerEvent) => {
      if (!held) return;
      look.yaw += (e.clientX - held[0]) * 0.005;
      look.pitch = Math.max(
        -1.2,
        Math.min(1.2, look.pitch + (e.clientY - held[1]) * 0.005),
      );
      held = [e.clientX, e.clientY];
      ask();
    };
    const drop = () => (held = undefined);
    const lost = (e: Event) => {
      e.preventDefault();
      setNotice("The 3D view stopped. Switch to 2D and back to restart it.");
    };
    el.addEventListener("keydown", press);
    el.addEventListener("keyup", release);
    el.addEventListener("blur", clear);
    el.addEventListener("pointerdown", hold);
    el.addEventListener("pointermove", turn);
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
    el.addEventListener("webglcontextlost", lost);
    world.current = {
      renderer,
      scene,
      camera,
      controls,
      sun,
      sky,
      ask,
      keys,
      look,
      low,
    };
    setReady(true);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      controls.dispose();
      for (const [type, f] of [
        ["keydown", press],
        ["keyup", release],
        ["blur", clear],
        ["pointerdown", hold],
        ["pointermove", turn],
        ["pointerup", drop],
        ["pointercancel", drop],
        ["webglcontextlost", lost],
      ] as const)
        el.removeEventListener(type, f as EventListener);
      scene.environment?.dispose();
      renderer.dispose();
      world.current = undefined;
    };
  }, []);

  // Rebuild when the plan or the shown floor changes.
  useEffect(() => {
    const w = world.current;
    if (!w || !ready) return;
    const root = new THREE.Group();
    const paint = painter(w.ask);
    const shared = {
      wood: new THREE.MeshStandardMaterial({
        color: "#8a6a4a",
        roughness: 0.6,
      }),
      glass: new THREE.MeshStandardMaterial({
        color: "#cfe3ea",
        transparent: true,
        opacity: 0.28,
        roughness: 0.05,
      }),
      ceiling: new THREE.MeshStandardMaterial({
        color: "#f4f2ec",
        roughness: 1,
        side: THREE.DoubleSide,
      }),
    };
    let stop = false;
    let failed = 0;
    let level = 0;
    plan.floors.slice(0, index + 1).forEach((floor, at) => {
      const part = buildFloor(floor, paint, shared);
      part.position.y = level;
      if (at > 0) {
        for (const r of findRooms(floor)) {
          const slab = new THREE.ExtrudeGeometry(
            new THREE.Shape(
              r.outline.map(([x, y]) => new THREE.Vector2(x, -y)),
            ),
            { depth: SLAB, bevelEnabled: false },
          );
          slab.rotateX(-Math.PI / 2);
          slab.translate(0, -SLAB - 0.01, 0);
          part.add(new THREE.Mesh(slab, paint(undefined, "#d8d4cc")));
        }
      }
      for (const i of floor.items) {
        const put = (content: THREE.Object3D) => {
          part.add(placeItem(i, content));
          w.ask();
        };
        const plain = () => {
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(i.w, i.h, i.d),
            paint(undefined, i.color),
          );
          m.castShadow = i.h > 0.05;
          m.receiveShadow = true;
          put(m);
        };
        if (!i.model) plain();
        else
          loadModel(i.model).then(
            (model) => {
              if (stop) return;
              model.traverse((o) => (o.userData.shared = true));
              put(model);
            },
            () => {
              if (stop) return;
              failed++;
              plain();
              setNotice(
                `${failed} ${failed === 1 ? "model" : "models"} did not load, so a plain block is shown.`,
              );
            },
          );
      }
      root.add(part);
      if (at === index) w.shown = part;
      level += floor.height + SLAB;
    });
    const box = bounds(plan.floors[index]!);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(Math.max(30, box.w * 3, box.h * 3), 48),
      new THREE.MeshStandardMaterial({ color: "#b9bfae", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(box.x + box.w / 2, -0.02, box.y + box.h / 2);
    ground.receiveShadow = true;
    root.add(ground);
    w.scene.add(root);
    w.ask();
    return () => {
      stop = true;
      w.scene.remove(root);
      disposeTree(root, true);
    };
  }, [plan, index, ready]);

  // Sun position, sky colour and lamps.
  useEffect(() => {
    const w = world.current;
    if (!w || !ready) return;
    const box = bounds(plan.floors[index]!);
    const target = [box.x + box.w / 2, base, box.y + box.h / 2] as const;
    const reach = Math.max(box.w, box.h, 6);
    const angle = ((hour - 6) / 12) * Math.PI;
    const high = Math.sin(angle);
    const day = Math.max(0, high);
    w.sun.target.position.set(...target);
    w.sun.position.set(
      target[0] + Math.cos(angle) * reach * 2,
      base + Math.max(0.15, high) * reach * 2,
      target[2] + reach * 0.9,
    );
    w.sun.color.set("#ffb072").lerp(new THREE.Color("#fff7ea"), day);
    w.sun.intensity = high > -0.05 ? 0.6 + day * 3 : 0;
    const c = w.sun.shadow.camera;
    c.left = c.bottom = -reach * 1.2;
    c.right = c.top = reach * 1.2;
    c.far = reach * 6;
    c.updateProjectionMatrix();
    w.sky.intensity = 0.2 + day * 0.9;
    w.scene.environmentIntensity = 0.12 + day * 0.4;
    w.scene.background = new THREE.Color("#161a24").lerp(
      new THREE.Color("#dbe6ec"),
      Math.min(1, day * 1.8),
    );
    const lights: THREE.PointLight[] = [];
    if (lamps) {
      const f = plan.floors[index]!;
      // A small number keeps older graphics chips responsive.
      for (const r of findRooms(f)
        .sort((a, b) => b.area - a.area)
        .slice(0, w.low ? 4 : 8)) {
        const l = new THREE.PointLight("#ffdca8", 9 + r.area * 0.6, 0, 2);
        l.position.set(r.center[0], base + f.height - 0.4, r.center[1]);
        w.scene.add(l);
        lights.push(l);
      }
    }
    w.ask();
    return () => {
      for (const l of lights) w.scene.remove(l);
    };
  }, [hour, lamps, plan, index, base, ready]);

  // Camera placement for each mode.
  const framed = useRef("");
  useEffect(() => {
    const w = world.current;
    if (!w || !ready) return;
    const f = live.current.floor;
    const box = bounds(f);
    const [x, z] = [box.x + box.w / 2, box.y + box.h / 2];
    w.keys.clear();
    w.controls.enabled = mode === "orbit";
    if (mode === "orbit") {
      if (framed.current !== `${index}`) {
        const far = Math.max(box.w, box.h, 5);
        w.camera.position.set(
          x + far * 0.45,
          base + far * 1.05,
          z + far * 0.85,
        );
        w.controls.target.set(x, base + 0.6, z);
        framed.current = `${index}`;
      }
      w.controls.update();
    } else {
      framed.current = "";
      const room = findRooms(f).sort((a, b) => b.area - a.area)[0];
      const spots: Point[] = [
        ...(room ? [room.center] : []),
        ...f.openings
          .filter((o) => o.kind === "door")
          .flatMap((o) => {
            const p = openingPose(f, o);
            return p ? [[p.x, p.y] as Point] : [];
          }),
        [x, z],
      ];
      const spot = spots.find((p) => canStand(f, p)) ?? [x, z];
      w.camera.position.set(spot[0], base + EYE, spot[1]);
      w.look.pitch = -0.08;
      // Look along the longest free line.
      let best = 0;
      for (let k = 0; k < 16; k++) {
        const yaw = (k * Math.PI) / 8;
        let d = 0;
        while (
          d < 12 &&
          canStand(f, [
            spot[0] - Math.sin(yaw) * d,
            spot[1] - Math.cos(yaw) * d,
          ])
        )
          d += 0.2;
        if (d > best) {
          best = d;
          w.look.yaw = yaw;
        }
      }
      // Step back to see more of the room.
      for (let d = 2; d > 0; d -= 0.2) {
        const p: Point = [
          spot[0] + Math.sin(w.look.yaw) * d,
          spot[1] + Math.cos(w.look.yaw) * d,
        ];
        if (!canStand(f, p) || !room || !inside(room.outline, ...p)) continue;
        w.camera.position.set(p[0], base + EYE, p[1]);
        break;
      }
    }
    w.ask();
  }, [mode, index, base, ready]);
  useEffect(() => world.current?.ask(), [cutaway]);

  const press = (key: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      world.current?.keys.add(key);
      world.current?.ask();
    },
    onPointerUp: () => world.current?.keys.delete(key),
    onPointerCancel: () => world.current?.keys.delete(key),
    onLostPointerCapture: () => world.current?.keys.delete(key),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      world.current?.keys.add(key);
      world.current?.ask();
    },
    onKeyUp: () => world.current?.keys.delete(key),
    onBlur: () => world.current?.keys.delete(key),
  });
  return (
    <div className="pln-scene">
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={
          mode === "walk"
            ? "Walk through your plan. Use W, A, S, D or the arrow keys to move, and drag to look around."
            : "3D view of your plan. Drag to turn it."
        }
      />
      {mode === "walk" && ready && (
        <div className="pln-pad" role="group" aria-label="Walk">
          <button aria-label="Forward" {...press("w")}>
            ↑
          </button>
          <button aria-label="Turn left" {...press("ArrowLeft")}>
            ↰
          </button>
          <button aria-label="Back" {...press("s")}>
            ↓
          </button>
          <button aria-label="Turn right" {...press("ArrowRight")}>
            ↱
          </button>
        </div>
      )}
      <p role="status">{notice}</p>
    </div>
  );
}
