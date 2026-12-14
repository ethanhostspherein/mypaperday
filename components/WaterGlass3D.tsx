'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { fresnelShell } from '@/lib/fresnel';

/*
 * A real tumbler of water (three.js): a thick-bottomed glass, slightly flared, with water that
 * rises as glasses are logged. The surface sloshes when the level changes, and a few bubbles cling
 * to the inside.
 */

const BASE = -1.0, TOP = 1.0;
const R_BOT = 0.62, R_TOP = 0.78;
const rAt = (y: number) => R_BOT + ((y - BASE) / (TOP - BASE)) * (R_TOP - R_BOT);
const FLOOR = BASE + 0.22; // the thick glass bottom

function waterGeo(level: number) {
  const y = FLOOR + (TOP - 0.12 - FLOOR) * level;
  const r = rAt(y) - 0.045;
  const pts = [new THREE.Vector2(0, FLOOR), new THREE.Vector2(rAt(FLOOR) - 0.045, FLOOR), new THREE.Vector2(r, y), new THREE.Vector2(r - 0.02, y + 0.02), new THREE.Vector2(0, y + 0.01)];
  return { geo: new THREE.LatheGeometry(pts, 64), y };
}

export default function WaterGlass3D({ level }: { level: number }) {
  const host = useRef<HTMLDivElement>(null);
  const target = useRef(level);
  target.current = level;

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environment = env;
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
    camera.position.set(0, 1.4, 5.6);
    camera.lookAt(0, -0.05, 0);
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-2, 4, 3);
    scene.add(key, new THREE.HemisphereLight(0xffffff, 0x9a8a70, 0.4));

    // the glass: outer wall, rim, inner wall and the thick base
    const outer = [
      new THREE.Vector2(0, BASE), new THREE.Vector2(R_BOT - 0.04, BASE), new THREE.Vector2(R_BOT, BASE + 0.04),
      new THREE.Vector2(R_TOP, TOP), new THREE.Vector2(R_TOP - 0.035, TOP + 0.012), new THREE.Vector2(R_TOP - 0.05, TOP),
      new THREE.Vector2(rAt(FLOOR) - 0.05, FLOOR), new THREE.Vector2(0, FLOOR - 0.02),
    ];
    const glassMat = new THREE.MeshPhysicalMaterial({
      // clear glass: mostly see-through, with strong reflections that show its shape
      color: 0xf2faf6, roughness: 0, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 3, clearcoat: 1, depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.LatheGeometry(outer, 72), glassMat);
    glass.renderOrder = 2;
    const rims = fresnelShell(glass.geometry, 0xffffff, 0.9, 2.2);
    const edge = fresnelShell(glass.geometry, 0x55665f, 0.4, 5);
    scene.add(glass, edge, rims);

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x6fb7c6, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.55, envMapIntensity: 1.6,
    });
    let shown = target.current;
    let w = waterGeo(shown);
    const water = new THREE.Mesh(w.geo, waterMat);
    scene.add(water);

    // a few bubbles stuck to the inside of the glass
    const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, transparent: true, opacity: 0.7, envMapIntensity: 3 });
    const bubbles = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.012 + Math.random() * 0.018, 10, 8), bubbleMat);
      b.userData = { h: Math.random(), a: Math.random() * Math.PI * 2 };
      bubbles.add(b);
    }
    scene.add(bubbles);

    // soft shadow under the glass
    const sc = document.createElement('canvas');
    sc.width = sc.height = 64;
    const g = sc.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    grad.addColorStop(0, 'rgba(40,35,25,.4)'); grad.addColorStop(1, 'rgba(40,35,25,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const shTex = new THREE.CanvasTexture(sc);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = BASE - 0.005;
    scene.add(shadow);

    const size = () => {
      const cw = el.clientWidth, ch = el.clientHeight;
      if (!cw || !ch) return;
      renderer.setSize(cw, ch, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    size();

    let raf = 0, slosh = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = target.current;
      if (Math.abs(t - shown) > 0.001) {
        shown += (t - shown) * Math.min(1, dt * 5);
        slosh = Math.min(1, slosh + dt * 6);
        water.geometry.dispose();
        w = waterGeo(shown);
        water.geometry = w.geo;
      } else slosh *= 0.96;
      water.visible = shown > 0.01;
      // the surface tips back and forth as it settles
      water.rotation.z = Math.sin(now / 160) * 0.05 * slosh;
      water.rotation.x = Math.cos(now / 190) * 0.04 * slosh;
      bubbles.children.forEach(b => {
        const { h, a } = b.userData as { h: number; a: number };
        const y = FLOOR + 0.05 + h * Math.max(0, w.y - FLOOR - 0.1);
        const r = rAt(y) - 0.07;
        b.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        b.visible = shown > 0.05 && Math.sin(a) > -0.2;
      });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      [glassMat, waterMat, bubbleMat, rims.material as THREE.Material, edge.material as THREE.Material, shadow.material as THREE.Material].forEach(m => m.dispose());
      shTex.dispose(); env.dispose(); pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="size-full" />;
}
