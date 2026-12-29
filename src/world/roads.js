import * as THREE from 'three';
import { WORLD_SIZE, ROADS, WATER_BODIES, GAMEPLAY_MARKERS } from '../data/auraiyaLocations.js';
import { createDirtPatriPBR } from '../graphics/materials.js';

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
 * Builds the 1000m x 1000m Auraiya ground plane, all roads, highways, Nehar canal,
 * sloped embankments, concrete Nehar Pul bridge, Nehar Patri dirt tracks,
 * Yamuna sandy banks, Jersey median barriers, overhead gantries, instanced street lamps,
 * and drooping power lines.
 */
export function buildRoadsAndTerrain(worldGroup, collision, materialLib, maxAniso = 4) {
  collision.grid.reserveAllRoads(2.0);
  const lampPositions = [];

  // 1) 1000m x 1000m Warm North-Indian Town Terrain Ground Plane
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x62804a, roughness: 0.96, metalness: 0.0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 120, WORLD_SIZE + 120, 48, 48), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Subtle urban concrete apron across central Auraiya core
  const urbanApron = new THREE.Mesh(
    new THREE.PlaneGeometry(780, 680),
    new THREE.MeshStandardMaterial({ color: 0x767a7e, roughness: 0.94, metalness: 0.02 })
  );
  urbanApron.rotation.x = -Math.PI / 2;
  urbanApron.position.set(0, -0.03, 0);
  urbanApron.receiveShadow = true;
  worldGroup.add(urbanApron);

  // 2) Shared Asphalt & Dirt PBR Materials
  const asphaltOpts = { color: 0x3b414a, roughness: 0.85, metalness: 0.06 };
  if (materialLib?.asphaltPBR) {
    const amap = materialLib.asphaltPBR.map.clone();
    amap.repeat.set(6, 2); amap.needsUpdate = true;
    const anorm = materialLib.asphaltPBR.normalMap.clone();
    anorm.repeat.set(6, 2); anorm.needsUpdate = true;
    const arough = materialLib.asphaltPBR.roughnessMap.clone();
    arough.repeat.set(6, 2); arough.needsUpdate = true;
    asphaltOpts.map = amap;
    asphaltOpts.normalMap = anorm;
    asphaltOpts.normalScale = new THREE.Vector2(0.28, 0.28);
    asphaltOpts.roughnessMap = arough;
    asphaltOpts.roughness = 1.0;
    asphaltOpts.color = 0xffffff;
  }
  const asphaltMat = new THREE.MeshStandardMaterial(asphaltOpts);

  const dirtPBR = createDirtPatriPBR(maxAniso, 256);
  const dirtMat = new THREE.MeshStandardMaterial({
    map: dirtPBR.map,
    normalMap: dirtPBR.normalMap,
    roughnessMap: dirtPBR.roughnessMap,
    roughness: 1.0,
  });

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.9 });

  // Build every road corridor strictly from ROADS Single Source of Truth!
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
  const dividerMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.88 });

  const dividerMatrices = [];
  const dashMatrices = [];
  const dummy = new THREE.Object3D();

  for (const r of ROADS) {
    const isHoriz = Math.abs(r.z2 - r.z1) < Math.abs(r.x2 - r.x1);
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const cx = (r.x1 + r.x2) * 0.5;
    const cz = (r.z1 + r.z2) * 0.5;
    const mat = r.tier === 'dirt' ? dirtMat : asphaltMat;

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(isHoriz ? len : r.width, isHoriz ? r.width : len, isHoriz ? 16 : 4, isHoriz ? 4 : 16),
      mat
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(cx, r.tier === 'dirt' ? 0.03 : r.tier === 'highway' ? 0.025 : 0.015, cz);
    roadMesh.receiveShadow = true;
    worldGroup.add(roadMesh);

    // Subtle edge stripes & dashes on paved roads
    if (r.tier !== 'dirt') {
      const dashStep = 14;
      const count = Math.floor(len / dashStep);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const px = r.x1 + (r.x2 - r.x1) * t;
        const pz = r.z1 + (r.z2 - r.z1) * t;
        // Skip dashes inside intersections / canal water
        if (Math.hypot(px, pz) < 28 || Math.hypot(px, pz - 215) < 30 || Math.hypot(px - 235, pz + 245) < 24 || (pz > -172 && pz < -138 && !isHoriz)) continue;
        dummy.position.set(px, 0.04, pz);
        dummy.rotation.set(-Math.PI / 2, 0, isHoriz ? 0 : Math.PI / 2);
        dummy.scale.set(4.5, 0.35, 1);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }

      // Solid raised median barriers on highways / divided roads (with clear gaps at junctions!)
      if (r.median) {
        const segLen = 22;
        const segs = Math.floor(len / segLen);
        for (let i = 0; i < segs; i++) {
          const t = (i + 0.5) / segs;
          const px = r.x1 + (r.x2 - r.x1) * t;
          const pz = r.z1 + (r.z2 - r.z1) * t;
          // Leave clean gaps at EVERY major crossing & Nehar Pul bridge
          const nearChowk =
            Math.hypot(px, pz) < 38 ||
            Math.hypot(px, pz - 215) < 42 ||
            Math.hypot(px - 235, pz + 245) < 38 ||
            Math.hypot(px + 220, pz + 65) < 30 ||
            Math.hypot(px + 145, pz) < 28 ||
            Math.hypot(px + 145, pz + 310) < 34 ||
            Math.hypot(px - 235, pz) < 28 ||
            Math.hypot(px - 235, pz - 215) < 34 ||
            Math.hypot(px - 235, pz + 310) < 34 ||
            Math.hypot(px + 220, pz - 215) < 30 ||
            Math.hypot(px + 220, pz + 310) < 30 ||
            Math.hypot(px - 76, pz) < 26 ||
            Math.hypot(px + 145, pz + 155) < 28 ||
            (pz > -182 && pz < -130);
          if (nearChowk) continue;

          dummy.position.set(px, 0, pz);
          dummy.rotation.set(0, isHoriz ? 0 : Math.PI / 2, 0);
          dummy.scale.set(16, 1, 1);
          dummy.updateMatrix();
          dividerMatrices.push(dummy.matrix.clone());

          if (isHoriz) collision.addCenterBox(px, pz, 16, 1.04, 0.72, 'Highway Divider');
          else collision.addCenterBox(px, pz, 1.04, 16, 0.72, 'Highway Divider');
        }
      }

      // Street lamp positions along highways & main roads
      const lampStep = r.tier === 'highway' ? 56 : 52;
      const lCount = Math.floor(len / lampStep);
      for (let i = 1; i < lCount; i++) {
        const t = i / lCount;
        const px = r.x1 + (r.x2 - r.x1) * t;
        const pz = r.z1 + (r.z2 - r.z1) * t;
        if (Math.hypot(px, pz) < 28 || (pz > -176 && pz < -134)) continue;
        const side = i % 2 === 0 ? 1 : -1;
        const offset = r.width * 0.5 + 1.8;
        lampPositions.push(isHoriz ? [px, pz + side * offset] : [px + side * offset, pz]);
      }
    }
  }

  // Batch dashes (1 draw call!)
  if (dashMatrices.length) {
    const dashInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lineMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
    worldGroup.add(dashInst);
  }

  // Batch Jersey barriers (1 draw call!)
  if (dividerMatrices.length) {
    const divInst = new THREE.InstancedMesh(jerseyGeo, dividerMat, dividerMatrices.length);
    dividerMatrices.forEach((m, i) => divInst.setMatrixAt(i, m));
    divInst.castShadow = true;
    divInst.receiveShadow = true;
    worldGroup.add(divInst);
  }

  // 3) Nehar Canal Embankments + Yamuna River Sandy Banks (Water itself rendered with planar Reflector!)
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

  // Satti Talab stepped pond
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

  // 4) Solid Concrete Nehar Pul (Bridge on Phaphund Road at x=-145, z=-155)
  const br = GAMEPLAY_MARKERS.bridges[0];
  const brGroup = new THREE.Group();
  const deckLen = br.l - br.rampL * 2;
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const reflectorMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.65 });
  materialLib?.emissiveRegistry?.signboards?.push(reflectorMat);

  // Flat central span
  const deck = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.6, deckLen), deckMat);
  deck.position.set(br.x, br.deckY - 0.3, br.z);
  deck.castShadow = true;
  deck.receiveShadow = true;
  brGroup.add(deck);

  // Sloped North & South approach ramps
  const rampSlopeAngle = Math.atan2(br.deckY, br.rampL);
  const rampHyp = Math.hypot(br.deckY, br.rampL);
  for (const s of [-1, 1]) {
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.45, rampHyp), deckMat);
    rMesh.position.set(br.x, br.deckY * 0.5 - 0.22, br.z + s * (deckLen * 0.5 + br.rampL * 0.5));
    rMesh.rotation.x = s * rampSlopeAngle;
    rMesh.receiveShadow = true;
    brGroup.add(rMesh);
  }
  // Bridge concrete parapet railings & glowing yellow night reflectors
  for (const sx of [-1, 1]) {
    const rx = br.x + sx * (br.w * 0.5 - 0.35);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, deckLen + 2), railMat);
    rail.position.set(rx, br.deckY + 0.65, br.z);
    rail.castShadow = true;
    brGroup.add(rail);
    collision.addCenterBox(rx, br.z, 0.75, br.l - 4, 3.8, 'Nehar Pul Railing');
    for (let pz = br.z - deckLen * 0.45; pz <= br.z + deckLen * 0.45; pz += 4.2) {
      const ref = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.45), reflectorMat);
      ref.position.set(rx, br.deckY + 1.15, pz);
      brGroup.add(ref);
    }
  }
  // Bridge pillars anchored in canal bed
  for (const px of [br.x - 6, br.x + 6]) {
    for (const pz of [br.z - 6, br.z + 6]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, br.deckY + 1.2, 12), railMat);
      pier.position.set(px, (br.deckY - 1.0) * 0.5, pz);
      brGroup.add(pier);
    }
  }
  worldGroup.add(brGroup);

  // 5) NH-19 Green Overhead Highway Gantries ("Kanpur ← | → Etawah")
  function addHighwayGantry(gx, gz, rotY, width, hi, en, sub) {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    g.rotation.y = rotY;
    const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.38 });
    for (const sx of [-width * 0.5, width * 0.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 9.2, 10), steel);
      p.position.set(sx, 4.6, 0);
      g.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.4, 0.4), steel);
    bar.position.set(0, 8.8, 0);
    const tex = createRoadSignTexture(hi, en, '#14532d', '#ffffff', sub);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16, roughness: 0.4 });
    materialLib?.emissiveRegistry?.signboards?.push(mat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(Math.min(width - 2, 13.5), 2.8, 0.22), mat);
    board.position.set(0, 8.4, 0);
    g.add(bar, board);
    worldGroup.add(g);
  }
  addHighwayGantry(-180, -310, Math.PI / 2, 30, '← कानपुर / औरैया', 'KANPUR ← | → ETAWAH', 'NH-19 FOUR-LANE HIGHWAY');
  addHighwayGantry(140, -310, Math.PI / 2, 30, '← कानपुर (165 KM)', 'ETAWAH (60 KM) →', 'NH-19 • UP 79');

  // 6) Batched Street Lamp Posts + Glowing LED Heads (only 3 draw calls for entire 1000m city!)
  const polePts = [
    new THREE.Vector2(0.24, -3.4),
    new THREE.Vector2(0.2, -2.7),
    new THREE.Vector2(0.12, -2.3),
    new THREE.Vector2(0.1, 1.2),
    new THREE.Vector2(0.07, 3.4),
  ];
  const poleInst = new THREE.InstancedMesh(new THREE.LatheGeometry(polePts, 10), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 }), lampPositions.length);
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

  // Drooping overhead wires merged into 1 LineSegments draw call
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
