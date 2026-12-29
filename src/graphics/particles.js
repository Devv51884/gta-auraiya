import * as THREE from 'three';
import { GAMEPLAY_MARKERS } from '../data/auraiyaLocations.js';

/**
 * Lightweight GPU THREE.Points Particle Manager (4 draw calls total):
 * 1) Tire dust & drift smoke behind driving vehicles
 * 2) Rising steam at "Auraiya Chai & Samosa" stall (synced to GAMEPLAY_MARKERS.chaiStall)
 * 3) Floating dust / glowing firefly motes inside street light cones at night
 * 4) Fire & smoke explosion bursts for IndianOil Petrol Pump dispenser crashes!
 */
export function createParticleSystem(scene, lightPositions = [], maxSmoke = 120) {
  const sc = document.createElement('canvas');
  sc.width = 64;
  sc.height = 64;
  const sctx = sc.getContext('2d');
  const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  sg.addColorStop(0.42, 'rgba(255,255,255,0.68)');
  sg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const spriteTex = new THREE.CanvasTexture(sc);

  // 1) Tire Dust & Drift Smoke pool
  const smokePos = new Float32Array(maxSmoke * 3);
  const smokeData = Array.from({ length: maxSmoke }, () => ({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.7 }));
  for (let i = 0; i < maxSmoke; i++) smokePos[i * 3 + 1] = -50;
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeMat = new THREE.PointsMaterial({
    map: spriteTex,
    color: 0xd8dce2,
    size: 1.5,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  scene.add(smokePoints);

  let smokeCursor = 0;
  function spawnSmoke(x, y, z, vx = 0, vz = 0) {
    const p = smokeData[smokeCursor];
    smokeCursor = (smokeCursor + 1) % maxSmoke;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx * 0.12 + (Math.random() - 0.5) * 1.4;
    p.vy = 0.8 + Math.random() * 1.0;
    p.vz = vz * 0.12 + (Math.random() - 0.5) * 1.4;
    p.age = 0;
    p.life = 0.55 + Math.random() * 0.4;
  }

  // 2) Rising Steam at "Auraiya Chai & Samosa" stall
  const cs = GAMEPLAY_MARKERS.chaiStall;
  const steamCount = 28;
  const steamPos = new Float32Array(steamCount * 3);
  const steamData = Array.from({ length: steamCount }, (_, i) => ({
    x: cs.x + (Math.random() - 0.5) * 1.6,
    y: 1.4 + Math.random() * 3.8,
    z: cs.z + (Math.random() - 0.5) * 2.2,
    speed: 0.9 + Math.random() * 0.7,
    phase: i * 0.7,
  }));
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamMat = new THREE.PointsMaterial({
    map: spriteTex,
    color: 0xfff8eb,
    size: 1.15,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const steamPoints = new THREE.Points(steamGeo, steamMat);
  steamPoints.frustumCulled = false;
  scene.add(steamPoints);

  // 3) Floating Dust / Firefly Motes inside street light cones at night
  const moteAnchors = lightPositions.length ? lightPositions : [[0, 0], [32, 8], [-32, 8]];
  const moteCount = Math.min(120, moteAnchors.length * 2);
  const motePos = new Float32Array(moteCount * 3);
  const moteData = Array.from({ length: moteCount }, (_, i) => {
    const [ax, az] = moteAnchors[i % moteAnchors.length];
    return {
      ax, az,
      r: 0.6 + Math.random() * 2.1,
      y: 1.2 + Math.random() * 4.4,
      ang: Math.random() * Math.PI * 2,
      spd: 0.4 + Math.random() * 0.8,
    };
  });
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: spriteTex,
    color: 0xffe484,
    size: 0.38,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  scene.add(motePoints);

  // 4) Fire & Smoke Explosion Burst pool (IndianOil Petrol Pump dispenser crash!)
  const maxFire = 80;
  const firePos = new Float32Array(maxFire * 3);
  const fireData = Array.from({ length: maxFire }, () => ({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1.2 }));
  for (let i = 0; i < maxFire; i++) firePos[i * 3 + 1] = -50;
  const fireGeo = new THREE.BufferGeometry();
  fireGeo.setAttribute('position', new THREE.BufferAttribute(firePos, 3));
  const fireMat = new THREE.PointsMaterial({
    map: spriteTex,
    color: 0xff6b1a,
    size: 3.4,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const firePoints = new THREE.Points(fireGeo, fireMat);
  firePoints.frustumCulled = false;
  scene.add(firePoints);

  let fireCursor = 0;
  function spawnExplosion(x, y, z) {
    for (let i = 0; i < 42; i++) {
      const p = fireData[fireCursor];
      fireCursor = (fireCursor + 1) % maxFire;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 9.5;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 1.4;
      p.y = y + Math.random() * 1.2;
      p.z = z + (Math.random() - 0.5) * 1.4;
      p.vx = Math.cos(ang) * spd;
      p.vy = 4.5 + Math.random() * 9.0;
      p.vz = Math.sin(ang) * spd;
      p.age = 0;
      p.life = 0.7 + Math.random() * 0.9;
    }
    for (let i = 0; i < 24; i++) {
      spawnSmoke(x + (Math.random() - 0.5) * 3, y + 1.5, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }
  }

  let elapsed = 0;

  function setQuality(q) {
    motePoints.visible = q !== 'LOW';
    steamPoints.visible = q !== 'LOW';
  }

  function setNightFactor(nightFactor) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    smokeMat.color.setHex(n > 0.5 ? 0x6b7688 : 0xd8dce2);
    steamMat.opacity = THREE.MathUtils.lerp(0.34, 0.52, n);
    moteMat.opacity = THREE.MathUtils.lerp(0.08, 0.85, n);
    moteMat.size = THREE.MathUtils.lerp(0.24, 0.48, n);
  }

  function update(dt) {
    elapsed += dt;

    let sDirty = false;
    for (let i = 0; i < maxSmoke; i++) {
      const p = smokeData[i];
      if (!p.active) continue;
      sDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        smokePos[i * 3 + 1] = -50;
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        smokePos[i * 3] = p.x; smokePos[i * 3 + 1] = p.y; smokePos[i * 3 + 2] = p.z;
      }
    }
    if (sDirty) smokeGeo.attributes.position.needsUpdate = true;

    let fDirty = false;
    for (let i = 0; i < maxFire; i++) {
      const p = fireData[i];
      if (!p.active) continue;
      fDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        firePos[i * 3 + 1] = -50;
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vy -= 8.5 * dt;
        firePos[i * 3] = p.x; firePos[i * 3 + 1] = Math.max(0.2, p.y); firePos[i * 3 + 2] = p.z;
      }
    }
    if (fDirty) fireGeo.attributes.position.needsUpdate = true;

    if (steamPoints.visible) {
      for (let i = 0; i < steamCount; i++) {
        const p = steamData[i];
        p.y += p.speed * dt;
        if (p.y > 5.4) {
          p.y = 1.4;
          p.x = cs.x + (Math.random() - 0.5) * 1.6;
        }
        steamPos[i * 3] = p.x + Math.sin(elapsed * 2 + p.phase) * 0.25;
        steamPos[i * 3 + 1] = p.y;
        steamPos[i * 3 + 2] = p.z + Math.cos(elapsed * 1.5 + p.phase) * 0.2;
      }
      steamGeo.attributes.position.needsUpdate = true;
    }

    if (motePoints.visible) {
      for (let i = 0; i < moteCount; i++) {
        const m = moteData[i];
        m.ang += m.spd * dt;
        motePos[i * 3] = m.ax + Math.cos(m.ang) * m.r;
        motePos[i * 3 + 1] = m.y + Math.sin(elapsed * 1.4 + i) * 0.35;
        motePos[i * 3 + 2] = m.az + Math.sin(m.ang) * m.r;
      }
      moteGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    spawn: spawnSmoke,
    spawnSmoke,
    spawnExplosion,
    setQuality,
    setNightFactor,
    update,
  };
}
