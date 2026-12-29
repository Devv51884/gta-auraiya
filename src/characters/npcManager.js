import * as THREE from 'three';
import { CHARACTER_OUTFIT_PALETTES } from './characterLoader.js';

/**
 * Lightweight Articulated Procedural NPC & Seated Driver Manager (`src/characters/npcManager.js`).
 * - Instant frame-1 spawn (0 MB download — skips the 152 MB broken-texture unrigged FBX files!).
 * - Bright, clearly lit PBR materials (metalness = 0.0, roughness = 0.8, emissiveIntensity = 0)
 *   matching all reference outfits (blue polo, dark t-shirt, green t-shirt, white t-shirt,
 *   red hoodie, saffron kurta, yellow saree, pink kurti + denim jeans/sneakers).
 * - Smooth procedural arm & leg swing walk cycle on sidewalks around Subhash Chowk,
 *   Subhash Chowk–JC Chauraha Rd, Sanjay Gate, Main Bazaar, Ladies Market, Homeganj & Numaish Maidan.
 * - Exports `createSeatedDriverMesh(outfitKey, mode)` so every moving AI car, SUV, bus,
 *   auto/e-rickshaw & bike has a visible seated driver facing -Z forward (rotation.y = 0)!
 */

// Shared geometries (reused across all pedestrian & traffic driver NPCs -> minimal GPU memory)
const GEO_TORSO = new THREE.BoxGeometry(0.42, 0.56, 0.24);
const GEO_HEAD = new THREE.SphereGeometry(0.165, 12, 10);
const GEO_HAIR = new THREE.SphereGeometry(0.172, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
const GEO_NECK = new THREE.CylinderGeometry(0.065, 0.075, 0.12, 8);
const GEO_EYE = new THREE.BoxGeometry(0.036, 0.022, 0.02);
const GEO_UPPER_ARM = new THREE.CapsuleGeometry(0.062, 0.44, 4, 8);
const GEO_LEG = new THREE.CapsuleGeometry(0.078, 0.58, 4, 8);
const GEO_SHOE = new THREE.BoxGeometry(0.14, 0.09, 0.26);
const GEO_DUPATTA = new THREE.BoxGeometry(0.46, 0.18, 0.28);
const GEO_SKIRT = new THREE.CylinderGeometry(0.21, 0.27, 0.46, 10);
const GEO_SHADOW = new THREE.CircleGeometry(0.42, 14);

const MAT_CACHE = new Map();
const EYE_MAT = new THREE.MeshBasicMaterial({ color: 0x111827 });
const SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
});

function getSharedMat(color, roughness = 0.8) {
  const key = `${color}_${roughness}`;
  if (MAT_CACHE.has(key)) return MAT_CACHE.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.0,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  MAT_CACHE.set(key, m);
  return m;
}

/**
 * Build a bright, articulated human character facing -Z forward.
 * (+rx rotation swings downward arms/legs forward toward -Z; -rx leans torso forward.)
 */
export function buildLiteNPC(outfitKey = 'blue_polo', { isFemale = false } = {}) {
  const p = CHARACTER_OUTFIT_PALETTES[outfitKey] || CHARACTER_OUTFIT_PALETTES.blue_polo;
  const shirtMat = getSharedMat(p.shirt, 0.8);
  const pantsMat = getSharedMat(p.pants, 0.85);
  const skinMat = getSharedMat(p.skin, 0.78);
  const hairMat = getSharedMat(p.hair, 0.88);
  const shoeMat = getSharedMat(p.shoes, 0.65);

  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  // Torso (centered at y = 1.16)
  const torso = new THREE.Mesh(GEO_TORSO, shirtMat);
  torso.position.y = 1.16;
  bodyRoot.add(torso);

  if (isFemale) {
    const dupatta = new THREE.Mesh(GEO_DUPATTA, pantsMat);
    dupatta.position.set(0, 1.36, 0);
    bodyRoot.add(dupatta);
    const skirt = new THREE.Mesh(GEO_SKIRT, shirtMat);
    skirt.position.set(0, 0.74, 0);
    bodyRoot.add(skirt);
  }

  // Neck + Head + Hair + Eyes (eyes on -Z face)
  const neck = new THREE.Mesh(GEO_NECK, skinMat);
  neck.position.y = 1.48;
  const head = new THREE.Mesh(GEO_HEAD, skinMat);
  head.position.y = 1.66;
  const hair = new THREE.Mesh(GEO_HAIR, hairMat);
  hair.position.set(0, 1.68, 0.01);
  hair.rotation.x = 0.2;
  const eyeL = new THREE.Mesh(GEO_EYE, EYE_MAT);
  eyeL.position.set(-0.055, 1.66, -0.155);
  const eyeR = new THREE.Mesh(GEO_EYE, EYE_MAT);
  eyeR.position.set(0.055, 1.66, -0.155);
  bodyRoot.add(neck, head, hair, eyeL, eyeR);

  // Shoulder pivots (arms hang downward; +rx swings forward toward -Z)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.275, 1.38, 0);
  const lArm = new THREE.Mesh(GEO_UPPER_ARM, skinMat);
  lArm.position.y = -0.24;
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14), shirtMat);
  lSleeve.position.y = -0.07;
  leftArmPivot.add(lArm, lSleeve);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.275, 1.38, 0);
  const rArm = new THREE.Mesh(GEO_UPPER_ARM, skinMat);
  rArm.position.y = -0.24;
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14), shirtMat);
  rSleeve.position.y = -0.07;
  rightArmPivot.add(rArm, rSleeve);
  bodyRoot.add(leftArmPivot, rightArmPivot);

  // Hip pivots (legs hang downward; toes point -Z)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.115, 0.88, 0);
  const lLeg = new THREE.Mesh(GEO_LEG, pantsMat);
  lLeg.position.y = -0.39;
  const lShoe = new THREE.Mesh(GEO_SHOE, shoeMat);
  lShoe.position.set(0, -0.82, -0.045);
  leftLegPivot.add(lLeg, lShoe);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.115, 0.88, 0);
  const rLeg = new THREE.Mesh(GEO_LEG, pantsMat);
  rLeg.position.y = -0.39;
  const rShoe = new THREE.Mesh(GEO_SHOE, shoeMat);
  rShoe.position.set(0, -0.82, -0.045);
  rightLegPivot.add(rLeg, rShoe);
  bodyRoot.add(leftLegPivot, rightLegPivot);

  return { root, bodyRoot, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot };
}

/**
 * Create a visible seated NPC driver mesh aligned to vehicle forward (-Z, rotation.y = 0).
 */
export function createSeatedDriverMesh(outfitKey = 'white_tee', mode = 'car_drive') {
  const { root, bodyRoot, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot } =
    buildLiteNPC(outfitKey, { isFemale: false });

  root.rotation.set(0, 0, 0);
  if (mode === 'bike_ride') {
    leftLegPivot.rotation.set(0.76, 0, -0.28);
    rightLegPivot.rotation.set(0.76, 0, 0.28);
    leftArmPivot.rotation.set(1.12, 0, -0.14);
    rightArmPivot.rotation.set(1.12, 0, 0.14);
    bodyRoot.rotation.set(-0.24, 0, 0);
    bodyRoot.position.set(0, -0.22, 0);
  } else if (mode === 'rickshaw_ride') {
    leftLegPivot.rotation.set(1.12, 0, -0.12);
    rightLegPivot.rotation.set(1.12, 0, 0.12);
    leftArmPivot.rotation.set(1.02, 0, -0.12);
    rightArmPivot.rotation.set(1.02, 0, 0.12);
    bodyRoot.rotation.set(-0.04, 0, 0);
    bodyRoot.position.set(0, -0.22, 0);
  } else {
    leftLegPivot.rotation.set(1.36, 0, -0.08);
    rightLegPivot.rotation.set(1.36, 0, 0.08);
    leftArmPivot.rotation.set(1.12, 0, -0.14);
    rightArmPivot.rotation.set(1.12, 0, 0.14);
    bodyRoot.rotation.set(-0.05, 0, 0);
    bodyRoot.position.set(0, -0.26, 0);
  }
  return root;
}

// 16 Pedestrian patrol paths safely along sidewalks & plazas (avoiding road centers & building colliders!)
const NPC_SPECS = [
  // Right & left sidewalks along Subhash Chowk - JC Chauraha Rd (clearly visible at spawn!)
  { outfit: 'green_tee', female: false, path: [[12.6, 22], [12.6, 56], [12.6, 22]], speed: 1.45 },
  { outfit: 'dark_tee', female: false, path: [[13.2, 42], [13.2, 74], [13.2, 42]], speed: 1.35 },
  { outfit: 'white_tee', female: false, path: [[-12.8, 30], [-12.8, 66], [-12.8, 30]], speed: 1.4 },
  { outfit: 'yellow_saree', female: true, path: [[12.8, 68], [12.8, 108], [12.8, 68]], speed: 1.15 },
  { outfit: 'pink_kurti', female: true, path: [[-13.0, 56], [-13.0, 82], [-13.0, 56]], speed: 1.2 },
  { outfit: 'saffron_kurta', female: false, path: [[12.6, 118], [12.6, 142], [12.6, 118]], speed: 1.25 },
  { outfit: 'red_hoodie', female: false, path: [[-12.8, 108], [-12.8, 152], [-12.8, 108]], speed: 1.5 },
  // Subhash Chowk outer sidewalk ring (clear of central divider & moving traffic ring r=16.5!)
  { outfit: 'blue_polo', female: false, path: [[11.5, 18], [18, 11.5], [18, -11.5], [11.5, -18]], speed: 1.3 },
  { outfit: 'white_tee', female: false, path: [[-11.5, 18], [-18, 11.5], [-18, -11.5], [-11.5, -18]], speed: 1.25 },
  // Sanjay Gate / Main Bazaar
  { outfit: 'green_tee', female: false, path: [[44, 11.8], [96, 11.8], [44, 11.8]], speed: 1.35 },
  { outfit: 'pink_kurti', female: true, path: [[52, -11.8], [104, -11.8], [52, -11.8]], speed: 1.15 },
  { outfit: 'dark_tee', female: false, path: [[82, 11.6], [118, 11.6], [82, 11.6]], speed: 1.4 },
  // Ladies Market
  { outfit: 'yellow_saree', female: true, path: [[78, -28], [78, -62], [78, -28]], speed: 1.1 },
  { outfit: 'pink_kurti', female: true, path: [[75, -58], [75, -30], [75, -58]], speed: 1.15 },
  // Homeganj & Numaish Maidan
  { outfit: 'saffron_kurta', female: false, path: [[-132, -88], [-98, -88], [-98, -74]], speed: 1.3 },
  { outfit: 'red_hoodie', female: false, path: [[322, 294], [362, 294], [362, 316], [322, 316]], speed: 1.4 },
];

export function createNPCManager(scene, collision) {
  const npcs = [];
  const npcGroup = new THREE.Group();
  scene.add(npcGroup);

  function init() {
    if (npcs.length > 0) return;
    for (let i = 0; i < NPC_SPECS.length; i++) {
      const spec = NPC_SPECS[i];
      const rig = buildLiteNPC(spec.outfit, { isFemale: spec.female });
      const start = spec.path[0];
      const gy = collision.getGroundHeight(start[0], start[1], 0);

      const shadow = new THREE.Mesh(GEO_SHADOW, SHADOW_MAT);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      rig.root.add(shadow);

      rig.root.position.set(start[0], gy, start[1]);
      npcGroup.add(rig.root);

      npcs.push({
        ...spec,
        ...rig,
        x: start[0],
        y: gy,
        z: start[1],
        yaw: 0,
        wpIdx: 1 % spec.path.length,
        phase: i * 1.17,
      });
    }
  }

  // Spawn synchronously right away so NPCs are visible on frame 1!
  init();

  function update(dt) {
    for (const n of npcs) {
      const target = n.path[n.wpIdx];
      const dx = target[0] - n.x;
      const dz = target[1] - n.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.1) {
        n.wpIdx = (n.wpIdx + 1) % n.path.length;
      } else {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        n.x += dirX * n.speed * dt;
        n.z += dirZ * n.speed * dt;
        // Character mesh faces -Z forward!
        n.yaw = Math.atan2(-dirX, -dirZ);
      }

      n.y = collision.getGroundHeight(n.x, n.z, n.y);
      n.root.position.set(n.x, n.y, n.z);
      n.root.rotation.y = n.yaw;

      // Smooth articulated walk cycle
      n.phase += dt * (4.4 + n.speed * 1.8);
      const swing = Math.sin(n.phase) * 0.56;
      n.leftLegPivot.rotation.x = swing;
      n.rightLegPivot.rotation.x = -swing;
      n.leftArmPivot.rotation.x = -swing * 0.72;
      n.rightArmPivot.rotation.x = swing * 0.72;
      n.bodyRoot.position.y = Math.abs(Math.sin(n.phase)) * 0.04;
    }
  }

  return { init, update, getCount: () => npcs.length };
}
