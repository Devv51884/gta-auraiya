import './style.css';
import * as THREE from 'three';
import { buildWorld, resolveWorldCollisions } from './world.js';
import { createPlayer } from './player.js';
import { createVehicles, createVehicleAudio, createDriftSmokeSystem } from './vehicle.js';
import { createTrafficSystem } from './traffic.js';
import { createHUD } from './hud.js';

const isMobileLike =
  'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;

// 1) Renderer setup (adaptive quality for smooth 60 FPS on both mobile & desktop!)
const container = document.getElementById('game-container');
const hudRoot = document.getElementById('hud-root');

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobileLike,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileLike ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isMobileLike ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// 2) Scene, sky dome & warm Indian daytime atmospheric haze
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x90caf2);
scene.fog = new THREE.FogExp2(0xdfeadf, 0.003);

const skyGeo = new THREE.SphereGeometry(320, 18, 12);
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 64;
skyCanvas.height = 256;
const sctx = skyCanvas.getContext('2d');
const skyGrad = sctx.createLinearGradient(0, 0, 0, 256);
skyGrad.addColorStop(0.0, '#1e78c8');
skyGrad.addColorStop(0.42, '#69b8eb');
skyGrad.addColorStop(0.68, '#d4eefb');
skyGrad.addColorStop(0.84, '#fff2d6');
skyGrad.addColorStop(1.0, '#d9d2b8');
sctx.fillStyle = skyGrad;
sctx.fillRect(0, 0, 64, 256);
const skyTex = new THREE.CanvasTexture(skyCanvas);
skyTex.colorSpace = THREE.SRGBColorSpace;
scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));

// Low-poly daytime clouds (single instanced mesh)
const cloudInst = new THREE.InstancedMesh(
  new THREE.DodecahedronGeometry(1, 0),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, fog: false }),
  28
);
const cdummy = new THREE.Object3D();
for (let i = 0; i < 28; i++) {
  const ang = (i / 28) * Math.PI * 2;
  const dist = 135 + ((i * 37) % 95);
  cdummy.position.set(Math.cos(ang) * dist, 62 + ((i * 13) % 24), Math.sin(ang) * dist);
  cdummy.scale.set(14 + (i % 5) * 3, 4.5 + (i % 3) * 1.4, 9 + (i % 4) * 2.5);
  cdummy.rotation.set(0, ang, 0);
  cdummy.updateMatrix();
  cloudInst.setMatrixAt(i, cdummy.matrix);
}
scene.add(cloudInst);

// 3) Realistic Warm North Indian Daytime Lighting
scene.add(new THREE.HemisphereLight(0xd9f0ff, 0xa8926a, 1.02));

const sunLight = new THREE.DirectionalLight(0xfff0cc, 2.25);
sunLight.position.set(68, 92, 54);
sunLight.castShadow = true;
const shadowRes = isMobileLike ? 1024 : 2048;
sunLight.shadow.mapSize.width = shadowRes;
sunLight.shadow.mapSize.height = shadowRes;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 260;
const shadowBound = 105;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

const fillLight = new THREE.DirectionalLight(0xa5cdfa, 0.5);
fillLight.position.set(-55, 36, -60);
scene.add(fillLight);

// 4) Camera setup
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 480);
let camYaw = 0;
let camPitch = 0.24;
const camTargetPos = new THREE.Vector3(0, 1.8, 32.5);
const camLookAtPos = new THREE.Vector3(0, 2.0, 20);
const currentCamPos = new THREE.Vector3(0, 4.6, 39.8);
let userOrbitCooldown = 0;

// 5) Build modular world, player, starter vehicles, AI traffic, audio, drift smoke, and HUD
const world = buildWorld(scene, renderer);
const player = createPlayer(scene, 0, 32.8);
const vehicles = createVehicles(scene);
const traffic = createTrafficSystem(scene);
const audio = createVehicleAudio();
const smokeSystem = createDriftSmokeSystem(scene, isMobileLike ? 40 : 64);

let activeVehicle = null;
let nearbyVehicle = null;
let nearbyMandir = null;
let wantedDecayTimer = 0;
let lastDarshanTime = 0;

// Unified keyboard + mobile touch input state
const keyInput = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false, horn: false };
const touchInput = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false };
const input = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false, horn: false };

function syncMergedInput() {
  input.forward = keyInput.forward || touchInput.forward;
  input.backward = keyInput.backward || touchInput.backward;
  input.left = keyInput.left || touchInput.left;
  input.right = keyInput.right || touchInput.right;
  input.sprint = keyInput.sprint || touchInput.sprint;
  input.jump = keyInput.jump || touchInput.jump;
  input.handbrake = keyInput.handbrake || touchInput.handbrake;
}

const hud = createHUD(hudRoot, world.getMinimapData(), {
  onToggleMute: () => audio.toggleMute(),
  onEnterExit: () => {
    audio.unlock();
    handleEnterExitVehicle();
  },
  onDarshan: () => {
    audio.unlock();
    handleMandirDarshan();
  },
  onHornChange: (isDown) => {
    audio.unlock();
    keyInput.horn = isDown;
    if (activeVehicle) {
      if (isDown) {
        audio.startHorn(activeVehicle.id);
        hud.showToast(
          activeVehicle.id === 'rickshaw' ? '📯 Peep! Peep! (E-Rickshaw Horn)' : '📯 Honk! (SUV Dual-Tone Horn)',
          950
        );
      } else {
        audio.stopHorn();
      }
    }
  },
  onTouchInput: (t) => {
    Object.assign(touchInput, t);
    syncMergedInput();
  },
});

function setKey(code, isDown) {
  switch (code) {
    case 'KeyW':
    case 'ArrowUp':
      keyInput.forward = isDown;
      break;
    case 'KeyS':
    case 'ArrowDown':
      keyInput.backward = isDown;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      keyInput.left = isDown;
      break;
    case 'KeyD':
    case 'ArrowRight':
      keyInput.right = isDown;
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
      keyInput.sprint = isDown;
      break;
    case 'Space':
      keyInput.jump = isDown;
      keyInput.handbrake = isDown;
      break;
    case 'KeyH':
      keyInput.horn = isDown;
      if (activeVehicle) {
        if (isDown) {
          audio.startHorn(activeVehicle.id);
          hud.showToast(
            activeVehicle.id === 'rickshaw' ? '📯 Peep! Peep! (E-Rickshaw Horn)' : '📯 Honk! (SUV Dual-Tone Horn)',
            1000
          );
        } else audio.stopHorn();
      } else if (isDown) {
        audio.stopHorn();
      }
      break;
    default:
      break;
  }
  syncMergedInput();
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }
  audio.unlock();
  if (e.repeat) return;

  if (e.code === 'Tab' || e.code === 'KeyM') {
    hud.toggleFullMap();
    return;
  }
  if (e.code === 'Escape' && hud.isFullMapOpen()) {
    hud.toggleFullMap();
    return;
  }
  if (e.code === 'KeyF') {
    handleEnterExitVehicle();
    return;
  }
  if (e.code === 'KeyE') {
    handleMandirDarshan();
    return;
  }
  if (e.code === 'KeyN') {
    const btn = document.getElementById('hud-sound-btn');
    if (btn) btn.textContent = audio.toggleMute() ? 'SFX OFF' : 'SFX ON';
    return;
  }
  setKey(e.code, true);
});

window.addEventListener('keyup', (e) => setKey(e.code, false));

window.addEventListener('blur', () => {
  Object.keys(keyInput).forEach((k) => { keyInput[k] = false; });
  syncMergedInput();
  audio.stopHorn();
});

// Unified Mouse + Touch Camera Orbit (supports Pointer Lock on desktop + direct touch drag on mobile!)
const canvasEl = renderer.domElement;
let dragPointerId = null;
let lastPtrX = 0;
let lastPtrY = 0;
let hasMovedPointer = false;

canvasEl.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  dragPointerId = e.pointerId;
  lastPtrX = e.clientX;
  lastPtrY = e.clientY;
  hasMovedPointer = false;
  hud.hideCamHint();
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === dragPointerId) dragPointerId = null;
});
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === dragPointerId) dragPointerId = null;
});

canvasEl.addEventListener('click', () => {
  if (!isMobileLike && !hud.isTouchEnabled() && !document.pointerLockElement && canvasEl.requestPointerLock && !hasMovedPointer) {
    try {
      const p = canvasEl.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
  }
  hasMovedPointer = false;
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvasEl;
  container.classList.toggle('locked', locked);
  if (locked) hud.hideCamHint();
});

window.addEventListener('pointermove', (e) => {
  const locked = document.pointerLockElement === canvasEl;
  if (!locked && e.pointerId !== dragPointerId) return;

  const dx = locked ? e.movementX : e.clientX - lastPtrX;
  const dy = locked ? e.movementY : e.clientY - lastPtrY;
  lastPtrX = e.clientX;
  lastPtrY = e.clientY;

  if (Math.abs(dx) + Math.abs(dy) > 2) {
    hasMovedPointer = true;
    userOrbitCooldown = 1.6;
  }

  const sensitivity = locked ? 0.0028 : e.pointerType === 'touch' ? 0.0068 : 0.0052;
  camYaw -= dx * sensitivity;
  camPitch = Math.max(0.06, Math.min(0.92, camPitch + dy * sensitivity));
});

let extraZoom = 0;
canvasEl.addEventListener('wheel', (e) => {
  extraZoom = Math.max(-2.0, Math.min(6.0, extraZoom + e.deltaY * 0.004));
}, { passive: true });

// 6) Enter / Exit Vehicle & Interactive Mandir Darshan
function handleEnterExitVehicle() {
  if (activeVehicle) {
    audio.stopHorn();
    const exit = activeVehicle.getExitPosition();
    const safe = resolveWorldCollisions(exit.x, exit.z, player.state.radius, world);
    activeVehicle.state.occupied = false;
    activeVehicle = null;
    player.setPosition(safe.x, safe.z, exit.yaw);
    player.setVisible(true);
    hud.showToast('On Foot • Auraiya (UP 79)');
    return;
  }

  if (nearbyVehicle) {
    activeVehicle = nearbyVehicle;
    activeVehicle.state.occupied = true;
    player.setVisible(false);
    camYaw = activeVehicle.state.yaw;
    hud.showToast(`${activeVehicle.name} (${activeVehicle.plate}) — Horn Ready`);
  }
}

function handleMandirDarshan() {
  if (!nearbyMandir) return;
  const now = performance.now();
  if (now - lastDarshanTime < 2200) return;
  lastDarshanTime = now;
  audio.playTempleBell();
  player.state.health = 100;
  player.state.cash += 101;
  player.state.stars = 0;
  hud.showToast(nearbyMandir.greeting, 3000);
}

function findNearestVehicle(px, pz, maxDist = 5.2) {
  let best = null;
  let bestD = maxDist;
  for (const v of vehicles) {
    const d = Math.hypot(v.state.x - px, v.state.z - pz);
    if (d < bestD) { bestD = d; best = v; }
  }
  return best;
}

function findNearestMandir(px, pz) {
  for (const m of world.mandirs || []) {
    if (Math.hypot(m.x - px, m.z - pz) < m.radius) return m;
  }
  return null;
}

function handleVehicleImpact(impactSpeed) {
  const dmg = Math.min(18, Math.round((impactSpeed - 9) * 1.1));
  if (dmg > 0) {
    player.state.health = Math.max(10, player.state.health - dmg);
    hud.flashDamage();
    if (impactSpeed > 18 && player.state.stars < 1) {
      player.state.stars = 1;
      wantedDecayTimer = 10;
      hud.showToast('Reckless Driving • ★', 2000);
    }
  }
}

// 7) Third-person Camera Update
function updateCamera(dt) {
  userOrbitCooldown = Math.max(0, userOrbitCooldown - dt);

  if (activeVehicle) {
    if (userOrbitCooldown <= 0 && Math.abs(activeVehicle.state.speed) > 1.2) {
      let diff = activeVehicle.state.yaw - camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      camYaw += diff * Math.min(1, 3.8 * dt);
    }
    const isToto = activeVehicle.id === 'rickshaw';
    const baseDist = (isToto ? 10.6 : 11.4) + extraZoom;
    const speedZoom = Math.min(2.8, Math.abs(activeVehicle.state.speed) * 0.09);
    const dist = baseDist + speedZoom;
    const drivePitch = Math.max(isToto ? 0.3 : 0.24, camPitch);
    const targetH = isToto ? 2.55 : 2.65;
    camTargetPos.set(activeVehicle.state.x, targetH, activeVehicle.state.z);
    const desiredX = camTargetPos.x + Math.sin(camYaw) * Math.cos(drivePitch) * dist;
    const desiredZ = camTargetPos.z + Math.cos(camYaw) * Math.cos(drivePitch) * dist;
    const desiredY = Math.max(isToto ? 5.6 : 5.0, camTargetPos.y + Math.sin(drivePitch) * dist + (isToto ? 2.65 : 2.15));
    currentCamPos.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, 7.5 * dt));
    const lookAhead = isToto ? 5.8 : 6.2;
    camLookAtPos.lerp(
      new THREE.Vector3(
        activeVehicle.state.x - Math.sin(activeVehicle.state.yaw) * lookAhead,
        isToto ? 2.0 : 1.95,
        activeVehicle.state.z - Math.cos(activeVehicle.state.yaw) * lookAhead
      ),
      Math.min(1, 10 * dt)
    );
  } else {
    const dist = 6.6 + extraZoom;
    const targetH = 1.85 + player.state.y * 0.4;
    camTargetPos.set(player.state.x, targetH, player.state.z);
    const desiredX = camTargetPos.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
    const desiredZ = camTargetPos.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
    const desiredY = Math.max(1.1, camTargetPos.y + Math.sin(camPitch) * dist + 0.75);
    currentCamPos.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, 10 * dt));
    camLookAtPos.lerp(new THREE.Vector3(player.state.x, targetH + 0.2, player.state.z), Math.min(1, 12 * dt));
  }

  currentCamPos.y = Math.max(0.85, currentCamPos.y);
  camera.position.copy(currentCamPos);
  camera.lookAt(camLookAtPos);

  const focusX = activeVehicle ? activeVehicle.state.x : player.state.x;
  const focusZ = activeVehicle ? activeVehicle.state.z : player.state.z;
  sunLight.position.set(focusX + 62, 88, focusZ + 50);
  sunLight.target.position.set(focusX, 0, focusZ);
  sunLight.target.updateMatrixWorld();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.__GTA_AURAIYA__ = {
  getState: () => ({
    onFoot: !activeVehicle,
    vehicle: activeVehicle ? activeVehicle.id : null,
    playerPos: { x: +player.state.x.toFixed(2), z: +player.state.z.toFixed(2) },
    trafficCount: traffic.vehicles.length,
    drawCalls: renderer.info.render.calls,
    district: world.getDistrict(
      activeVehicle ? activeVehicle.state.x : player.state.x,
      activeVehicle ? activeVehicle.state.z : player.state.z
    ),
  }),
};

// 8) Main Loop
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  cloudInst.rotation.y += dt * 0.004;
  world.update(dt);

  if (activeVehicle) {
    activeVehicle.update(dt, input, true, world, vehicles, smokeSystem, handleVehicleImpact);
    player.state.x = activeVehicle.state.x;
    player.state.z = activeVehicle.state.z;
    player.state.yaw = activeVehicle.state.yaw;
    nearbyVehicle = null;
  } else {
    player.update(dt, input, camYaw, world, vehicles);
    nearbyVehicle = findNearestVehicle(player.state.x, player.state.z, 5.2);
  }

  for (const v of vehicles) {
    if (v !== activeVehicle) v.update(dt, null, false, world, vehicles, smokeSystem, null);
  }

  // Update live AI Auraiya traffic!
  traffic.update(dt, player, activeVehicle, vehicles, handleVehicleImpact);

  // Check Mandir Darshan proximity
  const fx = activeVehicle ? activeVehicle.state.x : player.state.x;
  const fz = activeVehicle ? activeVehicle.state.z : player.state.z;
  nearbyMandir = findNearestMandir(fx, fz);

  smokeSystem.update(dt);
  audio.updateDrivingAudio(activeVehicle);

  if (wantedDecayTimer > 0) {
    wantedDecayTimer -= dt;
    if (wantedDecayTimer <= 0) player.state.stars = Math.max(0, player.state.stars - 1);
  }

  updateCamera(dt);
  renderer.render(scene, camera);

  hud.update({
    now,
    player,
    activeVehicle,
    nearbyVehicle,
    nearbyMandir,
    vehicles,
    trafficDots: traffic.getMinimapDots(),
    district: world.getDistrict(fx, fz),
  });
}

hud.showToast('Welcome to Auraiya (UP 79) — Live Traffic & Mandirs Ready!', 3200);
requestAnimationFrame(animate);
