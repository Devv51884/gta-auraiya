import * as THREE from 'three';

/**
 * Vehicle Physics Controller with:
 * - Solid Box3 MTV push-out vs world buildings/props/railings & Vehicle-vs-Vehicle separation
 * - Bridge elevation (Nehar Pul) & stunt ramp launch gravity (Numaish Maidan!)
 * - IndianOil dispenser high-speed crash explosion callback
 * - Heavier mass, slower accel & wider turning radius for full-size Buses
 * - Explicit door-based entry/exit coordinate projection (2.8m from front door!)
 */
export function createDrivableVehicle(scene, config) {
  const {
    id, name, plate, isBus = false, isPolice = false, isCommercial = false, isBike = false,
    model, maxSpeed, reverseSpeed, accel, brakeDecel, steerRate,
    startX, startZ, startYaw = 0, minimapColor = '#ffffff',
  } = config;

  const { group, bodyGroup, wheels, frontWheelPivots, sirenLights, halfWidth, halfLength, doors } = model;
  group.position.set(startX, 0, startZ);
  group.rotation.y = startYaw;
  scene.add(group);

  const state = {
    x: startX, y: 0, z: startZ, vy: 0,
    yaw: startYaw,
    speed: 0,
    steer: 0,
    occupied: false,
    drifting: false,
    health: 100,
    grounded: true,
  };

  function getDoorWorldPositions() {
    const cos = Math.cos(state.yaw);
    const sin = Math.sin(state.yaw);
    return doors.map((d) => ({
      x: state.x + d.lx * cos + d.lz * sin,
      z: state.z - d.lx * sin + d.lz * cos,
    }));
  }

  /**
   * Door-based entry detection (never measures distance from distant bus center!)
   */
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
      const res = collision.resolveCircleMTV(wp.x, wp.z, 0.55, state.y);
      if (Math.hypot(res.x - wp.x, res.z - wp.z) < 0.9) {
        return { x: res.x, z: res.z, y: collision.getGroundHeight(res.x, res.z, state.y), yaw: state.yaw };
      }
    }
    return { x: wpLeft.x, z: wpLeft.z, y: collision.getGroundHeight(wpLeft.x, wpLeft.z, state.y), yaw: state.yaw };
  }

  function update(dt, input, isPlayerDriving, collision, allVehicles, particles, callbacks = {}) {
    // Flashing UP-112 police lightbar strobes!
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

    // Acceleration / braking / rolling drag
    if (throttle > 0) {
      state.speed += accel * throttle * dt;
    } else if (throttle < 0) {
      if (state.speed > 0.5) state.speed -= brakeDecel * dt;
      else state.speed += accel * 0.55 * throttle * dt;
    } else {
      const drag = isBus ? 5.2 : 4.2;
      if (Math.abs(state.speed) <= drag * dt) state.speed = 0;
      else state.speed -= Math.sign(state.speed) * drag * dt;
    }

    if (handbrake) {
      state.speed *= Math.max(0, 1 - (isBus ? 2.8 : 2.2) * dt);
      state.drifting = Math.abs(state.speed) > 4.5 && Math.abs(steerIn) > 0.05;
    } else {
      state.drifting = false;
    }

    state.speed = Math.max(-reverseSpeed, Math.min(maxSpeed, state.speed));
    state.steer += (steerIn - state.steer) * Math.min(1, 9 * dt);

    const speedFactor = Math.min(1, Math.abs(state.speed) / (isBus ? 6.5 : 4.0));
    const dirSign = state.speed >= -0.05 ? 1 : -1;
    const effectiveSteerRate = state.drifting ? steerRate * 1.38 : steerRate;
    state.yaw += state.steer * effectiveSteerRate * speedFactor * dirSign * dt;

    // Integrate XZ movement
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

    // Solid Box3 MTV push-out vs world buildings/railings/dispensers (height-filtered!)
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

    // Solid Vehicle-vs-Vehicle MTV separation (respects flyover height!)
    const vRes = collision.resolveAgainstVehicles(state.x, state.z, radius * 0.92, allVehicles, api, state.y);
    if (vRes.hit) {
      state.x = vRes.x;
      state.z = vRes.z;
      state.speed *= 0.35;
    }

    // Drift smoke & tire dust behind rear axle
    if (particles && state.grounded && (state.drifting || (Math.abs(state.speed) > 12 && Math.abs(state.steer) > 0.3))) {
      if (Math.random() < 0.65) {
        const rearZ = halfLength * 0.68;
        const sx = state.x + Math.sin(state.yaw) * rearZ + (Math.random() - 0.5) * halfWidth;
        const sz = state.z + Math.cos(state.yaw) * rearZ + (Math.random() - 0.5) * halfWidth;
        particles.spawn(sx, state.y + 0.15, sz, vx, vz);
      }
    }

    // Sync transform + body pitch/roll (dynamic bike lean angle!) + wheel spin/steering
    group.position.set(state.x, state.y, state.z);
    group.rotation.y = state.yaw;
    const rollTarget = isBike
      ? state.steer * Math.min(0.42, Math.abs(state.speed) * 0.018)
      : -state.steer * Math.min(0.08, Math.abs(state.speed) * 0.004);
    bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, rollTarget, Math.min(1, (isBike ? 10 : 8) * dt));
    const targetPitch = throttle * (isBike ? -0.045 : -0.025) + rampPitch;
    bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, Math.min(1, 9 * dt));

    for (const w of wheels) w.rotation.x -= (state.speed * dt) / 0.38;
    for (const fp of frontWheelPivots) fp.rotation.y = state.steer * 0.42;
  }

  const api = {
    id, name, plate, isBus, isPolice, isCommercial, isBike, minimapColor,
    group, state, halfWidth, halfLength,
    colliderRadius: Math.max(halfWidth, halfLength) * 0.85,
    maxSpeed,
    getDoorWorldPositions,
    getDistanceToNearestDoor,
    getExitPosition,
    update,
  };
  return api;
}
