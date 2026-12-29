import * as THREE from 'three';
import {
  createVehicleClearcoatMaterial,
  createVehicleGlassMaterial,
  createTireTreadPBR,
  createBrushedMetalPBR,
} from '../graphics/materials.js';
import { buildHighPolyWheel } from '../graphics/procedural.js';

/**
 * Crisp HTML5 Canvas "UP 79" License Plate texture
 */
export function createPlateTexture(text, isCommercial = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isCommercial ? '#facc15' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 30, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 15, 42);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 142, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createDestinationTexture(text, bg = '#090d16', fg = '#facc15') {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 56;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 56);
  ctx.fillStyle = fg;
  ctx.font = 'bold 24px "Noto Sans Devanagari", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 29);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Shared vehicle material pool (single PBR glass, tire tread, brushed alloy, dark rubber pillars)
 */
export function createSharedVehicleMaterials(materialLib = null) {
  const maxAniso = materialLib?.maxAniso || 4;
  const tirePBR = createTireTreadPBR(maxAniso, 256);
  const alloyPBR = createBrushedMetalPBR('#cbd5e1', maxAniso, 128);

  const glassMat = createVehicleGlassMaterial();
  const tireMat = new THREE.MeshStandardMaterial({
    map: tirePBR.map,
    normalMap: tirePBR.normalMap,
    roughnessMap: tirePBR.roughnessMap,
    roughness: 1.0,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    map: alloyPBR.map,
    normalMap: alloyPBR.normalMap,
    roughnessMap: alloyPBR.roughnessMap,
    metalness: 0.86,
    roughness: 0.45,
  });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.78, metalness: 0.15 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.88 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 0.75, roughness: 0.14 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.45, roughness: 0.18 });

  if (materialLib?.emissiveRegistry) {
    materialLib.emissiveRegistry.headlights.push(headMat);
    materialLib.emissiveRegistry.taillights.push(tailMat);
  }
  return { glassMat, tireMat, rimMat, rubberMat, interiorMat, seatMat, chromeMat, headMat, tailMat };
}

/**
 * Helper: Adds dark rubber wiper blades on a windshield
 */
function addWipers(parent, y, z, span = 0.65, mat) {
  for (const wx of [-span * 0.42, span * 0.42]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.03), mat);
    blade.position.set(wx, y, z);
    blade.rotation.z = -0.22;
    parent.add(blade);
  }
}

/**
 * Helper: Builds a visible cabin interior (dashboard + steering wheel + seats)
 */
function addInterior(parent, width, zFront, zBack, seatRows, floorY, mats) {
  // Dashboard
  const dash = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, 0.34, 0.42), mats.interiorMat);
  dash.position.set(0, floorY + 0.56, zFront);
  parent.add(dash);
  // Indian right-hand-drive steering wheel (+X side!)
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 6, 14), mats.rubberMat);
  wheel.position.set(width * 0.25, floorY + 0.82, zFront + 0.24);
  wheel.rotation.x = 0.5;
  parent.add(wheel);

  for (let i = 0; i < seatRows; i++) {
    const t = seatRows === 1 ? 0.5 : i / (seatRows - 1);
    const sz = zFront + 0.72 + t * (zBack - zFront - 1.0);
    for (const sx of [-width * 0.25, width * 0.25]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(width * 0.36, 0.14, 0.44), mats.seatMat);
      cushion.position.set(sx, floorY + 0.24, sz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(width * 0.34, 0.52, 0.12), mats.seatMat);
      back.position.set(sx, floorY + 0.52, sz + 0.18);
      parent.add(cushion, back);
    }
  }
}

/**
 * 1) SUV & UP-112 POLICE SUV (hollow glass cabin with real cutouts, A/B/C pillars, interior & 7-slot grille!)
 */
export function buildSUVModel({ color = 0xf8fafc, isPolice = false, plate = 'UP 79 AQ 4201', mats, materialLib }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const paintMat = createVehicleClearcoatMaterial(color, { roughness: 0.2, metalness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const w = 2.02, hLower = 0.72, l = 4.46;

  // Lower opaque body tub (stops cleanly BELOW window beltline y=1.28 so ZERO z-fighting!)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, hLower, l), paintMat);
  lower.position.set(0, 0.92, 0); lower.castShadow = true; lower.receiveShadow = true;
  const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.14, 1.25), paintMat);
  hoodSlope.position.set(0, 1.26, -1.52); hoodSlope.rotation.x = 0.09;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, l + 0.06), mats.rubberMat);
  skirt.position.set(0, 0.52, 0);
  bodyGroup.add(lower, hoodSlope, skirt);

  // Visible cabin floor + interior (seats, dashboard, steering wheel)
  addInterior(bodyGroup, w - 0.12, -0.78, 1.38, 2, 0.85, mats);

  // Solid roof cap (above glass greenhouse y=1.96..2.08!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.14, 2.72), paintMat);
  roof.position.set(0, 2.02, 0.42); roof.castShadow = true;
  bodyGroup.add(roof);

  // Dark rubber A / B / C / D pillars framing real window openings
  const pillarDefs = [
    [-0.92, 1.65, -0.94, 0.34, 0.11, 0.11], // A-pillar L
    [0.92, 1.65, -0.94, 0.34, 0.11, 0.11],  // A-pillar R
    [-0.95, 1.65, 0.12, 0, 0.1, 0.12],      // B-pillar L
    [0.95, 1.65, 0.12, 0, 0.1, 0.12],       // B-pillar R
    [-0.95, 1.65, 1.05, 0, 0.1, 0.14],      // C-pillar L
    [0.95, 1.65, 1.05, 0, 0.1, 0.14],       // C-pillar R
    [-0.91, 1.65, 1.78, -0.18, 0.14, 0.14], // D-pillar L
    [0.91, 1.65, 1.78, -0.18, 0.14, 0.14],  // D-pillar R
  ];
  for (const [px, py, pz, rx, pw, pd] of pillarDefs) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.78, pd), mats.rubberMat);
    p.position.set(px, py, pz); p.rotation.x = rx;
    bodyGroup.add(p);
  }

  // Real TRANSPARENT PBR front, rear, and side glass windshields (zero overlap with body!)
  const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.8), mats.glassMat);
  fGlass.position.set(0, 1.66, -0.98); fGlass.rotation.x = 0.34;
  const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.74), mats.glassMat);
  rGlass.position.set(0, 1.66, 1.82); rGlass.rotation.x = -0.18;
  const sGlassL = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 0.72), mats.glassMat);
  sGlassL.position.set(-0.96, 1.65, 0.42); sGlassL.rotation.y = Math.PI / 2;
  const sGlassR = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 0.72), mats.glassMat);
  sGlassR.position.set(0.96, 1.65, 0.42); sGlassR.rotation.y = Math.PI / 2;
  bodyGroup.add(fGlass, rGlass, sGlassL, sGlassR);
  addWipers(bodyGroup, 1.38, -1.12, 1.1, mats.rubberMat);

  // Roof rails + side mirrors + 7-slot Jeep front grille
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.38), mats.rubberMat);
    rail.position.set(s * 0.78, 2.12, 0.45);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), paintMat);
    mir.position.set(s * 1.1, 1.4, -0.78);
    bodyGroup.add(rail, mir);
  }
  const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.38, 0.08), mats.rubberMat);
  grilleBg.position.set(0, 0.96, -2.26);
  bodyGroup.add(grilleBg);
  for (let i = 0; i < 7; i++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.095), mats.chromeMat);
    sl.position.set((i - 3) * 0.17, 0.96, -2.26);
    bodyGroup.add(sl);
  }

  // Glowing round headlights & square taillights + front/rear UP 79 plates
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16), mats.headMat);
    hl.rotation.x = Math.PI / 2; hl.position.set(s * 0.72, 0.96, -2.27);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.08), mats.tailMat);
    tl.position.set(s * 0.74, 1.02, 2.24);
    bodyGroup.add(hl, tl);
  }
  const pTex = createPlateTexture(plate, false);
  const pMat = new THREE.MeshBasicMaterial({ map: pTex });
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), pMat);
  fp.position.set(0, 0.56, -2.29); fp.rotation.y = Math.PI;
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), pMat);
  rp.position.set(0, 0.62, 2.28);
  bodyGroup.add(fp, rp);

  // UP-112 Police Lightbar & red-blue stripe livery!
  let sirenLights = null;
  if (isPolice) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.2, l - 0.1), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
    stripe.position.set(0, 0.96, 0);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.6 });
    materialLib?.emissiveRegistry?.headlights?.push(redMat, blueMat);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.24), redMat);
    barL.position.set(-0.32, 2.18, 0.1);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.24), blueMat);
    barR.position.set(0.32, 2.18, 0.1);
    bodyGroup.add(stripe, barL, barR);
    sirenLights = { redMat, blueMat };
  }

  // 4 high-poly treaded alloy wheels
  const wheels = [], frontWheelPivots = [];
  for (const [wx, wz, front] of [[-1.04, -1.36, true], [1.04, -1.36, true], [-1.04, 1.32, false], [1.04, 1.32, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.42, wz);
    const wm = buildHighPolyWheel(0.42, 0.3, mats.tireMat, mats.rimMat, mats.rubberMat);
    pivot.add(wm); group.add(pivot); wheels.push(wm);
    if (front) frontWheelPivots.push(pivot);
  }

  return {
    group, bodyGroup, wheels, frontWheelPivots, sirenLights,
    halfWidth: 1.12, halfLength: 2.32,
    doors: [
      { lx: -1.35, lz: -0.25 },
      { lx: 1.35, lz: -0.25 },
    ],
  };
}

/**
 * 2) FULL-SIZE DRIVABLE BUS (UP Roadways Coach OR Yellow School Bus!)
 * Real window cutouts, dark rubber mullions, visible interior seat rows, steering wheel,
 * front/rear panoramic glass windshields, destination board, twin rear wheels & door coords!
 */
export function buildBusModel({ primaryColor = 0xfacc15, accentColor = 0x1e3a8a, labelText = 'औरैया • UP ROADWAYS', plate = 'UP 79 T 9012', mats }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const pMat = createVehicleClearcoatMaterial(primaryColor, { roughness: 0.24, metalness: 0.2, clearcoat: 0.95 });
  const aMat = createVehicleClearcoatMaterial(accentColor, { roughness: 0.28, metalness: 0.16, clearcoat: 0.8 });

  const bw = 2.42, bl = 8.8;
  // Lower body shell BELOW window beltline (y=0.58..1.72 — ZERO z-fighting with glass!)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.16, bl), pMat);
  lower.position.set(0, 1.16, 0); lower.castShadow = true; lower.receiveShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.38, bl + 0.04), aMat);
  stripe.position.set(0, 1.18, 0);
  bodyGroup.add(lower, stripe);

  // Visible bus interior floor + dashboard + steering wheel + 5 passenger seat rows!
  addInterior(bodyGroup, bw - 0.16, -3.95, 3.65, 5, 1.18, mats);

  // Roof cap above window openings (y=2.82..3.16) + 2 AC pods
  const roof = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.34, bl), pMat);
  roof.position.set(0, 2.98, 0); roof.castShadow = true;
  for (const az of [-1.6, 1.6]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 1.45), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    ac.position.set(0, 3.26, az); bodyGroup.add(ac);
  }
  bodyGroup.add(roof);

  // Dark rubber A/B/C mullions framing real side & front/rear window cutouts
  for (const s of [-1, 1]) {
    for (let mz = -4.32; mz <= 4.35; mz += 1.44) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.12, 0.14), mats.rubberMat);
      mul.position.set(s * (bw * 0.5 - 0.02), 2.28, mz);
      bodyGroup.add(mul);
    }
  }
  // Center front divider pillar
  const fMid = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.12, 0.1), mats.rubberMat);
  fMid.position.set(0, 2.28, -4.38);
  bodyGroup.add(fMid);

  // Real TRANSPARENT PBR front, rear & side glass windshields
  const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.12, 1.12), mats.glassMat);
  fGlass.position.set(0, 2.28, -4.41);
  const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.22, 0.96), mats.glassMat);
  rGlass.position.set(0, 2.28, 4.41);
  const sGlassL = new THREE.Mesh(new THREE.PlaneGeometry(bl - 0.24, 1.06), mats.glassMat);
  sGlassL.position.set(-bw * 0.5 - 0.01, 2.28, 0); sGlassL.rotation.y = Math.PI / 2;
  const sGlassR = new THREE.Mesh(new THREE.PlaneGeometry(bl - 0.24, 1.06), mats.glassMat);
  sGlassR.position.set(bw * 0.5 + 0.01, 2.28, 0); sGlassR.rotation.y = Math.PI / 2;
  bodyGroup.add(fGlass, rGlass, sGlassL, sGlassR);
  addWipers(bodyGroup, 1.88, -4.46, 1.4, mats.rubberMat);

  // Destination LED Board
  const destTex = createDestinationTexture(labelText, '#090d16', '#facc15');
  const dest = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.32),
    new THREE.MeshStandardMaterial({ map: destTex, emissive: 0xfacc15, emissiveMap: destTex, emissiveIntensity: 0.65 })
  );
  dest.position.set(0, 2.98, -4.42); dest.rotation.y = Math.PI;
  bodyGroup.add(dest);

  // Bumpers, headlights, taillights, mirrors & UP 79 plates
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.3, 0.28), mats.rubberMat);
  fBump.position.set(0, 0.64, -4.46);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.3, 0.28), mats.rubberMat);
  rBump.position.set(0, 0.64, 4.46);
  bodyGroup.add(fBump, rBump);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), mats.headMat);
    hl.rotation.x = Math.PI / 2; hl.position.set(s * 0.9, 0.94, -4.46);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), mats.tailMat);
    tl.position.set(s * 0.9, 0.98, 4.46);
    const mirArm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.05), mats.rubberMat);
    mirArm.position.set(s * 1.38, 2.22, -4.2);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.18), mats.rubberMat);
    mir.position.set(s * 1.54, 2.08, -4.2);
    bodyGroup.add(hl, tl, mirArm, mir);
  }
  const pTex = createPlateTexture(plate, true);
  const plateMat = new THREE.MeshBasicMaterial({ map: pTex });
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.22), plateMat);
  fp.position.set(0, 0.66, -4.62); fp.rotation.y = Math.PI;
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.22), plateMat);
  rp.position.set(0, 0.66, 4.62);
  bodyGroup.add(fp, rp);

  // 4 high-poly wheels (wide dual rear look!)
  const wheels = [], frontWheelPivots = [];
  for (const [wx, wz, front, w] of [
    [-1.18, -2.7, true, 0.3], [1.18, -2.7, true, 0.3],
    [-1.16, 2.3, false, 0.48], [1.16, 2.3, false, 0.48],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.46, wz);
    const wm = buildHighPolyWheel(0.46, w, mats.tireMat, mats.rimMat, mats.rubberMat);
    pivot.add(wm); group.add(pivot); wheels.push(wm);
    if (front) frontWheelPivots.push(pivot);
  }

  return {
    group, bodyGroup, wheels, frontWheelPivots,
    halfWidth: 1.28, halfLength: 4.55,
    // Explicit front-left & front-right door coordinates (player enters within 2.8m of DOOR, not bus center!)
    doors: [
      { lx: -1.55, lz: -3.2 },
      { lx: 1.55, lz: -3.2 },
    ],
  };
}

/**
 * 3) E-Rickshaw (Toto) with clear glass windshield, open side cabin, seats & handlebars
 */
export function buildRickshawModel({ plate = 'UP 79 ER 0786', mats }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const gMat = createVehicleClearcoatMaterial(0x16a34a, { roughness: 0.24, metalness: 0.2, clearcoat: 0.95 });
  const yMat = createVehicleClearcoatMaterial(0xfacc15, { roughness: 0.28, metalness: 0.14, clearcoat: 0.85 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.2, 2.38), gMat);
  deck.position.set(0, 0.44, 0.16); deck.castShadow = true;
  const frontCowl = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.72, 0.52), gMat);
  frontCowl.position.set(0, 0.84, -0.82); frontCowl.castShadow = true;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.68, 0.16), gMat);
  backWall.position.set(0, 0.84, 1.28);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 2.38), yMat);
  roof.position.set(0, 2.02, 0.22); roof.castShadow = true;
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.74), mats.glassMat);
  wind.position.set(0, 1.56, -0.86); wind.rotation.x = 0.16;
  const drvSeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.28, 6, 10), mats.seatMat);
  drvSeat.rotation.z = Math.PI / 2; drvSeat.position.set(0, 0.78, -0.2);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), mats.headMat);
  hl.rotation.x = Math.PI / 2; hl.position.set(0, 0.86, -1.1);
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.06), mats.tailMat);
  tlL.position.set(-0.48, 0.68, 1.38);
  const tlR = tlL.clone(); tlR.position.x = 0.48;
  bodyGroup.add(deck, frontCowl, backWall, roof, wind, drvSeat, hl, tlL, tlR);

  for (const [px, pz] of [[-0.58, -0.72], [0.58, -0.72], [-0.62, 1.22], [0.62, 1.22]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.22, 6), mats.rubberMat);
    p.position.set(px, 1.38, pz); bodyGroup.add(p);
  }
  const pTex = createPlateTexture(plate, true);
  const pMat = new THREE.MeshBasicMaterial({ map: pTex });
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), pMat);
  rp.position.set(0, 0.56, 1.38); bodyGroup.add(rp);

  const wheels = [], frontWheelPivots = [];
  const fPiv = new THREE.Group(); fPiv.position.set(0, 0.28, -0.96);
  const fw = buildHighPolyWheel(0.28, 0.18, mats.tireMat, mats.rimMat, mats.rubberMat);
  fPiv.add(fw); group.add(fPiv); wheels.push(fw); frontWheelPivots.push(fPiv);
  for (const wx of [-0.66, 0.66]) {
    const rw = buildHighPolyWheel(0.28, 0.18, mats.tireMat, mats.rimMat, mats.rubberMat);
    rw.position.set(wx, 0.28, 0.96); group.add(rw); wheels.push(rw);
  }

  return {
    group, bodyGroup, wheels, frontWheelPivots,
    halfWidth: 0.78, halfLength: 1.35,
    doors: [{ lx: -1.15, lz: 0.1 }, { lx: 1.15, lz: 0.1 }],
  };
}

/**
 * 4) AI Traffic Sedan / Hatchback (real glass cutouts, pillars, visible seats & dash!)
 */
export function buildTrafficCarModel({ color = 0xe11d48, mats }) {
  const g = new THREE.Group();
  const pMat = createVehicleClearcoatMaterial(color, { roughness: 0.22, metalness: 0.26, clearcoat: 1.0 });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 3.85), pMat);
  lower.position.set(0, 0.68, 0); lower.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.88), pMat);
  roof.position.set(0, 1.5, 0.16); roof.castShadow = true;
  addInterior(g, 1.56, -0.58, 0.85, 1, 0.56, mats);
  // Real glass windshields + side glass + pillars
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.58), mats.glassMat);
  fg.position.set(0, 1.24, -0.78); fg.rotation.x = 0.58;
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.56), mats.glassMat);
  rg.position.set(0, 1.24, 1.12); rg.rotation.x = -0.56;
  const sgL = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.48), mats.glassMat);
  sgL.position.set(-0.82, 1.22, 0.16); sgL.rotation.y = Math.PI / 2;
  const sgR = sgL.clone(); sgR.position.x = 0.82;
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), mats.headMat);
    hl.position.set(s * 0.62, 0.72, -1.94);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), mats.tailMat);
    tl.position.set(s * 0.62, 0.74, 1.94);
    g.add(hl, tl);
  }
  g.add(lower, roof, fg, rg, sgL, sgR);
  for (const [wx, wz] of [[-0.86, -1.18], [0.86, -1.18], [-0.86, 1.18], [0.86, 1.18]]) {
    const w = buildHighPolyWheel(0.34, 0.22, mats.tireMat, mats.rimMat, mats.rubberMat);
    w.position.set(wx, 0.34, wz); g.add(w);
  }
  return { group: g, halfWidth: 0.96, halfLength: 1.96 };
}
