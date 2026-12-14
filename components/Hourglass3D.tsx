'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/*
 * A real 3D hourglass, drawn with three.js: a lathe-turned glass body with reflections,
 * a turned wooden frame with three posts, and marigold sand that drains from the top bulb into
 * the bottom one. It turns slowly on its own and can be spun with a drag. When a session starts
 * it is turned over (half a turn end over end).
 */

const H = 1.55; // half the glass height
const NECK = 0.06;
const radiusAt = (a: number) => {
  const u = Math.min(1, Math.abs(a) / H);
  return NECK + 0.8 * Math.pow(Math.sin(u * Math.PI * 0.85), 0.8);
};

// sand volume up to height h above the neck, so a fill fraction maps to a believable level
const STEPS = 200;
const VOL: number[] = [0];
for (let i = 1; i <= STEPS; i++) {
  const a = (i / STEPS) * H, r = radiusAt(a) * 0.93;
  VOL.push(VOL[i - 1] + Math.PI * r * r * (H / STEPS));
}
const TOTAL = VOL[STEPS] * 0.78; // a full bulb is about three-quarters full
const heightFor = (f: number) => {
  const v = Math.max(0, Math.min(1, f)) * TOTAL;
  let i = 0;
  while (i < STEPS && VOL[i] < v) i++;
  return (i / STEPS) * H;
};

/** Sand in the top bulb: from the neck up to `h`, its surface dipping into a funnel at the centre. */
function topSand(h: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0.02)];
  const n = 28;
  for (let i = 0; i <= n; i++) { const a = 0.02 + (i / n) * Math.max(0.001, h - 0.02); pts.push(new THREE.Vector2(radiusAt(a) * 0.93, a)); }
  const rim = radiusAt(h) * 0.93;
  pts.push(new THREE.Vector2(rim * 0.5, h - Math.min(0.12, h * 0.4)));
  pts.push(new THREE.Vector2(0, Math.max(0.02, h - Math.min(0.2, h * 0.6))));
  return new THREE.LatheGeometry(pts, 48);
}

/** Sand in the bottom bulb: a layer from the floor up to `h` below the top of the bulb, heaped in a cone. */
function bottomSand(h: number) {
  const floor = -H + 0.04;
  const level = floor + h;
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, floor)];
  const n = 28;
  for (let i = 0; i <= n; i++) { const a = floor + (i / n) * Math.max(0.001, h); pts.push(new THREE.Vector2(radiusAt(a) * 0.93, a)); }
  const heap = Math.min(0.32, 0.08 + h * 0.5);
  pts.push(new THREE.Vector2(0, Math.min(-0.05, level + heap)));
  return new THREE.LatheGeometry(pts, 48);
}

export default function Hourglass3D({ fill, running, flipAt, still }: {
  /** sand left in the top bulb, 0–1 */
  fill: number;
  running: boolean;
  /** changes each time the glass should be turned over */
  flipAt: number;
  /** reduced motion: no idle turning, no flip animation */
  still?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ fill, running, still: !!still });
  live.current = { fill, running, still: !!still };
  const flip = useRef<{ start: number } | null>(null);
  const api = useRef<{ setSand: (f: number) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0.55, 8.2);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8a6a48, 0.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 4, 5);
    scene.add(key);

    const turn = new THREE.Group(); // turned end over end on a flip
    const spin = new THREE.Group(); // turns slowly about its axis
    turn.add(spin);
    scene.add(turn);

    // the glass
    const profile: THREE.Vector2[] = [];
    for (let i = 0; i <= 80; i++) { const a = -H + (i / 80) * 2 * H; profile.push(new THREE.Vector2(radiusAt(a), a)); }
    const glassGeo = new THREE.LatheGeometry(profile, 72);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.12, ior: 1.5,
      transparent: true, opacity: 1, envMapIntensity: 1.2, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.renderOrder = 2;
    spin.add(glass);

    // the sand
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd8891c, roughness: 0.9, metalness: 0 });
    const top = new THREE.Mesh(topSand(0.5), sandMat);
    const bottom = new THREE.Mesh(bottomSand(0.5), sandMat);
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), sandMat);
    spin.add(top, bottom, stream);

    let shown = -1;
    const setSand = (f: number) => {
      if (Math.abs(f - shown) < 0.002) return;
      shown = f;
      const ht = heightFor(f), hb = heightFor(1 - f);
      top.geometry.dispose(); top.geometry = topSand(Math.max(0.0, ht));
      bottom.geometry.dispose(); bottom.geometry = bottomSand(Math.max(0.02, hb));
      top.visible = ht > 0.03;
      const surface = -H + 0.04 + hb + Math.min(0.32, 0.08 + hb * 0.5) * 0.6;
      stream.scale.y = Math.max(0.01, -surface);
      stream.position.y = surface / 2;
    };
    api.current = { setSand };
    setSand(live.current.fill);

    // the wooden frame: two turned caps and three posts
    const wood = new THREE.MeshStandardMaterial({ color: 0x5e3d22, roughness: 0.5, metalness: 0.05 });
    const capGeo = new THREE.CylinderGeometry(1.02, 1.06, 0.18, 64);
    const lipGeo = new THREE.CylinderGeometry(0.92, 0.98, 0.08, 64);
    for (const s of [1, -1]) {
      const cap = new THREE.Mesh(capGeo, wood);
      cap.position.y = s * (H + 0.13);
      const lip = new THREE.Mesh(lipGeo, wood);
      lip.position.y = s * (H + 0.02);
      spin.add(cap, lip);
    }
    const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 2 * H + 0.1, 16);
    const knobGeo = new THREE.SphereGeometry(0.075, 16, 12);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      const post = new THREE.Mesh(postGeo, wood);
      post.position.set(Math.cos(ang) * 0.93, 0, Math.sin(ang) * 0.93);
      const k1 = new THREE.Mesh(knobGeo, wood); k1.position.set(post.position.x, H * 0.5, post.position.z);
      const k2 = new THREE.Mesh(knobGeo, wood); k2.position.set(post.position.x, -H * 0.5, post.position.z);
      spin.add(post, k1, k2);
    }

    // a soft shadow on the desk
    const sc = document.createElement('canvas');
    sc.width = sc.height = 128;
    const g = sc.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(60,45,25,0.45)');
    grad.addColorStop(1, 'rgba(60,45,25,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(sc);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.3), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -H - 0.24;
    scene.add(shadow);

    // drag to spin it
    let dragX: number | null = null, vel = 0, angle = 0.5;
    const down = (e: PointerEvent) => { dragX = e.clientX; vel = 0; };
    const move = (e: PointerEvent) => { if (dragX == null) return; const dx = e.clientX - dragX; dragX = e.clientX; vel = dx * 0.012; angle += vel; };
    const up = () => { dragX = null; };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    const size = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    size();

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { fill: f, running: run, still: st } = live.current;
      if (dragX == null) { vel *= 0.94; angle += vel + (st ? 0 : dt * 0.25); }
      spin.rotation.y = angle;
      // turning over: half a turn end over end, easing in and out
      if (flip.current) {
        const p = Math.min(1, (now - flip.current.start) / 900);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        turn.rotation.z = Math.PI * (1 - e);
        turn.position.y = Math.sin(p * Math.PI) * 0.35;
        if (p >= 1) { flip.current = null; turn.rotation.z = 0; turn.position.y = 0; }
      }
      setSand(f);
      stream.visible = run && f > 0.003 && !flip.current;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      scene.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      [glassMat, sandMat, wood, shadow.material as THREE.Material].forEach(m => m.dispose());
      shadowTex.dispose(); env.dispose(); pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, []);

  // a new flip request turns the glass over (skipped on the first render)
  const firstFlip = useRef(flipAt);
  useEffect(() => {
    if (flipAt === firstFlip.current || still) return;
    flip.current = { start: performance.now() };
  }, [flipAt, still]);

  return <div ref={host} className="size-full cursor-grab touch-pan-y active:cursor-grabbing" />;
}
