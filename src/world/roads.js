import * as THREE from 'three';
import {
  WORLD_SIZE,
  ROAD_NODES,
  ROADS,
  WATER_BODIES,
  FLYOVERS,
  CANAL_BRIDGES,
} from '../data/auraiyaLocations.js';
import {
  createDirtPatriPBR,
  createKacchiPatriPBR,
  createIndianGroundPBR,
  createYellowBlackKerbTexture,
  createSpeedBreakerTexture,
} from '../graphics/materials.js';
import { buildOverbridges } from './overbridges.js';

/**
 * Shared crisp bilingual road signboard texture helper
 */
export function createRoadSignTexture(hi, en, bg = '#15803d', fg = '#ffffff', sub = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 148);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 132);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 38px "Noto Sans Devanagari", "Segoe UI", sans-serif';
  ctx.fillText(hi, 256, sub ? 48 : 56, 464);
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(en, 256, sub ? 90 : 104, 464);
  if (sub) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText(sub, 256, 124, 464);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 1000m x 1000m Auraiya terrain & connected road network from auraiyaRoadGraph.js:
 * - Tiled dusty ochre Indian soil & dry grass PBR ground (NO flat grey surface!)
 * - Weathered Indian PBR asphalt with tire-wear tracks & tar patches
 * - Dusty brown sandy road shoulders (kacchi patri) & concrete curbs
 * - Tightly packed Indian street atmosphere along Subhash Chowk - JC Chauraha Rd
 *   (shops with shutters, awnings, parked scooters, tangled overhead wires, edge dust)
 * - MANDATORY 3 Elevated NH-19 Flyovers (Jalaun, Khanpur, Dayalpur)
 * - ALL 3 Concrete Nehar Pul bridges across the Nehar canal (z = -342..-318)
 */
export function buildRoadsAndTerrain(worldGroup, collision, materialLib, maxAniso = 4) {
  collision.grid.reserveAllRoads(2.0);
  const lampPositions = [];

  // 1) Tiled Realistic North-Indian Dusty Ochre Dirt & Dry Grass PBR Ground (replaces flat grey!)
  const indianGroundPBR = createIndianGroundPBR(maxAniso, 256);
  const indianGroundMat = new THREE.MeshStandardMaterial({
    map: indianGroundPBR.map,
    normalMap: indianGroundPBR.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: indianGroundPBR.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 140, WORLD_SIZE + 140, 16, 16), indianGroundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // 2) Original Indian Road PBR Materials
  // Helper: scale PlaneGeometry UVs strictly in WORLD METERS (1 repeat per 4m — zero stretching!)
  const makeWorldUVRoad = (w, h, repeatMeters = 4, segW = 4, segH = 4) => {
    const geo = new THREE.PlaneGeometry(w, h, segW, segH);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (w / repeatMeters), uv.getY(i) * (h / repeatMeters));
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Build world-space UV asphalt material (1 texture tile per 4m)
  const makeAsphaltMat = () => {
    const opts = { color: 0x3b414a, roughness: 0.85, metalness: 0.06 };
    if (materialLib?.asphaltPBR) {
      const amap = materialLib.asphaltPBR.map.clone();
      amap.wrapS = amap.wrapT = THREE.RepeatWrapping;
      amap.repeat.set(1, 1); amap.needsUpdate = true;
      const anorm = materialLib.asphaltPBR.normalMap.clone();
      anorm.wrapS = anorm.wrapT = THREE.RepeatWrapping;
      anorm.repeat.set(1, 1); anorm.needsUpdate = true;
      const arough = materialLib.asphaltPBR.roughnessMap.clone();
      arough.wrapS = arough.wrapT = THREE.RepeatWrapping;
      arough.repeat.set(1, 1); arough.needsUpdate = true;
      opts.map = amap;
      opts.normalMap = anorm;
      opts.normalScale = new THREE.Vector2(0.32, 0.32);
      opts.roughnessMap = arough;
      opts.roughness = 1.0;
      opts.color = 0xffffff;
    }
    return new THREE.MeshStandardMaterial(opts);
  };
  const asphaltHMat = makeAsphaltMat();
  const asphaltVMat = makeAsphaltMat();
  const deckAsphaltMat = makeAsphaltMat();

  const dirtPBR = createDirtPatriPBR(maxAniso, 256);
  const dirtMat = new THREE.MeshStandardMaterial({
    map: dirtPBR.map,
    normalMap: dirtPBR.normalMap,
    roughnessMap: dirtPBR.roughnessMap,
    roughness: 1.0,
  });

  const kacchiPBR = createKacchiPatriPBR(maxAniso, 256);
  const kacchiMat = new THREE.MeshStandardMaterial({
    map: kacchiPBR.map,
    normalMap: kacchiPBR.normalMap,
    roughnessMap: kacchiPBR.roughnessMap,
    roughness: 1.0,
  });

  const kerbTex = createYellowBlackKerbTexture(maxAniso, 4); // 4 repeats per 16m divider = 1 repeat per 4m!
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.86, metalness: 0.04 });
  const dividerMat = new THREE.MeshStandardMaterial({ map: kerbTex, color: 0xe6e6e6, roughness: 0.84 });
  const breakerMat = new THREE.MeshStandardMaterial({ map: createSpeedBreakerTexture(maxAniso), roughness: 0.78 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.86, metalness: 0.04 });
  const pierMat = new THREE.MeshStandardMaterial({ color: 0xbac2cc, roughness: 0.88 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.72 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.9 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3f7d33, roughness: 0.92 });
  const reflectorMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.6 });
  materialLib?.emissiveRegistry?.signboards?.push(reflectorMat);

  // Jersey barrier profile for divided medians
  const jerseyProfile = new THREE.Shape([
    new THREE.Vector2(-0.52, 0),
    new THREE.Vector2(0.52, 0),
    new THREE.Vector2(0.42, 0.22),
    new THREE.Vector2(0.22, 0.68),
    new THREE.Vector2(-0.22, 0.68),
    new THREE.Vector2(-0.42, 0.22),
  ]);
  const jerseyGeo = new THREE.ExtrudeGeometry(jerseyProfile, { depth: 1, bevelEnabled: false });
  jerseyGeo.rotateY(Math.PI / 2);
  jerseyGeo.translate(-0.5, 0, 0);

  const majorNodes = Object.values(ROAD_NODES).filter((n) => n && typeof n.x === 'number');
  const chaurahaNodes = majorNodes.filter((n) => n.chauraha);

  const nearAnyFlyoverSpan = (px, pz) =>
    FLYOVERS.some((f) => Math.abs(pz - f.z) < 18 && Math.abs(px - f.x) < f.flatLen * 0.5 + f.rampLen + 10);

  const dividerMatrices = [];
  const dashMatrices = [];
  const shoulderMatrices = [];
  const shrubMatrices = [];
  const zebraMatrices = [];
  const breakerMatrices = [];
  const dummy = new THREE.Object3D();

  // Build every connected road edge cleanly from auraiyaRoadGraph.js
  for (const r of ROADS) {
    const isHoriz = Math.abs(r.z2 - r.z1) < Math.abs(r.x2 - r.x1);
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const cx = (r.x1 + r.x2) * 0.5;
    const cz = (r.z1 + r.z2) * 0.5;
    const mat = r.tier === 'dirt' ? dirtMat : isHoriz ? asphaltHMat : asphaltVMat;

    // Sandy kacchi patri shoulder beneath paved roads (wider than asphalt by 4.6m)
    if (r.tier !== 'dirt') {
      const shW = r.tier === 'highway' ? 6.4 : r.tier === 'service' ? 2.6 : 4.2;
      dummy.position.set(cx, 0.004, cz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(isHoriz ? len + shW * 0.5 : r.width + shW, isHoriz ? r.width + shW : len + shW * 0.5, 1);
      dummy.updateMatrix();
      shoulderMatrices.push(dummy.matrix.clone());
    }

    const roadGeo = makeWorldUVRoad(isHoriz ? len : r.width, isHoriz ? r.width : len, 4, isHoriz ? 10 : 2, isHoriz ? 2 : 10);
    const roadMesh = new THREE.Mesh(roadGeo, mat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(cx, r.tier === 'dirt' ? 0.028 : r.tier === 'highway' ? 0.024 : 0.016, cz);
    roadMesh.receiveShadow = true;
    worldGroup.add(roadMesh);

    if (r.tier !== 'dirt') {
      // Subtle edge lines (faded white Indian highway/main road stripes)
      if (r.tier === 'highway' || r.tier === 'main') {
        const edgeOff = r.width * 0.44;
        for (const s of [-1, 1]) {
          dummy.position.set(isHoriz ? cx : cx + s * edgeOff, 0.036, isHoriz ? cz + s * edgeOff : cz);
          dummy.rotation.set(-Math.PI / 2, 0, isHoriz ? 0 : Math.PI / 2);
          dummy.scale.set(len, 0.18, 1);
          dummy.updateMatrix();
          dashMatrices.push(dummy.matrix.clone());
        }
      }

      // Dashed center lane markings
      const dashStep = 14;
      const count = Math.floor(len / dashStep);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const px = r.x1 + (r.x2 - r.x1) * t;
        const pz = r.z1 + (r.z2 - r.z1) * t;
        const nearNode = chaurahaNodes.some((n) => Math.hypot(px - n.x, pz - n.z) < 26);
        if (nearNode || (!isHoriz && pz > -348 && pz < -312)) continue;
        dummy.position.set(px, 0.04, pz);
        dummy.rotation.set(-Math.PI / 2, 0, isHoriz ? 0 : Math.PI / 2);
        dummy.scale.set(4.6, 0.3, 1);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }

      // Solid raised yellow-black median barriers with green shrubs on divided roads (clear gaps at junctions & flyovers!)
      if (r.median) {
        const segLen = 22;
        const segs = Math.floor(len / segLen);
        for (let i = 0; i < segs; i++) {
          const t = (i + 0.5) / segs;
          const px = r.x1 + (r.x2 - r.x1) * t;
          const pz = r.z1 + (r.z2 - r.z1) * t;
          const nearJunc = majorNodes.some((n) => Math.hypot(px - n.x, pz - n.z) < 28);
          const inCanal = !isHoriz && pz > -356 && pz < -304;
          const onFlyover = isHoriz && nearAnyFlyoverSpan(px, pz);
          if (nearJunc || inCanal || onFlyover) continue;

          dummy.position.set(px, 0, pz);
          dummy.rotation.set(0, isHoriz ? 0 : Math.PI / 2, 0);
          dummy.scale.set(16, 1, 1);
          dummy.updateMatrix();
          dividerMatrices.push(dummy.matrix.clone());

          // Small decorative median shrub every segment
          dummy.position.set(px, 0.88, pz);
          dummy.rotation.set(0, i * 0.8, 0);
          dummy.scale.set(0.62, 0.48, 0.62);
          dummy.updateMatrix();
          shrubMatrices.push(dummy.matrix.clone());

          if (isHoriz) collision.addCenterBox(px, pz, 16, 1.04, 0.72, 'Highway Divider');
          else collision.addCenterBox(px, pz, 1.04, 16, 0.72, 'Highway Divider');
        }
      }

      // Street lamp placement (skip inside flyover flat spans, canal water, and chauraha centers)
      if (r.tier !== 'service') {
        const lampStep = r.tier === 'highway' ? 54 : 48;
        const lCount = Math.floor(len / lampStep);
        for (let i = 1; i < lCount; i++) {
          const t = i / lCount;
          const px = r.x1 + (r.x2 - r.x1) * t;
          const pz = r.z1 + (r.z2 - r.z1) * t;
          const nearChowk = chaurahaNodes.some((n) => Math.hypot(px - n.x, pz - n.z) < 24);
          const inCanal = pz > -348 && pz < -312;
          const onFlyover = isHoriz && nearAnyFlyoverSpan(px, pz);
          if (nearChowk || inCanal || onFlyover) continue;
          const side = i % 2 === 0 ? 1 : -1;
          const offset = r.width * 0.5 + 1.85;
          lampPositions.push(isHoriz ? [px, pz + side * offset] : [px + side * offset, pz]);
        }
      }
    }
  }

  // Zebra crossings & rumble speed breakers at all 5 chaurahas
  for (const ch of chaurahaNodes) {
    const dirs = [
      { dx: 0, dz: -22, rot: 0, w: 14 },
      { dx: 0, dz: 22, rot: 0, w: 14 },
      { dx: -22, dz: 0, rot: Math.PI / 2, w: 14 },
      { dx: 22, dz: 0, rot: Math.PI / 2, w: 14 },
    ];
    for (const d of dirs) {
      // Skip zebra crossings sitting directly under NH-19 E-W flyover ramp line
      if (ch.flyover && d.dz === 0) continue;
      for (let s = -4.5; s <= 4.5; s += 1.8) {
        const bx = ch.x + d.dx + (d.rot === 0 ? s : 0);
        const bz = ch.z + d.dz + (d.rot === 0 ? 0 : s);
        dummy.position.set(bx, 0.045, bz);
        dummy.rotation.set(-Math.PI / 2, 0, d.rot);
        dummy.scale.set(0.75, 2.8, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());
      }
      // Yellow-black speed breaker just ahead of ground-level zebra crossing
      dummy.position.set(ch.x + d.dx * 1.24, 0.055, ch.z + d.dz * 1.24);
      dummy.rotation.set(0, d.rot, 0);
      dummy.scale.set(13, 0.12, 1.35);
      dummy.updateMatrix();
      breakerMatrices.push(dummy.matrix.clone());
    }
  }

  // Batch road detail InstancedMeshes (low draw calls!)
  if (shoulderMatrices.length) {
    const shInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), kacchiMat, shoulderMatrices.length);
    shoulderMatrices.forEach((m, i) => shInst.setMatrixAt(i, m));
    shInst.receiveShadow = true;
    worldGroup.add(shInst);
  }
  if (dashMatrices.length) {
    const dashInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lineMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
    worldGroup.add(dashInst);
  }
  if (zebraMatrices.length) {
    const zebraInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lineMat, zebraMatrices.length);
    zebraMatrices.forEach((m, i) => zebraInst.setMatrixAt(i, m));
    worldGroup.add(zebraInst);
  }
  if (breakerMatrices.length) {
    const brkInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), breakerMat, breakerMatrices.length);
    breakerMatrices.forEach((m, i) => brkInst.setMatrixAt(i, m));
    brkInst.receiveShadow = true;
    worldGroup.add(brkInst);
  }
  if (dividerMatrices.length) {
    const divInst = new THREE.InstancedMesh(jerseyGeo, dividerMat, dividerMatrices.length);
    dividerMatrices.forEach((m, i) => divInst.setMatrixAt(i, m));
    divInst.castShadow = true;
    divInst.receiveShadow = true;
    worldGroup.add(divInst);
  }
  if (shrubMatrices.length) {
    const shrubInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.9, 0), shrubMat, shrubMatrices.length);
    shrubMatrices.forEach((m, i) => shrubInst.setMatrixAt(i, m));
    shrubInst.castShadow = true;
    worldGroup.add(shrubInst);
  }

  // 3) MANDATORY 3 ELEVATED NH-19 FLYOVERS (delegated to src/world/overbridges.js)
  buildOverbridges(worldGroup, collision, materialLib, {
    concreteMat,
    pierMat,
    deckAsphaltMat,
    kerbTex,
    reflectorMat,
    createRoadSignTexture,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 });

  // 4) Nehar Canal Embankments + Yamuna River Sandy Banks + Satti Talab
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.96 });
  const neharWt = WATER_BODIES.find((w) => w.id === 'nehar');
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x6f7a56, roughness: 0.94 });
  for (const bz of [neharWt.z - 2.2, neharWt.z + neharWt.h + 2.2]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(neharWt.w, 1.35, 5.2), bankMat);
    bank.position.set(0, 0.3, bz);
    bank.rotation.x = bz < neharWt.z + 10 ? 0.25 : -0.25;
    worldGroup.add(bank);
  }
  const yamunaWt = WATER_BODIES.find((w) => w.id === 'yamuna');
  const yamunaBank = new THREE.Mesh(new THREE.PlaneGeometry(1000, 26), sandMat);
  yamunaBank.rotation.x = -Math.PI / 2;
  yamunaBank.position.set(0, 0.04, yamunaWt.z - 12);
  worldGroup.add(yamunaBank);

  const talabWt = WATER_BODIES.find((w) => w.id === 'satti_talab');
  if (talabWt) {
    const tWall = new THREE.Mesh(new THREE.BoxGeometry(talabWt.w + 4, 0.45, talabWt.h + 4), curbMat);
    tWall.position.set(talabWt.x + talabWt.w * 0.5, 0.22, talabWt.z + talabWt.h * 0.5);
    const tWater = new THREE.Mesh(
      new THREE.PlaneGeometry(talabWt.w, talabWt.h),
      new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.14, metalness: 0.55 })
    );
    tWater.rotation.x = -Math.PI / 2;
    tWater.position.set(talabWt.x + talabWt.w * 0.5, 0.47, talabWt.z + talabWt.h * 0.5);
    worldGroup.add(tWall, tWater);
    collision.addCenterBox(talabWt.x + talabWt.w * 0.5, talabWt.z + talabWt.h * 0.5, talabWt.w + 2, talabWt.h + 2, 1.5, 'Satti Talab');
  }

  // 5) ALL 3 Concrete Nehar Pul Bridges across the Nehar Canal (z = -330)
  for (const br of CANAL_BRIDGES) {
    const brGroup = new THREE.Group();
    const deckLen = br.l - br.rampL * 2;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.6, deckLen), deckAsphaltMat);
    deck.position.set(br.x, br.deckY - 0.3, br.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    brGroup.add(deck);

    const rampSlopeAngle = Math.atan2(br.deckY, br.rampL);
    const rampHyp = Math.hypot(br.deckY, br.rampL);
    for (const s of [-1, 1]) {
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.45, rampHyp), deckAsphaltMat);
      rMesh.position.set(br.x, br.deckY * 0.5 - 0.22, br.z + s * (deckLen * 0.5 + br.rampL * 0.5));
      rMesh.rotation.x = s * rampSlopeAngle;
      rMesh.receiveShadow = true;
      brGroup.add(rMesh);
    }

    for (const sx of [-1, 1]) {
      const rx = br.x + sx * (br.w * 0.5 - 0.35);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, deckLen + 2), kerbMat);
      rail.position.set(rx, br.deckY + 0.65, br.z);
      rail.castShadow = true;
      brGroup.add(rail);
      collision.addCenterBox(rx, br.z, 0.75, br.l - 4, 3.8, 'Nehar Pul Railing');
      for (let pz = br.z - deckLen * 0.42; pz <= br.z + deckLen * 0.42; pz += 4.2) {
        const ref = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.45), reflectorMat);
        ref.position.set(rx, br.deckY + 1.15, pz);
        brGroup.add(ref);
      }
    }
    for (const px of [br.x - br.w * 0.35, br.x + br.w * 0.35]) {
      for (const pz of [br.z - 6, br.z + 6]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, br.deckY + 1.2, 10), pierMat);
        pier.position.set(px, (br.deckY - 1.0) * 0.5, pz);
        brGroup.add(pier);
      }
    }
    worldGroup.add(brGroup);
  }

  // 6) NH-19 Green Overhead Highway Gantries (aligned to z = -240!)
  function addHighwayGantry(gx, gz, rotY, width, hi, en, sub) {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    g.rotation.y = rotY;
    const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.38 });
    for (const sx of [-width * 0.5, width * 0.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 9.6, 10), steel);
      p.position.set(sx, 4.8, 0);
      g.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.4, 0.4), steel);
    bar.position.set(0, 9.2, 0);
    const tex = createRoadSignTexture(hi, en, '#14532d', '#ffffff', sub);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16, roughness: 0.4 });
    materialLib?.emissiveRegistry?.signboards?.push(mat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(Math.min(width - 2, 13.5), 2.8, 0.22), mat);
    board.position.set(0, 8.8, 0);
    g.add(bar, board);
    worldGroup.add(g);
  }
  addHighwayGantry(-355, -240, Math.PI / 2, 30, '← इटावा / आगरा', 'ETAWAH ← | → KANPUR', 'NH-19 FOUR-LANE HIGHWAY');
  addHighwayGantry(140, -240, Math.PI / 2, 30, '← कानपुर (165 KM)', 'ETAWAH (60 KM) →', 'NH-19 • UP 79');
  addHighwayGantry(395, -240, Math.PI / 2, 30, '← औरैया बाईपास', 'KANPUR →', 'NH-19 • OVERBRIDGES AHEAD');

  // 7) Batched Street Lamp Posts + Glowing LED Heads (only 3 draw calls!)
  const polePts = [
    new THREE.Vector2(0.24, -3.4),
    new THREE.Vector2(0.2, -2.7),
    new THREE.Vector2(0.12, -2.3),
    new THREE.Vector2(0.1, 1.2),
    new THREE.Vector2(0.07, 3.4),
  ];
  const poleInst = new THREE.InstancedMesh(new THREE.LatheGeometry(polePts, 10), railSteelMat, lampPositions.length);
  const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75 }), lampPositions.length);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xfde68a, emissiveIntensity: 0.45 });
  materialLib?.emissiveRegistry?.lamps?.push(bulbMat);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 0.14, 0.3), bulbMat, lampPositions.length);

  lampPositions.forEach(([px, pz], i) => {
    dummy.position.set(px, 3.4, pz); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, 6.65, pz); dummy.updateMatrix(); armInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, 6.45, pz); dummy.updateMatrix(); bulbInst.setMatrixAt(i, dummy.matrix);
  });
  worldGroup.add(poleInst, armInst, bulbInst);

  // Drooping overhead catenary wires merged into 1 LineSegments draw call
  const wireVerts = [];
  for (let i = 0; i < lampPositions.length - 1; i++) {
    const [x1, z1] = lampPositions[i];
    const [x2, z2] = lampPositions[i + 1];
    if (Math.hypot(x2 - x1, z2 - z1) > 68) continue;
    const segs = 4;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const y0 = 6.2 - Math.sin(t0 * Math.PI) * 0.65;
      const y1 = 6.2 - Math.sin(t1 * Math.PI) * 0.65;
      wireVerts.push(x1 + (x2 - x1) * t0, y0, z1 + (z2 - z1) * t0, x1 + (x2 - x1) * t1, y1, z1 + (z2 - z1) * t1);
    }
  }
  if (wireVerts.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
    worldGroup.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x0f172a })));
  }

  // 8) Dense Colorful Indian Bazaar Street Atmosphere along Subhash Chowk – JC Chauraha Rd (z = 30..168)
  //    Multi-story plaster/brick buildings, ALL 10 requested Hindi/English signboards, open warm-lit
  //    interiors + shutters, and GPU InstancedMesh for Sintex tanks, balconies, railings, windows,
  //    blue plastic/cloth awnings, curbs, debris, and parked scooters/bikes!
  const shopWallColors = [0xe8c39e, 0xcf7d60, 0xf0e1c4, 0xbfd4c8, 0xbcd4ea, 0xd8a894, 0xe3d2b0, 0xc9b8a8];
  const shopMats = shopWallColors.map(
    (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, metalness: 0.02 })
  );
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0xbda98e, roughness: 0.92, metalness: 0.0 });
  const shutterM = materialLib?.shutterMat || new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.56, metalness: 0.6 });
  const warmShopIntMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.7,
  });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xfde68a,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.2,
  });
  materialLib?.emissiveRegistry?.windows?.push(warmShopIntMat, winGlowMat);
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xc2b8a8, roughness: 0.92 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.55 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.12 });

  const awningColors = [0x0284c7, 0x0369a1, 0xb91c1c, 0x15803d, 0xd97706, 0x1d4ed8];
  const signColors = [
    '#9d174d', '#b45309', '#1e3a8a', '#7e22ce', '#be123c',
    '#7c2d12', '#065f46', '#1e293b', '#0f766e', '#92400e',
  ];
  const shopNames = [
    ['साड़ी • सूट', 'SAREE & SUIT'],
    ['मिठाई • नमकीन', 'MITHAI & NAMKEEN'],
    ['रेडीमेड', 'READYMADE'],
    ['मैचिंग सेंटर', 'MATCHING CENTER'],
    ['चूड़ी • कंगन', 'CHUDI & KANGAN'],
    ['चाय', 'CHAI & SAMOSA'],
    ['किराना स्टोर', 'KIRANA STORE'],
    ['ऑटो पार्ट्स', 'AUTO PARTS'],
    ['मेडिकल', 'MEDICAL STORE'],
    ['सीमेंट', 'CEMENT & HARDWARE'],
  ];

  // Shared signboard materials (10 cached canvas textures)
  const signMaterials = shopNames.map(([hi, en], idx) => {
    const sTex = createRoadSignTexture(hi, en, signColors[idx], '#fde047', 'औरैया • UP 79');
    const sMat = new THREE.MeshStandardMaterial({
      map: sTex,
      emissive: 0xffffff,
      emissiveMap: sTex,
      emissiveIntensity: 0.22,
      roughness: 0.48,
    });
    materialLib?.emissiveRegistry?.signboards?.push(sMat);
    return sMat;
  });

  const streetGroup = new THREE.Group();
  const crossWireVerts = [];
  const debrisMatrices = [];
  const curbStripMatrices = [];
  const tankMatrices = [];
  const balconyMatrices = [];
  const railingMatrices = [];
  const windowMatrices = [];
  const awningEntries = [];
  const scooterEntries = [];

  for (let i = 0; i < 9; i++) {
    const sz = 31 + i * 16.0;
    for (const side of [-1, 1]) {
      // Leave clear entry gaps for Munsif Court (z=88 left) & IndianOil (z=158 right)
      if (side === -1 && Math.abs(sz - 88) < 14) continue;
      if (side === 1 && Math.abs(sz - 158) < 18) continue;

      const sx = side * 19.8;
      const floors = 2 + ((i + (side > 0 ? 1 : 0)) % 3); // 2 to 4 storeys!
      const h = 5.4 + (floors - 1) * 3.45;
      const bw = 9.0;
      const bd = 13.8;
      const faceX = sx - side * (bw * 0.5 + 0.06);
      const rotY = side > 0 ? -Math.PI / 2 : Math.PI / 2;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(bw, h, bd),
        shopMats[(i * 2 + (side > 0 ? 3 : 0)) % shopMats.length]
      );
      body.position.set(sx, h * 0.5, sz);
      body.receiveShadow = true;
      streetGroup.add(body);
      collision.addCenterBox(sx, sz, bw, bd, h, 'Roadside Shop');

      // Rooftop parapet trim
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.2, 0.55, bd + 0.2), parapetMat);
      parapet.position.set(sx, h + 0.275, sz);
      streetGroup.add(parapet);

      // Sidewalk concrete step / chabootra
      const chabootra = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, bd - 0.6), stepMat);
      chabootra.position.set(sx - side * (bw * 0.5 + 0.75), 0.15, sz);
      streetGroup.add(chabootra);

      // Ground-floor shop: alternate open warm-lit interior & rolled corrugated shutter!
      const isOpen = (i + (side > 0 ? 1 : 0)) % 2 === 0;
      const frontMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.85), isOpen ? warmShopIntMat : shutterM);
      frontMesh.position.set(faceX, 1.72, sz);
      frontMesh.rotation.y = rotY;
      streetGroup.add(frontMesh);
      if (isOpen) {
        // Rolled half-shutter top strip above open glowing shop!
        const halfSh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.58), shutterM);
        halfSh.position.set(faceX - side * 0.03, 2.85, sz);
        halfSh.rotation.y = rotY;
        streetGroup.add(halfSh);
      }

      // Vibrant Hindi/English shop signboard (unobstructed zone: y = 3.50..5.00!)
      const nameIdx = (i + (side > 0 ? 5 : 0)) % shopNames.length;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.55), signMaterials[nameIdx]);
      board.position.set(faceX - side * 0.06, 4.28, sz);
      board.rotation.y = rotY;
      streetGroup.add(board);

      // Blue plastic / colorful cloth awning (below signboard at y = 3.16!)
      dummy.position.set(sx - side * (bw * 0.5 + 0.96), 3.16, sz);
      dummy.rotation.set(0, 0, side > 0 ? 0.28 : -0.28);
      dummy.scale.set(2.05, 0.09, 8.6);
      dummy.updateMatrix();
      awningEntries.push({
        matrix: dummy.matrix.clone(),
        color: awningColors[(i + (side > 0 ? 2 : 0)) % awningColors.length],
      });

      // Upper-floor balconies, airy iron railings, & glowing evening windows (above signboard: y >= 5.4!)
      for (let f = 1; f < floors; f++) {
        const fy = 5.45 + (f - 1) * 3.45;
        // Balcony slab
        dummy.position.set(sx - side * (bw * 0.5 + 0.56), fy, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.18, 0.16, bd - 2.6);
        dummy.updateMatrix();
        balconyMatrices.push(dummy.matrix.clone());

        // Top iron handrail + thinner middle rail (keeps facade airy & bright!)
        dummy.position.set(sx - side * (bw * 0.5 + 1.08), fy + 0.88, sz);
        dummy.scale.set(0.08, 0.1, bd - 2.8);
        dummy.updateMatrix();
        railingMatrices.push(dummy.matrix.clone());
        dummy.position.set(sx - side * (bw * 0.5 + 1.08), fy + 0.45, sz);
        dummy.scale.set(0.06, 0.08, bd - 2.8);
        dummy.updateMatrix();
        railingMatrices.push(dummy.matrix.clone());

        // 2 windows per upper floor
        for (const wzOff of [-3.1, 3.1]) {
          dummy.position.set(faceX - side * 0.03, fy + 1.55, sz + wzOff);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(2.1, 1.45, 1);
          dummy.updateMatrix();
          windowMatrices.push(dummy.matrix.clone());
        }
      }

      // Rooftop black Sintex water tank(s) (batched!)
      dummy.position.set(sx - side * 1.6, h + 1.25, sz + (i % 2 === 0 ? -2.8 : 2.8));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankMatrices.push(dummy.matrix.clone());
      if (i % 2 === 0) {
        dummy.position.set(sx + side * 1.4, h + 1.25, sz + 2.2);
        dummy.updateMatrix();
        tankMatrices.push(dummy.matrix.clone());
      }

      // Concrete curb segment along road edge
      dummy.position.set(side * 10.55, 0.12, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.5, 0.24, 15.2);
      dummy.updateMatrix();
      curbStripMatrices.push(dummy.matrix.clone());

      // Parked scooters/bikes lining curb (clear of NPC sidewalk patrol x=±12.8!)
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0 || i < 4) {
        scooterEntries.push({
          x: side * 11.45,
          z: sz + (i % 2 === 0 ? -3.4 : 3.2),
          yaw: side > 0 ? Math.PI * 0.52 : -Math.PI * 0.52,
          color: [0xe2e8f0, 0xef4444, 0x1d4ed8, 0x1f2937, 0x10b981][i % 5],
        });
      }

      // Tangled overhead black electric wires crisscrossed between left & right shops!
      for (let w = 0; w < 3; w++) {
        const zOff = (w - 1) * 4.2;
        const yBase = 6.2 + w * 0.38;
        const sag = 0.65 + (w % 2) * 0.48;
        const x1 = -13.8, x2 = 13.8;
        for (let s = 0; s < 4; s++) {
          const t0 = s / 4, t1 = (s + 1) / 4;
          const y0 = yBase - Math.sin(t0 * Math.PI) * sag;
          const y1 = yBase - Math.sin(t1 * Math.PI) * sag;
          crossWireVerts.push(
            x1 + (x2 - x1) * t0, y0, sz + zOff + (w === 1 ? 2.6 * t0 : 0),
            x1 + (x2 - x1) * t1, y1, sz + zOff + (w === 1 ? 2.6 * t1 : 0)
          );
        }
      }

      // Scattered dust/debris clumps near kacchi patri edges
      for (let d = 0; d < 3; d++) {
        dummy.position.set(side * (10.1 + (d % 3) * 0.7), 0.08, sz - 5 + d * 4.8);
        dummy.rotation.set(0, d * 1.4 + i, 0);
        dummy.scale.set(0.5 + (d % 2) * 0.3, 0.13, 0.4);
        dummy.updateMatrix();
        debrisMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // GPU InstancedMesh: Blue plastic & colorful cloth awnings (1 draw call!)
  if (awningEntries.length) {
    const awnMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.05 });
    const awnInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), awnMat, awningEntries.length);
    const tc = new THREE.Color();
    awningEntries.forEach((e, idx) => {
      awnInst.setMatrixAt(idx, e.matrix);
      awnInst.setColorAt(idx, tc.setHex(e.color));
    });
    awnInst.instanceColor.needsUpdate = true;
    streetGroup.add(awnInst);
  }

  // GPU InstancedMesh: Balcony slabs & iron railings (2 draw calls!)
  if (balconyMatrices.length) {
    const balcInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stepMat, balconyMatrices.length);
    balconyMatrices.forEach((m, idx) => balcInst.setMatrixAt(idx, m));
    streetGroup.add(balcInst);
  }
  if (railingMatrices.length) {
    const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ironMat, railingMatrices.length);
    railingMatrices.forEach((m, idx) => railInst.setMatrixAt(idx, m));
    streetGroup.add(railInst);
  }

  // GPU InstancedMesh: Upper-floor glowing evening windows (1 draw call!)
  if (windowMatrices.length) {
    const winInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), winGlowMat, windowMatrices.length);
    windowMatrices.forEach((m, idx) => winInst.setMatrixAt(idx, m));
    streetGroup.add(winInst);
  }

  // GPU InstancedMesh: Rooftop black Sintex water tanks (1 draw call!)
  if (tankMatrices.length) {
    const tankGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.4, 12);
    const tankInst = new THREE.InstancedMesh(tankGeo, tankMat, tankMatrices.length);
    tankMatrices.forEach((m, idx) => tankInst.setMatrixAt(idx, m));
    streetGroup.add(tankInst);
  }

  // GPU InstancedMesh: Concrete curb strips (1 draw call)
  if (curbStripMatrices.length) {
    const curbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), curbMat, curbStripMatrices.length);
    curbStripMatrices.forEach((m, i) => curbInst.setMatrixAt(i, m));
    curbInst.receiveShadow = true;
    streetGroup.add(curbInst);
  }

  // GPU InstancedMesh: Edge dust/rubble debris (1 draw call)
  if (debrisMatrices.length) {
    const debInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.6, 0),
      new THREE.MeshStandardMaterial({ color: 0x9c8260, roughness: 0.96 }),
      debrisMatrices.length
    );
    debrisMatrices.forEach((m, i) => debInst.setMatrixAt(i, m));
    streetGroup.add(debInst);
  }

  // Tangled overhead electric wires (1 LineSegments draw call!)
  if (crossWireVerts.length) {
    const cwg = new THREE.BufferGeometry();
    cwg.setAttribute('position', new THREE.Float32BufferAttribute(crossWireVerts, 3));
    streetGroup.add(new THREE.LineSegments(cwg, new THREE.LineBasicMaterial({ color: 0x0b0f18 })));
  }

  // GPU InstancedMesh: Parked scooters/bikes lining curbs (3 draw calls total!)
  if (scooterEntries.length) {
    const scCount = scooterEntries.length;
    const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const sTireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const sBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.25 });

    const wheelInst = new THREE.InstancedMesh(wheelGeo, sTireMat, scCount * 2);
    const bodyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.46, 1.08), sBodyMat, scCount);
    const barInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.08, 0.08), sTireMat, scCount);
    const tc = new THREE.Color();

    scooterEntries.forEach((sc, idx) => {
      const cos = Math.cos(sc.yaw), sin = Math.sin(sc.yaw);
      const placeLocal = (lx, ly, lz, sx = 1, sy = 1, sz = 1) => {
        dummy.position.set(sc.x + lx * cos + lz * sin, ly, sc.z - lx * sin + lz * cos);
        dummy.rotation.set(0, sc.yaw, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
      };
      placeLocal(0, 0.26, -0.52);
      wheelInst.setMatrixAt(idx * 2, dummy.matrix);
      placeLocal(0, 0.26, 0.52);
      wheelInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
      placeLocal(0, 0.56, 0.06);
      bodyInst.setMatrixAt(idx, dummy.matrix);
      bodyInst.setColorAt(idx, tc.setHex(sc.color));
      placeLocal(0, 0.98, -0.44);
      barInst.setMatrixAt(idx, dummy.matrix);
    });
    bodyInst.instanceColor.needsUpdate = true;
    streetGroup.add(wheelInst, bodyInst, barInst);
  }

  worldGroup.add(streetGroup);

  return { lampPositions, curbMat, yellowLineMat };
}
