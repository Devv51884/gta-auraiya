import * as THREE from 'three';
import { buildHighPolyCharacter } from './graphics/procedural.js';
import { createFabricPBR } from './graphics/materials.js';
import { CHARACTER_FILES, CHARACTER_OUTFIT_PALETTES, loadCharacterModel } from './characters/characterLoader.js';

/**
 * Third-person bright articulated player controller:
 * - Renders vibrant, clearly lit PBR colors (metalness=0, roughness=0.8, sky-blue polo,
 *   dark denim jeans, white sneakers, beard & sunglasses) — NEVER a black silhouette!
 * - Full procedural limb animation for Idle, Walk, Run, Jump, Car Driving, Bike Riding,
 *   and Auto/E-Rickshaw driving (arms/legs swing naturally, seated knees bend, hands reach
 *   steering wheel/handlebars, faces -Z forward matching every vehicle!).
 * - Keeps AnimationMixer / FBX upgrade hook ready (opt-in only, avoiding downloading 30MB
 *   unrigged Player.FBX with missing external .bmp textures on mobile!).
 */
export function createPlayer(scene, startX = 2.4, startZ = 24.5) {
  const group = new THREE.Group();
  group.position.set(startX, 0, startZ);

  const poloPBR = createFabricPBR('#2596e8', '#1169ad', 4, 128, false);
  const denimPBR = createFabricPBR('#1f3154', '#0e192e', 4, 128, true);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc88a55, roughness: 0.78, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1916, roughness: 0.88, metalness: 0.0 });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: poloPBR.map,
    normalMap: poloPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.8,
    metalness: 0.0,
  });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x1b6399, roughness: 0.8, metalness: 0.0 });
  const jeansMat = new THREE.MeshStandardMaterial({
    map: denimPBR.map,
    normalMap: denimPBR.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.85,
    metalness: 0.0,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65, metalness: 0.0 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.0 });
  const watchMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.35 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x16202e, roughness: 0.2, metalness: 0.4 });

  const {
    bodyRoot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
  } = buildHighPolyCharacter({
    skinMat,
    hairMat,
    shirtMat,
    collarMat,
    jeansMat,
    shoeMat,
    stripeMat,
    watchMat,
    shadesMat,
  });
  group.add(bodyRoot);

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.44, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  group.add(shadowDisc);

  scene.add(group);

  const state = {
    x: startX,
    y: 0,
    z: startZ,
    vy: 0,
    yaw: 0,
    speed: 0,
    radius: 0.48,
    grounded: true,
    walkCycle: 0,
    visible: true,
    pose: 'idle',
    seated: false,
    health: 100,
    cash: 12500,
    stars: 0,
  };

  const WALK_SPEED = 5.6;
  const SPRINT_SPEED = 10.6;
  const GRAVITY = 24;
  const JUMP_VEL = 8.4;

  let fbxAnim = null;
  let fbxWrapper = null;
  let attachedVehicle = null;
  let steerAnim = 0;

  function shortestAngleDiff(a, b) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  /**
   * Articulated procedural poses (forward = -Z so +rx swings limbs forward!)
   */
  function applyPose(mode) {
    state.pose = mode;
    if (mode === 'car_drive') {
      leftLegPivot.rotation.set(1.38, 0, -0.08);
      rightLegPivot.rotation.set(1.38, 0, 0.08);
      leftArmPivot.rotation.set(1.14, 0, -0.14);
      rightArmPivot.rotation.set(1.14, 0, 0.14);
      bodyRoot.rotation.set(-0.06, 0, 0);
      bodyRoot.position.set(0, -0.26, 0);
    } else if (mode === 'bike_ride') {
      leftLegPivot.rotation.set(0.76, 0, -0.28);
      rightLegPivot.rotation.set(0.76, 0, 0.28);
      leftArmPivot.rotation.set(1.12, 0, -0.14);
      rightArmPivot.rotation.set(1.12, 0, 0.14);
      bodyRoot.rotation.set(-0.24, 0, 0);
      bodyRoot.position.set(0, -0.22, 0);
    } else if (mode === 'rickshaw_ride') {
      leftLegPivot.rotation.set(1.14, 0, -0.12);
      rightLegPivot.rotation.set(1.14, 0, 0.12);
      leftArmPivot.rotation.set(1.04, 0, -0.12);
      rightArmPivot.rotation.set(1.04, 0, 0.12);
      bodyRoot.rotation.set(-0.04, 0, 0);
      bodyRoot.position.set(0, -0.22, 0);
    } else {
      leftLegPivot.rotation.set(0, 0, 0);
      rightLegPivot.rotation.set(0, 0, 0);
      leftArmPivot.rotation.set(0, 0, 0);
      rightArmPivot.rotation.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      bodyRoot.position.set(0, 0, 0);
    }
  }

  /**
   * Opt-in FBX/GLB character hydration (disabled by default because the bundled
   * Player.FBX is 30MB with missing external .bmp textures & no Mixamo rig).
   */
  async function hydrateFBX(envMap = null, { force = false } = {}) {
    if (!force) return false;
    try {
      const loaded = await loadCharacterModel(CHARACTER_FILES.player, {
        envMap,
        isPlayer: true,
        palette: CHARACTER_OUTFIT_PALETTES.blue_polo,
      });
      fbxWrapper = loaded.group;
      fbxAnim = loaded.anim;
      bodyRoot.visible = false;
      group.add(fbxWrapper);
      return true;
    } catch (err) {
      console.warn('[player] Optional FBX skipped, using animated procedural player:', err?.message || err);
      return false;
    }
  }

  /**
   * Attach player directly onto vehicle.bodyGroup so turns, pitch & bike leans stay 100% locked!
   * rotation.y = 0 ensures player faces -Z (straight forward toward steering wheel / handlebars!).
   */
  function attachToVehicle(vehicle) {
    if (!vehicle) return;
    attachedVehicle = vehicle;
    state.seated = true;
    state.visible = true;
    state.speed = 0;
    state.vy = 0;
    shadowDisc.visible = false;
    const targetParent = vehicle.bodyGroup || vehicle.group;
    targetParent.add(group);
    group.rotation.set(0, 0, 0);

    if (vehicle.isBike) {
      group.position.set(0, 0.28, 0.14);
      group.scale.set(0.94, 0.94, 0.94);
      applyPose('bike_ride');
      fbxAnim?.setState('bike');
    } else if (vehicle.isBus) {
      group.position.set(-0.74, 0.72, -(vehicle.halfLength - 1.55));
      group.scale.set(0.76, 0.72, 0.76);
      applyPose('car_drive');
      fbxAnim?.setState('drive');
    } else if (vehicle.category === 'rickshaw' || vehicle.id?.includes('rickshaw') || vehicle.id?.includes('auto')) {
      group.position.set(0, 0.34, -0.3);
      group.scale.set(0.86, 0.84, 0.86);
      applyPose('rickshaw_ride');
      fbxAnim?.setState('drive');
    } else {
      const off = vehicle.seatOffset || { x: -0.38, y: 0.04, z: 0.04 };
      // Lower slightly so player head sits cleanly inside roof!
      group.position.set(off.x, off.y - 0.12, off.z);
      group.scale.set(0.74, 0.66, 0.74);
      applyPose('car_drive');
      fbxAnim?.setState('drive');
    }
    group.visible = true;
  }

  function detachFromVehicle(exitPos) {
    attachedVehicle = null;
    state.seated = false;
    state.visible = true;
    state.grounded = true;
    scene.add(group);
    group.visible = true;
    group.scale.set(1, 1, 1);
    group.rotation.set(0, exitPos.yaw, 0);
    shadowDisc.visible = true;
    shadowDisc.position.y = 0.025;
    state.x = exitPos.x;
    state.y = exitPos.y ?? 0;
    state.z = exitPos.z;
    state.vy = 0;
    state.speed = 0;
    state.yaw = exitPos.yaw;
    group.position.set(state.x, state.y, state.z);
    applyPose('idle');
    fbxAnim?.setState('idle');
  }

  function update(dt, input, cameraYaw, collision, vehicles = []) {
    if (attachedVehicle || state.seated) {
      // Subtle steering arm & head sway when driving/riding!
      const sTarget = attachedVehicle?.state?.steer || 0;
      steerAnim += (sTarget - steerAnim) * Math.min(1, 10 * dt);
      leftArmPivot.rotation.z = -0.14 - steerAnim * 0.12;
      rightArmPivot.rotation.z = 0.14 - steerAnim * 0.12;
      bodyRoot.rotation.z = steerAnim * (attachedVehicle?.isBike ? 0.08 : 0.03);
      fbxAnim?.update(dt);
      return;
    }
    if (!state.visible) return;

    let moveForward = 0;
    let moveRight = 0;
    if (input.forward) moveForward += 1;
    if (input.backward) moveForward -= 1;
    if (input.right) moveRight += 1;
    if (input.left) moveRight -= 1;

    const inputLen = Math.hypot(moveForward, moveRight);
    const sprinting = input.sprint && inputLen > 0.1;
    const targetSpeed = inputLen > 0.1 ? (sprinting ? SPRINT_SPEED : WALK_SPEED) : 0;

    const accel = targetSpeed > state.speed ? 14 : 18;
    state.speed += (targetSpeed - state.speed) * Math.min(1, accel * dt);

    if (inputLen > 0.1) {
      moveForward /= inputLen;
      moveRight /= inputLen;

      const sinY = Math.sin(cameraYaw);
      const cosY = Math.cos(cameraYaw);
      const dirX = -sinY * moveForward + cosY * moveRight;
      const dirZ = -cosY * moveForward - sinY * moveRight;

      const targetYaw = Math.atan2(-dirX, -dirZ);
      state.yaw += shortestAngleDiff(state.yaw, targetYaw) * Math.min(1, 12 * dt);

      state.x += dirX * state.speed * dt;
      state.z += dirZ * state.speed * dt;
    } else if (state.speed > 0.1) {
      state.x += -Math.sin(state.yaw) * state.speed * dt;
      state.z += -Math.cos(state.yaw) * state.speed * dt;
    }

    const groundY = collision.getGroundHeight(state.x, state.z, state.y);
    if (input.jump && state.grounded) {
      state.vy = JUMP_VEL;
      state.grounded = false;
    }
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= groundY) {
      state.y = groundY;
      state.vy = 0;
      state.grounded = true;
    }

    const res = collision.resolveCircleMTV(state.x, state.z, state.radius, state.y);
    state.x = res.x;
    state.z = res.z;

    const vRes = collision.resolveAgainstVehicles(state.x, state.z, state.radius, vehicles, null, state.y);
    state.x = vRes.x;
    state.z = vRes.z;

    group.position.set(state.x, state.y, state.z);
    group.rotation.y = state.yaw;
    shadowDisc.position.y = groundY + 0.025 - state.y;
    const shadowScale = Math.max(0.55, 1 - (state.y - groundY) * 0.16);
    shadowDisc.scale.set(shadowScale, shadowScale, 1);

    if (fbxAnim) {
      if (state.speed > SPRINT_SPEED * 0.72 && state.grounded) fbxAnim.setState('run');
      else if (state.speed > 0.35 && state.grounded) fbxAnim.setState('walk');
      else fbxAnim.setState('idle');
      fbxAnim.update(dt);
    }

    const speedRatio = Math.min(1, state.speed / SPRINT_SPEED);
    if (state.speed > 0.35 && state.grounded) {
      state.walkCycle += dt * (7.5 + speedRatio * 7.2);
      const swing = Math.sin(state.walkCycle) * (0.48 + speedRatio * 0.45);
      leftLegPivot.rotation.set(swing, 0, 0);
      rightLegPivot.rotation.set(-swing, 0, 0);
      leftArmPivot.rotation.set(-swing * 0.9, 0, 0);
      rightArmPivot.rotation.set(swing * 0.9, 0, 0);
      bodyRoot.position.y = Math.abs(Math.cos(state.walkCycle * 2)) * (0.045 + speedRatio * 0.04);
      bodyRoot.rotation.set(-(0.04 + speedRatio * 0.12), 0, 0);
    } else if (!state.grounded) {
      leftLegPivot.rotation.set(0.32, 0, 0);
      rightLegPivot.rotation.set(-0.22, 0, 0);
      leftArmPivot.rotation.set(-0.4, 0, 0);
      rightArmPivot.rotation.set(-0.2, 0, 0);
      bodyRoot.rotation.set(-0.06, 0, 0);
    } else {
      const idle = performance.now() * 0.003;
      leftLegPivot.rotation.x *= 0.82;
      rightLegPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.x *= 0.82;
      rightArmPivot.rotation.x *= 0.82;
      leftLegPivot.rotation.z = 0;
      rightLegPivot.rotation.z = 0;
      leftArmPivot.rotation.z = 0;
      rightArmPivot.rotation.z = 0;
      bodyRoot.position.y = Math.sin(idle) * 0.015;
      bodyRoot.rotation.x *= 0.82;
      bodyRoot.rotation.z = 0;
    }
  }

  return {
    group,
    state,
    update,
    setPose: applyPose,
    hydrateFBX,
    attachToVehicle,
    detachFromVehicle,
    setVisible(vis) {
      state.visible = vis;
      group.visible = vis;
    },
    setPosition(x, z, yaw = state.yaw, y = 0) {
      state.x = x;
      state.y = y;
      state.z = z;
      state.vy = 0;
      state.speed = 0;
      state.yaw = yaw;
      group.position.set(x, y, z);
      group.rotation.y = yaw;
    },
  };
}
