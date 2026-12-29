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
import { buildRoadsAndTerrain } from './world/roads.js';
import { buildLandmarks } from './world/landmarks.js';
import { buildMohallas } from './world/mohallas.js';
import { buildVegetation } from './world/vegetation.js';
import { createChunkCuller } from './world/culling.js';
import { createPlayer } from './player.js';
import { createVehicleAudio } from './vehicle.js';
import { createSharedVehicleMaterials } from './vehicles/vehicleFactory.js';
import { preloadAllVehicleGLBs } from './vehicles/modelLoader.js';
import { createVehicleManager } from './vehicles/vehicleManager.js';
import { createCameraController } from './camera/cameraController.js';
import { createNPCManager } from './characters/npcManager.js';
import { loadAuraiyaOSMMap } from './world/osmMapLoader.js';
import { createHUD } from './ui/hud.js';

const isMobileLike =
  'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
let currentQuality = isMobileLike ? 'LOW' : 'MED'; // Fast 45-60 FPS mobile default!

// 1) WebGL2 Renderer with ACESFilmicToneMapping & pixelRatio capped at 1.5
const container = document.getElementById('game-container');
const hudRoot = document.getElementById('hud-root');

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobileLike,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentQuality === 'LOW' ? 1.0 : 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = currentQuality !== 'LOW';
renderer.shadowMap.type = currentQuality === 'HIGH' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

// 2) Scene & Camera (far clip reduced to 150 to cut draw distance for smooth mobile FPS!)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 150);

// 3) Next-Gen PBR Graphics Engine subsystems
const materialLib = createMaterialLibrary(renderer);
const env = createEnvironmentSystem(scene, renderer, isMobileLike);
const collision = new CollisionWorld();
const culler = createChunkCuller(140);
const worldGroup = new THREE.Group();
scene.add(worldGroup);

// 4) Build 1000m x 1000m Synced World (Roads + 3 NH-19 Flyovers -> Landmarks -> 14 Mohallas -> Instanced Grass/Shrubs)
const roadsRes = buildRoadsAndTerrain(worldGroup, collision, materialLib, materialLib.maxAniso);
const lmRes = buildLandmarks(worldGroup, collision, culler, materialLib, materialLib.maxAniso);
buildMohallas(worldGroup, collision, culler, materialLib, materialLib.maxAniso);
const vegetation = buildVegetation(worldGroup, collision, { isMobileLike });

// 5) Player, Shared Vehicle Materials, Audio & Volumetrics
const player = createPlayer(scene, 2.4, 24.5);
const vMats = createSharedVehicleMaterials(materialLib);
const audio = createVehicleAudio();

const volumetrics = createVolumetricsSystem(scene);
volumetrics.addStreetLampCones(roadsRes.lampPositions);
volumetrics.addLandmarkSpotlights(lmRes.spotlightSpecs);

const reflections = createReflectionsSystem(scene, currentQuality);
const particles = createParticleSystem(scene, roadsRes.lampPositions, isMobileLike ? 80 : 128);
const postfx = createPostProcessing(renderer, scene, camera, currentQuality);

materialLib.loadExternalOverrides();
env.loadExternalHDRIs();

// Vehicle Manager (populated after GLB preload so all 5 real 3D models spawn immediately!)
let vehicleManager = null;
let vehicles = [];

// 3D Glowing GPS Waypoint Sky Beacon
const gpsBeaconMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.42,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const gpsBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 90, 14, 1, true), gpsBeaconMat);
gpsBeacon.visible = false;
scene.add(gpsBeacon);

function applyQuality(q) {
  currentQuality = q;
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, q === 'HIGH' ? 1.5 : q === 'MED' ? 1.25 : 1)
  );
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
let lastEnvIsNight = false;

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
  hud.showToast(
    next === 'night'
      ? '🌙 Night (9:30 PM) • Bloom & Headlights ON'
      : '☀️ Noon (12:30 PM) • Auraiya Sunlight',
    2200
  );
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
  onChangeQuality: (q) => {
    applyQuality(q);
    hud.showToast(`Graphics Quality: ${q}`, 1500);
  },
  onEnterExit: () => {
    audio.unlock();
    handleEnterExit();
  },
  onAction: () => {
    audio.unlock();
    handleInteract();
  },
  onHornChange: (down) => {
    audio.unlock();
    keyInput.horn = down;
    if (activeVehicle) {
      if (down) {
        audio.startHorn(activeVehicle.isBus ? 'suv' : activeVehicle.category === 'rickshaw' ? 'rickshaw' : activeVehicle.id);
        hud.showToast(activeVehicle.isBus ? '📯 HONNNK! (Air Horn)' : '📯 Horn!', 900);
      } else {
        audio.stopHorn();
      }
    }
  },
  onTouchInput: (t) => {
    Object.assign(touchInput, t);
    syncInput();
  },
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

// Full Free-Look Camera Controller (-70° sky look up to +55° down, 360° orbit, multi-touch)
const camCtrl = createCameraController(camera, renderer.domElement, {
  isMobileLike,
  onFirstOrbit: () => hud.hideCamHint(),
  onUnlockAudio: () => audio.unlock(),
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
window.addEventListener('blur', () => {
  Object.keys(keyInput).forEach((k) => { keyInput[k] = false; });
  syncInput();
  audio.stopHorn();
});

function handleEnterExit() {
  if (!vehicleManager) return;
  if (activeVehicle) {
    audio.stopHorn();
    const exit = activeVehicle.getExitPosition(collision);
    activeVehicle.state.occupied = false;
    activeVehicle = null;
    player.detachFromVehicle(exit);
    player.setVisible(true);
    hud.showToast('On Foot • Auraiya (UP 79)');
    return;
  }
  if (nearbyVehicle) {
    const res = vehicleManager.hijackOrEnter(nearbyVehicle, player);
    activeVehicle = nearbyVehicle;
    player.attachToVehicle(activeVehicle);
    camCtrl.setYaw(activeVehicle.state.yaw);
    if (res.wantedAdded > 0) {
      wantedDecayTimer = 30;
      hud.showToast(`🚨 HIJACKED ${activeVehicle.name}! +1 Wanted Star`, 2600);
    } else if (res.wasAI) {
      hud.showToast(`Hijacked ${activeVehicle.name} (${activeVehicle.plate})!`, 2200);
    } else {
      hud.showToast(`${activeVehicle.name} (${activeVehicle.plate}) — Drive Safe!`, 2200);
    }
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

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  postfx.resize(w, h);
  reflections.resize();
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

// Pedestrian NPC Manager (all 5 downloaded FBX/GLB NPCs)
const npcManager = createNPCManager(scene, collision, { envMap: env.getActiveEnvMap() });

// Preload all 5 optimized GLB vehicle models, OSM map data, Player.FBX & 5 NPCs asynchronously!
async function initVehicles() {
  hud.showToast('Loading 3D vehicles & real Auraiya map data...', 3500);
  await Promise.allSettled([preloadAllVehicleGLBs(), loadAuraiyaOSMMap()]);
  vehicleManager = createVehicleManager(scene, vMats, materialLib, collision, env.getActiveEnvMap());
  vehicles = vehicleManager.vehicles;
  for (const v of vehicles) {
    volumetrics.attachVehicleHeadlights(v.group, v.category === 'rickshaw' ? 'rickshaw' : v.id);
  }
  hud.showToast('Welcome to GTA Auraiya • UP 79 Open World!', 3400);

  // Stream FBX/GLB characters in background without blocking initial 60 FPS frame!
  player.hydrateFBX(env.getActiveEnvMap());
  npcManager.init();
}
initVehicles();

// Main Loop
let lastTime = performance.now();
let elapsed = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  lmRes.update(dt, elapsed);
  vegetation.update(elapsed);
  npcManager.update(dt);

  if (activeVehicle) {
    activeVehicle.update(dt, input, true, collision, vehicles, particles, {
      onDispenserCrash: handleDispenserCrash,
      onImpact: handleImpact,
    });
    player.state.x = activeVehicle.state.x;
    player.state.y = activeVehicle.state.y;
    player.state.z = activeVehicle.state.z;
    player.state.yaw = activeVehicle.state.yaw;
    nearbyVehicle = null;
  } else {
    player.update(dt, input, camCtrl.getYaw(), collision, vehicles);
    nearbyVehicle = vehicleManager ? vehicleManager.findNearestVehicle(player.state.x, player.state.z, 3.8) : null;
  }

  for (const v of vehicles) {
    if (v !== activeVehicle && !v.isAI) {
      v.update(dt, null, false, collision, vehicles, particles, {});
    }
  }
  if (vehicleManager) {
    vehicleManager.updateAIAndNPCs(dt, player, activeVehicle);
  }

  const fx = activeVehicle ? activeVehicle.state.x : player.state.x;
  const fy = activeVehicle ? activeVehicle.state.y : player.state.y;
  const fz = activeVehicle ? activeVehicle.state.z : player.state.z;

  // Interactive Gameplay Hooks
  actionPrompt = null;
  activeActionType = null;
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

  // Clear GPS beacon on arrival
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

  // Distance culling, 24h Day/Night Cycle, Bloom, Volumetrics, Particles, Reflections
  culler.update(fx, fz, currentQuality);
  const nf = env.update(dt, fx, fz, fy);
  const isNowNight = nf >= 0.5;
  if (isNowNight !== lastEnvIsNight) {
    lastEnvIsNight = isNowNight;
    vehicleManager?.updateEnvMap(env.getActiveEnvMap());
  }

  materialLib.setNightFactor(nf);
  postfx.setNightFactor(nf);
  volumetrics.setNightFactor(nf);
  reflections.setNightFactor(nf);
  particles.setNightFactor(nf);
  particles.update(dt);
  audio.updateDrivingAudio(activeVehicle);

  camCtrl.update(dt, { player, activeVehicle, collision });
  postfx.render();

  hud.update({
    now,
    player,
    activeVehicle,
    nearbyVehicle,
    actionPrompt,
    vehicles,
    trafficDots: vehicleManager ? vehicleManager.getTrafficDots() : [],
    zone: getZoneAt(fx, fz),
    timeMode: env.getMode(),
    timeText: env.getFormattedTime(),
    phaseLabel: env.getPhaseLabel(),
  });
}

requestAnimationFrame(animate);
