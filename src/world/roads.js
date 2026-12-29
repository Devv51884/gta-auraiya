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
  createYellowBlackKerbTexture,
  createSpeedBreakerTexture,
} from '../graphics/materials.js';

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
  ctx.fillText(hi, 256, sub ? 48 : 56);
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(en, 256, sub ? 90 : 104);
  if (sub) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText(sub, 256, 124);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 1000m x 1000m Auraiya terrain & connected road network from auraiyaRoadGraph.js:
 * - Weathered Indian PBR asphalt with tire-wear tracks & tar patches
 * - Dusty brown sandy road shoulders (kacchi patri)
 * - Yellow-black painted kerbs & dividers with small green shrubs & night reflectors
 * - Zebra crossings & rumble speed breakers at chaurahas
 * - MANDATORY 3 Elevated NH-19 Flyovers (Jalaun, Khanpur, Dayalpur) with circular piers,
 *   smooth sloped ramps, guardrails (height-filtered!), streetlights & underpass lighting
 * - ALL 3 Concrete Nehar Pul bridges across the Nehar canal (z = -342..-318)
 * - NH-19 green highway gantries, batched street lamps & drooping overhead wires
 */
export function buildRoadsAndTerrain(worldGroup, collision, materialLib, maxAniso = 4) {
  collision.grid.reserveAllRoads(2.0);
  const lampPositions = [];

  // 1) 1000m x 1000m Warm North-Indian Town Terrain Ground Plane
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x62804a, roughness: 0.96, metalness: 0.0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 140, WORLD_SIZE + 140, 48, 48), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  const urbanApron = new THREE.Mesh(
    new THREE.PlaneGeometry(820, 720),
    new THREE.MeshStandardMaterial({ color: 0x777976, roughness: 0.94, metalness: 0.02 })
  );
  urbanApron.rotation.x = -Math.PI / 2;
  urbanApron.position.set(0, -0.03, -20);
  urbanApron.receiveShadow = true;
  worldGroup.add(urbanApron);

  // 2) Original Indian Road PBR Materials
  const makeAsphaltMat = (repX, repY) => {
    const opts = { color: 0x3b414a, roughness: 0.85, metalness: 0.06 };
    if (materialLib?.asphaltPBR) {
      const amap = materialLib.asphaltPBR.map.clone();
      amap.repeat.set(repX, repY); amap.needsUpdate = true;
      const anorm = materialLib.asphaltPBR.normalMap.clone();
      anorm.repeat.set(repX, repY); anorm.needsUpdate = true;
      const arough = materialLib.asphaltPBR.roughnessMap.clone();
      arough.repeat.set(repX, repY); arough.needsUpdate = true;
      opts.map = amap;
      opts.normalMap = anorm;
      opts.normalScale = new THREE.Vector2(0.32, 0.32);
      opts.roughnessMap = arough;
      opts.roughness = 1.0;
      opts.color = 0xffffff;
    }
    return new THREE.MeshStandardMaterial(opts);
  };
  const asphaltHMat = makeAsphaltMat(6, 2);
  const asphaltVMat = makeAsphaltMat(2, 6);
  const deckAsphaltMat = makeAsphaltMat(4, 2);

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

  const kerbTex = createYellowBlackKerbTexture(maxAniso, 6);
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

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(isHoriz ? len : r.width, isHoriz ? r.width : len, isHoriz ? 12 : 2, isHoriz ? 2 : 12),
      mat
    );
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

  // 3) MANDATORY 3 ELEVATED NH-19 FLYOVERS (ONLY Jalaun, Khanpur, Dayalpur!)
  const flyoverBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xfde68a, emissiveIntensity: 0.75 });
  const flyoverUnderBulbMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, emissive: 0xfbbf24, emissiveIntensity: 0.65 });
  materialLib?.emissiveRegistry?.lamps?.push(flyoverBulbMat, flyoverUnderBulbMat);
  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 });

  for (const f of FLYOVERS) {
    const fg = new THREE.Group();
    const halfFlat = f.flatLen * 0.5;
    const rampHyp = Math.hypot(f.deckY, f.rampLen);
    const slopeAngle = Math.atan2(f.deckY, f.rampLen);

    // Central flat elevated deck (top surface exactly at y = f.deckY = 6.2m)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(f.flatLen, 1.1, f.w), concreteMat);
    deck.position.set(f.x, f.deckY - 0.55, f.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    fg.add(deck);

    // Asphalt driving layer on flat deck
    const deckTop = new THREE.Mesh(new THREE.PlaneGeometry(f.flatLen, f.w - 1.6), deckAsphaltMat);
    deckTop.rotation.x = -Math.PI / 2;
    deckTop.position.set(f.x, f.deckY + 0.02, f.z);
    deckTop.receiveShadow = true;
    fg.add(deckTop);

    // Sloped West (s=-1) & East (s=+1) approach ramps — fully drivable!
    for (const s of [-1, 1]) {
      const rx = f.x + s * (halfFlat + f.rampLen * 0.5);
      const rampBase = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.9, f.w), concreteMat);
      rampBase.position.set(rx, f.deckY * 0.5 - 0.45, f.z);
      rampBase.rotation.z = -s * slopeAngle;
      rampBase.castShadow = true;
      rampBase.receiveShadow = true;
      fg.add(rampBase);

      const rampTop = new THREE.Mesh(new THREE.PlaneGeometry(rampHyp, f.w - 1.6), deckAsphaltMat);
      rampTop.rotation.order = 'ZYX';
      rampTop.rotation.z = -s * slopeAngle;
      rampTop.rotation.x = -Math.PI / 2;
      rampTop.position.set(rx, f.deckY * 0.5 + 0.03, f.z);
      rampTop.receiveShadow = true;
      fg.add(rampTop);

      // Solid earth/concrete embankment side walls beneath ramp
      const wallShape = new THREE.Shape([
        new THREE.Vector2(s === -1 ? -f.rampLen : 0, 0),
        new THREE.Vector2(s === -1 ? 0 : f.rampLen, 0),
        new THREE.Vector2(s === -1 ? 0 : f.rampLen, s === -1 ? f.deckY : 0),
        new THREE.Vector2(s === -1 ? -f.rampLen : 0, s === -1 ? 0 : f.deckY),
      ]);
      const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: f.w - 0.6, bevelEnabled: false });
      wallGeo.translate(0, 0, -(f.w - 0.6) * 0.5);
      const embWall = new THREE.Mesh(wallGeo, pierMat);
      embWall.position.set(f.x + s * halfFlat, 0, f.z);
      embWall.receiveShadow = true;
      fg.add(embWall);

      // Ramp guardrails (visual + stepped elevated collider)
      for (const sz of [-1, 1]) {
        const rz = f.z + sz * (f.w * 0.5 - 0.45);
        const rRail = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 1.05, 0.72), kerbMat);
        rRail.position.set(rx, f.deckY * 0.5 + 0.5, rz);
        rRail.rotation.z = -s * slopeAngle;
        rRail.castShadow = true;
        fg.add(rRail);
        for (let step = 0; step < 3; step++) {
          const frac = (step + 0.5) / 3;
          const cxStep = f.x + s * (halfFlat + f.rampLen * frac);
          const cyStep = f.deckY * (1 - frac);
          collision.addCenterBox(cxStep, rz, f.rampLen / 3, 0.85, cyStep + 2.2, 'Flyover Ramp Rail', 'static', null, Math.max(0.2, cyStep - 0.4));
        }
      }
      // Solid lower ramp abutment block so ground cars can't clip inside the solid concrete wall
      collision.addCenterBox(f.x + s * (halfFlat + f.rampLen * 0.25), f.z, f.rampLen * 0.48, f.w - 0.6, f.deckY * 0.65, 'Flyover Ramp Wall');
    }

    // Flat deck crash barrier guardrails & reflectors (height-filtered minY = deckY - 0.4!)
    for (const sz of [-1, 1]) {
      const rz = f.z + sz * (f.w * 0.5 - 0.45);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(f.flatLen, 1.15, 0.75), kerbMat);
      rail.position.set(f.x, f.deckY + 0.55, rz);
      rail.castShadow = true;
      fg.add(rail);
      collision.addCenterBox(f.x, rz, f.flatLen, 0.9, f.deckY + 2.6, 'Flyover Railing', 'static', null, f.deckY - 0.4);

      for (let px = f.x - halfFlat + 4; px <= f.x + halfFlat - 4; px += 8) {
        const ref = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.82), reflectorMat);
        ref.position.set(px, f.deckY + 0.95, rz);
        fg.add(ref);
      }
      // Flyover streetlights along top deck edges
      for (const lx of [f.x - 20, f.x, f.x + 20]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), railSteelMat);
        pole.position.set(lx, f.deckY + 2.6, rz);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.36), flyoverBulbMat);
        bulb.position.set(lx, f.deckY + 5.15, rz - sz * 0.7);
        fg.add(pole, bulb);
      }
    }

    // Painted flyover signboard banner on both N & S faces
    const bannerMat = new THREE.MeshStandardMaterial({
      map: createRoadSignTexture(f.hi, f.en, '#14532d', '#fde047', 'NH-19 OVERBRIDGE • KANPUR ↔ ETAWAH'),
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
      roughness: 0.45,
    });
    materialLib?.emissiveRegistry?.signboards?.push(bannerMat);
    const bN = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.85), bannerMat);
    bN.position.set(f.x, f.deckY - 0.1, f.z - f.w * 0.5 - 0.12); bN.rotation.y = Math.PI;
    const bS = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.85), bannerMat);
    bS.position.set(f.x, f.deckY - 0.1, f.z + f.w * 0.5 + 0.12);
    fg.add(bN, bS);

    // Sturdy circular concrete piers placed cleanly OUTSIDE the N-S underpass lane (dx = ±13.5, ±27)!
    for (const pxOff of [-27, -13.5, 13.5, 27]) {
      for (const pzOff of [-6.8, 6.8]) {
        const px = f.x + pxOff;
        const pz = f.z + pzOff;
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, f.deckY - 0.6, 14), pierMat);
        pier.position.set(px, (f.deckY - 0.6) * 0.5, pz);
        pier.castShadow = true;
        pier.receiveShadow = true;
        fg.add(pier);
        collision.addCircle(px, pz, 1.15, f.deckY, 'Flyover Pier');
      }
      // Cross pier cap beam
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, f.w - 1.2), concreteMat);
      cap.position.set(f.x + pxOff, f.deckY - 1.1, f.z);
      fg.add(cap);
    }

    // Subtle warm underpass ceiling lamps so driving UNDER the flyover at night feels alive
    for (const ux of [-8, 0, 8]) {
      for (const uz of [-5.5, 5.5]) {
        const ub = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.4), flyoverUnderBulbMat);
        ub.position.set(f.x + ux, f.deckY - 1.12, f.z + uz);
        fg.add(ub);
      }
    }

    worldGroup.add(fg);
  }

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

  return { lampPositions, curbMat, yellowLineMat };
}
