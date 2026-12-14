'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { fresnelShell } from '@/lib/fresnel';

/*
 * A real 3D hourglass, drawn with three.js:
 * - thick, clear blown glass with a faint green tint, refracting the sand behind it;
 * - a turned walnut frame: moulded caps, three turned spindles with beads, real wood grain;
 * - grainy marigold sand that drains as individual grains fall through the neck and heap below;
 * - soft shadows on the desk.
 * It turns slowly on its own, can be spun with a drag, and is turned over when a session starts.
 */

const H = 1.5; // half the glass height
const NECK = 0.055;
const radiusAt = (a: number) => {
  const u = Math.min(1, Math.abs(a) / H);
  // two round bulbs, pinched at the neck, with short necks into the caps
  return NECK + 0.78 * Math.pow(Math.sin(u * Math.PI * 0.86), 0.75);
};

// sand volume up to height h above the neck, so a fill fraction maps to a believable level
const STEPS = 200;
const VOL: number[] = [0];
for (let i = 1; i <= STEPS; i++) {
  const a = (i / STEPS) * H, r = radiusAt(a) * 0.9;
  VOL.push(VOL[i - 1] + Math.PI * r * r * (H / STEPS));
}
const TOTAL = VOL[STEPS] * 0.72;
const heightFor = (f: number) => {
  const v = Math.max(0, Math.min(1, f)) * TOTAL;
  let i = 0;
  while (i < STEPS && VOL[i] < v) i++;
  return (i / STEPS) * H;
};

function topSand(h: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0.03)];
  const n = 32;
  for (let i = 0; i <= n; i++) { const a = 0.03 + (i / n) * Math.max(0.001, h - 0.03); pts.push(new THREE.Vector2(radiusAt(a) * 0.9, a)); }
  // the surface sinks into a funnel over the neck
  const rim = radiusAt(h) * 0.9;
  const dip = Math.min(0.22, h * 0.55);
  for (let i = 1; i <= 8; i++) { const u = i / 8; pts.push(new THREE.Vector2(rim * (1 - u), h - dip * Math.pow(u, 1.6))); }
  return new THREE.LatheGeometry(pts, 64);
}

function bottomSand(h: number) {
  const floor = -H + 0.05;
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, floor)];
  const n = 32;
  for (let i = 0; i <= n; i++) { const a = floor + (i / n) * Math.max(0.001, h); pts.push(new THREE.Vector2(radiusAt(a) * 0.9, a)); }
  // heaped in a cone with a rounded top, the way sand settles
  const rim = radiusAt(floor + h) * 0.9;
  const heap = Math.min(0.36, 0.1 + h * 0.45);
  for (let i = 1; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(rim * (1 - u), floor + h + heap * Math.sin((u * Math.PI) / 2) * (1 - 0.15 * u * u))); }
  return new THREE.LatheGeometry(pts, 64);
}
const heapTop = (h: number) => -H + 0.05 + h + Math.min(0.36, 0.1 + h * 0.45) * 0.85;

/** Walnut: long wavy grain lines with pores, as colour and bump. */
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const base = g.createLinearGradient(0, 0, 512, 0);
  base.addColorStop(0, '#7a4b28'); base.addColorStop(0.5, '#93603a'); base.addColorStop(1, '#774726');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    const x0 = Math.random() * 512, w = 0.5 + Math.random() * 2.2, amp = 2 + Math.random() * 7, f = 0.006 + Math.random() * 0.012;
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? '35,20,8' : '140,95,55'},${0.12 + Math.random() * 0.3})`;
    g.lineWidth = w;
    g.beginPath();
    for (let y = 0; y <= 512; y += 8) { const x = x0 + Math.sin(y * f + i) * amp; if (y === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(30,16,6,${Math.random() * 0.25})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1, 2 + Math.random() * 3); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Sand: thousands of grains of slightly different colours, as colour and bump. */
function sandTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d99a3c'; g.fillRect(0, 0, 256, 256);
  const tones = ['#f2c27a', '#c98426', '#e8ad55', '#b8761e', '#f7d9a4', '#a86a1c'];
  for (let i = 0; i < 9000; i++) { g.fillStyle = tones[i % tones.length]; const s = Math.random() < 0.85 ? 1 : 2; g.fillRect(Math.random() * 256, Math.random() * 256, s, s); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3);
  return t;
}

export default function Hourglass3D({ fill, running, flipAt, still }: {
  /** sand left in the top bulb, 0–1 */
  fill: number;
  running: boolean;
  /** changes each time the glass should be turned over */
  flipAt: number;
  /** reduced motion: no idle turning, no flip animation, no falling grains */
  still?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ fill, running, still: !!still });
  live.current = { fill, running, still: !!still };
  const flip = useRef<{ start: number } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environment = env;

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 1.1, 8.6);
    camera.lookAt(0, -0.05, 0);

    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6b4a2a, 0.35));
    const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
    key.position.set(-3.5, 6, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 3; key.shadow.camera.bottom = -3;
    key.shadow.radius = 6;
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfeeff, 1.2);
    rim.position.set(4, 2, -4);
    scene.add(rim);

    const turn = new THREE.Group(); // turned end over end on a flip
    const spin = new THREE.Group(); // turns slowly about its axis
    turn.add(spin);
    scene.add(turn);

    /* ---------- glass ---------- */
    const outer: THREE.Vector2[] = [];
    for (let i = 0; i <= 120; i++) { const a = -H + (i / 120) * 2 * H; outer.push(new THREE.Vector2(radiusAt(a) + 0.025, a)); }
    const glassMat = new THREE.MeshPhysicalMaterial({
      // clear glass on a light page: see-through with strong reflections that show its shape
      color: 0xeef8f2, metalness: 0, roughness: 0, transparent: true, opacity: 0.2, depthWrite: false,
      specularIntensity: 1, envMapIntensity: 3.2, clearcoat: 1, clearcoatRoughness: 0,
    });
    const glass = new THREE.Mesh(new THREE.LatheGeometry(outer, 96), glassMat);
    // the inner wall catches its own faint reflections
    const innerMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, envMapIntensity: 2, side: THREE.BackSide, depthWrite: false });
    const inner = new THREE.Mesh(new THREE.LatheGeometry(outer.map(v => new THREE.Vector2(Math.max(0.02, v.x - 0.025), v.y)), 96), innerMat);
    glass.renderOrder = 3;
    // bright rims where the glass curves away, and a faint grey edge so it reads on a light page
    const rims = fresnelShell(glass.geometry, 0xffffff, 1, 2.2);
    const edge = fresnelShell(glass.geometry, 0x4d5c58, 0.6, 3.6);
    edge.renderOrder = 3;
    spin.add(inner, glass, edge, rims);

    // a thicker glass bead at the neck, where the two bulbs were joined
    const beadMat = glassMat.clone();
    beadMat.opacity = 0.45;
    const bead = new THREE.Mesh(new THREE.TorusGeometry(NECK + 0.05, 0.035, 16, 48), beadMat);
    bead.rotation.x = Math.PI / 2;
    spin.add(bead);

    /* ---------- sand ---------- */
    const sandTex = sandTexture();
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: sandTex, bumpMap: sandTex, bumpScale: 1.5, roughness: 1, metalness: 0 });
    const top = new THREE.Mesh(topSand(0.5), sandMat);
    const bottom = new THREE.Mesh(bottomSand(0.5), sandMat);
    top.castShadow = bottom.castShadow = true;
    spin.add(top, bottom);

    // the falling grains: a thin, flickering thread of tiny spheres through the neck
    const GRAINS = 160;
    const grainGeo = new THREE.SphereGeometry(0.011, 6, 4);
    const grainMat = new THREE.MeshStandardMaterial({ color: 0xd9952f, roughness: 1 });
    const grains = new THREE.InstancedMesh(grainGeo, grainMat, GRAINS);
    const seeds = Array.from({ length: GRAINS }, () => ({ t: Math.random(), dx: (Math.random() - 0.5) * 0.02, dz: (Math.random() - 0.5) * 0.02 }));
    spin.add(grains);
    const m4 = new THREE.Matrix4();

    let shown = -1, surface = -H;
    const setSand = (f: number) => {
      if (Math.abs(f - shown) < 0.002) return;
      shown = f;
      const ht = heightFor(f), hb = heightFor(1 - f);
      top.geometry.dispose(); top.geometry = topSand(Math.max(0.04, ht));
      bottom.geometry.dispose(); bottom.geometry = bottomSand(Math.max(0.03, hb));
      top.visible = ht > 0.04;
      surface = heapTop(Math.max(0.03, hb));
    };
    setSand(live.current.fill);

    /* ---------- the turned walnut frame ---------- */
    const woodTex = woodTexture();
    const wood = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: woodTex, bumpMap: woodTex, bumpScale: 0.6, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.55 });
    // a moulded cap: a flat top, an ogee edge and a step down to where the glass sits
    const capPts = [
      [0, 0.14], [0.98, 0.14], [1.05, 0.12], [1.09, 0.08], [1.08, 0.04], [1.04, 0.02], [1.08, -0.01], [1.1, -0.05],
      [1.06, -0.09], [0.96, -0.1], [0.62, -0.1], [0.6, -0.14], [0.2, -0.14], [0, -0.14],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const capGeo = new THREE.LatheGeometry(capPts, 96);
    for (const s of [1, -1]) {
      const cap = new THREE.Mesh(capGeo, wood);
      cap.position.y = s * (H + 0.16);
      cap.scale.y = s;
      cap.castShadow = cap.receiveShadow = true;
      // the flat face, with the grain running straight across it
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.985, 96), wood);
      face.rotation.x = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      face.position.y = s * (H + 0.16 + 0.141);
      face.receiveShadow = true;
      spin.add(cap, face);
    }
    // turned spindles: thin in the middle, with beads and collars
    const len = 2 * H + 0.06;
    const spindle: THREE.Vector2[] = [];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80, y = -len / 2 + u * len;
      const bead = (c: number, w: number, r: number) => r * Math.exp(-Math.pow((u - c) / w, 2));
      const r = 0.042 + bead(0.04, 0.03, 0.03) + bead(0.96, 0.03, 0.03) + bead(0.26, 0.025, 0.026) + bead(0.74, 0.025, 0.026) + bead(0.5, 0.04, 0.02) - 0.008 * Math.sin(u * Math.PI);
      spindle.push(new THREE.Vector2(r, y));
    }
    const postGeo = new THREE.LatheGeometry(spindle, 24);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.5;
      const post = new THREE.Mesh(postGeo, wood);
      post.position.set(Math.cos(ang) * 0.95, 0, Math.sin(ang) * 0.95);
      post.castShadow = true;
      spin.add(post);
    }

    /* ---------- the desk it stands on ---------- */
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.22 }));
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -H - 0.3;
    desk.receiveShadow = true;
    scene.add(desk);
    // a soft contact shadow right under the base
    const sc = document.createElement('canvas');
    sc.width = sc.height = 128;
    const g = sc.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, 'rgba(50,32,15,0.55)'); grad.addColorStop(1, 'rgba(50,32,15,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const contactTex = new THREE.CanvasTexture(sc);
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = -H - 0.295;
    scene.add(contact);

    /* ---------- drag to spin ---------- */
    let dragX: number | null = null, vel = 0, angle = 0.6;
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
      if (dragX == null) { vel *= 0.94; angle += vel + (st ? 0 : dt * 0.22); }
      spin.rotation.y = angle;
      if (flip.current) {
        const p = Math.min(1, (now - flip.current.start) / 1000);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        turn.rotation.z = Math.PI * (1 - e);
        turn.position.y = Math.sin(p * Math.PI) * 0.45;
        if (p >= 1) { flip.current = null; turn.rotation.z = 0; turn.position.y = 0; }
      }
      setSand(f);
      // grains fall faster as they go (gravity), from the neck down to the heap
      const pour = run && f > 0.003 && !flip.current && !st;
      grains.visible = pour;
      if (pour) {
        const drop = -surface;
        for (let i = 0; i < GRAINS; i++) {
          const s = seeds[i];
          s.t = (s.t + dt * 1.6) % 1;
          const y = -drop * s.t * s.t;
          const spread = 1 + s.t * 1.5;
          m4.makeTranslation(s.dx * spread, y, s.dz * spread);
          grains.setMatrixAt(i, m4);
        }
        grains.instanceMatrix.needsUpdate = true;
      }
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
      [glassMat, innerMat, beadMat, rims.material as THREE.Material, edge.material as THREE.Material, sandMat, grainMat, wood, desk.material as THREE.Material, contact.material as THREE.Material].forEach(m => m.dispose());
      [woodTex, sandTex, contactTex, env].forEach(t => t.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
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
