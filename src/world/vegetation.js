import * as THREE from 'three';

/**
 * Instanced Swaying Grass Clumps & Multi-Cluster Neem / Bougainvillea Shrubs.
 * Uses a single lightweight vertex-shader wind animation on THREE.InstancedMesh
 * so thousands of blades across NH-19 verges, Nehar Patri, Yamuna Ghat, Numaish Maidan,
 * school grounds, and empty plots run at 60 FPS on mobile!
 */
export function buildVegetation(worldGroup, collision, { isMobileLike = false } = {}) {
  const windUniforms = { uTime: { value: 0 } };

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float sway = sin(uTime * 1.9 + position.x * 0.7 + instanceMatrix[3].x * 0.14 + instanceMatrix[3].z * 0.14) * 0.16;
         float heightMask = smoothstep(0.05, 0.7, position.y);
         transformed.x += sway * heightMask;`
      );
  };

  // Crossed-blade grass tuft geometry (low poly, rich silhouette)
  const gPos = [];
  const gNorm = [];
  const gIdx = [];
  const addBlade = (angle, h, w) => {
    const base = gPos.length / 3;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    gPos.push(
      -c * w, 0, -s * w,
       c * w, 0,  s * w,
       c * w * 0.28, h, s * w * 0.28
    );
    gNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    gIdx.push(base, base + 1, base + 2);
  };
  addBlade(0, 0.58, 0.18);
  addBlade(Math.PI / 3, 0.72, 0.16);
  addBlade((2 * Math.PI) / 3, 0.52, 0.17);

  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gNorm, 3));
  grassGeo.setIndex(gIdx);

  let seed = 42079;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const targetCount = isMobileLike ? 1100 : 1850;
  const matrices = [];
  const colors = [];
  const tmpColor = new THREE.Color();
  const palette = [0x4c7c37, 0x5c8f3f, 0x3e6b2d, 0x6ea046, 0x55843b, 0x739947];
  const dummy = new THREE.Object3D();

  // Sample natural grass zones: NH-19 verges, Nehar Patri, Yamuna Ghat, Numaish, school grounds, empty plots
  for (let attempt = 0; attempt < targetCount * 3 && matrices.length < targetCount; attempt++) {
    const tx = (rng() - 0.5) * 900;
    const tz = (rng() - 0.5) * 860;
    // Skip deep water & center urban asphalt
    if (tz > 406 || (tz > -344 && tz < -316)) continue;
    if (!collision.grid.isRectFree(tx - 0.7, tx + 0.7, tz - 0.7, tz + 0.7, 0.2)) continue;

    const sc = 0.75 + rng() * 0.95;
    dummy.position.set(tx, -0.02, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sc * (0.9 + rng() * 0.4), sc, sc * (0.9 + rng() * 0.4));
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
    tmpColor.setHex(palette[Math.floor(rng() * palette.length)]);
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
  }

  if (matrices.length > 0) {
    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      grassInst.setMatrixAt(i, matrices[i]);
      tmpColor.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
      grassInst.setColorAt(i, tmpColor);
    }
    grassInst.instanceColor.needsUpdate = true;
    grassInst.receiveShadow = true;
    worldGroup.add(grassInst);
  }

  // Multi-cluster bougainvillea & roadside wild shrubs (NOT single blobs!)
  const shrubCount = isMobileLike ? 90 : 140;
  const shrubGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const shrubMatrices = [];
  const shrubColors = [];
  const shrubPalette = [0x2e7d32, 0x388e3c, 0x4caf50, 0x2b6e30, 0xec4899]; // hint of pink bougainvillea!

  for (let attempt = 0; attempt < shrubCount * 4 && shrubMatrices.length < shrubCount * 3; attempt++) {
    const tx = (rng() - 0.5) * 860;
    const tz = (rng() - 0.5) * 820;
    if (tz > 402 || (tz > -346 && tz < -314)) continue;
    if (!collision.grid.isRectFree(tx - 1.5, tx + 1.5, tz - 1.5, tz + 1.5, 0.5)) continue;

    // 3 overlapping lobes per shrub cluster
    const isFlower = rng() < 0.22;
    for (let c = 0; c < 3; c++) {
      const sc = (0.65 + rng() * 0.65) * (c === 0 ? 1.15 : 0.82);
      dummy.position.set(
        tx + (c === 0 ? 0 : (rng() - 0.5) * 0.9),
        0.32 * sc,
        tz + (c === 0 ? 0 : (rng() - 0.5) * 0.9)
      );
      dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
      dummy.scale.set(sc * 1.1, sc * 0.78, sc * 1.05);
      dummy.updateMatrix();
      shrubMatrices.push(dummy.matrix.clone());
      tmpColor.setHex(
        isFlower && c === 2
          ? shrubPalette[4]
          : shrubPalette[Math.floor(rng() * 4)]
      );
      shrubColors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  if (shrubMatrices.length > 0) {
    const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubMatrices.length);
    for (let i = 0; i < shrubMatrices.length; i++) {
      shrubInst.setMatrixAt(i, shrubMatrices[i]);
      tmpColor.setRGB(shrubColors[i * 3], shrubColors[i * 3 + 1], shrubColors[i * 3 + 2]);
      shrubInst.setColorAt(i, tmpColor);
    }
    shrubInst.instanceColor.needsUpdate = true;
    shrubInst.castShadow = false;
    shrubInst.receiveShadow = false;
    worldGroup.add(shrubInst);
  }

  return {
    update(elapsed) {
      windUniforms.uTime.value = elapsed;
    },
  };
}
