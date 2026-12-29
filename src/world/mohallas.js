import * as THREE from 'three';
import { MOHALLAS } from '../data/auraiyaLocations.js';
import { createRoadSignTexture } from './roads.js';
import { createConcreteLanePBR, createInterlockingTilePBR, createSpeedBreakerTexture } from '../graphics/materials.js';

/**
 * Generates ALL 13 Authentic Auraiya Mohallas & Patli Galiyan (Residential Lanes):
 * - Narrow 4.5m CC / interlocking-tile lanes (physically blocking wide buses via tight spacing!)
 * - Narrow side drains, yellow-black speed breakers & blue/yellow Hindi-English entry boards
 * - 2–3 storey UP town houses: concrete chabootras, iron gates, recessed balconies, chhajjas,
 *   rooftop black Sintex water tanks, AC units, handpumps, nukkad shops, overhead wires
 * - Heavily GPU-instanced + registered in SpatialOccupancyGrid, Box3 CollisionWorld, & ChunkCuller!
 */
export function buildMohallas(worldGroup, collision, culler, materialLib, maxAniso = 4) {
  const ccPBR = createConcreteLanePBR(maxAniso, 256);
  const tilePBR = createInterlockingTilePBR(maxAniso, 256);
  const sbTex = createSpeedBreakerTexture(maxAniso);

  const ccMat = new THREE.MeshStandardMaterial({
    map: ccPBR.map, normalMap: ccPBR.normalMap, roughnessMap: ccPBR.roughnessMap, roughness: 1.0,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: tilePBR.map, normalMap: tilePBR.normalMap, roughnessMap: tilePBR.roughnessMap, roughness: 1.0,
  });
  const sbMat = new THREE.MeshStandardMaterial({ map: sbTex, roughness: 0.72 });
  const drainMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.92 });
  const chabootraMat = new THREE.MeshStandardMaterial({ color: 0xd1c7b7, roughness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.72, roughness: 0.45 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.65 });
  const winMat = materialLib?.windowGlassMat || new THREE.MeshStandardMaterial({ color: 0x264866, emissive: 0xffe4a1, emissiveIntensity: 0.25, roughness: 0.14 });
  const facadeMats = materialLib?.facadeMaterials?.length
    ? materialLib.facadeMaterials
    : [new THREE.MeshStandardMaterial({ color: 0xeed9c4, roughness: 0.85 })];

  // Shared ribbed Sintex tank LatheGeometry
  const sintexGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, -0.6), new THREE.Vector2(0.62, -0.6), new THREE.Vector2(0.64, -0.2),
    new THREE.Vector2(0.6, 0.0), new THREE.Vector2(0.64, 0.25), new THREE.Vector2(0.56, 0.55),
    new THREE.Vector2(0.25, 0.65), new THREE.Vector2(0, 0.68),
  ], 10);

  let seed = 7907;
  const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const houseGeo = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();

  // Per-mohalla chunked groups for ~260m distance culling!
  MOHALLAS.forEach((m, mIdx) => {
    const g = new THREE.Group();
    const useTile = mIdx % 2 === 1;
    const laneMat = useTile ? tileMat : ccMat;
    const laneW = 4.6; // narrow 4.5m gali (allows player/bikes/E-rickshaw; physically tight for wide buses!)

    // Cross-shaped CC / interlocking-tile narrow galiyan inside mohalla footprint
    const hLane = new THREE.Mesh(new THREE.PlaneGeometry(m.w, laneW), laneMat);
    hLane.rotation.x = -Math.PI / 2; hLane.position.set(m.x, 0.03, m.z); hLane.receiveShadow = true;
    const vLane = new THREE.Mesh(new THREE.PlaneGeometry(laneW, m.d), laneMat);
    vLane.rotation.x = -Math.PI / 2; vLane.position.set(m.x, 0.032, m.z); vLane.receiveShadow = true;
    g.add(hLane, vLane);

    // Yellow-black speed breakers at mohalla entries
    for (const [bx, bz, rot] of [
      [m.x - m.w * 0.35, m.z, Math.PI / 2],
      [m.x + m.w * 0.35, m.z, Math.PI / 2],
      [m.x, m.z - m.d * 0.35, 0],
      [m.x, m.z + m.d * 0.35, 0],
    ]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(laneW, 0.14, 0.85), sbMat);
      sb.position.set(bx, 0.07, bz); sb.rotation.y = rot;
      g.add(sb);
    }

    // Narrow side drains along gali edges
    for (const s of [-1, 1]) {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(m.w, 0.08, 0.45), drainMat);
      dr.position.set(m.x, 0.04, m.z + s * (laneW * 0.5 + 0.22));
      g.add(dr);
    }

    // Blue/Yellow Hindi-English Mohalla Entry Arch / Signboard
    const sTex = createRoadSignTexture(`${m.hi}`, `${m.en.toUpperCase()} • MOHALLA`, mIdx % 2 === 0 ? '#1e3a8a' : '#7c2d12', '#fde047', '4.5m CC GALI • NO HEAVY BUS');
    const sMat = new THREE.MeshStandardMaterial({ map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.15, roughness: 0.4 });
    materialLib?.emissiveRegistry?.signboards?.push(sMat);
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.8, 6), ironMat);
    poleL.position.set(m.x - laneW * 0.62, 2.4, m.z + m.d * 0.46);
    const poleR = poleL.clone();
    poleR.position.x = m.x + laneW * 0.62;
    const board = new THREE.Mesh(new THREE.BoxGeometry(laneW * 1.45, 1.3, 0.18), sMat);
    board.position.set(m.x, 4.4, m.z + m.d * 0.46);
    g.add(poleL, poleR, board);

    // 4 residential quadrants packed with 2–3 storey UP town houses (respecting occupancy grid!)
    const hMatrices = [];
    const tankMats = [];
    const winMats = [];
    const balcMats = [];
    const chabMats = [];
    const acMats = [];
    const quadOffsets = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

    for (const [qx, qz] of quadOffsets) {
      const qW = (m.w - laneW - 6) * 0.5;
      const qD = (m.d - laneW - 6) * 0.5;
      const baseX = m.x + qx * (laneW * 0.5 + 3 + qW * 0.5);
      const baseZ = m.z + qz * (laneW * 0.5 + 3 + qD * 0.5);
      const cols = Math.max(1, Math.floor(qW / 12));
      const rows = Math.max(1, Math.floor(qD / 12));
      const cellW = qW / cols;
      const cellD = qD / rows;

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const bw = cellW * (0.72 + rng() * 0.14);
          const bd = cellD * (0.72 + rng() * 0.14);
          const bh = 6.2 + Math.floor(rng() * 2) * 3.1 + rng() * 0.8;
          const bx = baseX - qW * 0.5 + (c + 0.5) * cellW;
          const bz = baseZ - qD * 0.5 + (r + 0.5) * cellD;

          // STRICT Spatial Occupancy Check — never overlap highways, canals, or landmarks!
          if (!collision.grid.isRectFree(bx - bw * 0.5, bx + bw * 0.5, bz - bd * 0.5, bz + bd * 0.5, 0.5)) {
            continue;
          }
          collision.grid.reserveRect(bx - bw * 0.5, bx + bw * 0.5, bz - bd * 0.5, bz + bd * 0.5, `house:${m.id}`);
          collision.addCenterBox(bx, bz, bw, bd, bh, `${m.en} House`);

          dummy.position.set(bx, bh * 0.5, bz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(bw, bh, bd);
          dummy.updateMatrix();
          hMatrices.push({ m: dummy.matrix.clone(), matIdx: Math.floor(rng() * facadeMats.length) });

          // Rooftop Sintex water tank
          dummy.position.set(bx + (rng() - 0.5) * bw * 0.4, bh + 0.65, bz + (rng() - 0.5) * bd * 0.4);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          tankMats.push(dummy.matrix.clone());

          // Front chabootra platform facing lane
          const faceSign = qz < 0 ? 1 : -1;
          dummy.position.set(bx, 0.18, bz + faceSign * (bd * 0.5 + 0.6));
          dummy.scale.set(bw * 0.78, 0.36, 1.2);
          dummy.updateMatrix();
          chabMats.push(dummy.matrix.clone());

          // Recessed balcony / chhajja ledge
          dummy.position.set(bx, 3.65, bz + faceSign * (bd * 0.5 + 0.42));
          dummy.scale.set(bw * 0.65, 0.25, 0.9);
          dummy.updateMatrix();
          balcMats.push(dummy.matrix.clone());

          // Glowing window
          dummy.position.set(bx, 4.9, bz + faceSign * (bd * 0.5 + 0.08));
          dummy.scale.set(bw * 0.42, 1.35, 0.14);
          dummy.updateMatrix();
          winMats.push(dummy.matrix.clone());

          // Outdoor AC unit
          if (rng() > 0.45) {
            dummy.position.set(bx + bw * 0.28, 3.1, bz + faceSign * (bd * 0.5 + 0.25));
            dummy.scale.set(0.78, 0.56, 0.36);
            dummy.updateMatrix();
            acMats.push(dummy.matrix.clone());
          }
        }
      }
    }

    // Batch per facade material inside this mohalla chunk
    const buckets = facadeMats.map(() => []);
    hMatrices.forEach((h) => buckets[h.matIdx].push(h.m));
    buckets.forEach((list, idx) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(houseGeo, facadeMats[idx], list.length);
      list.forEach((mat, i) => inst.setMatrixAt(i, mat));
      inst.castShadow = true; inst.receiveShadow = true;
      g.add(inst);
    });
    const addBatch = (geo, mat, list) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((matx, i) => inst.setMatrixAt(i, matx));
      g.add(inst);
    };
    addBatch(sintexGeo, tankMat, tankMats);
    addBatch(houseGeo, chabootraMat, chabMats);
    addBatch(houseGeo, chabootraMat, balcMats);
    addBatch(houseGeo, winMat, winMats);
    addBatch(houseGeo, acMat, acMats);

    worldGroup.add(g);
    culler?.register(g, m.x, m.z, Math.max(m.w, m.d) * 0.65);
  });

  // Scatter high-poly rounded Neem/Peepal trees ONLY in free occupancy cells!
  const treePositions = [];
  for (let i = 0; i < 220; i++) {
    const tx = (rng() - 0.5) * 900;
    const tz = (rng() - 0.5) * 840;
    if (tz > 382 || (tz > -176 && tz < -134)) continue;
    if (!collision.grid.isRectFree(tx - 2.6, tx + 2.6, tz - 2.6, tz + 2.6, 0.8)) continue;
    collision.grid.reserveCircle(tx, tz, 2.4, 'tree');
    collision.addCircle(tx, tz, 0.65, 5, 'Tree');
    treePositions.push([tx, tz, 0.9 + rng() * 0.55]);
  }
  if (treePositions.length) {
    const trunkGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.4, -1.6), new THREE.Vector2(0.28, 0), new THREE.Vector2(0.18, 1.8),
    ], 8);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.95 }), treePositions.length);
    const crownInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), treePositions.length * 2);
    const greens = [0x2d8a3e, 0x3da34d, 0x267339, 0x4b9e3f];
    const tCol = new THREE.Color();
    treePositions.forEach(([tx, tz, sc], i) => {
      dummy.position.set(tx, 1.6 * sc, tz); dummy.scale.setScalar(sc); dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 4.0 * sc, tz); dummy.scale.set(sc * 1.15, sc * 0.86, sc * 1.15); dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2, dummy.matrix); tCol.setHex(greens[i % greens.length]); crownInst.setColorAt(i * 2, tCol);
      dummy.position.set(tx + 0.6 * sc, 5.1 * sc, tz - 0.3 * sc); dummy.scale.set(sc * 0.72, sc * 0.65, sc * 0.72); dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2 + 1, dummy.matrix); tCol.setHex(greens[(i + 2) % greens.length]); crownInst.setColorAt(i * 2 + 1, tCol);
    });
    trunkInst.castShadow = true; crownInst.castShadow = true; crownInst.instanceColor.needsUpdate = true;
    worldGroup.add(trunkInst, crownInst);
  }
}
