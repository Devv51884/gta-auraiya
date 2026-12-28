import * as THREE from 'three';
import { resolveWorldCollisions } from './world.js';

/**
 * Third-person low-poly player controller with:
 * - WASD movement relative to camera yaw
 * - Shift to sprint
 * - Space jump (on foot)
 * - Smooth articulated walk/sprint procedural animation
 * - Circle-vs-AABB & roundabout collision resolution
 */
export function createPlayer(scene, startX = 0, startZ = 32.5) {
  const group = new THREE.Group();
  group.position.set(startX, 0, startZ);

  // Materials (vibrant streetwear fit matching sunny daytime UP town)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68652, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.9 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.65 }); // bright sky-teal polo
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }); // dark jeans
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const watchMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });

  // Body pivot for subtle lean / bobbing
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.3), shirtMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Polo collar stripe
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), collarMat);
  collar.position.set(0, 1.56, -0.02);
  bodyRoot.add(collar);

  // Subtle waist belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.31), watchMat);
  belt.position.y = 0.88;
  bodyRoot.add(belt);

  // Head (facing -Z local forward)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.78, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.38), skinMat);
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.18, 0.42), hairMat);
  hair.position.set(0, 0.16, 0.02);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.14), hairMat);
  hairBack.position.set(0, 0.06, 0.15);

  // Eyes / sunglasses on -Z front face
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.15, metalness: 0.85 });
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.08), shadesMat);
  shades.position.set(0, 0.02, -0.18);
  headGroup.add(head, hair, hairBack, shades);
  bodyRoot.add(headGroup);

  // Limbs pivoted at shoulders/hips for smooth swing
  const armGeo = new THREE.BoxGeometry(0.18, 0.62, 0.18);
  const handGeo = new THREE.BoxGeometry(0.15, 0.14, 0.15);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.38, 1.54, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.y = -0.28;
  leftArm.castShadow = true;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.6;
  leftArmPivot.add(leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.38, 1.54, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.y = -0.28;
  rightArm.castShadow = true;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.6;
  rightArmPivot.add(rightArm, rightHand);

  const legGeo = new THREE.BoxGeometry(0.22, 0.72, 0.22);
  const shoeGeo = new THREE.BoxGeometry(0.22, 0.14, 0.32);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.15, 0.85, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.36;
  leftLeg.castShadow = true;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.76, -0.04);
  leftShoe.castShadow = true;
  leftLegPivot.add(leftLeg, leftShoe);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.15, 0.85, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.36;
  rightLeg.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.76, -0.04);
  rightShoe.castShadow = true;
  rightLegPivot.add(rightLeg, rightShoe);

  bodyRoot.add(leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot);

  // Subtle ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 14),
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

  function update(dt, input, cameraYaw, world, vehicles = []) {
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

    // Jump & Gravity
    if (input.jump && state.grounded) {
      state.vy = JUMP_VEL;
      state.grounded = false;
    }
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      state.grounded = true;
    }

    // World AABB + roundabout collision
    const res = resolveWorldCollisions(state.x, state.z, state.radius, world);
    state.x = res.x;
    state.z = res.z;

    // Soft push-out against parked vehicles so player doesn't clip through them
    for (const v of vehicles) {
      const dx = state.x - v.state.x;
      const dz = state.z - v.state.z;
      const minDist = state.radius + v.colliderRadius * 0.92;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist) {
        const d = Math.sqrt(dSq) || 0.001;
        state.x = v.state.x + (dx / d) * minDist;
        state.z = v.state.z + (dz / d) * minDist;
      }
    }

    // Sync mesh transform
    group.position.set(state.x, state.y, state.z);
    group.rotation.y = state.yaw;
    shadowDisc.position.y = 0.03 - state.y;
    const shadowScale = Math.max(0.55, 1 - state.y * 0.16);
    shadowDisc.scale.set(shadowScale, shadowScale, 1);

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
    setVisible(vis) {
      state.visible = vis;
      group.visible = vis;
    },
    setPosition(x, z, yaw = state.yaw) {
      state.x = x;
      state.y = 0;
      state.z = z;
      state.vy = 0;
      state.speed = 0;
      state.yaw = yaw;
      group.position.set(x, 0, z);
      group.rotation.y = yaw;
    },
  };
}
