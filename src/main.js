import './style.css';
import * as THREE from 'three';
import { getZoneAt, GAMEPLAY_MARKERS } from './data/auraiyaLocations.js';
import { CollisionWorld } from './physics/collision.js';
import { createMaterialLibrary } from './graphics/materials.js';
import { createEnvironmentSystem } from './graphics/environment.js';
import { createPostProcessing } from './graphics/postprocessing.js';
import { createVolumetricsSystem } from './graphics/volumetrics.js';
import { createReflectionsSystem } from './graphics/reflections.js';
import { createParticleSystem } from './graphics/particles.js';
import { createAssetPipeline } from './graphics/assets.js';
import { buildRoadsAndTerrain } from './world/roads.js';
import { buildLandmarks } from './world/landmarks.js';
import { buildMohallas } from './world/mohallas.js';
import { createChunkCuller } from './world/culling.js';
import { createPlayer } from './player.js';
import { createVehicleAudio } from './vehicle.js';
import {
  createSharedVehicleMaterials,
  buildSUVModel,
  buildBusModel,
  buildRickshawModel,
} from './vehicles/vehicleFactory.js';
import { createDrivableVehicle } from './vehicles/vehiclePhysics.js';
import { createBusAndTrafficController } from './vehicles/busController.js';
import { createHUD } from './ui/hud.js';

const isMobileLike =
  'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
let currentQuality = 'HIGH';

// 1) WebGL2 Renderer with ACESFilmicToneMapping
const container = document.getElementById('game-container');
const hudRoot = document.getElementById('hud-root');

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobileLike,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentQuality === 'HIGH' ? 1.5 : currentQuality === 'MED' ? 1.25 : 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = currentQuality !== 'LOW';
renderer.shadowMap.type = currentQuality === 'HIGH' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

// 2) Scene & Camera (expanded far clip for 1000m x 1000m Auraiya map!)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 1180);
let camYaw = 0;
let camPitch = 0.26;
const camTargetPos = new THREE.Vector3(0, 1.8, 32.5);
const camLookAtPos = new THREE.Vector3(0, 2.0, 20);
const currentCamPos = new THREE.Vector3(0, 5.0, 41);
let userOrbitCooldown = 0;

// 3) Next-Gen PBR Graphics Engine subsystems
const materialLib = createMaterialLibrary(renderer);
const env = createEnvironmentSystem(scene, renderer, isMobileLike);
const collision = new CollisionWorld();
const culler = createChunkCuller(280);
const worldGroup = new THREE.Group();
scene.add(worldGroup);

// 4) Build 1000m x 1000m Synced World (Roads + 3 NH-19 Flyovers -> Landmarks -> 8-Archetype Mohallas)
const roadsRes = buildRoadsAndTerrain(worldGroup, collision, materialLib, materialLib.maxAniso);
const lmRes = buildLandmarks(worldGroup, collision, culler, materialLib, materialLib.maxAniso);
buildMohallas(worldGroup, collision, culler, materialLib, materialLib.maxAniso);

// 5) Player & Sculpted PBR Vehicle Fleet (7 drivable vehicles incl. Auto-Rickshaw!)
const player = createPlayer(scene, 0, 28);
const vMats = createSharedVehicleMaterials(materialLib);
const audio = createVehicleAudio();

const vehicles = [
  createDrivableVehicle(scene, {
    id: 'suv', name: 'White SUV', plate: 'UP 79 AQ 4201', minimapColor: '#ffffff',
    model: buildSUVModel({ color: 0xf8fafc, plate: 'UP 79 AQ 4201', mats: vMats, materialLib }),
    maxSpeed: 34, reverseSpeed: 12, accel: 19, brakeDecel: 28, steerRate: 2.35,
    startX: 5.5, startZ: 24, startYaw: 0.04,
  }),
  createDrivableVehicle(scene, {
    id: 'rickshaw', name: 'E-Rickshaw', plate: 'UP 79 ER 0786', isCommercial: true, minimapColor: '#38bdf8',
    model: buildRickshawModel({ isAuto: false, plate: 'UP 79 ER 0786', mats: vMats }),
    maxSpeed: 19, reverseSpeed: 7, accel: 13.5, brakeDecel: 21, steerRate: 3.0,
    startX: -5.5, startZ: 24, startYaw: -0.06,
  }),
  createDrivableVehicle(scene, {
    id: 'auto', name: 'Auto-Rickshaw', plate: 'UP 79 AT 2140', isCommercial: true, minimapColor: '#a3e635',
    model: buildRickshawModel({ isAuto: true, plate: 'UP 79 AT 2140', mats: vMats }),
    maxSpeed: 23, reverseSpeed: 8, accel: 15.5, brakeDecel: 22, steerRate: 3.15,
    startX: 5.5, startZ: 33, startYaw: 0.06,
  }),
  createDrivableVehicle(scene, {
    id: 'roadways_bus', name: 'UP Roadways Bus', plate: 'UP 79 T 4412', isBus: true, isCommercial: true, minimapColor: '#f59e0b',
    model: buildBusModel({ primaryColor: 0xfacc15, accentColor: 0x1e3a8a, labelText: 'औरैया - कानपुर - इटावा', plate: 'UP 79 T 4412', mats: vMats }),
    maxSpeed: 24, reverseSpeed: 8, accel: 9.5, brakeDecel: 18, steerRate: 1.55,
    startX: -162, startZ: 134, startYaw: Math.PI / 2,
  }),
  createDrivableVehicle(scene, {
    id: 'school_bus_suditi', name: 'Suditi School Bus', plate: 'UP 79 S 1001', isBus: true, isCommercial: true, minimapColor: '#fde047',
    model: buildBusModel({ primaryColor: 0xfbbf24, accentColor: 0x111827, labelText: 'SUDITI GLOBAL ACADEMY', plate: 'UP 79 S 1001', mats: vMats }),
    maxSpeed: 22, reverseSpeed: 7, accel: 9.2, brakeDecel: 17, steerRate: 1.55,
    startX: -140, startZ: -392, startYaw: Math.PI / 2,
  }),
  createDrivableVehicle(scene, {
    id: 'school_bus_jaypee', name: 'Jaypee School Bus', plate: 'UP 79 S 2002', isBus: true, isCommercial: true, minimapColor: '#fde047',
    model: buildBusModel({ primaryColor: 0xfbbf24, accentColor: 0x1e3a8a, labelText: 'JAYPEE INTERNATIONAL', plate: 'UP 79 S 2002', mats: vMats }),
    maxSpeed: 22, reverseSpeed: 7, accel: 9.2, brakeDecel: 17, steerRate: 1.55,
    startX: -315, startZ: -392, startYaw: Math.PI / 2,
  }),
  createDrivableVehicle(scene, {
    id: 'police_suv', name: 'UP-112 Police SUV', plate: 'UP 79 G 0112', isPolice: true, minimapColor: '#3b82f6',
    model: buildSUVModel({ color: 0xf8fafc, isPolice: true, plate: 'UP 79 G 0112', mats: vMats, materialLib }),
    maxSpeed: 37, reverseSpeed: 13, accel: 22, brakeDecel: 30, steerRate: 2.5,
    startX: 162, startZ: 136, startYaw: 0,
  }),
];

const traffic = createBusAndTrafficController(scene, vMats, collision);

// 6) Volumetrics, Reflections, GPU Particles, Post-Processing, GLB Pipeline
const volumetrics = createVolumetricsSystem(scene);
volumetrics.addStreetLampCones(roadsRes.lampPositions);
volumetrics.addLandmarkSpotlights(lmRes.spotlightSpecs);
for (const v of vehicles) volumetrics.attachVehicleHeadlights(v.group, v.isBus ? 'suv' : v.id);

const reflections = createReflectionsSystem(scene, currentQuality);
const particles = createParticleSystem(scene, roadsRes.lampPositions, isMobileLike ? 80 : 128);
const postfx = createPostProcessing(renderer, scene, camera, currentQuality);
const assets = createAssetPipeline(scene);

materialLib.loadExternalOverrides();
env.loadExternalHDRIs();
assets.hydrateOptionalModels({ player, vehicles, envMap: env.getActiveEnvMap() });

// 3D Glowing GPS Waypoint Sky Beacon
const gpsBeaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
const gpsBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 90, 14, 1, true), gpsBeaconMat);
gpsBeacon.visible = false;
scene.add(gpsBeacon);

function applyQuality(q) {
  currentQuality = q;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'HIGH' ? 1.5 : q === 'MED' ? 1.25 : 1));
  renderer.shadowMap.enabled = q !== 'LOW';
  renderer.shadowMap.type = q === 'HIGH' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  env.applyQuality(q);
  postfx.setQuality(q);
  volumetrics.setQuality(q);
  reflections.setQuality(q);
  particles.setQuality(q);
}
applyQuality(currentQuality);

// Gameplay State
let activeVehicle = null;
let nearbyVehicle = null;
let actionPrompt = null;
let activeActionType = null;
let wantedDecayTimer = 0;
let lastPoliceAlert = 0;
let lastRepairToast = 0;
let lastDarshanTime = 0;

// Unified keyboard + mobile touch input
const keyInput = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false, horn: false };
const touchInput = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false };
const input = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false, horn: false };
const syncInput = () => {
  Object.keys(touchInput).forEach((k) => { input[k] = keyInput[k] || touchInput[k]; });
};

function toggleDayNight() {
  const next = env.getMode() === 'day' ? 'night' : 'day';
  env.setMode(next);
  hud.setTimeMode(next);
  hud.showToast(next === 'night' ? '🌙 Night (9:30 PM) • Bloom & Headlights ON' : '☀️ Noon (12:30 PM) • Auraiya Sunlight', 2200);
  return next;
}

const hud = createHUD(hudRoot, {
  initialQuality: currentQuality,
  initialTimeMode: env.getMode(),
  initialClockText: env.getFormattedTime(),
  onToggleMute: () => audio.toggleMute(),
  onToggleDayNight: toggleDayNight,
  onTogglePauseClock: () => {
    const p = env.togglePause();
    hud.showToast(p ? '⏸ Time Cycle Paused' : '▶ Time Cycle Resumed', 1500);
    return p;
  },
  onToggleFastForward: () => {
    const ff = env.toggleFastForward();
    hud.showToast(ff ? '⏩ Time Fast-Forward (24×)' : '▶ Normal Time Speed (6m/day)', 1600);
    return ff;
  },
  onChangeQuality: (q) => { applyQuality(q); hud.showToast(`Graphics Quality: ${q}`, 1500); },
  onEnterExit: () => { audio.unlock(); handleEnterExit(); },
  onAction: () => { audio.unlock(); handleInteract(); },
  onHornChange: (down) => {
    audio.unlock();
    keyInput.horn = down;
    if (activeVehicle) {
      if (down) {
        audio.startHorn(activeVehicle.isBus ? 'suv' : activeVehicle.id === 'auto' ? 'rickshaw' : activeVehicle.id);
        hud.showToast(activeVehicle.isBus ? '📯 HONNNK! (Air Horn)' : '📯 Horn!', 900);
      } else audio.stopHorn();
    }
  },
  onTouchInput: (t) => { Object.assign(touchInput, t); syncInput(); },
  onSetWaypoint: (wp) => {
    if (wp) {
      gpsBeacon.position.set(wp.x, 45, wp.z);
      gpsBeacon.visible = true;
      hud.showToast(`📍 GPS Set: ${wp.en}`, 2200);
    } else {
      gpsBeacon.visible = false;
    }
  },
});

function setKey(code, isDown) {
  if (code === 'KeyW' || code === 'ArrowUp') keyInput.forward = isDown;
  else if (code === 'KeyS' || code === 'ArrowDown') keyInput.backward = isDown;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyInput.left = isDown;
  else if (code === 'KeyD' || code === 'ArrowRight') keyInput.right = isDown;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keyInput.sprint = isDown;
  else if (code === 'Space') { keyInput.jump = isDown; keyInput.handbrake = isDown; }
  else if (code === 'KeyH') {
    keyInput.horn = isDown;
    if (activeVehicle && isDown) audio.startHorn(activeVehicle.isBus ? 'suv' : activeVehicle.id);
    else audio.stopHorn();
  }
  syncInput();
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  audio.unlock();
  if (e.repeat) return;
  if (e.code === 'KeyM' || e.code === 'Tab') { hud.toggleFullMap(); return; }
  if (e.code === 'Escape' && hud.isFullMapOpen()) { hud.toggleFullMap(); return; }
  if (e.code === 'KeyF') { handleEnterExit(); return; }
  if (e.code === 'KeyE') { handleInteract(); return; }
  if (e.code === 'KeyT') { toggleDayNight(); return; }
  setKey(e.code, true);
});
window.addEventListener('keyup', (e) => setKey(e.code, false));
window.addEventListener('blur', () => { Object.keys(keyInput).forEach((k) => { keyInput[k] = false; }); syncInput(); audio.stopHorn(); });

// Camera orbit (desktop pointer lock + mobile touch drag)
const canvasEl = renderer.domElement;
let dragPtr = null, lastX = 0, lastY = 0, movedPtr = false;
canvasEl.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  dragPtr = e.pointerId; lastX = e.clientX; lastY = e.clientY; movedPtr = false;
  hud.hideCamHint();
});
window.addEventListener('pointerup', (e) => { if (e.pointerId === dragPtr) dragPtr = null; });
canvasEl.addEventListener('click', () => {
  if (!isMobileLike && !hud.isTouchEnabled() && !document.pointerLockElement && canvasEl.requestPointerLock && !movedPtr) {
    try { const p = canvasEl.requestPointerLock(); if (p?.catch) p.catch(() => {}); } catch {}
  }
  movedPtr = false;
});
window.addEventListener('pointermove', (e) => {
  const locked = document.pointerLockElement === canvasEl;
  if (!locked && e.pointerId !== dragPtr) return;
  const dx = locked ? e.movementX : e.clientX - lastX;
  const dy = locked ? e.movementY : e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  if (Math.abs(dx) + Math.abs(dy) > 2) { movedPtr = true; userOrbitCooldown = 1.6; }
  const s = locked ? 0.0028 : e.pointerType === 'touch' ? 0.0068 : 0.0052;
  camYaw -= dx * s;
  camPitch = Math.max(0.08, Math.min(0.92, camPitch + dy * s));
});
let extraZoom = 0;
canvasEl.addEventListener('wheel', (e) => { extraZoom = Math.max(-2, Math.min(8, extraZoom + e.deltaY * 0.004)); }, { passive: true });

// Door-based Vehicle Enter / Exit (2.8m from front-left/right door!)
function findNearestVehicleByDoor(px, pz) {
  let best = null, bestD = 3.2;
  for (const v of vehicles) {
    const d = v.getDistanceToNearestDoor(px, pz);
    if (d < bestD) { bestD = d; best = v; }
  }
  return best;
}

function handleEnterExit() {
  if (activeVehicle) {
    audio.stopHorn();
    const exit = activeVehicle.getExitPosition(collision);
    activeVehicle.state.occupied = false;
    activeVehicle = null;
    player.setPosition(exit.x, exit.z, exit.yaw);
    player.setVisible(true);
    hud.showToast('On Foot • Auraiya (UP 79)');
    return;
  }
  if (nearbyVehicle) {
    activeVehicle = nearbyVehicle;
    activeVehicle.state.occupied = true;
    player.setVisible(false);
    camYaw = activeVehicle.state.yaw;
    hud.showToast(`${activeVehicle.name} (${activeVehicle.plate}) — Drive Safe!`, 2200);
  }
}

function handleInteract() {
  if (activeActionType === 'darshan') {
    const now = performance.now();
    if (now - lastDarshanTime < 2200) return;
    lastDarshanTime = now;
    audio.playTempleBell();
    player.state.health = 100;
    player.state.cash += 101;
    player.state.stars = 0;
    hud.showToast(GAMEPLAY_MARKERS.devkaliDarshan.greeting, 3200);
  } else if (activeActionType === 'bail') {
    if (player.state.stars === 0) { hud.showToast('No Wanted Stars — Clear Record!', 1800); return; }
    if (player.state.cash >= 500) {
      player.state.cash -= 500;
      player.state.stars = 0;
      hud.showToast('⚖️ Bail Paid (-₹500) • Wanted Stars Cleared!', 2600);
    } else {
      hud.showToast('Not enough cash for ₹500 bail!', 2000);
    }
  }
}

function handleDispenserCrash(meta) {
  const disp = lmRes.dispenserMeshes[meta.idx];
  if (!disp || disp.exploded) return;
  disp.exploded = true;
  disp.mesh.visible = false;
  particles.spawnExplosion(meta.x, 1.5, meta.z);
  player.state.stars = Math.min(5, Math.max(player.state.stars, 2));
  wantedDecayTimer = 25;
  hud.flashDamage();
  player.state.health = Math.max(15, player.state.health - 22);
  hud.showToast('💥 IndianOil Pump Explosion! +2 Wanted Stars', 3200);
}

function handleImpact(spd) {
  const dmg = Math.min(18, Math.round((spd - 9) * 1.1));
  if (dmg > 0) {
    player.state.health = Math.max(10, player.state.health - dmg);
    hud.flashDamage();
  }
}

function updateCamera(dt) {
  userOrbitCooldown = Math.max(0, userOrbitCooldown - dt);
  if (activeVehicle) {
    if (userOrbitCooldown <= 0 && Math.abs(activeVehicle.state.speed) > 1.2) {
      let diff = activeVehicle.state.yaw - camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      camYaw += diff * Math.min(1, 3.6 * dt);
    }
    const isBus = activeVehicle.isBus;
    const isToto = activeVehicle.id === 'rickshaw' || activeVehicle.id === 'auto';
    const baseDist = (isBus ? 16.8 : isToto ? 10.8 : 11.6) + extraZoom;
    const speedZoom = Math.min(3.5, Math.abs(activeVehicle.state.speed) * 0.08);
    const dist = baseDist + speedZoom;
    const drivePitch = Math.max(isBus ? 0.34 : isToto ? 0.32 : 0.25, camPitch);
    const targetH = isBus ? 3.4 : isToto ? 2.55 : 2.6;
    camTargetPos.set(activeVehicle.state.x, activeVehicle.state.y + targetH, activeVehicle.state.z);
    const dx = camTargetPos.x + Math.sin(camYaw) * Math.cos(drivePitch) * dist;
    const dz = camTargetPos.z + Math.cos(camYaw) * Math.cos(drivePitch) * dist;
    const dy = Math.max(activeVehicle.state.y + (isBus ? 7.2 : isToto ? 5.6 : 5.0), camTargetPos.y + Math.sin(drivePitch) * dist + (isBus ? 2.6 : 2.2));
    currentCamPos.lerp(new THREE.Vector3(dx, dy, dz), Math.min(1, 7.5 * dt));
    const lookAhead = isBus ? 9.5 : 6.2;
    camLookAtPos.lerp(new THREE.Vector3(activeVehicle.state.x - Math.sin(activeVehicle.state.yaw) * lookAhead, activeVehicle.state.y + (isBus ? 2.6 : 2.0), activeVehicle.state.z - Math.cos(activeVehicle.state.yaw) * lookAhead), Math.min(1, 10 * dt));
  } else {
    const dist = 6.8 + extraZoom;
    const targetH = player.state.y + 1.85;
    camTargetPos.set(player.state.x, targetH, player.state.z);
    const dx = camTargetPos.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
    const dz = camTargetPos.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
    const dy = Math.max(player.state.y + 1.1, camTargetPos.y + Math.sin(camPitch) * dist + 0.75);
    currentCamPos.lerp(new THREE.Vector3(dx, dy, dz), Math.min(1, 10 * dt));
    camLookAtPos.lerp(new THREE.Vector3(player.state.x, targetH + 0.2, player.state.z), Math.min(1, 12 * dt));
  }
  camera.position.copy(currentCamPos);
  camera.lookAt(camLookAtPos);
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); postfx.resize(w, h); reflections.resize();
});

window.__GTA_AURAIYA__ = {
  getState: () => ({
    onFoot: !activeVehicle,
    vehicle: activeVehicle ? activeVehicle.id : null,
    playerPos: { x: +player.state.x.toFixed(1), y: +player.state.y.toFixed(2), z: +player.state.z.toFixed(1) },
    zone: getZoneAt(activeVehicle ? activeVehicle.state.x : player.state.x, activeVehicle ? activeVehicle.state.z : player.state.z),
    quality: currentQuality,
    timeOfDay: env.getMode(),
    timeText: env.getFormattedTime(),
    phase: env.getPhaseLabel(),
    flyoverCount: 3,
    vehicleCount: vehicles.length,
    drawCalls: renderer.info.render.calls,
  }),
};

// Main Loop
let lastTime = performance.now();
let elapsed = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  lmRes.update(dt, elapsed);

  if (activeVehicle) {
    activeVehicle.update(dt, input, true, collision, vehicles, particles, { onDispenserCrash: handleDispenserCrash, onImpact: handleImpact });
    player.state.x = activeVehicle.state.x;
    player.state.y = activeVehicle.state.y;
    player.state.z = activeVehicle.state.z;
    player.state.yaw = activeVehicle.state.yaw;
    nearbyVehicle = null;
  } else {
    player.update(dt, input, camYaw, collision, vehicles);
    nearbyVehicle = findNearestVehicleByDoor(player.state.x, player.state.z);
  }
  for (const v of vehicles) {
    if (v !== activeVehicle) v.update(dt, null, false, collision, vehicles, particles, {});
  }
  traffic.update(dt, player, activeVehicle, vehicles, handleImpact);

  const fx = activeVehicle ? activeVehicle.state.x : player.state.x;
  const fy = activeVehicle ? activeVehicle.state.y : player.state.y;
  const fz = activeVehicle ? activeVehicle.state.z : player.state.z;

  // Interactive Gameplay Hooks:
  actionPrompt = null; activeActionType = null;
  const dk = GAMEPLAY_MARKERS.devkaliDarshan;
  if (Math.hypot(fx - dk.x, fz - dk.z) < dk.radius) {
    actionPrompt = 'Devkali Mandir Darshan (+₹101, Full HP)';
    activeActionType = 'darshan';
  }
  const bm = GAMEPLAY_MARKERS.bailMarker;
  if (Math.hypot(fx - bm.x, fz - bm.z) < bm.radius) {
    actionPrompt = 'Pay ₹500 Bail — Clear Wanted Stars';
    activeActionType = 'bail';
  }
  const rb = GAMEPLAY_MARKERS.repairBay;
  if (Math.hypot(fx - rb.x, fz - rb.z) < rb.radius && (player.state.health < 100 || (activeVehicle && activeVehicle.state.health < 100))) {
    player.state.health = 100;
    if (activeVehicle) activeVehicle.state.health = 100;
    if (now - lastRepairToast > 4000) {
      lastRepairToast = now;
      hud.showToast('🔧 IndianOil Service Bay — Vehicle Repaired & Full Health!', 2400);
    }
  }
  const pz = GAMEPLAY_MARKERS.policeZone;
  if (fx >= pz.minX && fx <= pz.maxX && fz >= pz.minZ && fz <= pz.maxZ) {
    if (player.state.stars < 3) {
      player.state.stars = 3;
      wantedDecayTimer = 30;
      if (now - lastPoliceAlert > 5000) {
        lastPoliceAlert = now;
        hud.showToast('🚨 RESTRICTED POLICE LINE — 3 WANTED STARS!', 3000);
      }
    }
  }

  // Clear GPS beacon when player arrives!
  const wp = hud.getWaypoint();
  if (wp && Math.hypot(fx - wp.x, fz - wp.z) < 16) {
    hud.clearWaypoint();
    gpsBeacon.visible = false;
    hud.showToast(`📍 Arrived at ${wp.en}!`, 2400);
  }

  if (wantedDecayTimer > 0) {
    wantedDecayTimer -= dt;
    if (wantedDecayTimer <= 0 && player.state.stars > 0) {
      player.state.stars = Math.max(0, player.state.stars - 1);
      wantedDecayTimer = 20;
    }
  }

  // Distance culling (~280m chunks), Auto 24h Day/Night Cycle, Bloom, Volumetrics, Particles, Reflections
  culler.update(fx, fz, currentQuality);
  const nf = env.update(dt, fx, fz, fy);
  materialLib.setNightFactor(nf);
  postfx.setNightFactor(nf);
  volumetrics.setNightFactor(nf);
  reflections.setNightFactor(nf);
  particles.setNightFactor(nf);
  particles.update(dt);
  assets.update(dt);
  audio.updateDrivingAudio(activeVehicle);

  updateCamera(dt);
  postfx.render();

  hud.update({
    now, player, activeVehicle, nearbyVehicle, actionPrompt, vehicles,
    trafficDots: traffic.getMinimapDots(),
    zone: getZoneAt(fx, fz),
    timeMode: env.getMode(),
    timeText: env.getFormattedTime(),
    phaseLabel: env.getPhaseLabel(),
  });
}

hud.showToast('Welcome to GTA Auraiya • HIGH Graphics & 3 NH-19 Flyovers!', 3600);
requestAnimationFrame(animate);
