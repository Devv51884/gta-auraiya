import * as THREE from 'three';
import { buildHighPolyCharacter } from './graphics/procedural.js';
import { createFabricPBR } from './graphics/materials.js';
import { CHARACTER_FILES, loadCharacterModel } from './characters/characterLoader.js';

/**
 * Third-person high-poly procedural player controller with:
 * - Sculpted organic character (styled hair, full beard, sunglasses, collared polo, denim jeans, striped sneakers)
 * - Procedural woven polo & twill denim PBR textures
 * - WASD movement relative to camera yaw, Shift sprint, Space jump
 * - Smooth articulated walk/sprint procedural animation
 * - Circle-vs-AABB & roundabout collision resolution
 */
export function createPlayer(scene, startX = 0, startZ = 32.5) {
  const group = new THREE.Group();
  group.position.set(startX, 0, startZ);

  // Procedural PBR materials (matching user reference photos: sky-blue polo, dark jeans, white striped sneakers, beard & shades!)
  const poloPBR = createFabricPBR('#2596e8', '#1169ad', 4, 128, false);
  const denimPBR = createFabricPBR('#1f3154', '#0e192e', 4, 128, true);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc28050, roughness: 0.62, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.86, metalness: 0.05 });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: poloPBR.map,
    normalMap: poloPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: poloPBR.roughnessMap,
    roughness: 0.92,
  });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x1b6399, roughness: 0.8 });
  const jeansMat = new THREE.MeshStandardMaterial({
    map: denimPBR.map,
    normalMap: denimPBR.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: denimPBR.roughnessMap,
    roughness: 0.95,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.58 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  const watchMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.32, metalness: 0.65 });
  const shadesMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.88,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });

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

  // Subtle ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  scene.add(group);

  // Controller state
  const state = {
    x: startX,
    y: 0,
    z: startZ,
    vy: 0,
    yaw: 0, // 0 = facing North (-Z, straight toward Subhash Chowk!)
    speed: 0,
    radius: 0.48,
    grounded: true,
    walkCycle: 0,
    visible: true,
    health: 100,
    cash: 12500,
    stars: 0,
  };

  const WALK_SPEED = 5.6;
  const SPRINT_SPEED = 10.6;
  const GRAVITY = 24;
  const JUMP_VEL = 8.4;

  function shortestAngleDiff(a, b) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  // Active character visual (starts as procedural fallback, upgrades smoothly to Player.FBX!)
  let fbxAnim = null;
  let fbxWrapper = null;
  let attachedVehicle = null;

  async function hydrateFBX(envMap = null) {
    try {
      const loaded = await loadCharacterModel(CHARACTER_FILES.player, { envMap, isPlayer: true });
      fbxWrapper = loaded.group;
      fbxAnim = loaded.anim;
      bodyRoot.visible = false;
      group.add(fbxWrapper);
    } catch (err) {
      console.warn('[player] Player.FBX not loaded, keeping procedural character:', err?.message || err);
    }
  }

  /**
   * Attach player onto a bike or inside a car cabin:
   * - On Bike: rotate 180° (Math.PI) so character faces forward toward handlebars!
   * - In Car/SUV/Bus: lower seatOffset.y & slightly tuck scale so head NEVER clips roof!
   */
  function attachToVehicle(vehicle) {
    attachedVehicle = vehicle;
    shadowDisc.visible = false;
    vehicle.group.add(group);
    if (vehicle.isBike) {
      group.position.set(0, 0.34, 0.08);
      group.rotation.set(0.18, Math.PI, 0); // face forward toward handlebars!
      group.scale.set(0.95, 0.95, 0.95);
    } else if (vehicle.isBus) {
      group.position.set(0.62, 0.95, -3.45);
      group.rotation.set(0, Math.PI, 0);
      group.scale.set(0.76, 0.72, 0.76);
    } else {
      // Lower seatOffset.y + tuck scale so head stays completely inside car cabin under roof!
      group.position.set(0.36, 0.06, -0.05);
      group.rotation.set(0, Math.PI, 0);
      group.scale.set(0.72, 0.66, 0.72);
    }
    group.visible = true;
    fbxAnim?.setState('drive');
  }

  function detachFromVehicle(exitPos) {
    attachedVehicle = null;
    scene.add(group);
    group.scale.set(1, 1, 1);
    group.rotation.set(0, exitPos.yaw, 0);
    shadowDisc.visible = true;
    state.x = exitPos.x;
    state.y = exitPos.y ?? 0;
    state.z = exitPos.z;
    state.vy = 0;
    state.speed = 0;
    state.yaw = exitPos.yaw;
    group.position.set(state.x, state.y, state.z);
    fbxAnim?.setState('idle');
  }

  function update(dt, input, cameraYaw, collision, vehicles = []) {
    if (attachedVehicle) {
      fbxAnim?.update(dt);
      return;
    }
    if (!state.visible) return;

    // Input vector in camera-relative XZ plane
    let moveForward = 0;
    let moveRight = 0;
    if (input.forward) moveForward += 1;
    if (input.backward) moveForward -= 1;
    if (input.right) moveRight += 1;
    if (input.left) moveRight -= 1;

    const inputLen = Math.hypot(moveForward, moveRight);
    const sprinting = input.sprint && inputLen > 0.1;
    const targetSpeed = inputLen > 0.1 ? (sprinting ? SPRINT_SPEED : WALK_SPEED) : 0;

    // Smooth acceleration/deceleration
    const accel = targetSpeed > state.speed ? 14 : 18;
    state.speed += (targetSpeed - state.speed) * Math.min(1, accel * dt);

    if (inputLen > 0.1) {
      moveForward /= inputLen;
      moveRight /= inputLen;

      // Camera forward (-sin(cy), -cos(cy)), right (cos(cy), -sin(cy))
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

    // Jump & Gravity (supports dual-level NH-19 Flyovers, Nehar Pul & Numaish stunt ramps!)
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

    // Solid Box3 MTV push-out vs world buildings, walls, bridge railings & vehicles
    const res = collision.resolveCircleMTV(state.x, state.z, state.radius, state.y);
    state.x = res.x;
    state.z = res.z;

    const vRes = collision.resolveAgainstVehicles(state.x, state.z, state.radius, vehicles, null, state.y);
    state.x = vRes.x;
    state.z = vRes.z;

    // Sync mesh transform
    group.position.set(state.x, state.y, state.z);
    group.rotation.y = state.yaw;
    shadowDisc.position.y = groundY + 0.03 - state.y;
    const shadowScale = Math.max(0.55, 1 - (state.y - groundY) * 0.16);
    shadowDisc.scale.set(shadowScale, shadowScale, 1);

    // Update FBX AnimationMixer when loaded (Idle / Walk / Run cross-fading)
    if (fbxAnim) {
      if (state.speed > SPRINT_SPEED * 0.72 && state.grounded) fbxAnim.setState('run');
      else if (state.speed > 0.35 && state.grounded) fbxAnim.setState('walk');
      else fbxAnim.setState('idle');
      fbxAnim.update(dt);
    }

    // Procedural walk / sprint / idle animation
    const speedRatio = Math.min(1, state.speed / SPRINT_SPEED);
    if (state.speed > 0.35 && state.grounded) {
      state.walkCycle += dt * (7.5 + speedRatio * 7.2);
      const swing = Math.sin(state.walkCycle) * (0.45 + speedRatio * 0.45);
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.9;
      rightArmPivot.rotation.x = swing * 0.9;
      bodyRoot.position.y = Math.abs(Math.cos(state.walkCycle * 2)) * (0.045 + speedRatio * 0.04);
      bodyRoot.rotation.x = 0.05 + speedRatio * 0.12;
    } else if (!state.grounded) {
      leftLegPivot.rotation.x = 0.32;
      rightLegPivot.rotation.x = -0.22;
      leftArmPivot.rotation.x = -0.4;
      rightArmPivot.rotation.x = -0.2;
      bodyRoot.rotation.x = 0.06;
    } else {
      const idle = performance.now() * 0.003;
      leftLegPivot.rotation.x *= 0.82;
      rightLegPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.x *= 0.82;
      rightArmPivot.rotation.x *= 0.82;
      bodyRoot.position.y = Math.sin(idle) * 0.015;
      bodyRoot.rotation.x *= 0.82;
    }
  }

  return {
    group,
    state,
    update,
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
