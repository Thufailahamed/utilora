"use client";

import { useEffect, useRef, useState } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  addReflections,
  hasWebgl,
  isLowPower,
  loadModel,
  makeRenderer,
  THREE,
} from "@/lib/home-3d";

export function ModelViewer({ path, label }: { path: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState("Loading model…");
  useEffect(() => {
    const canvas = ref.current!;
    if (!hasWebgl()) {
      setState("This browser cannot show 3D. The picture still works.");
      return;
    }
    const renderer = makeRenderer(canvas, isLowPower());
    const scene = new THREE.Scene();
    addReflections(renderer, scene);
    scene.background = new THREE.Color("#e9e8e4");
    scene.add(new THREE.HemisphereLight("#ffffff", "#b8b2a6", 0.8));
    const sun = new THREE.DirectionalLight("#fff4e4", 2.6);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    // The page must still scroll with the wheel.
    controls.enableZoom = false;
    let frame = 0;
    const draw = () => {
      frame = 0;
      renderer.render(scene, camera);
    };
    const ask = () => (frame ||= requestAnimationFrame(draw));
    controls.addEventListener("change", ask);
    const size = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      ask();
    });
    size.observe(canvas.parentElement!);
    let live = true;
    loadModel(path).then(
      (model) => {
        if (!live) return;
        const box = new THREE.Box3().setFromObject(model);
        const middle = box.getCenter(new THREE.Vector3());
        const radius = box.getSize(new THREE.Vector3()).length() / 2;
        model.position.sub(middle);
        scene.add(model);
        camera.position.set(radius * 1.7, radius * 1.1, radius * 2.4);
        controls.update();
        setState("");
        ask();
      },
      () => live && setState("The model did not load. Check your connection."),
    );
    const keys = (e: KeyboardEvent) => {
      const turn = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key];
      if (!turn) return;
      e.preventDefault();
      camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      controls.update();
      ask();
    };
    canvas.addEventListener("keydown", keys);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      size.disconnect();
      controls.dispose();
      canvas.removeEventListener("keydown", keys);
      scene.environment?.dispose();
      renderer.dispose();
    };
  }, [path]);
  return (
    <div className="hom-viewer">
      <canvas
        ref={ref}
        tabIndex={0}
        role="img"
        aria-label={`3D model of ${label}. Drag or use the left and right arrow keys to turn it.`}
      />
      <p role="status">{state}</p>
    </div>
  );
}
