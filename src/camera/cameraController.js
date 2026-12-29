import * as THREE from 'three';

/**
 * Full Free-Look Camera Controller (On-Foot + Driving)
 * - Vertical pitch unlocked from -70° (looking high up at sky, sun, moon, stars, Ferris wheel, flyovers)
 *   to +55° (looking down at the road).
 * - Full 360° horizontal yaw orbit.
 * - Independent pointerId multi-touch tracking: left thumb runs joystick while dragging
 *   anywhere on open screen smoothly rotates yaw & pitch without blocking HUD buttons.
 * - Desktop pointer-lock AND click-drag look supported seamlessly.
 * - Anti-clipping: keeps camera above ground (y >= 0.45m) and pulls forward if a wall sits behind it.
 */
export const PITCH_MIN = -THREE.MathUtils.degToRad(70); // looking high up at sky
export const PITCH_MAX = THREE.MathUtils.degToRad(55);  // looking down at road

export function createCameraController(camera, canvasEl, { isMobileLike = false, onFirstOrbit = () => {}, onUnlockAudio = () => {} } = {}) {
  let yaw = 0;
  let pitch = 0.22; // slight downward default
  let extraZoom = 0;
  let userOrbitCooldown = 0;

  const camTargetPos = new THREE.Vector3(0, 1.8, 32.5);
  const camLookAtPos = new THREE.Vector3(0, 2.0, 20);
  const currentCamPos = new THREE.Vector3(0, 5.0, 41);
  const desiredCamPos = new THREE.Vector3();
  const desiredLookPos = new THREE.Vector3();

  // Multi-touch / desktop drag tracking
  let dragPtr = null;
  let lastX = 0;
  let lastY = 0;
  let movedPtr = false;
  let hasOrbited = false;

  canvasEl.addEventListener('pointerdown', (e) => {
    onUnlockAudio();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (dragPtr !== null) return; // keep first active look finger
    dragPtr = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    movedPtr = false;
    if (!hasOrbited) {
      hasOrbited = true;
      onFirstOrbit();
    }
  });

  const endDrag = (e) => {
    if (e.pointerId === dragPtr) dragPtr = null;
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  canvasEl.addEventListener('click', () => {
    if (!isMobileLike && !document.pointerLockElement && canvasEl.requestPointerLock && !movedPtr) {
      try {
        const p = canvasEl.requestPointerLock();
        if (p?.catch) p.catch(() => {});
      } catch {
        // ignore pointer-lock rejections
      }
    }
    movedPtr = false;
  });

  window.addEventListener('pointermove', (e) => {
    const locked = document.pointerLockElement === canvasEl;
    if (!locked && e.pointerId !== dragPtr) return;
    const dx = locked ? e.movementX : e.clientX - lastX;
    const dy = locked ? e.movementY : e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 1.5) {
      movedPtr = true;
      userOrbitCooldown = 2.4;
    }
    const sens = locked ? 0.003 : e.pointerType === 'touch' ? 0.0072 : 0.0055;
    yaw -= dx * sens;
    // Dragging DOWN moves camera down / tilts view UP toward the sky (negative pitch).
    // Dragging UP tilts view DOWN toward the road (positive pitch).
    pitch = THREE.MathUtils.clamp(pitch + dy * sens, PITCH_MIN, PITCH_MAX);
  });

  canvasEl.addEventListener(
    'wheel',
    (e) => {
      extraZoom = Math.max(-2.5, Math.min(9, extraZoom + e.deltaY * 0.004));
    },
    { passive: true }
  );

  function setYaw(nextYaw) {
    yaw = nextYaw;
  }

  function resetPitch(nextPitch = 0.22) {
    pitch = THREE.MathUtils.clamp(nextPitch, PITCH_MIN, PITCH_MAX);
  }

  /**
   * Pull camera forward along view ray if a static wall sits behind the target,
   * while guaranteeing camera stays safely above ground (y >= 0.45m).
   */
  function resolveWallClip(target, desired, collision) {
    const out = desired.clone();
    if (collision) {
      const dx = out.x - target.x;
      const dy = out.y - target.y;
      const dz = out.z - target.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 1.2) {
        const steps = 6;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const sx = target.x + dx * t;
          const sy = target.y + dy * t;
          const sz = target.z + dz * t;
          const hit = collision.resolveCircleMTV(sx, sz, 0.38, sy, { allowWater: true });
          if (hit.hit) {
            const safeT = Math.max(0.22, (i - 0.55) / steps);
            out.set(target.x + dx * safeT, target.y + dy * safeT, target.z + dz * safeT);
            break;
          }
        }
      }
      const gY = collision.getGroundHeight(out.x, out.z, target.y);
      out.y = Math.max(gY + 0.45, Math.max(0.45, out.y));
    } else {
      out.y = Math.max(0.45, out.y);
    }
    return out;
  }

  function update(dt, { player, activeVehicle, collision }) {
    userOrbitCooldown = Math.max(0, userOrbitCooldown - dt);

    if (activeVehicle) {
      if (userOrbitCooldown <= 0 && Math.abs(activeVehicle.state.speed) > 1.4) {
        let diff = activeVehicle.state.yaw - yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        yaw += diff * Math.min(1, 3.4 * dt);
      }

      const isBus = !!activeVehicle.isBus;
      const isToto = activeVehicle.id === 'rickshaw' || activeVehicle.id === 'auto' || activeVehicle.category === 'rickshaw';
      const isBike = activeVehicle.isBike || activeVehicle.category === 'bike';

      const baseDist = (isBus ? 17.5 : isToto ? 11.2 : isBike ? 7.8 : 11.4) + extraZoom;
      const speedZoom = Math.min(3.5, Math.abs(activeVehicle.state.speed) * 0.08);
      const dist = baseDist + speedZoom;

      const targetH = isBus ? 3.8 : isToto ? 2.65 : isBike ? 1.85 : 2.3;
      camTargetPos.set(activeVehicle.state.x, activeVehicle.state.y + targetH, activeVehicle.state.z);

      // Orbit sphere around vehicle target using FULL pitch range (-70°..+55°)
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      desiredCamPos.set(
        camTargetPos.x + Math.sin(yaw) * cosP * dist,
        camTargetPos.y + sinP * dist + (isBus ? 1.4 : isToto ? 0.9 : 0.65),
        camTargetPos.z + Math.cos(yaw) * cosP * dist
      );

      const safePos = resolveWallClip(camTargetPos, desiredCamPos, collision);
      currentCamPos.lerp(safePos, Math.min(1, 9.0 * dt));

      // When looking sharply UP (pitch < 0), tilt look target high into the sky!
      const lookAhead = isBus ? 8.5 : 5.5;
      const skyLift = pitch < 0 ? -Math.tan(pitch) * 16 : 0;
      desiredLookPos.set(
        activeVehicle.state.x - Math.sin(yaw) * (lookAhead * 0.6 + (pitch < 0 ? 12 : 0)),
        camTargetPos.y + skyLift + (pitch >= 0 ? -Math.sin(pitch) * 2.2 : 0.4),
        activeVehicle.state.z - Math.cos(yaw) * (lookAhead * 0.6 + (pitch < 0 ? 12 : 0))
      );
      camLookAtPos.lerp(desiredLookPos, Math.min(1, 12 * dt));
    } else {
      const dist = Math.max(3.6, 6.4 + extraZoom);
      const targetH = player.state.y + 1.82;
      camTargetPos.set(player.state.x, targetH, player.state.z);

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      desiredCamPos.set(
        camTargetPos.x + Math.sin(yaw) * cosP * dist,
        camTargetPos.y + sinP * dist + 0.35,
        camTargetPos.z + Math.cos(yaw) * cosP * dist
      );

      const safePos = resolveWallClip(camTargetPos, desiredCamPos, collision);
      currentCamPos.lerp(safePos, Math.min(1, 11 * dt));

      // Look target lifts naturally toward sky when pitch is negative (-70°)
      const lookDist = 14;
      desiredLookPos.set(
        camTargetPos.x - Math.sin(yaw) * cosP * lookDist,
        camTargetPos.y - sinP * lookDist,
        camTargetPos.z - Math.cos(yaw) * cosP * lookDist
      );
      camLookAtPos.lerp(desiredLookPos, Math.min(1, 14 * dt));
    }

    camera.position.copy(currentCamPos);
    camera.lookAt(camLookAtPos);
  }

  return {
    update,
    getYaw: () => yaw,
    getPitch: () => pitch,
    setYaw,
    resetPitch,
    isPointerDragging: () => dragPtr !== null,
  };
}
