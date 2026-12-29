import * as THREE from 'three';
import { MOHALLAS } from '../data/auraiyaLocations.js';
import { createRoadSignTexture } from './roads.js';
import { createConcreteLanePBR, createInterlockingTilePBR, createSpeedBreakerTexture } from '../graphics/materials.js';
import { createBuildingSharedAssets, buildBuildingArchetype } from './buildings.js';

/**
 * Generates ALL 13 Authentic Auraiya Mohallas & Patli Galiyan:
 * - Uses ALL 8 distinct Indian building archetypes from src/world/buildings.js (zero copy-paste!)
 * - Narrow 4.6m grey CC / red-grey interlocking-brick lanes with side drains & rumble speed breakers
 * - Blue/yellow Hindi-English mohalla entry boards & occupancy-checked rounded Neem/Peepal trees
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
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.72, roughness: 0.45 });
  const assets = createBuildingSharedAssets(materialLib);

  let seed = 7919;
  const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  MOHALLAS.forEach((m, mIdx) => {
    const g = new THREE.Group();
    // Winding tedhi-medhi 4.5m CC / interlocking brick-tile galiyan using CatmullRomCurve3 ribbon meshes!
    const laneMat = mIdx % 2 === 1 ? tileMat : ccMat;
    const laneW = 4.5;
    const makeCurvedRibbon = (pts, width, yOff) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const segs = 16;
      const positions = [];
      const uvs = [];
      const indices = [];
      let distAcc = 0;
      let prevPt = curve.getPoint(0);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = curve.getPoint(t);
        if (i > 0) distAcc += p.distanceTo(prevPt);
        prevPt = p;
        const tan = curve.getTangent(t);
        const nx = -tan.z;
        const nz = tan.x;
        positions.push(
          p.x - nx * width * 0.5, yOff, p.z - nz * width * 0.5,
          p.x + nx * width * 0.5, yOff, p.z + nz * width * 0.5
        );
        const vCoord = distAcc / 4.0; // world-space UV: 1 repeat per 4m
        uvs.push(0, vCoord, width / 4.0, vCoord);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, laneMat);
      mesh.receiveShadow = true;
      return mesh;
    };

    const wig = (mIdx % 2 === 0 ? 1 : -1) * 3.8;
    const hLane = makeCurvedRibbon([
      new THREE.Vector3(m.x - m.w * 0.5, 0, m.z + wig * 0.4),
      new THREE.Vector3(m.x - m.w * 0.18, 0, m.z - wig),
      new THREE.Vector3(m.x + m.w * 0.16, 0, m.z + wig * 0.85),
      new THREE.Vector3(m.x + m.w * 0.5, 0, m.z - wig * 0.35),
    ], laneW, 0.03);
    const vLane = makeCurvedRibbon([
      new THREE.Vector3(m.x - wig * 0.3, 0, m.z - m.d * 0.5),
      new THREE.Vector3(m.x + wig * 0.9, 0, m.z - m.d * 0.16),
      new THREE.Vector3(m.x - wig * 0.75, 0, m.z + m.d * 0.18),
      new THREE.Vector3(m.x, 0, m.z + m.d * 0.5),
    ], laneW, 0.034);
    g.add(hLane, vLane);

    // Rumble speed breakers
    for (const [bx, bz, rot] of [
      [m.x - m.w * 0.34, m.z, Math.PI / 2],
      [m.x + m.w * 0.34, m.z, Math.PI / 2],
      [m.x, m.z - m.d * 0.34, 0],
      [m.x, m.z + m.d * 0.34, 0],
    ]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(laneW, 0.14, 0.85), sbMat);
      sb.position.set(bx, 0.07, bz); sb.rotation.y = rot;
      g.add(sb);
    }

    // Side drains
    for (const s of [-1, 1]) {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(m.w, 0.08, 0.42), drainMat);
      dr.position.set(m.x, 0.04, m.z + s * (laneW * 0.5 + 0.21));
      g.add(dr);
    }

    // Blue/Yellow Hindi-English entry board
    const sTex = createRoadSignTexture(`${m.hi}`, `${m.en.toUpperCase()}`, mIdx % 2 === 0 ? '#1e3a8a' : '#7c2d12', '#fde047', '4.6m CC GALI • MOHALLA');
    const sMat = new THREE.MeshStandardMaterial({ map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.15, roughness: 0.4 });
    materialLib?.emissiveRegistry?.signboards?.push(sMat);
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.8, 6), ironMat);
    poleL.position.set(m.x - laneW * 0.62, 2.4, m.z + m.d * 0.46);
    const poleR = poleL.clone(); poleR.position.x = m.x + laneW * 0.62;
    const board = new THREE.Mesh(new THREE.BoxGeometry(laneW * 1.45, 1.3, 0.18), sMat);
    board.position.set(m.x, 4.4, m.z + m.d * 0.46);
    g.add(poleL, poleR, board);

    // Populate 4 quadrants using diverse 8 building archetypes!
    const quadOffsets = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    let bCounter = mIdx * 7;

    // Give historic mohallas (Homeganj, Satteshwar, Padheen Darwaza) more havelis & brick houses!
    const isHistoric = ['homeganj', 'satteshwar', 'padheen_darwaza', 'kakrahi_bazaar'].includes(m.id);

    for (const [qx, qz] of quadOffsets) {
      const qW = (m.w - laneW - 7) * 0.5;
      const qD = (m.d - laneW - 7) * 0.5;
      const baseX = m.x + qx * (laneW * 0.5 + 3.5 + qW * 0.5);
      const baseZ = m.z + qz * (laneW * 0.5 + 3.5 + qD * 0.5);
      const cols = Math.max(1, Math.floor(qW / 14));
      const rows = Math.max(1, Math.floor(qD / 14));
      const cellW = qW / cols;
      const cellD = qD / rows;

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const bw = cellW * (0.7 + rng() * 0.15);
          const bd = cellD * (0.68 + rng() * 0.14);
          const bh = 5.4 + Math.floor(rng() * 3) * 2.8 + rng() * 0.8;
          const bx = baseX - qW * 0.5 + (c + 0.5) * cellW;
          const bz = baseZ - qD * 0.5 + (r + 0.5) * cellD;

          if (!collision.grid.isRectFree(bx - bw * 0.5, bx + bw * 0.5, bz - bd * 0.5, bz + bd * 0.5, 0.8)) {
            continue;
          }
          collision.grid.reserveRect(bx - bw * 0.5, bx + bw * 0.5, bz - bd * 0.5, bz + bd * 0.5, `bldg:${m.id}`);
          collision.addCenterBox(bx, bz, bw, bd, bh, `${m.en} Building`);

          // Mix archetypes naturally (zero copy-paste!)
          const archPool = isHistoric ? [0, 6, 2, 5, 6, 3, 2, 7] : [1, 2, 3, 4, 5, 0, 7, 1];
          const archIdx = archPool[bCounter % archPool.length];
          bCounter++;

          const bMesh = buildBuildingArchetype(archIdx, bw, bd, bh, assets, bCounter);
          bMesh.position.set(bx, 0, bz);
          bMesh.rotation.y = qz < 0 ? 0 : Math.PI;
          g.add(bMesh);
        }
      }
    }

    worldGroup.add(g);
    culler?.register(g, m.x, m.z, Math.max(m.w, m.d) * 0.68);
  });

  // Scatter GPU-instanced varied Neem / Peepal trees ONLY in free occupancy cells!
  const treePositions = [];
  for (let i = 0; i < 240; i++) {
    const tx = (rng() - 0.5) * 920;
    const tz = (rng() - 0.5) * 840;
    if (tz > 390 || (tz > -346 && tz < -314) || (tz > -280 && tz < -200)) continue;
    if (!collision.grid.isRectFree(tx - 2.8, tx + 2.8, tz - 2.8, tz + 2.8, 0.9)) continue;
    collision.grid.reserveCircle(tx, tz, 2.5, 'tree');
    collision.addCircle(tx, tz, 0.68, 5, 'Tree');
    treePositions.push([tx, tz, 0.85 + rng() * 0.65]);
  }
  if (treePositions.length) {
    const dummy = new THREE.Object3D();
    const trunkGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.42, -1.6), new THREE.Vector2(0.3, 0), new THREE.Vector2(0.18, 1.8),
    ], 10);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.94 }), treePositions.length);
    const crownInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.1, 12, 9), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), treePositions.length * 2);
    const greens = [0x2d8a3e, 0x3da34d, 0x267339, 0x4b9e3f, 0x358237];
    const tCol = new THREE.Color();
    treePositions.forEach(([tx, tz, sc], i) => {
      dummy.position.set(tx, 1.6 * sc, tz); dummy.scale.setScalar(sc); dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 4.0 * sc, tz); dummy.scale.set(sc * 1.18, sc * 0.86, sc * 1.18); dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2, dummy.matrix); tCol.setHex(greens[i % greens.length]); crownInst.setColorAt(i * 2, tCol);
      dummy.position.set(tx + 0.6 * sc, 5.15 * sc, tz - 0.35 * sc); dummy.scale.set(sc * 0.72, sc * 0.64, sc * 0.72); dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2 + 1, dummy.matrix); tCol.setHex(greens[(i + 2) % greens.length]); crownInst.setColorAt(i * 2 + 1, tCol);
    });
    trunkInst.castShadow = true; crownInst.castShadow = true; crownInst.instanceColor.needsUpdate = true;
    worldGroup.add(trunkInst, crownInst);
  }
}
