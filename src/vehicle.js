import * as THREE from 'three';
import { resolveWorldCollisions } from './world.js';
import { createVehicleClearcoatMaterial, createTireTreadPBR, createBrushedMetalPBR } from './graphics/materials.js';
import { buildJeepSUVBody, buildHighPolyWheel } from './graphics/procedural.js';

/**
 * Generate crisp HTML5 Canvas "UP 79" Indian license plate texture
 */
function createLicensePlateTexture(text, isCommercial = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');

  // Commercial vehicles (E-Rickshaw) = yellow plate, Private (White SUV) = white plate
  ctx.fillStyle = isCommercial ? '#facc15' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 68);

  // Outer black border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 62);

  // IND blue left band
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(7, 7, 30, 54);
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(22, 24, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IND', 22, 48);

  // Plate characters
  ctx.fillStyle = '#0b1019';
  ctx.font = '900 31px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 146, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Route placard texture for front of E-Rickshaw
 */
function createRickshawBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 56);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 50);
  ctx.fillStyle = '#14532d';
  ctx.font = 'bold 21px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('सुभाष चौक • स्टेशन रोड', 128, 30);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Web Audio API synthesizer for vehicle horns, subtle engine hum & drift screech.
 * Lazy-initialized on first user gesture so browsers never warn about autoplay.
 */
export function createVehicleAudio() {
  let ctx = null;
  let muted = false;
  let hornNodes = null;
  let engineOsc = null;
  let engineGain = null;
  let screechGain = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function ensureContinuousNodes() {
    const c = ensureContext();
    if (!c) return;
    if (!engineOsc) {
      engineOsc = c.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      engineGain = c.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(c.destination);
      engineOsc.start();
    }
    if (!screechGain) {
      const bufSize = c.sampleRate * 1.2;
      const noiseBuf = c.createBuffer(1, bufSize, c.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 3.2;
      screechGain = c.createGain();
      screechGain.gain.value = 0;
      src.connect(bp);
      bp.connect(screechGain);
      screechGain.connect(c.destination);
      src.start();
    }
  }

  function startHorn(type = 'suv') {
    const c = ensureContext();
    if (!c || hornNodes) return;

    const now = c.currentTime;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(type === 'rickshaw' ? 0.12 : 0.15, now + 0.025);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = type === 'rickshaw' ? 2400 : 1200;

    const freqs = type === 'rickshaw' ? [740, 932] : [395, 498];
    const oscType = type === 'rickshaw' ? 'square' : 'sawtooth';
    const oscs = freqs.map((f) => {
      const o = c.createOscillator();
      o.type = oscType;
      o.frequency.value = f;
      o.connect(filter);
      o.start(now);
      return o;
    });

    // Give E-Rickshaw the iconic double-pulse beep rhythm
    let lfo = null;
    if (type === 'rickshaw') {
      lfo = c.createOscillator();
      const lfoGain = c.createGain();
      lfo.type = 'square';
      lfo.frequency.value = 6.5;
      lfoGain.gain.value = 0.055;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start(now);
    }

    filter.connect(gain);
    gain.connect(c.destination);
    hornNodes = { oscs, gain, lfo };
  }

  function stopHorn() {
    if (!hornNodes || !ctx) return;
    const now = ctx.currentTime;
    const { oscs, gain, lfo } = hornNodes;
    hornNodes = null;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      setTimeout(() => {
        oscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {}
        });
        if (lfo) {
          try {
            lfo.stop();
            lfo.disconnect();
          } catch {}
        }
        try {
          gain.disconnect();
        } catch {}
      }, 70);
    } catch {}
  }

  function updateDrivingAudio(activeVehicle) {
    if (muted || !activeVehicle || !ctx) {
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      }
      if (screechGain && ctx) {
        screechGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      return;
    }
    ensureContinuousNodes();
    const speedRatio = Math.min(1, Math.abs(activeVehicle.state.speed) / activeVehicle.maxSpeed);
    const isToto = activeVehicle.id === 'rickshaw';
    const baseFreq = isToto ? 140 + speedRatio * 290 : 52 + speedRatio * 125;
    engineOsc.type = isToto ? 'triangle' : 'sawtooth';
    engineOsc.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(isToto ? 0.025 + speedRatio * 0.03 : 0.03 + speedRatio * 0.04, ctx.currentTime, 0.06);

    const screech = activeVehicle.state.drifting && Math.abs(activeVehicle.state.speed) > 7 ? 0.032 : 0;
    screechGain.gain.setTargetAtTime(screech, ctx.currentTime, 0.04);
  }

  function setMuted(next) {
    muted = next;
    if (muted) {
      stopHorn();
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (screechGain && ctx) screechGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    }
  }

  function playTempleBell() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Harmonic partials reminiscent of a resonant brass mandir ghanti
    const partials = [
      { f: 523.25, g: 0.14, d: 2.4 },
      { f: 1046.5, g: 0.08, d: 1.8 },
      { f: 1568.0, g: 0.05, d: 1.3 },
      { f: 2217.5, g: 0.03, d: 0.9 },
    ];
    for (const p of partials) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(p.g, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + p.d + 0.05);
    }
  }

  return {
    unlock: ensureContext,
    startHorn,
    stopHorn,
    playTempleBell,
    updateDrivingAudio,
    isMuted: () => muted,
    toggleMute: () => {
      setMuted(!muted);
      return muted;
    },
  };
}

/**
 * Simple pooled drift dust particles (single InstancedMesh => 1 draw call!)
 */
export function createDriftSmokeSystem(scene, maxParticles = 64) {
  const geo = new THREE.DodecahedronGeometry(0.32, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe5e7eb,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const particles = [];

  for (let i = 0; i < maxParticles; i++) {
    particles.push({ active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.6, scale: 0 });
    dummy.position.set(0, -10, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(mesh);

  let cursor = 0;
  function spawn(x, y, z, vx = 0, vz = 0) {
    const p = particles[cursor];
    cursor = (cursor + 1) % maxParticles;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx * 0.15 + (Math.random() - 0.5) * 1.4;
    p.vy = 0.7 + Math.random() * 1.1;
    p.vz = vz * 0.15 + (Math.random() - 0.5) * 1.4;
    p.age = 0;
    p.life = 0.45 + Math.random() * 0.35;
    p.scale = 0.45 + Math.random() * 0.35;
  }

  function update(dt) {
    let dirty = false;
    for (let i = 0; i < maxParticles; i++) {
      const p = particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0, 0, 0);
      } else {
        const t = p.age / p.life;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = p.scale * (1 + t * 2.1) * (1 - t * 0.6);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(t * 2, t * 3, 0);
        dummy.scale.set(s, s, s);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  }

  return { spawn, update };
}

/**
 * Shared arcade driving physics update for any vehicle
 */
function createVehiclePhysics(config) {
  const {
    id,
    name,
    plate,
    isCommercial,
    group,
    bodyGroup,
    wheels,
    frontWheelPivots,
    brakeLightMat,
    colliderRadius,
    maxSpeed,
    reverseSpeed,
    accel,
    brakeDecel,
    steerRate,
    rearZ,
    halfTrack,
    startX,
    startZ,
    startYaw,
    minimapColor,
  } = config;

  group.position.set(startX, 0, startZ);
  group.rotation.y = startYaw;

  const state = {
    x: startX,
    z: startZ,
    yaw: startYaw,
    vx: 0, // world velocity X
    vz: 0, // world velocity Z
    speed: 0, // signed forward speed
    steerAngle: 0,
    drifting: false,
    hornActive: false,
    occupied: false,
    wheelSpin: 0,
  };

  function update(dt, input, isDriven, world, otherVehicles, smokeSystem, onImpact) {
    // Local forward (-Z) and right (+X) unit vectors
    const fwdX = -Math.sin(state.yaw);
    const fwdZ = -Math.cos(state.yaw);
    const rgtX = Math.cos(state.yaw);
    const rgtZ = -Math.sin(state.yaw);

    // Decompose velocity into forward & lateral components
    let forwardVel = state.vx * fwdX + state.vz * fwdZ;
    let lateralVel = state.vx * rgtX + state.vz * rgtZ;

    let throttle = 0;
    let steerInput = 0;
    let handbrake = false;

    if (isDriven && input) {
      if (input.forward) throttle += 1;
      if (input.backward) throttle -= 1;
      if (input.left) steerInput += 1;
      if (input.right) steerInput -= 1;
      handbrake = !!input.handbrake;
    }

    // Acceleration / braking / reverse
    let braking = false;
    if (throttle > 0) {
      if (forwardVel < -0.5) {
        forwardVel = Math.min(0, forwardVel + brakeDecel * dt);
        braking = true;
      } else {
        forwardVel += accel * throttle * dt;
      }
    } else if (throttle < 0) {
      if (forwardVel > 0.5) {
        forwardVel = Math.max(0, forwardVel - brakeDecel * dt);
        braking = true;
      } else {
        forwardVel -= accel * 0.68 * dt;
      }
    } else {
      // Natural rolling drag
      const drag = Math.exp(-1.55 * dt);
      forwardVel *= drag;
      if (Math.abs(forwardVel) < 0.08) forwardVel = 0;
    }

    if (handbrake) {
      const hbDrag = Math.exp(-2.8 * dt);
      forwardVel *= hbDrag;
      braking = true;
    }

    // Clamp speeds
    forwardVel = Math.max(-reverseSpeed, Math.min(maxSpeed, forwardVel));

    // Smooth steering wheel angle
    const targetSteer = steerInput * (id === 'rickshaw' ? 0.58 : 0.44);
    state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, 10 * dt);

    // Drift detection & arcade yaw physics
    const absSpeed = Math.abs(forwardVel);
    const drifting = handbrake && absSpeed > 4.2 && Math.abs(steerInput) > 0.05;
    state.drifting = drifting || Math.abs(lateralVel) > 3.2;

    if (absSpeed > 0.35) {
      const speedFactor = Math.min(1, absSpeed / 7.5);
      const dirSign = forwardVel >= 0 ? 1 : -1;
      const driftBoost = handbrake ? 1.52 : 1.0;
      state.yaw += steerInput * steerRate * speedFactor * driftBoost * dirSign * dt;
    }

    // Lateral tire grip (lower grip during handbrake drift = buttery slide!)
    const grip = handbrake ? 1.55 : id === 'rickshaw' ? 6.8 : 7.4;
    lateralVel *= Math.exp(-grip * dt);

    // Recompute basis after yaw update
    const nFwdX = -Math.sin(state.yaw);
    const nFwdZ = -Math.cos(state.yaw);
    const nRgtX = Math.cos(state.yaw);
    const nRgtZ = -Math.sin(state.yaw);

    // Recombine world velocity (preserve slight slip while turning hard)
    state.vx = nFwdX * forwardVel + nRgtX * lateralVel;
    state.vz = nFwdZ * forwardVel + nRgtZ * lateralVel;
    state.speed = forwardVel;

    // Integrate position
    state.x += state.vx * dt;
    state.z += state.vz * dt;

    // World AABB + roundabout collision response
    const res = resolveWorldCollisions(state.x, state.z, colliderRadius, world);
    if (res.hit) {
      const impactSpeed = Math.abs(state.vx * res.nx + state.vz * res.nz);
      state.x = res.x;
      state.z = res.z;
      // Reflect & damp velocity along normal
      const dot = state.vx * res.nx + state.vz * res.nz;
      if (dot < 0) {
        state.vx -= 1.38 * dot * res.nx;
        state.vz -= 1.38 * dot * res.nz;
        state.vx *= 0.65;
        state.vz *= 0.65;
      }
      if (isDriven && impactSpeed > 11 && onImpact) {
        onImpact(impactSpeed);
      }
    }

    // Soft vehicle-to-vehicle bump collision
    for (const other of otherVehicles) {
      if (other.id === id) continue;
      const dx = state.x - other.state.x;
      const dz = state.z - other.state.z;
      const minD = colliderRadius + other.colliderRadius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.001;
        const ux = dx / d;
        const uz = dz / d;
        const push = (minD - d) * 0.55;
        state.x += ux * push;
        state.z += uz * push;
        other.state.x -= ux * push;
        other.state.z -= uz * push;
        state.vx *= 0.72;
        state.vz *= 0.72;
      }
    }

    // Update Three.js transform
    group.position.set(state.x, 0, state.z);
    group.rotation.y = state.yaw;

    // Body roll & pitch suspension juice
    const targetRoll = -steerInput * Math.min(1, absSpeed / 16) * (handbrake ? 0.11 : 0.065) * (id === 'rickshaw' ? 1.35 : 1.0);
    const targetPitch = (throttle > 0 ? 0.025 : braking ? -0.045 : 0) * (id === 'rickshaw' ? 1.1 : 1.0);
    bodyGroup.rotation.z += (targetRoll - bodyGroup.rotation.z) * Math.min(1, 10 * dt);
    bodyGroup.rotation.x += (targetPitch - bodyGroup.rotation.x) * Math.min(1, 10 * dt);

    // Subtle wheel spin & front steering visual
    state.wheelSpin -= forwardVel * dt * 2.4;
    for (const w of wheels) w.rotation.x = state.wheelSpin;
    for (const p of frontWheelPivots) p.rotation.y = state.steerAngle;

    // Brake light glow
    if (brakeLightMat) {
      brakeLightMat.emissiveIntensity = braking ? 2.2 : 0.35;
    }

    // Emit drift smoke from rear wheels
    if (smokeSystem && state.drifting && absSpeed > 5.0 && Math.random() < 0.75) {
      const rx1 = state.x - nFwdX * rearZ + nRgtX * halfTrack;
      const rz1 = state.z - nFwdZ * rearZ + nRgtZ * halfTrack;
      const rx2 = state.x - nFwdX * rearZ - nRgtX * halfTrack;
      const rz2 = state.z - nFwdZ * rearZ - nRgtZ * halfTrack;
      smokeSystem.spawn(rx1, 0.2, rz1, -state.vx, -state.vz);
      smokeSystem.spawn(rx2, 0.2, rz2, -state.vx, -state.vz);
    }
  }

  return {
    id,
    name,
    plate,
    isCommercial,
    group,
    state,
    colliderRadius,
    maxSpeed,
    minimapColor,
    update,
    getExitPosition() {
      // Place player cleanly on driver's left side of the vehicle
      const leftX = -Math.cos(state.yaw);
      const leftZ = Math.sin(state.yaw);
      return {
        x: state.x + leftX * (colliderRadius + 0.9),
        z: state.z + leftZ * (colliderRadius + 0.9),
        yaw: state.yaw,
      };
    },
  };
}

/**
 * Build drivable White SUV (classic North Indian Scorpio/Fortuner vibes)
 */
function buildWhiteSUV(scene, startX, startZ, startYaw, materialLib = null) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const maxAniso = materialLib?.maxAniso || 4;
  const tirePBR = createTireTreadPBR(maxAniso, 256);
  const alloyPBR = createBrushedMetalPBR('#cbd5e1', maxAniso, 128);

  const whiteMat = createVehicleClearcoatMaterial(0xf8fafc, { roughness: 0.2, metalness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.72, metalness: 0.22 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.92, envMapIntensity: 1.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0d1f30, roughness: 0.07, metalness: 0.65, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.7 });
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
    roughness: 0.45,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: 0.7,
    roughness: 0.15,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  // High-poly Jeep-style SUV body (matching user reference photos!)
  const { brakeDiscMat, hlRoundMat, xTailMat } = buildJeepSUVBody(
    bodyGroup, whiteMat, trimMat, chromeMat, glassMat, headLightMat, brakeLightMat, tireMat, rimMat
  );

  if (materialLib?.emissiveRegistry) {
    materialLib.emissiveRegistry.headlights.push(headLightMat, hlRoundMat);
    materialLib.emissiveRegistry.taillights.push(brakeLightMat, xTailMat);
  }

  // Crisp UP 79 License Plates (front & rear)
  const plateText = 'UP 79 AQ 4201';
  const plateTex = createLicensePlateTexture(plateText, false);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateGeo = new THREE.PlaneGeometry(0.76, 0.2);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.62, -2.39);
  frontPlate.rotation.y = Math.PI;
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 1.15, 2.26);
  bodyGroup.add(frontPlate, rearPlate);

  // 4 wide high-poly contoured wheels with chevron tread PBR & 5-spoke alloy rims
  const wheels = [];
  const frontWheelPivots = [];
  const wheelCoords = [
    { x: -1.04, z: -1.36, front: true },
    { x: 1.04, z: -1.36, front: true },
    { x: -1.04, z: 1.32, front: false },
    { x: 1.04, z: 1.32, front: false },
  ];
  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, 0.42, wc.z);
    const wMesh = buildHighPolyWheel(0.42, 0.31, tireMat, rimMat, trimMat, brakeDiscMat);
    pivot.add(wMesh);
    group.add(pivot);
    wheels.push(wMesh);
    if (wc.front) frontWheelPivots.push(pivot);
  }

  scene.add(group);

  return createVehiclePhysics({
    id: 'suv',
    name: 'White SUV',
    plate: plateText,
    isCommercial: false,
    group,
    bodyGroup,
    wheels,
    frontWheelPivots,
    brakeLightMat,
    colliderRadius: 1.55,
    maxSpeed: 32,
    reverseSpeed: 11,
    accel: 18.5,
    brakeDecel: 26,
    steerRate: 2.35,
    rearZ: 1.35,
    halfTrack: 0.95,
    startX,
    startZ,
    startYaw,
    minimapColor: '#ffffff',
  });
}

/**
 * Build drivable Yellow-Green E-Rickshaw (iconic UP "Toto"!)
 */
function buildERickshaw(scene, startX, startZ, startYaw, materialLib = null) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const maxAniso = materialLib?.maxAniso || 4;
  const tirePBR = createTireTreadPBR(maxAniso, 256);
  const alloyPBR = createBrushedMetalPBR('#cbd5e1', maxAniso, 128);

  const greenMat = createVehicleClearcoatMaterial(0x16a34a, { roughness: 0.25, metalness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.12 });
  const yellowMat = createVehicleClearcoatMaterial(0xfacc15, { roughness: 0.28, metalness: 0.14, clearcoat: 0.9, clearcoatRoughness: 0.14 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.48 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    clearcoat: 1.0,
    envMapIntensity: 1.5,
  });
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
    roughness: 0.42,
    metalness: 0.88,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  if (materialLib?.emissiveRegistry) {
    materialLib.emissiveRegistry.headlights.push(headLightMat);
    materialLib.emissiveRegistry.taillights.push(brakeLightMat);
  }

  // Smooth beveled curved apron cowl + lower deck (ExtrudeGeometry side profile!)
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-1.32, 0.38);
  cowlShape.lineTo(-1.34, 1.18);
  cowlShape.lineTo(-1.12, 1.18);
  cowlShape.lineTo(-1.1, 0.62);
  cowlShape.lineTo(0.45, 0.62);
  cowlShape.lineTo(0.56, 1.16);
  cowlShape.quadraticCurveTo(0.95, 1.18, 1.1, 0.88);
  cowlShape.lineTo(1.1, 0.42);
  cowlShape.lineTo(-1.32, 0.38);
  cowlShape.closePath();

  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 12,
  });
  cowlGeo.center();
  cowlGeo.rotateY(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, greenMat);
  cowl.position.set(0, 0.74, 0.12);
  cowl.castShadow = true;
  cowl.receiveShadow = true;
  bodyGroup.add(cowl);

  // Yellow side decorative trim stripe
  const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.56), yellowMat);
  noseStripe.position.set(0, 0.88, -0.78);
  bodyGroup.add(noseStripe);

  // Handlebar & grips
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.55, 8), blackMat);
  stem.position.set(0, 1.15, -0.62);
  stem.rotation.x = 0.25;
  const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), rimMat);
  hBar.rotation.z = Math.PI / 2;
  hBar.position.set(0, 1.38, -0.54);
  bodyGroup.add(stem, hBar);

  // Clear curved-frame windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.06), glassMat);
  windshield.position.set(0, 1.54, -0.78);
  windshield.rotation.x = 0.16;
  bodyGroup.add(windshield);

  // Rounded tufted leather driver seat + facing passenger bench seats inside
  const driverSeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.28, 6, 10), seatMat);
  driverSeat.rotation.z = Math.PI / 2;
  driverSeat.position.set(0, 0.78, -0.22);
  const benchL = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.96, 6, 10), seatMat);
  benchL.rotation.x = Math.PI / 2;
  benchL.position.set(-0.44, 0.82, 0.68);
  const benchR = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.96, 6, 10), seatMat);
  benchR.rotation.x = Math.PI / 2;
  benchR.position.set(0.44, 0.82, 0.68);
  bodyGroup.add(driverSeat, benchL, benchR);

  // Curved tubular canopy hoops (TubeGeometry)
  for (const sx of [-0.61, 0.61]) {
    const hoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.95, -0.78),
      new THREE.Vector3(sx, 1.96, -0.68),
      new THREE.Vector3(sx, 2.02, 0.24),
      new THREE.Vector3(sx, 1.96, 1.24),
      new THREE.Vector3(sx, 0.95, 1.26),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hoopCurve, 20, 0.036, 8, false), blackMat));
  }

  // Sunny yellow beveled canopy roof + green trim fringe
  const roofGeo = new THREE.ExtrudeGeometry(
    new THREE.Shape([
      new THREE.Vector2(-1.18, 0),
      new THREE.Vector2(1.18, 0),
      new THREE.Vector2(1.06, 0.14),
      new THREE.Vector2(-1.06, 0.14),
    ]),
    { depth: 1.32, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 }
  );
  roofGeo.center();
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, yellowMat);
  roof.position.set(0, 2.04, 0.24);
  roof.castShadow = true;
  const roofFringe = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.07, 2.4), greenMat);
  roofFringe.position.set(0, 1.95, 0.24);
  bodyGroup.add(roof, roofFringe);

  // Round front headlight with chrome bezel & glowing taillights
  const hlBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 18), rimMat);
  hlBezel.rotation.x = Math.PI / 2;
  hlBezel.position.set(0, 0.86, -1.1);
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.095, 18), headLightMat);
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.86, -1.12);
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.06), brakeLightMat);
  tlL.position.set(-0.48, 0.68, 1.44);
  const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.06), brakeLightMat);
  tlR.position.set(0.48, 0.68, 1.44);
  bodyGroup.add(hlBezel, headlight, tlL, tlR);

  // Front Hindi route banner ("सुभाष चौक • स्टेशन रोड")
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.24),
    new THREE.MeshBasicMaterial({ map: createRickshawBannerTexture() })
  );
  banner.position.set(0, 1.95, -0.97);
  banner.rotation.y = Math.PI;
  bodyGroup.add(banner);

  // Commercial yellow UP 79 License Plates
  const plateText = 'UP 79 ER 0786';
  const plateTex = createLicensePlateTexture(plateText, true);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateGeo = new THREE.PlaneGeometry(0.56, 0.15);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.56, -1.15);
  frontPlate.rotation.y = Math.PI;
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.56, 1.45);
  bodyGroup.add(frontPlate, rearPlate);

  // 3 high-poly contoured spoked wheels with tread PBR (1 steered front + 2 rear)
  const wheels = [];
  const frontWheelPivots = [];
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0.28, -0.96);
  const fw = buildHighPolyWheel(0.28, 0.18, tireMat, rimMat, blackMat);
  const mudguard = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 14, Math.PI * 0.72), greenMat);
  mudguard.rotation.y = Math.PI / 2;
  mudguard.rotation.z = 0.45;
  frontPivot.add(fw, mudguard);
  group.add(frontPivot);
  wheels.push(fw);
  frontWheelPivots.push(frontPivot);

  for (const wx of [-0.66, 0.66]) {
    const rw = buildHighPolyWheel(0.28, 0.18, tireMat, rimMat, blackMat);
    rw.position.set(wx, 0.28, 0.96);
    group.add(rw);
    wheels.push(rw);
  }

  scene.add(group);

  return createVehiclePhysics({
    id: 'rickshaw',
    name: 'E-Rickshaw',
    plate: plateText,
    isCommercial: true,
    group,
    bodyGroup,
    wheels,
    frontWheelPivots,
    brakeLightMat,
    colliderRadius: 1.08,
    maxSpeed: 18,
    reverseSpeed: 7,
    accel: 12.5,
    brakeDecel: 20,
    steerRate: 2.95,
    rearZ: 0.92,
    halfTrack: 0.6,
    startX,
    startZ,
    startYaw,
    minimapColor: '#facc15',
  });
}

/**
 * Create both starter vehicles parked right near Subhash Chowk
 */
export function createVehicles(scene, materialLib = null) {
  // White SUV parked in right bay on South Bazaar apron facing North toward Chowk
  const suv = buildWhiteSUV(scene, 4.4, 26.6, 0.08, materialLib);
  // Yellow-Green E-Rickshaw parked in left bay facing North toward Chowk
  const rickshaw = buildERickshaw(scene, -4.5, 26.0, -0.14, materialLib);
  return [suv, rickshaw];
}
