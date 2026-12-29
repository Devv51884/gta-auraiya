import * as THREE from 'three';
import { LANDMARKS, GAMEPLAY_MARKERS } from '../data/auraiyaLocations.js';
import { createRoadSignTexture } from './roads.js';
import { buildRealDevkaliMandir } from '../graphics/procedural.js';
import { createDevkaliCourtyardPBR, createTireTreadPBR, createBrushedMetalPBR, createSpeedBreakerTexture } from '../graphics/materials.js';

/**
 * Helper to create an emissive bilingual signboard material registered for night bloom
 */
function makeSignMat(hi, en, bg, fg, sub, materialLib, emissiveCol = 0xffffff, baseInt = 0.14) {
  const tex = createRoadSignTexture(hi, en, bg, fg, sub);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: emissiveCol,
    emissiveMap: tex,
    emissiveIntensity: baseInt,
    roughness: 0.4,
    metalness: 0.08,
  });
  materialLib?.emissiveRegistry?.signboards?.push(mat);
  return mat;
}

/**
 * Build ALL 14 iconic Auraiya Landmarks & Interactive Zones synced 100% to auraiyaLocations.js:
 * Subhash Chowk, Sanjay Gate & Main Bazaar, Numaish Maidan (Ferris Wheel + 2 Stunt Ramps + Jhalar),
 * Khanpur Chauraha, Dayalpur Chauraha, JC Chauraha, Nehar Pul signage, IndianOil Petrol Pump
 * (Repair Bay + Explosive Dispensers), Suditi Global Academy, Jaypee International School,
 * Munsif Court (₹500 Bail Marker), Police Line (Watchtower + Parade Ground), Auraiya Bus Stand,
 * and Authentic Devkali Mandir & Yamuna Ghat.
 */
export function buildLandmarks(worldGroup, collision, culler, materialLib, maxAniso = 4) {
  const spotlightSpecs = [];
  const animated = [];
  const dispenserMeshes = [];
  const signTexCache = {};

  const sandstoneTex = materialLib?.templeStoneTex || null;
  const sandstoneMat = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xdecbb0, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.42 });
  const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.8 });

  // Reserve landmark footprints in spatial occupancy grid BEFORE mohallas/trees generate!
  for (const lm of LANDMARKS) {
    collision.grid.reserveRect(lm.x - lm.w * 0.5, lm.x + lm.w * 0.5, lm.z - lm.d * 0.5, lm.z + lm.d * 0.5, `lm:${lm.id}`);
  }

  // ── 1) SUBHASH CHOWK (Center 0, 0) ─────────────────────────────────────────
  const chowk = new THREE.Group();
  const baseOuter = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.6, 0.5, 32), sandstoneMat);
  baseOuter.position.y = 0.25; baseOuter.receiveShadow = true;
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 0.16, 28), new THREE.MeshStandardMaterial({ color: 0x2d8a3e, roughness: 0.92 }));
  grass.position.y = 0.52;
  const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 1.1, 8), sandstoneMat);
  ped1.position.y = 1.05; ped1.castShadow = true;
  const ped2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 3.2), new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.76 }));
  ped2.position.y = 2.95; ped2.castShadow = true;
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9c6e2f, metalness: 0.78, roughness: 0.34 });
  const statueTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.3, 8, 12), bronzeMat);
  statueTorso.position.y = 5.45; statueTorso.castShadow = true;
  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), bronzeMat);
  statueHead.position.y = 6.55;
  const statueArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.25, 8), bronzeMat);
  statueArm.position.set(0.55, 6.2, -0.3); statueArm.rotation.set(-0.6, 0, -0.65);

  // Iron railing posts around roundabout
  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 6), ironMat, 32);
  const dmy = new THREE.Object3D();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    dmy.position.set(Math.cos(a) * 9.8, 1.02, Math.sin(a) * 9.8);
    dmy.updateMatrix();
    postInst.setMatrixAt(i, dmy.matrix);
  }
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.06, 6, 40), ironMat);
  railRing.rotation.x = Math.PI / 2; railRing.position.y = 1.52;

  // Tricolor flagpole
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 13.5, 8), ironMat);
  flagPole.position.set(0, 7.2, 1.6);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
  const fC = document.createElement('canvas'); fC.width = 128; fC.height = 84;
  const fctx = fC.getContext('2d');
  fctx.fillStyle = '#ff7a18'; fctx.fillRect(0, 0, 128, 28);
  fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 28, 128, 28);
  fctx.fillStyle = '#138808'; fctx.fillRect(0, 56, 128, 28);
  fctx.strokeStyle = '#000080'; fctx.lineWidth = 3; fctx.beginPath(); fctx.arc(64, 42, 10, 0, Math.PI * 2); fctx.stroke();
  flagMat.map = new THREE.CanvasTexture(fC); flagMat.map.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), flagMat);
  flag.position.set(1.75, 12.6, 1.6);
  animated.push((dt, t) => { flag.rotation.y = Math.sin(t * 2.4) * 0.18; });

  // 4-way directional boards
  const dirMat = makeSignMat('सुभाष चौक • औरैया', 'Jalaun ↓ | ↑ Phaphund | → Kanpur', '#14532d', '#fde047', 'SUBHASH CHOWK • UP 79', materialLib);
  const dirBoard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.35, 0.2), dirMat);
  dirBoard.position.set(0, 3.1, 1.75);
  chowk.add(baseOuter, grass, ped1, ped2, statueTorso, statueHead, statueArm, postInst, railRing, flagPole, flag, dirBoard);
  worldGroup.add(chowk);
  collision.addCircle(0, 0, 10.6, 8, 'Subhash Chowk');

  // ── 2) SANJAY GATE & MAIN BAZAAR (East-Central x=76, z=0) ──────────────────
  const sgGroup = new THREE.Group();
  sgGroup.position.set(76, 0, 0);
  sgGroup.rotation.y = Math.PI / 2;
  const gateStone = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xe6be8a, roughness: 0.72 });
  const gateTrim = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.58 });
  for (const sx of [-9.2, 9.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 10.6, 3.4), gateStone);
    pillar.position.set(sx, 5.3, 0); pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), gateTrim);
    cap.position.set(sx, 11.1, 0);
    const kal = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 8), goldMat);
    kal.position.set(sx, 12.9, 0);
    sgGroup.add(pillar, cap, kal);
    // Exact world-space pillars (rotated 90° => along Z!)
    collision.addCenterBox(76, -sx, 3.6, 3.2, 11, 'Sanjay Gate Pillar');
  }
  const archSpan = new THREE.Mesh(new THREE.BoxGeometry(21.4, 3.0, 3.1), gateStone);
  archSpan.position.set(0, 9.4, 0); archSpan.castShadow = true;
  const sgBannerMat = makeSignMat('संजय गेट • मुख्य बाजार', 'SANJAY GATE', '#7c2d12', '#fde047', 'MAIN MARKET ROAD • UP 79', materialLib, 0xffd580, 0.25);
  const sgF = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 2.5), sgBannerMat); sgF.position.set(0, 9.4, 1.6);
  const sgB = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 2.5), sgBannerMat); sgB.position.set(0, 9.4, -1.6); sgB.rotation.y = Math.PI;
  sgGroup.add(archSpan, sgF, sgB);
  worldGroup.add(sgGroup);
  spotlightSpecs.push({ x: 76, y: 10.2, z: -4, scale: 1.2 }, { x: 76, y: 10.2, z: 4, scale: 1.2 });

  // Iconic Main Bazaar illuminated shops ("Ramakant Sweets" & "Auraiya Chai & Samosa")
  const cs = GAMEPLAY_MARKERS.chaiStall;
  const bazaarShops = [
    { x: 46, z: -15.5, w: 12, d: 8, h: 7.5, hi: 'औरैया चाय & समोसा', en: 'Auraiya Chai & Samosa', bg: '#7c2d12', fg: '#fef08a' },
    { x: 32, z: -15.5, w: 12, d: 8, h: 8.2, hi: 'रामाकांत स्वीट हाउस', en: 'Ramakant Sweets', bg: '#9a3412', fg: '#fde047' },
    { x: 46, z: 15.5, w: 12, d: 8, h: 7.8, hi: 'बालाजी इलेक्ट्रॉनिक्स', en: 'Balaji Electronics', bg: '#312e81', fg: '#38bdf8' },
    { x: 32, z: 15.5, w: 12, d: 8, h: 8.0, hi: 'पद्मालय बेकरी पॉइंट', en: 'Padmalay Bakery', bg: '#7f1d1d', fg: '#fef3c7' },
  ];
  const openShopMat = new THREE.MeshStandardMaterial({ color: 0xffe4a1, emissive: 0xffb74d, emissiveIntensity: 0.72, roughness: 0.5 });
  materialLib?.emissiveRegistry?.shops?.push(openShopMat);
  for (const s of bazaarShops) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), creamWallMat);
    body.position.y = s.h * 0.5; body.castShadow = true; body.receiveShadow = true;
    const faceZ = s.z < 0 ? s.d * 0.5 + 0.08 : -(s.d * 0.5 + 0.08);
    const interior = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 2.2, 3.0), openShopMat);
    interior.position.set(0, 1.85, faceZ);
    if (s.z > 0) interior.rotation.y = Math.PI;
    const sMat = makeSignMat(s.hi, s.en, s.bg, s.fg, 'MAIN MARKET • UP 79', materialLib, 0xffffff, 0.2);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 1.2, 1.9), sMat);
    sign.position.set(0, 4.45, faceZ);
    if (s.z > 0) sign.rotation.y = Math.PI;
    g.add(body, interior, sign);
    worldGroup.add(g);
    collision.addCenterBox(s.x, s.z, s.w, s.d, s.h, s.en);
  }

  // ── 3) NUMAISH MAIDAN (South-East x=335, z=300) — Ferris Wheel + Stunt Ramps + Jhalar! ─
  const mela = new THREE.Group();
  const mx = 335, mz = 300;
  mela.position.set(mx, 0, mz);
  const melaGround = new THREE.Mesh(new THREE.PlaneGeometry(118, 98), new THREE.MeshStandardMaterial({ color: 0x9c8262, roughness: 0.94 }));
  melaGround.rotation.x = -Math.PI / 2; melaGround.position.y = 0.04; melaGround.receiveShadow = true;
  mela.add(melaGround);

  // Compound perimeter walls with open entrance on West side
  const mWallMat = new THREE.MeshStandardMaterial({ color: 0xe6d4bc, roughness: 0.85 });
  const addMelaWall = (lx, lz, w, d) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.8, d), mWallMat);
    wall.position.set(lx, 1.4, lz); wall.castShadow = true; mela.add(wall);
    collision.addCenterBox(mx + lx, mz + lz, w, d, 3.0, 'Numaish Wall');
  };
  addMelaWall(0, -49, 118, 1.6);
  addMelaWall(0, 49, 118, 1.6);
  addMelaWall(59, 0, 1.6, 98);
  addMelaWall(-59, -30, 1.6, 38);
  addMelaWall(-59, 30, 1.6, 38);

  // Grand "नुमाइश मैदान • औरैया" entrance arch on West side
  const mArchL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 9.2, 2.2), new THREE.MeshStandardMaterial({ color: 0xbe185d }));
  mArchL.position.set(-59, 4.6, -10.5);
  const mArchR = mArchL.clone(); mArchR.position.set(-59, 4.6, 10.5);
  const mTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 23.2), new THREE.MeshStandardMaterial({ color: 0xdb2777 }));
  mTop.position.set(-59, 9.4, 0);
  const mSignMat = makeSignMat('नुमाइश मैदान • औरैया', 'NUMAISH MAIDAN', '#831843', '#fde047', 'बड़ा झूला • मेला • स्टंट रैंप', materialLib, 0xff9ec4, 0.35);
  const mSign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.3), mSignMat);
  mSign.position.set(-60.3, 9.4, 0); mSign.rotation.y = -Math.PI / 2;
  mela.add(mArchL, mArchR, mTop, mSign);

  // Smoothly rotating Ferris Wheel (Bada Jhoola) with glowing night rim lights!
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(16, 17.5, -18);
  const rimCol = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xec4899, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.28 });
  const bulbCol = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.85 });
  materialLib?.emissiveRegistry?.lamps?.push(bulbCol, rimCol);
  for (const wz of [-1.8, 1.8]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.34, 10, 36), rimCol);
    ring.position.z = wz; wheelPivot.add(ring);
  }
  const gondolas = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 27, 6), whiteWallMat);
    spoke.rotation.z = a; wheelPivot.add(spoke);
    const gondola = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.8, 3.0),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x0ea5e9 : 0xfacc15, roughness: 0.4 })
    );
    gondola.position.set(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0);
    wheelPivot.add(gondola);
    gondolas.push(gondola);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), bulbCol);
    bulb.position.set(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 2.2);
    wheelPivot.add(bulb);
  }
  // A-frame support legs
  for (const s of [-1, 1]) {
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 22, 8), ironMat);
    legA.position.set(-5.8, 9.2, s * 2.9); legA.rotation.z = -0.32;
    const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 22, 8), ironMat);
    legB.position.set(5.8, 9.2, s * 2.9); legB.rotation.z = 0.32;
    mela.add(legA, legB);
  }
  mela.add(wheelPivot);
  collision.addCenterBox(mx + 16, mz - 18, 12, 8, 4, 'Ferris Wheel Base');
  animated.push((dt) => {
    wheelPivot.rotation.z += dt * 0.32;
    gondolas.forEach((gd) => { gd.rotation.z = -wheelPivot.rotation.z; });
  });

  // Colorful festive Jhalar light strings (1 InstancedMesh!)
  const jhalarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd580, emissiveIntensity: 0.9 });
  materialLib?.emissiveRegistry?.lamps?.push(jhalarMat);
  const jhalarInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 6, 5), jhalarMat, 48);
  const jCols = [0xfef08a, 0xf472b6, 0x38bdf8, 0x4ade80, 0xfb923c];
  for (let i = 0; i < 48; i++) {
    const row = Math.floor(i / 12);
    const col = i % 12;
    dmy.position.set(-42 + col * 7.2, 6.2 - Math.sin((col / 11) * Math.PI) * 1.4, -32 + row * 22);
    dmy.scale.setScalar(1); dmy.updateMatrix();
    jhalarInst.setMatrixAt(i, dmy.matrix);
    jhalarInst.setColorAt(i, new THREE.Color(jCols[i % jCols.length]));
  }
  jhalarInst.instanceColor.needsUpdate = true;
  mela.add(jhalarInst);

  // Central stage canopy & chaat/tikki stalls
  const stage = new THREE.Mesh(new THREE.BoxGeometry(18, 1.3, 12), new THREE.MeshStandardMaterial({ color: 0x7c2d12 }));
  stage.position.set(-22, 0.65, -24);
  const stageRoof = new THREE.Mesh(new THREE.BoxGeometry(19, 0.4, 13), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  stageRoof.position.set(-22, 6.2, -24);
  mela.add(stage, stageRoof);
  collision.addCenterBox(mx - 22, mz - 24, 18, 12, 6, 'Mela Stage');

  for (let i = 0; i < 4; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.2, 4.2), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf97316 : 0x0ea5e9 }));
    st.position.set(-34 + i * 16, 1.6, 32);
    mela.add(st);
    collision.addCenterBox(mx - 34 + i * 16, mz + 32, 6.2, 4.2, 3.4, 'Chaat Stall');
  }

  // 2 Drivable Vehicle Stunt Ramps synced to GAMEPLAY_MARKERS.stuntRamps!
  const rampMat = new THREE.MeshStandardMaterial({ map: createSpeedBreakerTexture(maxAniso), roughness: 0.72 });
  for (const r of GAMEPLAY_MARKERS.stuntRamps) {
    const rShape = new THREE.Shape([
      new THREE.Vector2(-r.l * 0.5, 0),
      new THREE.Vector2(r.l * 0.5, 0),
      new THREE.Vector2(-r.l * 0.5, r.h),
    ]);
    const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: r.w, bevelEnabled: false });
    rGeo.rotateY(Math.PI / 2);
    rGeo.translate(-r.w * 0.5, 0, 0);
    const ramp = new THREE.Mesh(rGeo, rampMat);
    ramp.position.set(r.x, 0, r.z);
    ramp.rotation.y = r.rotY;
    ramp.castShadow = true; ramp.receiveShadow = true;
    worldGroup.add(ramp);
  }
  worldGroup.add(mela);
  culler?.register(mela, mx, mz, 72);

  // ── 4) KHANPUR CHAURAHA (x=235, z=-245) ────────────────────────────────────
  const khGroup = new THREE.Group();
  khGroup.position.set(235, 0, -245);
  const khBooth = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.6, 5.5), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
  khBooth.position.set(0, 1.8, 0);
  const khBand = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.7, 5.7), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
  khBand.position.set(0, 2.5, 0);
  const khSign = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.1), makeSignMat('खानपुर चौराहा • पुलिस बूथ', 'KHANPUR CHAURAHA', '#14532d', '#fde047', 'NH-19 HIGHWAY CONNECTOR', materialLib));
  khSign.position.set(0, 5.6, 2.9);
  khGroup.add(khBooth, khBand, khSign);
  worldGroup.add(khGroup);
  collision.addCenterBox(235, -245, 5.6, 5.6, 4.0, 'Khanpur Police Booth');

  // ── 5) DAYALPUR CHAURAHA (x=-220, z=-65) ───────────────────────────────────
  const dpGroup = new THREE.Group();
  dpGroup.position.set(-220, 0, -65);
  const dpPillar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 4.2, 12), sandstoneMat);
  dpPillar.position.y = 2.1;
  const dpSign = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 2.0), makeSignMat('दयालपुर चौराहा', 'DAYALPUR CHAURAHA', '#0f172a', '#38bdf8', 'WEST CROSSROADS • UP 79', materialLib));
  dpSign.position.set(0, 5.4, 0);
  dpGroup.add(dpPillar, dpSign);
  worldGroup.add(dpGroup);
  collision.addCircle(-220, -65, 3.2, 5, 'Dayalpur Pillar');

  // ── 6) JC CHAURAHA (South Hub x=0, z=215) ──────────────────────────────────
  const jcGroup = new THREE.Group();
  jcGroup.position.set(0, 0, 215);
  const jcRotary = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.55, 28), sandstoneMat);
  jcRotary.position.y = 0.28; jcRotary.receiveShadow = true;
  const jcMast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 20, 10), ironMat);
  jcMast.position.y = 10;
  const jcRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.24, 8, 16), goldMat);
  jcRing.rotation.x = Math.PI / 2; jcRing.position.y = 19.6;
  const jcFloodMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8dc, emissiveIntensity: 1.4 });
  materialLib?.emissiveRegistry?.lamps?.push(jcFloodMat);
  const jcFlood = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), jcFloodMat);
  jcFlood.position.y = 19.8;
  const jcSign = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.2), makeSignMat('जे.सी. चौराहा • औरैया', 'JC CHAURAHA', '#14532d', '#fde047', 'INDIAN OIL • POLICE LINE • JALAUN RD', materialLib));
  jcSign.position.set(0, 4.4, 6.2);
  jcGroup.add(jcRotary, jcMast, jcRing, jcFlood, jcSign);
  worldGroup.add(jcGroup);
  collision.addCircle(0, 215, 9.4, 18, 'JC Chauraha');
  spotlightSpecs.push({ x: 0, y: 19.5, z: 215, scale: 2.2 });

  // ── 7) INDIAN OIL PETROL PUMP (x=78, z=184) — Repair Bay + Explosive Dispensers! ──
  const ioGroup = new THREE.Group();
  ioGroup.position.set(78, 0, 184);
  const ioCanopy = new THREE.Mesh(new THREE.BoxGeometry(28, 1.2, 16), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
  ioCanopy.position.set(0, 6.6, 0); ioCanopy.castShadow = true;
  const ioStripe = new THREE.Mesh(new THREE.BoxGeometry(28.3, 0.6, 16.3), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 }));
  ioStripe.position.set(0, 6.2, 0);
  const ioSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.1), makeSignMat('इंडियन ऑयल • पेट्रोल पंप', 'IndianOil', '#1e3a8a', '#f97316', '24x7 SERVICE • FREE REPAIR BAY', materialLib, 0xffaa66, 0.35));
  ioSign.position.set(0, 7.6, 8.2);
  const ioTotem = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.5, 0.8), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
  ioTotem.position.set(-15, 5.75, 10);
  ioGroup.add(ioCanopy, ioStripe, ioSign, ioTotem);
  for (const px of [-11, 11]) {
    for (const pz of [-5.5, 5.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 6.4, 8), whiteWallMat);
      p.position.set(px, 3.2, pz); ioGroup.add(p);
      collision.addCenterBox(78 + px, 184 + pz, 0.9, 0.9, 6.5, 'Pump Pillar');
    }
  }
  // 4 Explosive Fuel Dispenser Islands synced to GAMEPLAY_MARKERS.dispenserCoords!
  GAMEPLAY_MARKERS.dispenserCoords.forEach((dc, idx) => {
    const disp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 1.1), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }));
    disp.position.set(dc.x - 78, 1.15, dc.z - 184);
    disp.castShadow = true;
    ioGroup.add(disp);
    dispenserMeshes.push({ mesh: disp, x: dc.x, z: dc.z, exploded: false });
    collision.addCenterBox(dc.x, dc.z, 1.6, 1.3, 2.4, `IndianOil Dispenser ${idx + 1}`, 'dispenser', { idx, x: dc.x, z: dc.z });
  });
  // Glowing GREEN Repair & Heal Bay right in front of the pump!
  const rb = GAMEPLAY_MARKERS.repairBay;
  const bayMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.55, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  materialLib?.emissiveRegistry?.shops?.push(bayMat);
  const repairPad = new THREE.Mesh(new THREE.RingGeometry(rb.radius - 0.8, rb.radius, 32), bayMat);
  repairPad.rotation.x = -Math.PI / 2;
  repairPad.position.set(rb.x, 0.06, rb.z);
  worldGroup.add(repairPad, ioGroup);
  culler?.register(ioGroup, 78, 184, 34);

  // ── 8 & 9) SUDITI GLOBAL ACADEMY & JAYPEE INTERNATIONAL SCHOOL ─────────────
  function buildSchoolCampus(id, sx, sz, hi, en, color) {
    const g = new THREE.Group();
    g.position.set(sx, 0, sz);
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(66, 54), new THREE.MeshStandardMaterial({ color: 0x2f8f46, roughness: 0.92 }));
    turf.rotation.x = -Math.PI / 2; turf.position.y = 0.04;
    const main = new THREE.Mesh(new THREE.BoxGeometry(38, 11.5, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.72 }));
    main.position.set(0, 5.75, -12); main.castShadow = true; main.receiveShadow = true;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(14, 9.5, 18), whiteWallMat);
    wing.position.set(-18, 4.75, 4); wing.castShadow = true;
    const sArch = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 2.0), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
    sArch.position.set(0, 6.8, 24);
    const sBoard = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.9), makeSignMat(hi, en, '#1e3a8a', '#fde047', 'ENGLISH MEDIUM CAMPUS • AURAIYA', materialLib));
    sBoard.position.set(0, 6.8, 25.1);
    const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 10, 6), ironMat);
    fPole.position.set(8, 5, 12);
    g.add(turf, main, wing, sArch, sBoard, fPole);
    worldGroup.add(g);
    collision.addCenterBox(sx, sz - 12, 38, 16, 12, en);
    collision.addCenterBox(sx - 18, sz + 4, 14, 18, 10, `${en} Wing`);
    culler?.register(g, sx, sz, 50);
  }
  buildSchoolCampus('suditi_global', -292, -242, 'सुदिति ग्लोबल एकेडमी', 'SUDITI GLOBAL ACADEMY', 0xfff1dc);
  buildSchoolCampus('jaypee_school', -332, -386, 'जेपी इंटरनेशनल स्कूल', 'JAYPEE INTERNATIONAL', 0xe0f2fe);

  // ── 10) MUNSIF COURT / KACHAHARI (-96, 88) — Yellow ₹500 Bail Marker! ───────
  const mcGroup = new THREE.Group();
  mcGroup.position.set(-96, 0, 88);
  const mcBody = new THREE.Mesh(new THREE.BoxGeometry(34, 9.8, 18), creamWallMat);
  mcBody.position.set(0, 4.9, -10); mcBody.castShadow = true;
  for (let px = -14; px <= 14; px += 4.6) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 9.4, 10), whiteWallMat);
    col.position.set(px, 4.7, -0.5); mcGroup.add(col);
  }
  const mcSign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.3), makeSignMat('मुंसिफ कोर्ट • कचहरी', 'MUNSIF COURT AURAIYA', '#0f172a', '#fde047', 'STAND IN YELLOW BAY • ₹500 BAIL', materialLib));
  mcSign.position.set(0, 8.6, -0.1);
  // Advocate tin-shed chambers
  const shed = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x64748b }));
  shed.position.set(-12, 3.6, 12);
  mcGroup.add(mcBody, mcSign, shed);
  worldGroup.add(mcGroup);
  collision.addCenterBox(-96, 78, 34, 18, 10, 'Munsif Court');

  const bm = GAMEPLAY_MARKERS.bailMarker;
  const bailMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.65, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  materialLib?.emissiveRegistry?.shops?.push(bailMat);
  const bailRing = new THREE.Mesh(new THREE.RingGeometry(bm.radius - 0.8, bm.radius, 32), bailMat);
  bailRing.rotation.x = -Math.PI / 2;
  bailRing.position.set(bm.x, 0.06, bm.z);
  worldGroup.add(bailRing);
  culler?.register(mcGroup, -96, 88, 42);

  // ── 11) POLICE LINE (x=168, z=142) — Restricted Compound (3-Star Wanted!) ───
  const plGroup = new THREE.Group();
  plGroup.position.set(168, 0, 142);
  const barracks = new THREE.Mesh(new THREE.BoxGeometry(40, 8.5, 16), new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.78 }));
  barracks.position.set(0, 4.25, -18); barracks.castShadow = true;
  const watchTower = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.5, 14, 8), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
  watchTower.position.set(24, 7, 18); watchTower.castShadow = true;
  const plSign = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.2), makeSignMat('पुलिस लाइन • औरैया', 'POLICE LINE • RESTRICTED', '#1e3a8a', '#ef4444', 'ENTRY = 3 WANTED STARS', materialLib, 0xff6666, 0.25));
  plSign.position.set(0, 7.6, 26);
  const pWall = new THREE.Mesh(new THREE.BoxGeometry(66, 3.2, 1.4), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  pWall.position.set(0, 1.6, -29);
  plGroup.add(barracks, watchTower, plSign, pWall);
  worldGroup.add(plGroup);
  collision.addCenterBox(168, 124, 40, 16, 9, 'Police Barracks');
  collision.addCenterBox(192, 160, 5, 5, 14, 'Watchtower');
  collision.addCenterBox(168, 113, 66, 1.6, 3.5, 'Police Wall');
  culler?.register(plGroup, 168, 142, 52);

  // ── 12) AURAIYA BUS STAND (x=-172, z=145) ──────────────────────────────────
  const bsGroup = new THREE.Group();
  bsGroup.position.set(-172, 0, 145);
  const bsRoof = new THREE.Mesh(new THREE.BoxGeometry(44, 0.6, 22), new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.45 }));
  bsRoof.position.set(0, 6.2, -6); bsRoof.castShadow = true;
  const bsOffice = new THREE.Mesh(new THREE.BoxGeometry(16, 4.8, 10), whiteWallMat);
  bsOffice.position.set(-12, 2.4, -12); bsOffice.castShadow = true;
  const bsSign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.4), makeSignMat('औरैया बस अड्डा • रोडवेज', 'AURAIYA BUS STAND', '#1e3a8a', '#facc15', 'UP ROADWAYS • DRIVABLE BUSES', materialLib));
  bsSign.position.set(0, 7.6, 5.2);
  bsGroup.add(bsRoof, bsOffice, bsSign);
  for (const px of [-20, -6, 8, 20]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    p.position.set(px, 3.1, 3.5); bsGroup.add(p);
    collision.addCenterBox(-172 + px, 148.5, 0.9, 0.9, 6.4, 'Depot Pillar');
  }
  worldGroup.add(bsGroup);
  collision.addCenterBox(-184, 133, 16, 10, 5, 'Ticket Counter');
  culler?.register(bsGroup, -172, 145, 44);

  // ── 13) REAL DEVKALI MANDIR & YAMUNA GHAT (x=-235, z=334) ──────────────────
  const tirePBR = createTireTreadPBR(maxAniso, 256);
  const alloyPBR = createBrushedMetalPBR('#cbd5e1', maxAniso, 128);
  const courtyardPBR = createDevkaliCourtyardPBR(maxAniso, 256);
  const devkali = buildRealDevkaliMandir({
    x: -235,
    z: 334,
    rotY: 0, // facing South/North toward open road? Let's face +Z (or East +X toward Devkali Mandir Marg!)
    courtyardPBR,
    stoneTex: sandstoneTex,
    materialLib,
    signTex: createRoadSignTexture('देवकली महादेव मंदिर', 'DEVKALI MANDIR', '#991b1b', '#fde047', 'यमुना तट • जय भोलेनाथ'),
    tireMat: new THREE.MeshStandardMaterial({ map: tirePBR.map, normalMap: tirePBR.normalMap, roughnessMap: tirePBR.roughnessMap, roughness: 1.0 }),
    rimMat: new THREE.MeshStandardMaterial({ map: alloyPBR.map, normalMap: alloyPBR.normalMap, roughnessMap: alloyPBR.roughnessMap, metalness: 0.85 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 }),
  });
  devkali.group.rotation.y = Math.PI / 2; // faces East onto Devkali Mandir Marg & open courtyard!
  worldGroup.add(devkali.group);
  collision.addCenterBox(-235, 334, devkali.halfD * 1.4, devkali.halfW * 1.5, 14, 'Devkali Mandir');
  spotlightSpecs.push({ x: -230, y: 8.5, z: 334, scale: 1.4 });
  culler?.register(devkali.group, -235, 334, 48);

  // Stone Yamuna River Ghat steps leading down to reflective Yamuna River (z=398..414)
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(64, 0.35, 3.2), sandstoneMat);
    step.position.set(-235, 1.4 - s * 0.28, 394 + s * 3.0);
    step.receiveShadow = true;
    worldGroup.add(step);
  }

  // Return dynamic systems & hooks
  return {
    spotlightSpecs,
    dispenserMeshes,
    mandirs: [GAMEPLAY_MARKERS.devkaliDarshan],
    update(dt, elapsed) {
      for (const fn of animated) fn(dt, elapsed);
    },
  };
}
