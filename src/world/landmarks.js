import * as THREE from 'three';
import { LANDMARKS, GAMEPLAY_MARKERS } from '../data/auraiyaLocations.js';
import { createRoadSignTexture } from './roads.js';
import { buildRealDevkaliMandir } from '../graphics/procedural.js';
import {
  createDevkaliCourtyardPBR,
  createTireTreadPBR,
  createBrushedMetalPBR,
  createSpeedBreakerTexture,
} from '../graphics/materials.js';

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
 * Build ALL 15 iconic Auraiya Landmarks & Interactive Zones synced 100% to auraiyaLocations.js:
 * - Ground-level: Subhash Chowk (0,0), JC Chauraha (0,195) — STRICTLY NO flyovers!
 * - Under-flyover chaurahas: Jalaun (-230,-240), Khanpur (20,-240), Dayalpur (260,-240)
 * - Sanjay Gate (96,0) & lively Main Bazaar shops ("Auraiya Chai & Samosa", "Ramakant Sweets")
 * - Numaish Maidan (348,305) with rotating Bada Jhoola, jhalar bulbs, stage, chaat stalls, 2 stunt ramps
 * - IndianOil Petrol Pump (82,158) with green repair bay & 4 explosive dispensers
 * - Suditi Global Academy (-140,-424) & Jaypee International School (-315,-424)
 * - Munsif Court (-96,88) with yellow ₹500 bail marker
 * - Police Line (168,118) restricted compound (3 Wanted Stars)
 * - Auraiya Bus Stand (-172,122) UP Roadways depot
 * - Real Devkali Mandir & Yamuna Ghat (-230,345)
 */
export function buildLandmarks(worldGroup, collision, culler, materialLib, maxAniso = 4) {
  const spotlightSpecs = [];
  const animated = [];
  const dispenserMeshes = [];

  const sandstoneTex = materialLib?.templeStoneTex || null;
  const sandstoneMat = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xdecbb0, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.42 });
  const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.8 });

  // Reserve landmark footprints BEFORE mohallas/trees spawn (skip flyover underpasses so roads stay open)
  for (const lm of LANDMARKS) {
    collision.grid.reserveRect(lm.x - lm.w * 0.5, lm.x + lm.w * 0.5, lm.z - lm.d * 0.5, lm.z + lm.d * 0.5, `lm:${lm.id}`);
  }

  // ── 1) SUBHASH CHOWK (0, 0) — GROUND-LEVEL, NO OVERBRIDGE ──────────────────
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

  const dmy = new THREE.Object3D();
  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 6), ironMat, 32);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    dmy.position.set(Math.cos(a) * 9.8, 1.02, Math.sin(a) * 9.8);
    dmy.rotation.set(0, 0, 0); dmy.scale.setScalar(1); dmy.updateMatrix();
    postInst.setMatrixAt(i, dmy.matrix);
  }
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.06, 6, 40), ironMat);
  railRing.rotation.x = Math.PI / 2; railRing.position.y = 1.52;

  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 13.5, 8), ironMat);
  flagPole.position.set(0, 7.2, 1.6);
  const fC = document.createElement('canvas'); fC.width = 128; fC.height = 84;
  const fctx = fC.getContext('2d');
  fctx.fillStyle = '#ff7a18'; fctx.fillRect(0, 0, 128, 28);
  fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 28, 128, 28);
  fctx.fillStyle = '#138808'; fctx.fillRect(0, 56, 128, 28);
  fctx.strokeStyle = '#000080'; fctx.lineWidth = 3; fctx.beginPath(); fctx.arc(64, 42, 10, 0, Math.PI * 2); fctx.stroke();
  const flagMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(fC), roughness: 0.7, side: THREE.DoubleSide });
  flagMat.map.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), flagMat);
  flag.position.set(1.75, 12.6, 1.6);
  animated.push((dt, t) => { flag.rotation.y = Math.sin(t * 2.4) * 0.18; });

  const dirMat = makeSignMat('सुभाष चौक • औरैया', 'JC Chowk ↓ | ↑ Khanpur | → Sanjay Gate', '#14532d', '#fde047', 'SUBHASH CHOWK • UP 79', materialLib);
  const dirBoard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.35, 0.2), dirMat);
  dirBoard.position.set(0, 3.1, 1.75);
  chowk.add(baseOuter, grass, ped1, ped2, statueTorso, statueHead, statueArm, postInst, railRing, flagPole, flag, dirBoard);
  worldGroup.add(chowk);
  collision.addCircle(0, 0, 10.6, 8, 'Subhash Chowk');

  // ── 2) SANJAY GATE & MAIN BAZAAR (x = 96, z = 0) ───────────────────────────
  const sgGroup = new THREE.Group();
  sgGroup.position.set(96, 0, 0);
  sgGroup.rotation.y = Math.PI / 2;
  const gateStone = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xe6be8a, roughness: 0.72 });
  const gateTrim = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.58 });
  for (const sx of [-9.4, 9.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 10.6, 3.4), gateStone);
    pillar.position.set(sx, 5.3, 0); pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), gateTrim);
    cap.position.set(sx, 11.1, 0);
    const kal = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 8), goldMat);
    kal.position.set(sx, 12.9, 0);
    sgGroup.add(pillar, cap, kal);
    collision.addCenterBox(96, -sx, 3.6, 3.2, 11, 'Sanjay Gate Pillar');
  }
  const archSpan = new THREE.Mesh(new THREE.BoxGeometry(21.8, 3.0, 3.1), gateStone);
  archSpan.position.set(0, 9.4, 0); archSpan.castShadow = true;
  const sgBannerMat = makeSignMat('संजय गेट • मुख्य बाजार', 'SANJAY GATE', '#7c2d12', '#fde047', 'MAIN MARKET ROAD • UP 79', materialLib, 0xffd580, 0.25);
  const sgF = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 2.5), sgBannerMat); sgF.position.set(0, 9.4, 1.6);
  const sgB = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 2.5), sgBannerMat); sgB.position.set(0, 9.4, -1.6); sgB.rotation.y = Math.PI;
  sgGroup.add(archSpan, sgF, sgB);
  worldGroup.add(sgGroup);
  spotlightSpecs.push({ x: 96, y: 10.2, z: -4, scale: 1.2 }, { x: 96, y: 10.2, z: 4, scale: 1.2 });

  // Main Bazaar shops flanking z = 0 between Subhash Chowk & Sanjay Gate (chaiStall at x=46, z=-13.5)
  const bazaarShops = [
    { x: 46, z: -15.5, w: 12, d: 8, h: 7.5, hi: 'औरैया चाय & समोसा', en: 'Auraiya Chai & Samosa', bg: '#7c2d12', fg: '#fef08a' },
    { x: 64, z: -15.5, w: 12, d: 8, h: 8.2, hi: 'रामाकांत स्वीट हाउस', en: 'Ramakant Sweets', bg: '#9a3412', fg: '#fde047' },
    { x: 46, z: 15.5, w: 12, d: 8, h: 7.8, hi: 'बालाजी इलेक्ट्रॉनिक्स', en: 'Balaji Electronics', bg: '#312e81', fg: '#38bdf8' },
    { x: 64, z: 15.5, w: 12, d: 8, h: 8.0, hi: 'पद्मालय बेकरी पॉइंट', en: 'Padmalay Bakery', bg: '#7f1d1d', fg: '#fef3c7' },
    { x: 80, z: -15.5, w: 11, d: 8, h: 7.4, hi: 'श्री राम वस्त्रालय', en: 'Shri Ram Garments', bg: '#1e3a8a', fg: '#fde047' },
    { x: 80, z: 15.5, w: 11, d: 8, h: 7.6, hi: 'आशीर्वाद मेडिकल', en: 'Ashirwad Medical', bg: '#065f46', fg: '#ffffff' },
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
    // Striped canvas awning over shop shutter
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(s.w - 0.8, 0.16, 1.8),
      new THREE.MeshStandardMaterial({ color: s.x % 2 === 0 ? 0xdc2626 : 0x0284c7, roughness: 0.75 })
    );
    awning.position.set(0, 3.45, s.z < 0 ? s.d * 0.5 + 0.85 : -(s.d * 0.5 + 0.85));
    awning.rotation.x = s.z < 0 ? 0.26 : -0.26;
    g.add(body, interior, sign, awning);
    worldGroup.add(g);
    collision.addCenterBox(s.x, s.z, s.w, s.d, s.h, s.en);
  }

  // ── 3) NUMAISH MAIDAN (x = 348, z = 305) — Ferris Wheel + Stunt Ramps + Jhalar! ─
  const mela = new THREE.Group();
  const mx = 348, mz = 305;
  mela.position.set(mx, 0, mz);
  const melaGround = new THREE.Mesh(new THREE.PlaneGeometry(118, 98), new THREE.MeshStandardMaterial({ color: 0x9c8262, roughness: 0.94 }));
  melaGround.rotation.x = -Math.PI / 2; melaGround.position.y = 0.04; melaGround.receiveShadow = true;
  mela.add(melaGround);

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

  const mArchL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 9.2, 2.2), new THREE.MeshStandardMaterial({ color: 0xbe185d }));
  mArchL.position.set(-59, 4.6, -10.5);
  const mArchR = mArchL.clone(); mArchR.position.set(-59, 4.6, 10.5);
  const mTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 23.2), new THREE.MeshStandardMaterial({ color: 0xdb2777 }));
  mTop.position.set(-59, 9.4, 0);
  const mSignMat = makeSignMat('नुमाइश मैदान • औरैया', 'NUMAISH MAIDAN', '#831843', '#fde047', 'बड़ा झूला • मेला • स्टंट रैंप', materialLib, 0xff9ec4, 0.35);
  const mSign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.3), mSignMat);
  mSign.position.set(-60.3, 9.4, 0); mSign.rotation.y = -Math.PI / 2;
  mela.add(mArchL, mArchR, mTop, mSign);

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
  culler?.register(mela, mx, mz, 76);

  // ── 4, 5, 6) UNDER-FLYOVER CHAURAHAS (Jalaun, Khanpur, Dayalpur) ───────────
  // Placed neatly alongside the ground-level N-S junction corners so traffic flows unobstructed!
  function buildUnderFlyoverCorner(cx, cz, hi, en, sub, boothColor = 0x1e3a8a) {
    const g = new THREE.Group();
    const bx = cx + 18, bz = cz + 17;
    g.position.set(bx, 0, bz);
    const booth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 4.4), new THREE.MeshStandardMaterial({ color: boothColor, roughness: 0.7 }));
    booth.position.y = 1.6; booth.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 4.6), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    band.position.y = 2.3;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 5.2), whiteWallMat);
    roof.position.y = 3.3;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.85), makeSignMat(hi, en, '#14532d', '#fde047', sub, materialLib));
    sign.position.set(0, 4.6, 2.35);
    g.add(booth, band, roof, sign);
    worldGroup.add(g);
    collision.addCenterBox(bx, bz, 4.6, 4.6, 3.5, `${en} Booth`);
  }
  buildUnderFlyoverCorner(-230, -240, 'जालौन चौराहा', 'JALAUN CHAURAHA', 'UNDER NH-19 OVERBRIDGE • DEVKALI ↓');
  buildUnderFlyoverCorner(20, -240, 'खानपुर चौराहा • बूथ', 'KHANPUR CHAURAHA', 'UNDER NH-19 OVERBRIDGE • PHAPHUND ↑');
  buildUnderFlyoverCorner(260, -240, 'दयालपुर चौराहा', 'DAYALPUR CHAURAHA', 'UNDER NH-19 OVERBRIDGE • NUMAISH ↓', 0x0f172a);

  // ── 7) JC CHAURAHA (0, 195) — GROUND-LEVEL, NO OVERBRIDGE ──────────────────
  const jcGroup = new THREE.Group();
  jcGroup.position.set(0, 0, 195);
  const jcRotary = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.2, 0.55, 28), sandstoneMat);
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
  collision.addCircle(0, 195, 9.0, 18, 'JC Chauraha');
  spotlightSpecs.push({ x: 0, y: 19.5, z: 195, scale: 2.2 });

  // ── 8) INDIAN OIL PETROL PUMP (82, 158) ────────────────────────────────────
  const ioGroup = new THREE.Group();
  ioGroup.position.set(82, 0, 158);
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
      collision.addCenterBox(82 + px, 158 + pz, 0.9, 0.9, 6.5, 'Pump Pillar');
    }
  }
  GAMEPLAY_MARKERS.dispenserCoords.forEach((dc, idx) => {
    const disp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 1.1), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }));
    disp.position.set(dc.x - 82, 1.15, dc.z - 158);
    disp.castShadow = true;
    ioGroup.add(disp);
    dispenserMeshes.push({ mesh: disp, x: dc.x, z: dc.z, exploded: false });
    collision.addCenterBox(dc.x, dc.z, 1.6, 1.3, 2.4, `IndianOil Dispenser ${idx + 1}`, 'dispenser', { idx, x: dc.x, z: dc.z });
  });
  const rb = GAMEPLAY_MARKERS.repairBay;
  const bayMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.55, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  materialLib?.emissiveRegistry?.shops?.push(bayMat);
  const repairPad = new THREE.Mesh(new THREE.RingGeometry(rb.radius - 0.8, rb.radius, 32), bayMat);
  repairPad.rotation.x = -Math.PI / 2;
  repairPad.position.set(rb.x, 0.06, rb.z);
  worldGroup.add(repairPad, ioGroup);
  culler?.register(ioGroup, 82, 158, 36);

  // ── 9 & 10) SUDITI GLOBAL ACADEMY (-140,-424) & JAYPEE INTERNATIONAL (-315,-424) ─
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
    culler?.register(g, sx, sz, 54);
  }
  buildSchoolCampus('suditi_global', -140, -424, 'सुदिति ग्लोबल एकेडमी', 'SUDITI GLOBAL ACADEMY', 0xfff1dc);
  buildSchoolCampus('jaypee_school', -315, -424, 'जेपी इंटरनेशनल स्कूल', 'JAYPEE INTERNATIONAL', 0xe0f2fe);

  // ── 11) MUNSIF COURT / KACHAHARI (-96, 88) — Yellow ₹500 Bail Marker ────────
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
  culler?.register(mcGroup, -96, 88, 44);

  // ── 12) POLICE LINE (168, 118) — Restricted Compound (3-Star Wanted!) ───────
  const plGroup = new THREE.Group();
  plGroup.position.set(168, 0, 118);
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
  collision.addCenterBox(168, 100, 40, 16, 9, 'Police Barracks');
  collision.addCenterBox(192, 136, 5, 5, 14, 'Watchtower');
  collision.addCenterBox(168, 89, 66, 1.6, 3.5, 'Police Wall');
  culler?.register(plGroup, 168, 118, 52);

  // ── 13) AURAIYA BUS STAND (-172, 122) ───────────────────────────────────────
  const bsGroup = new THREE.Group();
  bsGroup.position.set(-172, 0, 122);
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
    collision.addCenterBox(-172 + px, 125.5, 0.9, 0.9, 6.4, 'Depot Pillar');
  }
  worldGroup.add(bsGroup);
  collision.addCenterBox(-184, 110, 16, 10, 5, 'Ticket Counter');
  culler?.register(bsGroup, -172, 122, 46);

  // ── 14) REAL DEVKALI MANDIR & YAMUNA GHAT (-230, 345) ──────────────────────
  const tirePBR = createTireTreadPBR(maxAniso, 256);
  const alloyPBR = createBrushedMetalPBR('#cbd5e1', maxAniso, 128);
  const courtyardPBR = createDevkaliCourtyardPBR(maxAniso, 256);
  const devkali = buildRealDevkaliMandir({
    x: -230,
    z: 345,
    rotY: 0,
    courtyardPBR,
    stoneTex: sandstoneTex,
    materialLib,
    signTex: createRoadSignTexture('देवकली महादेव मंदिर', 'DEVKALI MANDIR', '#991b1b', '#fde047', 'यमुना तट • जय भोलेनाथ'),
    tireMat: new THREE.MeshStandardMaterial({ map: tirePBR.map, normalMap: tirePBR.normalMap, roughnessMap: tirePBR.roughnessMap, roughness: 1.0 }),
    rimMat: new THREE.MeshStandardMaterial({ map: alloyPBR.map, normalMap: alloyPBR.normalMap, roughnessMap: alloyPBR.roughnessMap, metalness: 0.85 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 }),
  });
  devkali.group.rotation.y = Math.PI / 2;
  worldGroup.add(devkali.group);
  collision.addCenterBox(-230, 345, devkali.halfD * 1.4, devkali.halfW * 1.5, 14, 'Devkali Mandir');
  spotlightSpecs.push({ x: -225, y: 8.5, z: 345, scale: 1.4 });
  culler?.register(devkali.group, -230, 345, 50);

  // Stone Yamuna River Ghat steps leading down to reflective Yamuna River (z = 402..416)
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(64, 0.35, 3.2), sandstoneMat);
    step.position.set(-230, 1.4 - s * 0.28, 400 + s * 3.2);
    step.receiveShadow = true;
    worldGroup.add(step);
  }

  // ── 16) LADIES MARKET (लेडीज मार्केट • directly opposite Sanjay Gate at x = 96, z = -48) ─
  const ladiesGrp = new THREE.Group();
  const lmX = 96;
  const lmZ = -48;
  // Narrow paved market lane
  const lmLane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 40),
    new THREE.MeshStandardMaterial({ color: 0x6d6763, roughness: 0.9 })
  );
  lmLane.rotation.x = -Math.PI / 2;
  lmLane.position.set(lmX, 0.036, lmZ);
  lmLane.receiveShadow = true;
  ladiesGrp.add(lmLane);

  // Entry archway signboard
  const lmSignMat = makeSignMat('लेडीज मार्केट', 'LADIES MARKET • BAZAAR', '#be185d', '#fde047', 'SAREES • SUITS • BANGLES • COSMETICS', materialLib);
  const lmBoard = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.5, 0.22), lmSignMat);
  lmBoard.position.set(lmX, 4.9, lmZ + 19.5);
  ladiesGrp.add(lmBoard);
  for (const sx of [-3.4, 3.4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 5.2, 8), ironMat);
    p.position.set(lmX + sx, 2.6, lmZ + 19.5);
    ladiesGrp.add(p);
    collision.addCircle(lmX + sx, lmZ + 19.5, 0.22, 5.2, 'Ladies Market Pillar');
  }

  // Colorful saree, suit, bangle & cosmetics shops on both sides + festive overhead cloth shade tarps
  const shopColors = [0xf472b6, 0xa855f7, 0xfb7185, 0x38bdf8, 0xfbbf24, 0x34d399];
  const tarpColors = [0xe11d48, 0x0284c7, 0xf59e0b, 0x9333ea, 0x16a34a];
  const warmShopGlow = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffb74d, emissiveIntensity: 0.9 });
  materialLib?.emissiveRegistry?.shops?.push(warmShopGlow);

  for (let i = 0; i < 5; i++) {
    const sz = lmZ - 15 + i * 7.6;
    for (const side of [-1, 1]) {
      const sx = lmX + side * 6.0;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 5.6 + (i % 2) * 1.8, 6.4),
        new THREE.MeshStandardMaterial({ color: shopColors[(i + (side > 0 ? 2 : 0)) % shopColors.length], roughness: 0.78 })
      );
      body.position.set(sx, (5.6 + (i % 2) * 1.8) * 0.5, sz);
      body.castShadow = true;
      body.receiveShadow = true;
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 5.0), warmShopGlow);
      front.position.set(sx - side * 3.12, 1.4, sz);
      // Display rack silhouette outside shop
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 2.2), new THREE.MeshStandardMaterial({ color: shopColors[(i + 3) % shopColors.length], roughness: 0.65 }));
      rack.position.set(sx - side * 3.45, 0.7, sz);
      ladiesGrp.add(body, front, rack);
      collision.addCenterBox(sx, sz, 6.2, 6.4, 7.2, 'Ladies Market Shop');
    }
    // Overhead festive cloth shade tarp stretched across the narrow gali
    const tarp = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 5.8),
      new THREE.MeshStandardMaterial({ color: tarpColors[i % tarpColors.length], roughness: 0.85, side: THREE.DoubleSide })
    );
    tarp.rotation.x = Math.PI / 2;
    tarp.position.set(lmX, 4.35 + (i % 2) * 0.25, sz);
    ladiesGrp.add(tarp);

    // Simple pedestrian shopper silhouettes inside lane
    const ped = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.2, 0.9, 4, 6),
      new THREE.MeshStandardMaterial({ color: shopColors[(i + 1) % shopColors.length], roughness: 0.8 })
    );
    ped.position.set(lmX + (i % 2 === 0 ? -1.4 : 1.4), 0.7, sz + 1.5);
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc28050, roughness: 0.65 }));
    pHead.position.set(ped.position.x, 1.45, ped.position.z);
    ladiesGrp.add(ped, pHead);
  }

  worldGroup.add(ladiesGrp);
  culler?.register(ladiesGrp, lmX, lmZ, 44);
  spotlightSpecs.push({ x: lmX, y: 6.2, z: lmZ, scale: 1.2 });

  // ── 17) TEHSIL AURAIYA (branching right off Homeganj at x = -185, z = -155) ──
  const tehsilGrp = new THREE.Group();
  const thX = -185;
  const thZ = -155;
  const thBody = new THREE.Mesh(new THREE.BoxGeometry(34, 9.2, 22), creamWallMat);
  thBody.position.set(thX, 4.6, thZ);
  thBody.castShadow = true;
  thBody.receiveShadow = true;
  const thRoof = new THREE.Mesh(new THREE.BoxGeometry(35.2, 0.7, 23.2), sandstoneMat);
  thRoof.position.set(thX, 9.55, thZ);
  const thSign = new THREE.Mesh(
    new THREE.BoxGeometry(12, 2.0, 0.24),
    makeSignMat('तहसील औरैया', 'TEHSIL AURAIYA • REVENUE OFFICE', '#1e3a8a', '#fde047', 'HOMEGANJ BRANCH ROAD', materialLib)
  );
  thSign.position.set(thX, 7.6, thZ + 11.2);
  tehsilGrp.add(thBody, thRoof, thSign);
  collision.addCenterBox(thX, thZ, 34, 22, 10, 'Tehsil Auraiya');
  worldGroup.add(tehsilGrp);
  culler?.register(tehsilGrp, thX, thZ, 48);

  // ── 18) JAMALSAHAY (past Numaish Maidan at x = 425, z = 305) ──────────────────
  const jamalGrp = new THREE.Group();
  const jmX = 425;
  const jmZ = 305;
  const jmSign = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 1.8, 0.24),
    makeSignMat('जमालशाह', 'JAMALSAHAY • AURAIYA', '#7c2d12', '#fde047', 'SANJAY GATE → NUMAISH → JAMALSAHAY', materialLib)
  );
  jmSign.position.set(jmX, 5.2, jmZ - 11.5);
  const jmP1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.6, 8), ironMat);
  jmP1.position.set(jmX - 4.5, 2.8, jmZ - 11.5);
  const jmP2 = jmP1.clone();
  jmP2.position.x = jmX + 4.5;
  jamalGrp.add(jmSign, jmP1, jmP2);
  for (let i = 0; i < 3; i++) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(8.2, 6.2 + i * 1.1, 8.2), i % 2 === 0 ? creamWallMat : whiteWallMat);
    sh.position.set(jmX - 10 + i * 10, (6.2 + i * 1.1) * 0.5, jmZ + 12);
    sh.castShadow = true;
    sh.receiveShadow = true;
    jamalGrp.add(sh);
    collision.addCenterBox(jmX - 10 + i * 10, jmZ + 12, 8.2, 8.2, 9, 'Jamalsahay Shop');
  }
  worldGroup.add(jamalGrp);
  culler?.register(jamalGrp, jmX, jmZ, 48);

  return {
    spotlightSpecs,
    dispenserMeshes,
    mandirs: [GAMEPLAY_MARKERS.devkaliDarshan],
    update(dt, elapsed) {
      for (const fn of animated) fn(dt, elapsed);
    },
  };
}
