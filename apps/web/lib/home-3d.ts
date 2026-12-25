"use client";

// Shared three.js setup for the model viewer and the room planner. Only
// loaded when a visitor opens a 3D view.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export { THREE };

export const hasWebgl = () => {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
};
/** Few cores or little memory: fewer pixels and no shadows. */
export const isLowPower = () =>
  (navigator.hardwareConcurrency ?? 8) <= 4 ||
  ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

export function makeRenderer(canvas: HTMLCanvasElement, low: boolean) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !low,
    // Lets "Save image" read the last frame.
    preserveDrawingBuffer: true,
    powerPreference: low ? "low-power" : "default",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 2));
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  return renderer;
}

/** Soft indoor reflections. Without them, metal parts turn black. */
export function addReflections(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
) {
  const maker = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = maker.fromScene(room, 0.04).texture;
  room.dispose();
  maker.dispose();
}

const models = new Map<string, Promise<THREE.Group>>();
/** Loads a library model once. Callers get their own copy. */
export async function loadModel(path: string): Promise<THREE.Group> {
  if (!/^\/home-library\/models\/[a-z0-9-]+\.glb$/.test(path))
    throw Error("Unknown model");
  let ready = models.get(path);
  if (!ready) {
    const loader = new GLTFLoader();
    // Decode textures through <img>: the site policy does not allow the
    // fetch() of blob addresses that the default loader uses.
    loader.register((parser) => {
      parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
      return { name: "utilora-image-textures" };
    });
    ready = loader.loadAsync(path).then((g) => {
      g.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      return g.scene;
    });
    ready.catch(() => models.delete(path));
    models.set(path, ready);
  }
  return (await ready).clone(true);
}
/** Frees GPU memory. Shared model geometry stays in the cache. */
export function disposeTree(root: THREE.Object3D, keepShared = false) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (keepShared && o.userData.shared)) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material]) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
}
