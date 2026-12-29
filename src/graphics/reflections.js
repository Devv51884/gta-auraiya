import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { WATER_BODIES, GAMEPLAY_MARKERS } from '../data/auraiyaLocations.js';

/**
 * Optimized Planar Reflections Manager (1000m x 1000m Auraiya):
 * - Half-resolution Three.js Reflector (0.28x–0.45x capped <=512px) on:
 *   1) Yamuna River near Devkali Mandir & Yamuna Ghat
 *   2) Nehar Canal under Phaphund Road Nehar Pul
 *   3) Wet road puddles near Subhash Chowk & Sanjay Gate
 * - Nested reflection pass guard + clean LOW quality fallback.
 */
export function createReflectionsSystem(scene, initialQuality = 'MED') {
  const group = new THREE.Group();
  scene.add(group);

  const reflectors = [];
  const glazes = [];
  const puddleOverlays = [];
  let quality = initialQuality;

  function computeTexSize(q) {
    const scale = q === 'HIGH' ? 0.45 : 0.28;
    const cap = q === 'HIGH' ? 512 : 320;
    return {
      w: Math.min(cap, Math.max(128, Math.floor(window.innerWidth * scale))),
      h: Math.min(cap, Math.max(128, Math.floor(window.innerHeight * scale))),
    };
  }

  const { w, h } = computeTexSize(initialQuality);

  const glazeMat = new THREE.MeshStandardMaterial({
    color: 0x0f5f87,
    roughness: 0.14,
    metalness: 0.42,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  // 1) Yamuna River & 2) Nehar Canal planar reflectors synced to WATER_BODIES
  for (const wt of WATER_BODIES) {
    if (wt.type !== 'river' && wt.type !== 'canal') continue;
    const geo = new THREE.PlaneGeometry(wt.w, wt.h);
    const ref = new Reflector(geo, {
      clipBias: 0.004,
      textureWidth: w,
      textureHeight: h,
      color: wt.type === 'river' ? 0x3b6e85 : 0x337694,
    });
    ref.rotation.x = -Math.PI / 2;
    ref.position.set(wt.x + wt.w * 0.5, wt.y, wt.z + wt.h * 0.5);
    group.add(ref);
    reflectors.push(ref);

    const glz = new THREE.Mesh(geo, glazeMat);
    glz.rotation.x = -Math.PI / 2;
    glz.position.set(wt.x + wt.w * 0.5, wt.y + 0.03, wt.z + wt.h * 0.5);
    group.add(glz);
    glazes.push(glz);
  }

  // 3) Wet Road Puddles near Sanjay Gate & Subhash Chowk
  const puddleMaskCanvas = document.createElement('canvas');
  puddleMaskCanvas.width = 128;
  puddleMaskCanvas.height = 128;
  const pctx = puddleMaskCanvas.getContext('2d');
  const pg = pctx.createRadialGradient(64, 64, 14, 64, 64, 60);
  pg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  pg.addColorStop(0.62, 'rgba(255,255,255,0.48)');
  pg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 128, 128);
  const puddleAlpha = new THREE.CanvasTexture(puddleMaskCanvas);

  const firstPuddle = GAMEPLAY_MARKERS.wetPuddles[0];
  const puddleGeo = new THREE.CircleGeometry(firstPuddle.r, 20);
  const mainPuddle = new Reflector(puddleGeo, {
    clipBias: 0.003,
    textureWidth: w,
    textureHeight: h,
    color: 0x6b7785,
  });
  mainPuddle.rotation.x = -Math.PI / 2;
  mainPuddle.position.set(firstPuddle.x, 0.04, firstPuddle.z);
  group.add(mainPuddle);
  reflectors.push(mainPuddle);

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    roughness: 0.1,
    metalness: 0.62,
    alphaMap: puddleAlpha,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (const ps of GAMEPLAY_MARKERS.wetPuddles) {
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(ps.r * 2.4, ps.r * 2.1), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(ps.x, 0.025, ps.z);
    group.add(rim);
    puddleOverlays.push(rim);
  }

  // Guard reflectors against nested self/sibling reflection render passes
  reflectors.forEach((selfRef) => {
    const orig = selfRef.onBeforeRender;
    selfRef.onBeforeRender = function (...args) {
      const hidden = [];
      for (const other of reflectors) {
        if (other !== selfRef && other.visible) {
          other.visible = false;
          hidden.push(other);
        }
      }
      orig.apply(this, args);
      for (const other of hidden) other.visible = true;
    };
  });

  function setQuality(q) {
    quality = q;
    const enabled = q !== 'LOW';
    reflectors.forEach((r) => { r.visible = enabled; });
    puddleOverlays.forEach((p) => { p.visible = enabled; });
    glazeMat.opacity = enabled ? 0.44 : 0.92;
    if (enabled) {
      const sz = computeTexSize(q);
      for (const r of reflectors) {
        const rt = r.getRenderTarget?.();
        if (rt && (rt.width !== sz.w || rt.height !== sz.h)) {
          rt.setSize(sz.w, sz.h);
        }
      }
    }
  }

  function resize() {
    setQuality(quality);
  }

  function setNightFactor(nightFactor) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    glazeMat.color.setHex(n > 0.5 ? 0x0a2942 : 0x0f5f87);
  }

  setQuality(initialQuality);

  return {
    setQuality,
    resize,
    setNightFactor,
    reflectors,
  };
}
