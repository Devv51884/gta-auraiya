import * as THREE from 'three';
import {
  createVehicleClearcoatMaterial,
  createVehicleGlassMaterial,
  createTireTreadPBR,
  createBrushedMetalPBR,
} from '../graphics/materials.js';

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
  c.width = 384;
  c.height = 60;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 60);
  ctx.fillStyle = fg;
  ctx.font = 'bold 26px "Noto Sans Devanagari", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createHeadlampLensTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#fef9c3');
  g.addColorStop(0.7, '#94a3b8');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSharedVehicleMaterials(materialLib = null) {
  const maxAniso = materialLib?.maxAniso || 4;
  const tirePBR = createTireTreadPBR(maxAniso, 256);
  const alloyPBR = createBrushedMetalPBR('#d1d5db', maxAniso, 128);
  const hlTex = createHeadlampLensTexture();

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
    metalness: 0.9,
    roughness: 0.36,
    envMapIntensity: 1.6,
  });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.55, roughness: 0.35 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.38 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.78, metalness: 0.14 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.88 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.82 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.95, roughness: 0.14, envMapIntensity: 1.7 });
  const headMat = new THREE.MeshStandardMaterial({
    map: hlTex, color: 0xfffbeb, emissive: 0xfef08a, emissiveMap: hlTex, emissiveIntensity: 0.85, roughness: 0.12,
  });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.5, roughness: 0.18 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.45, roughness: 0.25 });

  if (materialLib?.emissiveRegistry) {
    materialLib.emissiveRegistry.headlights.push(headMat);
    materialLib.emissiveRegistry.taillights.push(tailMat);
  }
  return { glassMat, tireMat, rimMat, caliperMat, rotorMat, rubberMat, interiorMat, seatMat, chromeMat, headMat, tailMat, amberMat };
}

/**
 * Sculpted LatheGeometry wheel: chamfered rubber tire + tread PBR + 5-spoke metallic alloy rim + brake rotor + red caliper!
 */
export function buildSculptedWheel(radius, width, mats) {
  const g = new THREE.Group();
  const hw = width * 0.5;
  const innerR = radius * 0.6;
  const profile = [
    new THREE.Vector2(innerR, -hw * 0.86),
    new THREE.Vector2(radius * 0.8, -hw),
    new THREE.Vector2(radius * 0.94, -hw * 0.96),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(radius * 0.94, hw * 0.96),
    new THREE.Vector2(radius * 0.8, hw),
    new THREE.Vector2(innerR, hw * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.tireMat);
  tire.castShadow = true;
  g.add(tire);

  // Outer machined alloy barrel lip
  const lipGeo = new THREE.TorusGeometry(innerR * 0.98, radius * 0.045, 8, 22);
  lipGeo.rotateY(Math.PI / 2);
  for (const s of [-1, 1]) {
    const lip = new THREE.Mesh(lipGeo, mats.rimMat);
    lip.position.x = s * hw * 0.66;
    g.add(lip);
  }

  // Brake rotor disc + visible red brake caliper inside rim
  const rotorGeo = new THREE.CylinderGeometry(innerR * 0.7, innerR * 0.7, width * 0.36, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(rotorGeo, mats.rotorMat));
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, radius * 0.28, radius * 0.16), mats.caliperMat);
  caliper.position.set(0, innerR * 0.46, innerR * 0.32);
  g.add(caliper);

  // 5-spoke split alloy rim + center hubcap
  const spokeGeo = new THREE.BoxGeometry(0.05, innerR * 0.72, radius * 0.13);
  const capGeo = new THREE.CylinderGeometry(innerR * 0.24, innerR * 0.27, width * 0.76, 12);
  capGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(capGeo, mats.chromeMat));

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const spoke = new THREE.Mesh(spokeGeo, mats.rimMat);
      spoke.position.set(s * hw * 0.68, Math.cos(ang) * innerR * 0.48, Math.sin(ang) * innerR * 0.48);
      spoke.rotation.x = ang;
      g.add(spoke);
    }
  }
  return g;
}

function addWipers(parent, y, z, span, rx, mat) {
  for (const wx of [-span * 0.42, span * 0.42]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.025), mat);
    blade.position.set(wx, y, z);
    blade.rotation.set(rx, 0, -0.22);
    parent.add(blade);
  }
}

function addInterior(parent, width, zFront, zBack, seatRows, floorY, mats) {
  const dash = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.36, 0.46), mats.interiorMat);
  dash.position.set(0, floorY + 0.56, zFront);
  parent.add(dash);
  // Right-hand drive Indian steering wheel (+X side)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), mats.rubberMat);
  col.rotation.x = -0.95; col.position.set(width * 0.25, floorY + 0.74, zFront + 0.16);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 6, 14), mats.rubberMat);
  wheel.position.set(width * 0.25, floorY + 0.85, zFront + 0.28); wheel.rotation.x = 0.52;
  parent.add(col, wheel);

  for (let i = 0; i < seatRows; i++) {
    const t = seatRows === 1 ? 0.5 : i / (seatRows - 1);
    const sz = zFront + 0.76 + t * (zBack - zFront - 1.0);
    for (const sx of [-width * 0.26, width * 0.26]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(width * 0.35, 0.13, 0.42), mats.seatMat);
      cushion.position.set(sx, floorY + 0.25, sz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(width * 0.33, 0.52, 0.11), mats.seatMat);
      back.position.set(sx, floorY + 0.52, sz + 0.18);
      parent.add(cushion, back);
    }
  }
}

/**
 * 1) SCULPTED WHITE SUV (Scorpio / Bolero style) & UP-112 POLICE SUV
 * Built with beveled ExtrudeGeometry curved lower body + hollow greenhouse with real transparent glass!
 */
export function buildSUVModel({ color = 0xf8fafc, isPolice = false, plate = 'UP 79 AQ 4201', mats, materialLib }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const paintMat = createVehicleClearcoatMaterial(color, { roughness: 0.18, metalness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.06 });

  // Sculpted lower body profile extruded along X (stops BELOW glass beltline y=1.32 -> hollow greenhouse!)
  const lowProfile = new THREE.Shape();
  lowProfile.moveTo(-2.14, 0.52);
  lowProfile.quadraticCurveTo(-2.22, 0.9, -2.14, 1.32); // sculpted tailgate lower curve
  lowProfile.lineTo(0.86, 1.34);                         // beltline window sill
  lowProfile.quadraticCurveTo(1.52, 1.32, 2.08, 1.2);    // sloped muscular Scorpio bonnet
  lowProfile.quadraticCurveTo(2.28, 1.06, 2.26, 0.72);   // rounded front nose
  lowProfile.lineTo(2.14, 0.52);
  lowProfile.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowProfile, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.06,
    bevelSegments: 5,
    curveSegments: 16,
  });
  lowerGeo.center();
  lowerGeo.rotateY(Math.PI / 2); // +X profile -> -Z local front!
  const lowerShell = new THREE.Mesh(lowerGeo, paintMat);
  lowerShell.position.set(0, 0.93, -0.02);
  lowerShell.castShadow = true;
  lowerShell.receiveShadow = true;
  bodyGroup.add(lowerShell);

  // Sculpted beveled roof cap (hollow cabin gap between y=1.34..1.98!)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.82, 0);
  roofShape.quadraticCurveTo(-1.6, 0.16, -1.2, 0.18);
  roofShape.lineTo(0.55, 0.18);
  roofShape.quadraticCurveTo(0.82, 0.15, 0.92, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.66, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.04, bevelSegments: 4,
  });
  roofGeo.center();
  roofGeo.rotateY(Math.PI / 2);
  const roofCap = new THREE.Mesh(roofGeo, paintMat);
  roofCap.position.set(0, 2.02, 0.42);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Visible interior cabin (dashboard, RHD steering wheel, 2 seat rows!)
  addInterior(bodyGroup, 1.84, -0.78, 1.42, 2, 0.85, mats);

  // Dark rubber A/B/C/D pillars + side skirt cladding + sculpted wheel-arch fender flares
  const pillarDefs = [
    [-0.89, 1.67, -0.84, 0.38, 0.1, 0.11],
    [0.89, 1.67, -0.84, 0.38, 0.1, 0.11],
    [-0.93, 1.67, 0.15, 0, 0.09, 0.12],
    [0.93, 1.67, 0.15, 0, 0.09, 0.12],
    [-0.93, 1.67, 1.08, 0, 0.09, 0.13],
    [0.93, 1.67, 1.08, 0, 0.09, 0.13],
    [-0.89, 1.67, 1.8, -0.18, 0.12, 0.14],
    [0.89, 1.67, 1.8, -0.18, 0.12, 0.14],
  ];
  for (const [px, py, pz, rx, pw, pd] of pillarDefs) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.76, pd), mats.rubberMat);
    p.position.set(px, py, pz); p.rotation.x = rx; bodyGroup.add(p);
  }
  const archGeo = new THREE.TorusGeometry(0.49, 0.095, 10, 18, Math.PI * 1.12);
  archGeo.rotateY(Math.PI / 2);
  const wellGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.36, 16);
  wellGeo.rotateZ(Math.PI / 2);
  for (const [ax, az] of [[-0.99, -1.36], [0.99, -1.36], [-0.99, 1.32], [0.99, 1.32]]) {
    const arch = new THREE.Mesh(archGeo, mats.rubberMat);
    arch.position.set(ax, 0.44, az); arch.rotation.x = -0.05;
    const well = new THREE.Mesh(wellGeo, mats.rubberMat);
    well.position.set(ax * 0.85, 0.44, az);
    bodyGroup.add(arch, well);
  }

  // Real transparent reflective front, rear, and side glass windshields
  const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.82), mats.glassMat);
  fGlass.position.set(0, 1.67, -0.9); fGlass.rotation.x = 0.38;
  const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.74), mats.glassMat);
  rGlass.position.set(0, 1.67, 1.84); rGlass.rotation.x = -0.18;
  const sGlassL = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 0.7), mats.glassMat);
  sGlassL.position.set(-0.94, 1.66, 0.46); sGlassL.rotation.y = Math.PI / 2;
  const sGlassR = sGlassL.clone(); sGlassR.position.x = 0.94;
  bodyGroup.add(fGlass, rGlass, sGlassL, sGlassR);
  addWipers(bodyGroup, 1.39, -1.04, 1.1, 0.38, mats.rubberMat);

  // Curved chrome roof rails, door handles, side mirrors & recessed bumpers with fog lamps
  for (const s of [-1, 1]) {
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.76, 2.06, -0.58),
      new THREE.Vector3(s * 0.76, 2.22, -0.3),
      new THREE.Vector3(s * 0.76, 2.23, 1.25),
      new THREE.Vector3(s * 0.76, 2.06, 1.56),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 14, 0.04, 8, false), mats.chromeMat));
    const mir = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), paintMat);
    mir.scale.set(1.2, 0.72, 0.85); mir.position.set(s * 1.12, 1.44, -0.72);
    bodyGroup.add(mir);
    for (const hz of [-0.08, 0.84]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.2), mats.chromeMat);
      h.position.set(s * 1.02, 1.22, hz); bodyGroup.add(h);
    }
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), mats.headMat);
    fog.rotation.x = Math.PI / 2; fog.position.set(s * 0.68, 0.56, -2.3);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.1, 16), mats.headMat);
    hl.rotation.x = Math.PI / 2; hl.position.set(s * 0.72, 0.99, -2.28);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.1), mats.tailMat);
    tl.position.set(s * 0.76, 1.06, 2.22);
    const amb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.09), mats.amberMat);
    amb.position.set(s * 1.01, 0.95, -1.96);
    bodyGroup.add(fog, hl, tl, amb);
  }

  // Front chrome-slat Scorpio grille + recessed front/rear bumper + rear tailgate spare wheel cover
  const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.38, 0.12), mats.rubberMat);
  grilleBg.position.set(0, 0.99, -2.24);
  bodyGroup.add(grilleBg);
  for (let i = 0; i < 7; i++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.08), mats.chromeMat);
    sl.position.set((i - 3) * 0.175, 0.99, -2.29);
    bodyGroup.add(sl);
  }
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.32, 0.28), mats.rubberMat);
  fBump.position.set(0, 0.56, -2.22);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.32, 0.28), mats.rubberMat);
  rBump.position.set(0, 0.56, 2.18);
  // Sculpted spare wheel mounted on rear tailgate (Scorpio/Bolero style!)
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 20), mats.rubberMat);
  spare.rotation.x = Math.PI / 2; spare.position.set(0, 1.08, 2.3); spare.castShadow = true;
  const spareCover = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.28, 16), paintMat);
  spareCover.rotation.x = Math.PI / 2; spareCover.position.set(0, 1.08, 2.32);
  bodyGroup.add(fBump, rBump, spare, spareCover);

  // UP 79 Plates
  const pTex = createPlateTexture(plate, false);
  const pMat = new THREE.MeshBasicMaterial({ map: pTex });
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), pMat);
  fp.position.set(0, 0.56, -2.37); fp.rotation.y = Math.PI;
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), pMat);
  rp.position.set(0, 0.56, 2.34);
  bodyGroup.add(fp, rp);

  // UP-112 Police Lightbar + livery
  let sirenLights = null;
  if (isPolice) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.18, 4.18), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3 }));
    stripe.position.set(0, 0.96, 0);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.8 });
    materialLib?.emissiveRegistry?.headlights?.push(redMat, blueMat);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.24), redMat);
    barL.position.set(-0.32, 2.18, 0.1);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.24), blueMat);
    barR.position.set(0.32, 2.18, 0.1);
    bodyGroup.add(stripe, barL, barR);
    sirenLights = { redMat, blueMat };
  }

  const wheels = [], frontWheelPivots = [];
  for (const [wx, wz, front] of [[-1.02, -1.36, true], [1.02, -1.36, true], [-1.02, 1.32, false], [1.02, 1.32, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.42, wz);
    const wm = buildSculptedWheel(0.42, 0.3, mats);
    pivot.add(wm); group.add(pivot); wheels.push(wm);
    if (front) frontWheelPivots.push(pivot);
  }

  return {
    group, bodyGroup, wheels, frontWheelPivots, sirenLights,
    halfWidth: 1.12, halfLength: 2.34,
    doors: [{ lx: -1.35, lz: -0.2 }, { lx: 1.35, lz: -0.2 }],
  };
}

/**
 * 2) SCULPTED UP ROADWAYS BUS & YELLOW SCHOOL BUS
 * Rounded nose profile, panoramic windshield, twin wipers, glowing Hindi destination board,
 * luggage hatches, roof carrier, long-bracket mirrors, dual rear wheels & visible driver interior!
 */
export function buildBusModel({ primaryColor = 0xfacc15, accentColor = 0x1e3a8a, labelText = 'औरैया - कानपुर - इटावा', plate = 'UP 79 T 4412', mats }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const pMat = createVehicleClearcoatMaterial(primaryColor, { roughness: 0.22, metalness: 0.22, clearcoat: 0.96 });
  const aMat = createVehicleClearcoatMaterial(accentColor, { roughness: 0.28, metalness: 0.18, clearcoat: 0.8 });

  // Rounded extruded lower coach skirt & side beltline (stops cleanly at y=1.74 -> real window cutout!)
  const lowShape = new THREE.Shape();
  lowShape.moveTo(-4.35, 0.56);
  lowShape.lineTo(-4.35, 1.74);
  lowShape.lineTo(4.05, 1.74);
  lowShape.quadraticCurveTo(4.38, 1.7, 4.42, 1.25);
  lowShape.quadraticCurveTo(4.42, 0.64, 4.18, 0.56);
  lowShape.closePath();

  const lowGeo = new THREE.ExtrudeGeometry(lowShape, {
    depth: 2.22, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.05, bevelSegments: 4, curveSegments: 14,
  });
  lowGeo.center(); lowGeo.rotateY(Math.PI / 2);
  const lowBody = new THREE.Mesh(lowGeo, pMat);
  lowBody.position.set(0, 1.15, 0); lowBody.castShadow = true; lowBody.receiveShadow = true;
  bodyGroup.add(lowBody);

  // Accent livery stripe + side luggage hatch seams
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.36, 8.58), aMat);
  stripe.position.set(0, 1.22, 0.05);
  bodyGroup.add(stripe);
  for (const s of [-1, 1]) {
    for (const hz of [-1.2, 0.4, 2.0]) {
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 1.25), mats.rubberMat);
      hatch.position.set(s * 1.22, 0.86, hz); bodyGroup.add(hatch);
    }
  }

  // Sculpted curved roof crown + luggage rack + AC pods
  const rShape = new THREE.Shape();
  rShape.moveTo(-4.3, 0);
  rShape.quadraticCurveTo(-4.15, 0.34, -3.7, 0.38);
  rShape.lineTo(3.65, 0.38);
  rShape.quadraticCurveTo(4.18, 0.32, 4.32, 0);
  rShape.closePath();
  const rGeo = new THREE.ExtrudeGeometry(rShape, {
    depth: 2.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.04, bevelSegments: 4,
  });
  rGeo.center(); rGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(rGeo, pMat);
  roof.position.set(0, 3.04, 0); roof.castShadow = true;
  bodyGroup.add(roof);

  // Roof luggage carrier rails + AC units
  for (const s of [-0.92, 0.92]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5.2, 6), mats.chromeMat);
    rail.rotation.x = Math.PI / 2; rail.position.set(s, 3.32, 0.6); bodyGroup.add(rail);
  }
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 1.6), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 }));
  ac.position.set(0, 3.34, -1.6); bodyGroup.add(ac);

  // Visible bus interior (dashboard, steering wheel, 5 passenger seat rows)
  addInterior(bodyGroup, 2.22, -3.95, 3.65, 5, 1.2, mats);

  // Sliding window frame mullions + front folding passenger door
  for (const s of [-1, 1]) {
    for (let mz = -4.25; mz <= 4.3; mz += 1.42) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.16, 0.14), mats.rubberMat);
      m.position.set(s * 1.19, 2.3, mz); bodyGroup.add(m);
    }
  }
  // Front-left folding passenger door frame
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 1.05), mats.rubberMat);
  door.position.set(-1.22, 1.72, -3.2); bodyGroup.add(door);

  // Real transparent reflective front/rear/side glass windshields
  const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.14), mats.glassMat);
  fGlass.position.set(0, 2.32, -4.42); fGlass.rotation.x = 0.08;
  const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.96), mats.glassMat);
  rGlass.position.set(0, 2.32, 4.39);
  const sGlassL = new THREE.Mesh(new THREE.PlaneGeometry(8.35, 1.08), mats.glassMat);
  sGlassL.position.set(-1.21, 2.3, 0); sGlassL.rotation.y = Math.PI / 2;
  const sGlassR = sGlassL.clone(); sGlassR.position.x = 1.21;
  bodyGroup.add(fGlass, rGlass, sGlassL, sGlassR);
  addWipers(bodyGroup, 1.88, -4.48, 1.45, 0.08, mats.rubberMat);

  // Glowing top destination board ("औरैया - कानपुर - इटावा")
  const destTex = createDestinationTexture(labelText, '#090d16', '#facc15');
  const dest = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.34),
    new THREE.MeshStandardMaterial({ map: destTex, emissive: 0xfacc15, emissiveMap: destTex, emissiveIntensity: 0.72 })
  );
  dest.position.set(0, 3.06, -4.41); dest.rotation.y = Math.PI;
  bodyGroup.add(dest);

  // Long-bracket side mirrors, bumpers, headlights, taillights & plates
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 14), mats.headMat);
    hl.rotation.x = Math.PI / 2; hl.position.set(s * 0.9, 0.96, -4.44);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.08), mats.tailMat);
    tl.position.set(s * 0.9, 1.0, 4.44);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.05), mats.rubberMat);
    arm.position.set(s * 1.42, 2.32, -4.25);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.2), mats.rubberMat);
    mir.position.set(s * 1.62, 2.16, -4.25);
    bodyGroup.add(hl, tl, arm, mir);
  }
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.32, 0.28), mats.rubberMat);
  fBump.position.set(0, 0.66, -4.46);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.32, 0.28), mats.rubberMat);
  rBump.position.set(0, 0.66, 4.46);
  bodyGroup.add(fBump, rBump);

  const pTex = createPlateTexture(plate, true);
  const plateMat = new THREE.MeshBasicMaterial({ map: pTex });
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.22), plateMat);
  fp.position.set(0, 0.66, -4.62); fp.rotation.y = Math.PI;
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.22), plateMat);
  rp.position.set(0, 0.66, 4.62);
  bodyGroup.add(fp, rp);

  const wheels = [], frontWheelPivots = [];
  for (const [wx, wz, front, w] of [
    [-1.18, -2.7, true, 0.3], [1.18, -2.7, true, 0.3],
    [-1.16, 2.3, false, 0.48], [1.16, 2.3, false, 0.48],
  ]) {
    const pivot = new THREE.Group(); pivot.position.set(wx, 0.46, wz);
    const wm = buildSculptedWheel(0.46, w, mats);
    pivot.add(wm); group.add(pivot); wheels.push(wm);
    if (front) frontWheelPivots.push(pivot);
  }

  return {
    group, bodyGroup, wheels, frontWheelPivots,
    halfWidth: 1.28, halfLength: 4.55,
    doors: [{ lx: -1.55, lz: -3.2 }, { lx: 1.55, lz: -3.2 }],
  };
}

/**
 * 3) SCULPTED INDIAN AUTO-RICKSHAW (Yellow-Green) & E-RICKSHAW (Blue-Green)
 * Curved tapered front cowl, single round chrome headlight, front mudguard, handlebar,
 * curved sloped canvas/metal canopy on slender bars, side step, rear bench seat!
 */
export function buildRickshawModel({ isAuto = false, plate = 'UP 79 ER 0786', mats }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const lowerColor = isAuto ? 0x15803d : 0x0284c7; // Auto = green, E-Rickshaw = blue-green
  const topColor = isAuto ? 0xfacc15 : 0x10b981;
  const bodyMat = createVehicleClearcoatMaterial(lowerColor, { roughness: 0.24, metalness: 0.22, clearcoat: 0.95 });
  const canopyMat = createVehicleClearcoatMaterial(topColor, { roughness: isAuto ? 0.65 : 0.3, metalness: 0.08, clearcoat: isAuto ? 0.25 : 0.85 });

  // Curved tapered ExtrudeGeometry side profile (rear backrest -> open step -> curved front nose!)
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-1.3, 0.38);
  cowlShape.quadraticCurveTo(-1.36, 0.88, -1.24, 1.2);
  cowlShape.lineTo(-1.05, 1.2);
  cowlShape.lineTo(-1.04, 0.54);
  cowlShape.lineTo(0.45, 0.54);
  cowlShape.lineTo(0.58, 1.18);
  cowlShape.quadraticCurveTo(1.06, 1.12, 1.18, 0.68);
  cowlShape.quadraticCurveTo(1.18, 0.42, 0.94, 0.38);
  cowlShape.closePath();

  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 1.18, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 4, curveSegments: 14,
  });
  cowlGeo.center(); cowlGeo.rotateY(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, bodyMat);
  cowl.position.set(0, 0.72, 0.08); cowl.castShadow = true; cowl.receiveShadow = true;
  bodyGroup.add(cowl);

  // Curved sloped canvas/metal canopy shell + slender support tubes
  const canShape = new THREE.Shape();
  canShape.moveTo(-1.26, 0);
  canShape.quadraticCurveTo(-1.22, 0.22, -0.95, 0.24);
  canShape.lineTo(0.86, 0.22);
  canShape.quadraticCurveTo(1.12, 0.16, 1.14, 0);
  canShape.closePath();
  const canGeo = new THREE.ExtrudeGeometry(canShape, { depth: 1.28, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 3 });
  canGeo.center(); canGeo.rotateY(Math.PI / 2);
  const canopy = new THREE.Mesh(canGeo, canopyMat);
  canopy.position.set(0, 2.02, 0.14); canopy.castShadow = true;
  bodyGroup.add(canopy);

  for (const sx of [-0.58, 0.58]) {
    const hoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.95, -0.78),
      new THREE.Vector3(sx, 1.94, -0.68),
      new THREE.Vector3(sx, 1.98, 0.25),
      new THREE.Vector3(sx, 1.94, 1.18),
      new THREE.Vector3(sx, 0.96, 1.22),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hoop, 18, 0.032, 8, false), mats.chromeMat));
  }

  // Handlebar inside cabin, clear glass windshield, passenger bench seat & driver seat
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.54, 8), mats.rubberMat);
  stem.position.set(0, 1.12, -0.58); stem.rotation.x = 0.25;
  const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 8), mats.chromeMat);
  hBar.rotation.z = Math.PI / 2; hBar.position.set(0, 1.36, -0.48);
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.74), mats.glassMat);
  wind.position.set(0, 1.56, -0.82); wind.rotation.x = 0.18;
  const drvSeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 6, 10), mats.seatMat);
  drvSeat.rotation.z = Math.PI / 2; drvSeat.position.set(0, 0.78, -0.22);
  const rearBench = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.88, 6, 10), mats.seatMat);
  rearBench.rotation.z = Math.PI / 2; rearBench.position.set(0, 0.86, 0.85);
  bodyGroup.add(stem, hBar, wind, drvSeat, rearBench);

  // Single round chrome headlight + taillights + side step
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16), mats.chromeMat);
  bezel.rotation.x = Math.PI / 2; bezel.position.set(0, 0.86, -1.1);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.11, 16), mats.headMat);
  hl.rotation.x = Math.PI / 2; hl.position.set(0, 0.86, -1.12);
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.06), mats.tailMat);
  tlL.position.set(-0.48, 0.68, 1.36);
  const tlR = tlL.clone(); tlR.position.x = 0.48;
  bodyGroup.add(bezel, hl, tlL, tlR);

  const pTex = createPlateTexture(plate, true);
  const pMat = new THREE.MeshBasicMaterial({ map: pTex });
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), pMat);
  rp.position.set(0, 0.56, 1.36); bodyGroup.add(rp);

  const wheels = [], frontWheelPivots = [];
  const fPiv = new THREE.Group(); fPiv.position.set(0, 0.28, -0.96);
  const fw = buildSculptedWheel(0.28, 0.18, mats);
  const mud = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.065, 8, 14, Math.PI * 0.72), bodyMat);
  mud.rotation.y = Math.PI / 2; mud.rotation.z = 0.45;
  fPiv.add(fw, mud); group.add(fPiv); wheels.push(fw); frontWheelPivots.push(fPiv);
  for (const wx of [-0.66, 0.66]) {
    const rw = buildSculptedWheel(0.28, 0.18, mats);
    rw.position.set(wx, 0.28, 0.94); group.add(rw); wheels.push(rw);
  }

  return {
    group, bodyGroup, wheels, frontWheelPivots,
    halfWidth: 0.78, halfLength: 1.35,
    doors: [{ lx: -1.15, lz: 0.1 }, { lx: 1.15, lz: 0.1 }],
  };
}

/**
 * 4) SCULPTED AI TRAFFIC SEDAN / HATCHBACK (beveled curved ExtrudeGeometry + glass cabin!)
 */
export function buildTrafficCarModel({ color = 0xe11d48, mats }) {
  const g = new THREE.Group();
  const pMat = createVehicleClearcoatMaterial(color, { roughness: 0.2, metalness: 0.28, clearcoat: 1.0 });

  const lowShape = new THREE.Shape();
  lowShape.moveTo(-1.82, 0.44);
  lowShape.quadraticCurveTo(-1.92, 0.78, -1.78, 1.02);
  lowShape.lineTo(1.12, 1.04);
  lowShape.quadraticCurveTo(1.66, 0.98, 1.88, 0.78);
  lowShape.lineTo(1.88, 0.44);
  lowShape.closePath();

  const geo = new THREE.ExtrudeGeometry(lowShape, { depth: 1.54, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.05, bevelSegments: 4 });
  geo.center(); geo.rotateY(Math.PI / 2);
  const lowBody = new THREE.Mesh(geo, pMat);
  lowBody.position.set(0, 0.74, 0); lowBody.castShadow = true;
  g.add(lowBody);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 1.76), pMat);
  roof.position.set(0, 1.52, 0.14); roof.castShadow = true;
  g.add(roof);

  addInterior(g, 1.5, -0.56, 0.85, 1, 0.56, mats);

  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.58), mats.glassMat);
  fg.position.set(0, 1.28, -0.78); fg.rotation.x = 0.56;
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.56), mats.glassMat);
  rg.position.set(0, 1.28, 1.06); rg.rotation.x = -0.52;
  const sgL = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.46), mats.glassMat);
  sgL.position.set(-0.8, 1.26, 0.14); sgL.rotation.y = Math.PI / 2;
  const sgR = sgL.clone(); sgR.position.x = 0.8;
  g.add(fg, rg, sgL, sgR);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.headMat);
    hl.scale.set(1.4, 0.72, 0.5); hl.position.set(s * 0.62, 0.76, -1.94);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.08), mats.tailMat);
    tl.position.set(s * 0.62, 0.78, 1.9);
    g.add(hl, tl);
  }
  for (const [wx, wz] of [[-0.84, -1.16], [0.84, -1.16], [-0.84, 1.16], [0.84, 1.16]]) {
    const w = buildSculptedWheel(0.34, 0.22, mats);
    w.position.set(wx, 0.34, wz); g.add(w);
  }
  return { group: g, halfWidth: 0.96, halfLength: 1.96 };
}
