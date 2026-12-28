import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/**
 * Optimized Planar Reflections Manager:
 * - Uses Three.js Reflector at 0.35x (MED) or 0.5x (HIGH) resolution for:
 *   1) Yamuna River water near Devkali Mandir (mirrors spire, trees, sky, moon)
 *   2) Wet road puddles near Subhash Chowk (mirrors neon boards, Sanjay Gate & headlights!)
 * - Gracefully degrades to sleek low-roughness glossy PBR surfaces on LOW quality.
 */
export function createReflectionsSystem(scene, initialQuality = 'MED') {
  const group = new THREE.Group();
  scene.add(group);

  const reflectors = [];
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

  // 1) Yamuna River planar reflection (near Devkali Mandir & Shergarh Ghat)
  const riverGeo = new THREE.PlaneGeometry(180, 42);
  const riverReflector = new Reflector(riverGeo, {
    clipBias: 0.004,
    textureWidth: w,
    textureHeight: h,
    color: 0x3b6e85,
  });
  riverReflector.rotation.x = -Math.PI / 2;
  riverReflector.position.set(16, 0.06, 137);
  group.add(riverReflector);
  reflectors.push(riverReflector);

  // Subtle tinted translucent water glaze over river reflector for rich teal depth
  const riverGlazeMat = new THREE.MeshStandardMaterial({
    color: 0x0f5f87,
    roughness: 0.14,
    metalness: 0.38,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const riverGlaze = new THREE.Mesh(riverGeo, riverGlazeMat);
  riverGlaze.rotation.x = -Math.PI / 2;
  riverGlaze.position.set(16, 0.09, 137);
  group.add(riverGlaze);

  // 2) Wet Road Puddle near Sanjay Gate (mirrors glowing arch & headlights!)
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

  const puddleSpecs = [
    { x: 0.0, z: -27.5, r: 4.2 }, // right in front of Sanjay Gate so the glowing arch reflects!
  ];

  // Shared single planar puddle reflector at y=0.03 (zero extra render passes per puddle!)
  const puddleGeo = new THREE.CircleGeometry(4.4, 20);
  const mainPuddle = new Reflector(puddleGeo, {
    clipBias: 0.003,
    textureWidth: w,
    textureHeight: h,
    color: 0x6b7785,
  });
  mainPuddle.rotation.x = -Math.PI / 2;
  mainPuddle.position.set(0.0, 0.03, -27.5);
  group.add(mainPuddle);
  reflectors.push(mainPuddle);

  // Soft wet-rim collar around puddle (ultra-low roughness PBR sheen!)
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    roughness: 0.12,
    metalness: 0.55,
    alphaMap: puddleAlpha,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (const ps of puddleSpecs) {
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(ps.r * 2.5, ps.r * 2.1), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(ps.x, 0.022, ps.z);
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
    riverGlazeMat.opacity = enabled ? 0.44 : 0.88;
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
    riverGlazeMat.color.setHex(n > 0.5 ? 0x0a2942 : 0x0f5f87);
  }

  setQuality(initialQuality);

  return {
    setQuality,
    resize,
    setNightFactor,
    reflectors,
  };
}
