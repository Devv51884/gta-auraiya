import * as THREE from 'three';

let sharedBlobShadowMat = null;
function getSharedBlobShadowMat() {
  if (sharedBlobShadowMat) return sharedBlobShadowMat;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.58, 'rgba(0,0,0,0.32)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  sharedBlobShadowMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  return sharedBlobShadowMat;
}

/**
 * Vehicle Physics Controller with:
 * - Automatic Box3 groundOffset snapping so wheels sit strictly on the road surface
 * - Soft circular/oval blob shadow directly under EVERY vehicle at groundY + 0.02
 * - Realistic arcade-sim physics: smooth ACCEL, stronger BRAKE_FORCE, rolling drag,
 *   steering active ONLY when |speed| > 0.5 with reversed steering in reverse, dynamic pitch/roll
 * - Solid Box3 MTV push-out vs buildings/dividers/poles/railings & Vehicle-vs-Vehicle separation
 * - Safe left-door localToWorld(-1.8, 0, 0) exit projection
 */
export function createDrivableVehicle(scene, config) {
  const {
    id, name, plate, isBus = false, isPolice = false, isCommercial = false, isBike = false,
    model, maxSpeed, reverseSpeed, accel, brakeDecel, steerRate,
    startX, startZ, startYaw = 0, minimapColor = '#ffffff',
  } = config;

  const { group, bodyGroup, wheels, frontWheelPivots, sirenLights, halfWidth, halfLength, doors } = model;

  // Compute exact groundOffset from Box3 if model wasn't already pre-seated to y = 0
  let groundOffset = typeof model.groundOffset === 'number' ? model.groundOffset : null;
  if (groundOffset === null) {
    bodyGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(bodyGroup);
    groundOffset = Number.isFinite(box.min.y) && !box.isEmpty() ? -box.min.y : 0;
  }

  // Ensure every vehicle (GLB AND procedural!) has a grounded soft blob shadow plane
  let shadowDisc = model.shadowDisc || null;
  if (!shadowDisc) {
    shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(halfWidth * 2.55, halfLength * 2.25),
      getSharedBlobShadowMat()
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    group.add(shadowDisc);
  }

  group.position.set(startX, groundOffset, startZ);
  group.rotation.y = startYaw;
  scene.add(group);

  const seatOffset = model.seatOffset || (
    isBus ? { x: -0.78, y: 0.72, z: -(halfLength - 1.55) }
    : isBike ? { x: 0, y: 0.24, z: 0.06 }
    : id?.includes('rickshaw') || id?.includes('auto') ? { x: 0, y: 0.36, z: -0.3 }
    : { x: -0.38, y: 0.16, z: 0.04 }
  );
  const seatPose = model.seatPose || (
    isBike ? 'bike_ride'
    : id?.includes('rickshaw') || id?.includes('auto') ? 'rickshaw_ride'
    : 'car_drive'
  );

  const state = {
    x: startX, y: 0, z: startZ, vy: 0,
    yaw: startYaw,
    speed: 0,
    steer: 0,
    occupied: false,
    drifting: false,
    health: 100,
    grounded: true,
    groundOffset,
  };

  function getDoorWorldPositions() {
    const cos = Math.cos(state.yaw);
    const sin = Math.sin(state.yaw);
    return doors.map((d) => ({
      x: state.x + d.lx * cos + d.lz * sin,
      z: state.z - d.lx * sin + d.lz * cos,
    }));
  }

  function getDistanceToNearestDoor(px, pz) {
    let best = Infinity;
    for (const dp of getDoorWorldPositions()) {
      const d = Math.hypot(px - dp.x, pz - dp.z);
      if (d < best) best = d;
    }
    return best;
  }

  function getExitPosition(collision) {
    // Compute left-side door world position via group.localToWorld so player exits cleanly on the left!
    group.updateMatrixWorld(true);
    const localLeft = doors[0] || { lx: -(halfWidth + 0.85), lz: 0 };
    const wpLeft = group.localToWorld(new THREE.Vector3(localLeft.lx, 0, localLeft.lz));
    const localRight = doors[1] || { lx: halfWidth + 0.85, lz: 0 };
    const wpRight = group.localToWorld(new THREE.Vector3(localRight.lx, 0, localRight.lz));

    for (const wp of [wpLeft, wpRight]) {
      const gY = collision.getGroundHeight(wp.x, wp.z, state.y);
      const res = collision.resolveCircleMTV(wp.x, wp.z, 0.52, gY);
      if (Math.hypot(res.x - wp.x, res.z - wp.z) < 0.85) {
        return { x: res.x, y: gY, z: res.z, yaw: state.yaw };
      }
    }
    const gY = collision.getGroundHeight(wpLeft.x, wpLeft.z, state.y);
    return { x: wpLeft.x, y: gY, z: wpLeft.z, yaw: state.yaw };
  }

  const ACCEL = accel;
  const BRAKE_FORCE = brakeDecel * 1.15;

  function update(dt, input, isPlayerDriving, collision, allVehicles, particles, callbacks = {}) {
    if (sirenLights) {
      const flash = Math.floor(performance.now() * 0.008) % 2 === 0;
      sirenLights.redMat.emissiveIntensity = flash ? 2.8 : 0.2;
      sirenLights.blueMat.emissiveIntensity = flash ? 0.2 : 2.8;
    }

    let throttle = 0, steerIn = 0, handbrake = false;
    if (isPlayerDriving && input) {
      if (input.forward) throttle += 1;
      if (input.backward) throttle -= 1;
      if (input.left) steerIn += 1;
      if (input.right) steerIn -= 1;
      handbrake = !!input.handbrake;
    }

    // Arcade-sim acceleration, stronger braking force, natural rolling resistance
    if (throttle > 0) {
      if (state.speed < -0.5) state.speed += BRAKE_FORCE * dt;
      else state.speed += ACCEL * throttle * dt;
    } else if (throttle < 0) {
      if (state.speed > 0.5) state.speed -= BRAKE_FORCE * dt;
      else state.speed += ACCEL * 0.58 * throttle * dt;
    } else {
      const drag = isBus ? 5.6 : 4.6;
      if (Math.abs(state.speed) <= drag * dt) state.speed = 0;
      else state.speed -= Math.sign(state.speed) * drag * dt;
    }

    if (handbrake) {
      state.speed *= Math.max(0, 1 - (isBus ? 2.9 : 2.4) * dt);
      state.drifting = Math.abs(state.speed) > 4.5 && Math.abs(steerIn) > 0.05;
    } else {
      state.drifting = false;
    }

    state.speed = Math.max(-reverseSpeed, Math.min(maxSpeed, state.speed));
    state.steer += (steerIn - state.steer) * Math.min(1, 9.5 * dt);

    // Steering applies ONLY when moving (|speed| > 0.5), reverses cleanly when backing up
    if (Math.abs(state.speed) > 0.5) {
      const speedFactor = Math.min(1, Math.abs(state.speed) / (isBus ? 7.0 : 4.5));
      const dirSign = state.speed >= 0 ? 1 : -1;
      const effectiveSteerRate = state.drifting ? steerRate * 1.42 : steerRate;
      state.yaw += state.steer * effectiveSteerRate * speedFactor * dirSign * dt;
    }

    // Forward direction: -Z when yaw = 0 (GAS drives forward, BRK brakes/reverses!)
    const vx = -Math.sin(state.yaw) * state.speed;
    const vz = -Math.cos(state.yaw) * state.speed;
    state.x += vx * dt;
    state.z += vz * dt;

    // Dual-level Flyover / Bridge elevation & smooth ramp pitch matching!
    const prevGround = collision.getGroundHeight(state.x - vx * dt, state.z - vz * dt, state.y);
    const groundY = collision.getGroundHeight(state.x, state.z, state.y);
    let rampPitch = 0;
    if (state.y <= groundY + 0.35 && state.vy <= 0.15) {
      const slope = (groundY - prevGround) / Math.max(0.001, dt);
      const horizStep = Math.hypot(vx * dt, vz * dt);
      if (horizStep > 0.02) {
        rampPitch = THREE.MathUtils.clamp(Math.atan2(groundY - prevGround, horizStep), -0.26, 0.26);
      }
      state.y = groundY;
      // Only launch on steep stunt ramps (> 0.26 rad), smoothly climb flyover ramps!
      state.vy = Math.abs(rampPitch) > 0.22 && slope > 3.2 && state.speed > 13 ? Math.min(11.5, slope * 0.72) : 0;
      state.grounded = true;
    } else {
      state.vy -= 22 * dt;
      state.y += state.vy * dt;
      if (state.y < groundY) {
        state.y = groundY;
        state.vy = 0;
        state.grounded = true;
      } else {
        state.grounded = false;
      }
    }

    // Solid Box3 MTV push-out vs buildings, dividers, poles, railings & dispensers
    const radius = Math.min(halfWidth, halfLength) * 0.96;
    const res = collision.resolveCircleMTV(state.x, state.z, radius, state.y, {
      onHit: (entry) => {
        if (entry.kind === 'dispenser' && Math.abs(state.speed) > 9 && callbacks.onDispenserCrash) {
          callbacks.onDispenserCrash(entry.meta);
        }
      },
    });
    if (res.hit) {
      const impact = Math.abs(state.speed);
      state.x = res.x;
      state.z = res.z;
      state.speed *= -0.22;
      if (impact > 9 && isPlayerDriving && callbacks.onImpact) callbacks.onImpact(impact);
    }

    const vRes = collision.resolveAgainstVehicles(state.x, state.z, radius * 0.92, allVehicles, api, state.y);
    if (vRes.hit) {
      state.x = vRes.x;
      state.z = vRes.z;
      state.speed *= 0.35;
    }

    // Drift smoke & tire dust
    if (particles && state.grounded && (state.drifting || (Math.abs(state.speed) > 12 && Math.abs(state.steer) > 0.3))) {
      if (Math.random() < 0.6) {
        const rearZ = halfLength * 0.68;
        const sx = state.x + Math.sin(state.yaw) * rearZ + (Math.random() - 0.5) * halfWidth;
        const sz = state.z + Math.cos(state.yaw) * rearZ + (Math.random() - 0.5) * halfWidth;
        particles.spawn(sx, state.y + 0.12, sz, vx, vz);
      }
    }

    // Ground-snapped transform + dynamic pitch/roll + pinned blob shadow at groundY + 0.02!
    group.position.set(state.x, state.y + groundOffset, state.z);
    group.rotation.y = state.yaw;

    const rollTarget = isBike
      ? state.steer * Math.min(0.42, Math.abs(state.speed) * 0.018)
      : -state.steer * Math.min(0.09, Math.abs(state.speed) * 0.0045) * (state.drifting ? 1.45 : 1);
    const pitchTarget = throttle * (isBike ? -0.055 : -0.032) * (throttle < 0 && state.speed > 1 ? 1.4 : 1);
    bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, rollTarget, Math.min(1, (isBike ? 10 : 8) * dt));
    const targetPitch = throttle * (isBike ? -0.055 : -0.032) * (throttle < 0 && state.speed > 1 ? 1.4 : 1) + rampPitch;
    bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, Math.min(1, 9 * dt));

    // Keep blob shadow glued right on the road surface below wheels
    shadowDisc.position.y = groundY + 0.02 - (state.y + groundOffset);
    const sScale = Math.max(0.58, 1 - (state.y - groundY) * 0.14);
    shadowDisc.scale.set(sScale, sScale, 1);

    if (Array.isArray(wheels)) {
      for (const w of wheels) w.rotation.x -= (state.speed * dt) / 0.38;
    }
    if (Array.isArray(frontWheelPivots)) {
      for (const fp of frontWheelPivots) fp.rotation.y = state.steer * 0.42;
    }
  }

  const api = {
    id, name, plate, isBus, isPolice, isCommercial, isBike, minimapColor,
    group, bodyGroup, shadowDisc,
    seatOffset, seatPose, groundOffset,
    wheels: Array.isArray(wheels) ? wheels : [],
    frontWheelPivots: Array.isArray(frontWheelPivots) ? frontWheelPivots : [],
    sirenLights: sirenLights || null,
    state, halfWidth, halfLength,
    colliderRadius: Math.max(halfWidth, halfLength) * 0.85,
    maxSpeed,
    getDoorWorldPositions,
    getDistanceToNearestDoor,
    getExitPosition,
    update,
  };
  return api;
}
