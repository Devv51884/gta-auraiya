import * as THREE from 'three';
import { createDrivableVehicle } from './vehiclePhysics.js';
import {
  buildSUVModel,
  buildBusModel,
  buildRickshawModel,
  buildTrafficCarModel,
} from './vehicleFactory.js';
import { instantiateGLBVehicle, applyEnvMapToGLBVehicle } from './modelLoader.js';
import { buildLiteNPC, createSeatedDriverMesh } from '../characters/npcManager.js';
import { CHARACTER_OUTFIT_PALETTES } from '../characters/characterLoader.js';

const AI_DRIVER_OUTFITS = Object.keys(CHARACTER_OUTFIT_PALETTES).filter(
  (k) => k !== 'yellow_saree' && k !== 'pink_kurti'
);

/**
 * Unified Drivable Vehicle & AI Traffic Manager (`src/vehicles/vehicleManager.js`).
 * - Merges ALL parked vehicles (including all 5 real GLB models around major Auraiya landmarks,
 *   UP Roadways Bus, Yellow School Buses, UP-112 Police SUV, Auto-Rickshaw, E-Rickshaw) AND
 *   ALL moving AI traffic vehicles into ONE drivable registry!
 * - Edge/door-based proximity check (within 3.8m) so long Buses & moving traffic trigger
 *   "F • RIDE / ENTER [Vehicle Name]" cleanly.
 * - Hijacking any moving traffic vehicle:
 *   • Immediately sets `vehicle.isAI = false`, smoothly brakes if moving fast
 *   • Transfers driving controls & camera to the player
 *   • Spawns an AI driver NPC exiting & walking away
 *   • Triggers +1 Wanted Star if hijacking a UP-112 Police SUV
 */
export function createVehicleManager(scene, vMats, materialLib, collision, envMap = null) {
  const vehicles = [];
  const exitingNPCs = [];

  function buildProceduralFallback(kind, cfg) {
    if (kind === 'bus') {
      return buildBusModel({
        primaryColor: cfg.primaryColor ?? 0xfacc15,
        accentColor: cfg.accentColor ?? 0x1e3a8a,
        labelText: cfg.labelText ?? 'औरैया - कानपुर - इटावा',
        plate: cfg.plate,
        mats: vMats,
      });
    }
    if (kind === 'rickshaw' || kind === 'auto') {
      return buildRickshawModel({ isAuto: kind === 'auto', plate: cfg.plate, mats: vMats });
    }
    if (kind === 'suv' || kind === 'police') {
      return buildSUVModel({
        color: cfg.color ?? 0xf8fafc,
        isPolice: kind === 'police',
        plate: cfg.plate,
        mats: vMats,
        materialLib,
      });
    }
    const built = buildTrafficCarModel({ color: cfg.color ?? 0xe11d48, mats: vMats });
    const bodyGroup = new THREE.Group();
    bodyGroup.add(...built.group.children.slice());
    built.group.clear();
    built.group.add(bodyGroup);
    return {
      group: built.group,
      bodyGroup,
      wheels: [],
      frontWheelPivots: [],
      sirenLights: null,
      halfWidth: built.halfWidth,
      halfLength: built.halfLength,
      doors: [
        { lx: -(built.halfWidth + 0.65), lz: 0 },
        { lx: built.halfWidth + 0.65, lz: 0 },
      ],
    };
  }

  function spawnVehicle(spec) {
    let model = null;
    if (spec.glbKey) {
      model = instantiateGLBVehicle(spec.glbKey, {
        plate: spec.plate,
        isCommercial: !!spec.isCommercial,
        envMap,
      });
    }
    if (!model) {
      model = buildProceduralFallback(spec.fallbackKind || spec.kind || 'car', spec);
    }

    const v = createDrivableVehicle(scene, {
      id: spec.id,
      name: spec.name,
      plate: spec.plate,
      isBus: !!spec.isBus,
      isPolice: !!spec.isPolice,
      isCommercial: !!spec.isCommercial,
      isBike: !!spec.isBike || !!model.isBike,
      model,
      maxSpeed: spec.maxSpeed ?? 30,
      reverseSpeed: spec.reverseSpeed ?? 10,
      accel: spec.accel ?? 17,
      brakeDecel: spec.brakeDecel ?? 26,
      steerRate: spec.steerRate ?? 2.4,
      startX: spec.startX,
      startZ: spec.startZ,
      startYaw: spec.startYaw ?? 0,
      minimapColor: spec.minimapColor ?? '#ffffff',
    });

    // Sync initial ground height (supports flyover traffic starting at y = 6.2m)
    const initY = collision.getGroundHeight(spec.startX, spec.startZ, spec.startY ?? 0);
    v.state.y = initY;
    v.group.position.y = initY;

    // Unified AI fields
    v.isAI = !!spec.isAI;
    v.loop = spec.loop || null;
    v.wpIdx = spec.wpIdx ?? 1;
    v.baseSpeed = spec.aiSpeed ?? 11;
    v.aiSpeed = v.isAI ? v.baseSpeed : 0;
    v.category = spec.category || (spec.isBus ? 'bus' : spec.isBike || model.isBike ? 'bike' : spec.kind === 'auto' || spec.kind === 'rickshaw' ? 'rickshaw' : 'car');
    v.isGLB = !!spec.glbKey;

    // Attach a visible seated NPC driver inside every moving AI traffic vehicle so none look ghost-driven!
    if (v.isAI) {
      const outfit = AI_DRIVER_OUTFITS[vehicles.length % AI_DRIVER_OUTFITS.length];
      const mode = v.isBike ? 'bike_ride' : v.category === 'rickshaw' ? 'rickshaw_ride' : 'car_drive';
      const driver = createSeatedDriverMesh(outfit, mode);
      const targetParent = v.bodyGroup || v.group;
      if (v.isBike) {
        driver.position.set(0, 0.28, 0.14);
        driver.scale.set(0.94, 0.94, 0.94);
      } else if (v.isBus) {
        driver.position.set(-0.74, 0.72, -(v.halfLength - 1.55));
        driver.scale.set(0.76, 0.72, 0.76);
      } else if (v.category === 'rickshaw') {
        driver.position.set(0, 0.34, -0.3);
        driver.scale.set(0.86, 0.84, 0.86);
      } else {
        const off = v.seatOffset || { x: -0.38, y: 0.04, z: 0.04 };
        driver.position.set(off.x, off.y - 0.12, off.z);
        driver.scale.set(0.74, 0.66, 0.74);
      }
      targetParent.add(driver);
      v.npcDriver = driver;
    }

    vehicles.push(v);
    return v;
  }

  // ── 1) PARKED SHOWCASE FLEET (ALL 5 REAL GLB MODELS + ICONIC UP VEHICLES) ───
  // Near Subhash Chowk (player spawns at 0, 28 facing North toward Subhash Chowk)
  spawnVehicle({
    id: 'range_rover_main', name: 'Range Rover GT', plate: 'UP 79 GT 2028',
    glbKey: 'range_rover', fallbackKind: 'suv', color: 0xf8fafc,
    minimapColor: '#f8fafc', maxSpeed: 38, reverseSpeed: 13, accel: 22, brakeDecel: 30, steerRate: 2.35,
    startX: 6.0, startZ: 24, startYaw: 0.05,
  });
  spawnVehicle({
    id: 'bike_main', name: 'Super Bike', plate: 'UP 79 BK 9001',
    glbKey: 'bike', fallbackKind: 'auto', isBike: true,
    minimapColor: '#fb7185', maxSpeed: 40, reverseSpeed: 7, accel: 26, brakeDecel: 32, steerRate: 3.1,
    startX: -5.2, startZ: 24, startYaw: -0.05,
  });
  spawnVehicle({
    id: 'skoda_main', name: 'Skoda Fabia', plate: 'UP 79 SK 2025',
    glbKey: 'skoda', fallbackKind: 'car', color: 0x38bdf8,
    minimapColor: '#38bdf8', maxSpeed: 33, reverseSpeed: 11, accel: 18, brakeDecel: 27, steerRate: 2.55,
    startX: -12, startZ: 18, startYaw: 0.3,
  });
  spawnVehicle({
    id: 'mercedes_main', name: 'Mercedes A200L', plate: 'UP 79 MB 0200',
    glbKey: 'mercedes', fallbackKind: 'car', color: 0xe2e8f0,
    minimapColor: '#cbd5e1', maxSpeed: 42, reverseSpeed: 13, accel: 24, brakeDecel: 32, steerRate: 2.45,
    startX: 62, startZ: -8, startYaw: Math.PI / 2, // Sanjay Gate / Main Bazaar
  });
  spawnVehicle({
    id: 'porsche_main', name: 'Porsche 911 Turbo', plate: 'UP 79 PR 0911',
    glbKey: 'porsche', fallbackKind: 'car', color: 0xef4444,
    minimapColor: '#ef4444', maxSpeed: 46, reverseSpeed: 13, accel: 28, brakeDecel: 36, steerRate: 2.6,
    startX: 312, startZ: 298, startYaw: -0.4, // Numaish Maidan showcase!
  });
  spawnVehicle({
    id: 'rickshaw_main', name: 'E-Rickshaw', plate: 'UP 79 ER 0786',
    fallbackKind: 'rickshaw', kind: 'rickshaw', isCommercial: true,
    minimapColor: '#38bdf8', maxSpeed: 19, reverseSpeed: 7, accel: 13.5, brakeDecel: 21, steerRate: 3.0,
    startX: -5.8, startZ: 34, startYaw: -0.06,
  });
  spawnVehicle({
    id: 'auto_main', name: 'Auto-Rickshaw', plate: 'UP 79 AT 2140',
    fallbackKind: 'auto', kind: 'auto', isCommercial: true,
    minimapColor: '#a3e635', maxSpeed: 23, reverseSpeed: 8, accel: 15.5, brakeDecel: 22, steerRate: 3.15,
    startX: 5.8, startZ: 34, startYaw: 0.06,
  });
  spawnVehicle({
    id: 'roadways_bus', name: 'UP Roadways Bus', plate: 'UP 79 T 4412',
    fallbackKind: 'bus', isBus: true, isCommercial: true,
    primaryColor: 0xfacc15, accentColor: 0x1e3a8a, labelText: 'औरैया - कानपुर - इटावा',
    minimapColor: '#f59e0b', maxSpeed: 24, reverseSpeed: 8, accel: 9.5, brakeDecel: 18, steerRate: 1.55,
    startX: -162, startZ: 134, startYaw: Math.PI / 2,
  });
  spawnVehicle({
    id: 'school_bus_suditi', name: 'Suditi School Bus', plate: 'UP 79 S 1001',
    fallbackKind: 'bus', isBus: true, isCommercial: true,
    primaryColor: 0xfbbf24, accentColor: 0x111827, labelText: 'SUDITI GLOBAL ACADEMY',
    minimapColor: '#fde047', maxSpeed: 22, reverseSpeed: 7, accel: 9.2, brakeDecel: 17, steerRate: 1.55,
    startX: -140, startZ: -392, startYaw: Math.PI / 2,
  });
  spawnVehicle({
    id: 'school_bus_jaypee', name: 'Jaypee School Bus', plate: 'UP 79 S 2002',
    fallbackKind: 'bus', isBus: true, isCommercial: true,
    primaryColor: 0xfbbf24, accentColor: 0x1e3a8a, labelText: 'JAYPEE INTERNATIONAL',
    minimapColor: '#fde047', maxSpeed: 22, reverseSpeed: 7, accel: 9.2, brakeDecel: 17, steerRate: 1.55,
    startX: -315, startZ: -392, startYaw: Math.PI / 2,
  });
  spawnVehicle({
    id: 'police_suv', name: 'UP-112 Police SUV', plate: 'UP 79 G 0112',
    fallbackKind: 'police', isPolice: true,
    minimapColor: '#3b82f6', maxSpeed: 37, reverseSpeed: 13, accel: 22, brakeDecel: 30, steerRate: 2.5,
    startX: 162, startZ: 136, startYaw: 0,
  });

  // ── 2) MOVING AI TRAFFIC (ALL DRIVABLE & HIJACKABLE!) ───────────────────────
  const loops = {
    chowkRing: Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return { x: Math.cos(a) * 16.5, z: -Math.sin(a) * 16.5 };
    }),
    nh19: [
      { x: -420, z: -234 }, { x: 420, z: -234 },
      { x: 420, z: -246 }, { x: -420, z: -246 },
    ],
    cityLoop: [
      { x: -224, z: -4 }, { x: 254, z: -4 },
      { x: 254, z: 190 }, { x: -224, z: 190 },
    ],
    jalaun: [
      { x: -4.5, z: 170 }, { x: -4.5, z: 32 },
      { x: 4.5, z: 32 }, { x: 4.5, z: 170 },
    ],
  };

  const trafficSpecs = [
    {
      id: 'ai_bus_nh19', name: 'UP Roadways Bus', plate: 'UP 79 T 1102',
      fallbackKind: 'bus', isBus: true, isCommercial: true,
      primaryColor: 0xfacc15, accentColor: 0x1e3a8a, labelText: 'औरैया - कानपुर - इटावा',
      minimapColor: '#f59e0b', maxSpeed: 24, reverseSpeed: 8, accel: 9.5, brakeDecel: 18, steerRate: 1.55,
      loop: loops.nh19, wpIdx: 1, startX: -290, startZ: -234, startY: 0, aiSpeed: 14, isAI: true,
    },
    {
      id: 'ai_bus_city', name: 'UP Roadways Bus', plate: 'UP 79 T 2408',
      fallbackKind: 'bus', isBus: true, isCommercial: true,
      primaryColor: 0xf59e0b, accentColor: 0x991b1b, labelText: 'औरैया - जालौन रोडवेज',
      minimapColor: '#f59e0b', maxSpeed: 23, reverseSpeed: 8, accel: 9.2, brakeDecel: 18, steerRate: 1.55,
      loop: loops.cityLoop, wpIdx: 2, startX: 165, startZ: -4, aiSpeed: 10.5, isAI: true,
    },
    {
      id: 'ai_auto_chowk', name: 'Auto-Rickshaw', plate: 'UP 79 AT 3319',
      fallbackKind: 'auto', kind: 'auto', isCommercial: true,
      minimapColor: '#facc15', maxSpeed: 22, reverseSpeed: 8, accel: 15, brakeDecel: 22, steerRate: 3.1,
      loop: loops.chowkRing, wpIdx: 4, startX: 16.5, startZ: 0, aiSpeed: 7.0, isAI: true,
    },
    {
      id: 'ai_merc_city', name: 'Mercedes A200L', plate: 'UP 79 MB 8842',
      glbKey: 'mercedes', fallbackKind: 'car', color: 0x94a3b8,
      minimapColor: '#60a5fa', maxSpeed: 40, reverseSpeed: 12, accel: 23, brakeDecel: 30, steerRate: 2.5,
      loop: loops.cityLoop, wpIdx: 1, startX: -120, startZ: -4, aiSpeed: 12.5, isAI: true,
    },
    {
      id: 'ai_rr_nh19', name: 'Range Rover GT', plate: 'UP 79 RR 7070',
      glbKey: 'range_rover', fallbackKind: 'suv', color: 0x1e293b,
      minimapColor: '#f8fafc', maxSpeed: 38, reverseSpeed: 12, accel: 21, brakeDecel: 29, steerRate: 2.35,
      loop: loops.nh19, wpIdx: 2, startX: 290, startZ: -246, startY: 0, aiSpeed: 15.5, isAI: true,
    },
    {
      id: 'ai_skoda_jalaun', name: 'Skoda Fabia', plate: 'UP 79 SK 5120',
      glbKey: 'skoda', fallbackKind: 'car', color: 0x10b981,
      minimapColor: '#34d399', maxSpeed: 32, reverseSpeed: 11, accel: 17, brakeDecel: 26, steerRate: 2.55,
      loop: loops.jalaun, wpIdx: 1, startX: -4.5, startZ: 125, aiSpeed: 10.2, isAI: true,
    },
    {
      id: 'ai_porsche_nh19', name: 'Porsche 911 Turbo', plate: 'UP 79 PR 1975',
      glbKey: 'porsche', fallbackKind: 'car', color: 0xf43f5e,
      minimapColor: '#f87171', maxSpeed: 44, reverseSpeed: 12, accel: 27, brakeDecel: 34, steerRate: 2.6,
      loop: loops.nh19, wpIdx: 1, startX: -60, startZ: -234, startY: 6.2, aiSpeed: 16.5, isAI: true,
    },
    {
      id: 'ai_police_patrol', name: 'UP-112 Police SUV', plate: 'UP 79 G 0113',
      fallbackKind: 'police', isPolice: true,
      minimapColor: '#3b82f6', maxSpeed: 37, reverseSpeed: 13, accel: 22, brakeDecel: 30, steerRate: 2.5,
      loop: loops.cityLoop, wpIdx: 3, startX: 254, startZ: 96, aiSpeed: 11.2, isAI: true,
    },
    {
      id: 'ai_bike_chowk', name: 'Super Bike', plate: 'UP 79 BK 4401',
      glbKey: 'bike', fallbackKind: 'auto', isBike: true,
      minimapColor: '#fb7185', maxSpeed: 39, reverseSpeed: 7, accel: 25, brakeDecel: 32, steerRate: 3.1,
      loop: loops.chowkRing, wpIdx: 12, startX: -12, startZ: 11.3, aiSpeed: 8.2, isAI: true,
    },
  ];

  for (const sp of trafficSpecs) spawnVehicle(sp);

  /**
   * Spawn a bright articulated exiting AI driver NPC that walks away when player hijacks a vehicle.
   */
  function spawnExitingDriver(x, y, z, yaw, outfitKey = 'saffron_kurta') {
    const rig = buildLiteNPC(outfitKey, { isFemale: false });
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    scene.add(rig.root);

    exitingNPCs.push({
      group: rig.root,
      legL: rig.leftLegPivot,
      legR: rig.rightLegPivot,
      armL: rig.leftArmPivot,
      armR: rig.rightArmPivot,
      vx: -Math.sin(yaw) * 2.2,
      vz: -Math.cos(yaw) * 2.2,
      life: 9.0,
      phase: 0,
    });
  }

  /**
   * Edge / Door proximity check (within 3.8m) so long Buses & moving traffic trigger cleanly!
   */
  function findNearestVehicle(px, pz, maxDist = 3.8) {
    let best = null;
    let bestD = maxDist;
    for (const v of vehicles) {
      if (v.state.occupied) continue;
      // 1) Distance to door entry point
      let d = v.getDistanceToNearestDoor(px, pz);
      // 2) Also check closest point on oriented bounding box edge (great for long buses)
      const cos = Math.cos(v.state.yaw);
      const sin = Math.sin(v.state.yaw);
      const dx = px - v.state.x;
      const dz = pz - v.state.z;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const cx = Math.max(-v.halfWidth, Math.min(v.halfWidth, lx));
      const cz = Math.max(-v.halfLength, Math.min(v.halfLength, lz));
      const edgeD = Math.hypot(lx - cx, lz - cz);
      d = Math.min(d, edgeD);

      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  /**
   * Hijack / Enter any vehicle (parked OR moving AI traffic).
   */
  function hijackOrEnter(v, player) {
    const wasAI = !!v.isAI;
    if (v.npcDriver) {
      v.npcDriver.visible = false;
    }
    if (wasAI) {
      v.isAI = false;
      v.state.speed *= 0.25; // smooth brake on hijack
      const exit = v.getExitPosition(collision);
      const outfit = AI_DRIVER_OUTFITS[exitingNPCs.length % AI_DRIVER_OUTFITS.length];
      spawnExitingDriver(exit.x, exit.y ?? v.state.y, exit.z, v.state.yaw + Math.PI * 0.5, outfit);
    }
    v.state.occupied = true;
    let wantedAdded = 0;
    if (v.isPolice) {
      player.state.stars = Math.min(5, Math.max(player.state.stars + 1, 1));
      wantedAdded = 1;
    }
    return { wasAI, wantedAdded };
  }

  function updateEnvMap(newEnvMap) {
    if (!newEnvMap) return;
    for (const v of vehicles) {
      if (v.isGLB) applyEnvMapToGLBVehicle(v.group, newEnvMap);
    }
  }

  function updateAIAndNPCs(dt, player, activeVehicle) {
    const px = activeVehicle ? activeVehicle.state.x : player.state.x;
    const py = activeVehicle ? activeVehicle.state.y : player.state.y;
    const pz = activeVehicle ? activeVehicle.state.z : player.state.z;

    for (const v of vehicles) {
      if (!v.isAI || v === activeVehicle || !v.loop || !v.loop.length) continue;

      const wp = v.loop[v.wpIdx];
      const tx = wp.x - v.state.x;
      const tz = wp.z - v.state.z;
      if (Math.hypot(tx, tz) < 6.0) v.wpIdx = (v.wpIdx + 1) % v.loop.length;

      const desiredYaw = Math.atan2(-tx, -tz);
      let diff = desiredYaw - v.state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const steerIn = THREE.MathUtils.clamp(diff * 1.4, -1, 1);

      // Look ahead & brake smoothly behind other vehicles or the player so traffic NEVER stacks!
      let blocked = false;
      const fx = -Math.sin(v.state.yaw);
      const fz = -Math.cos(v.state.yaw);
      const safeDist = v.halfLength + 7.0;

      const checkAhead = (ox, oy, oz, rad = 1.6) => {
        if (Math.abs(oy - v.state.y) > 3.2) return;
        const dx = ox - v.state.x;
        const dz = oz - v.state.z;
        const d = Math.hypot(dx, dz);
        if (d < safeDist + rad && dx * fx + dz * fz > 0.35 * d) blocked = true;
      };

      checkAhead(px, py, pz, activeVehicle ? activeVehicle.halfLength : 0.8);
      for (const other of vehicles) {
        if (other !== v) checkAhead(other.state.x, other.state.y, other.state.z, other.halfLength);
      }

      const targetSpeed = blocked ? 0 : v.baseSpeed;
      v.state.speed += (targetSpeed - v.state.speed) * Math.min(1, (blocked ? 6.5 : 2.6) * dt);
      v.state.yaw += diff * Math.min(1, 3.6 * dt);
      v.state.steer = steerIn * 0.5;
      v.state.x += fx * v.state.speed * dt;
      v.state.z += fz * v.state.speed * dt;

      // Ground / Flyover elevation tracking
      const prevY = v.state.y;
      v.state.y = collision.getGroundHeight(v.state.x, v.state.z, v.state.y);

      // Solid MTV separation vs other vehicles (never clip through buses/police/cars!)
      const rad = Math.min(v.halfWidth, v.halfLength) * 0.94;
      const vRes = collision.resolveAgainstVehicles(v.state.x, v.state.z, rad, vehicles, v, v.state.y);
      if (vRes.hit) {
        v.state.x = vRes.x;
        v.state.z = vRes.z;
        v.state.speed *= 0.2;
      }

      const pitch = Math.max(-0.22, Math.min(0.22, Math.atan2(v.state.y - prevY, Math.max(0.05, Math.abs(v.state.speed) * dt))));
      const goff = v.groundOffset || 0;
      v.group.position.set(v.state.x, v.state.y + goff, v.state.z);
      v.group.rotation.order = 'YXZ';
      v.group.rotation.y = v.state.yaw;
      v.group.rotation.x = v.state.speed > 0.5 ? pitch : 0;
      if (v.shadowDisc) {
        v.shadowDisc.position.y = v.state.y + 0.02 - (v.state.y + goff);
      }

      // Spin wheels only on vehicles with separated wheel pivots
      if (v.wheels?.length) {
        for (const w of v.wheels) w.rotation.x -= (v.state.speed * dt) / 0.38;
      }
      if (v.frontWheelPivots?.length) {
        for (const fp of v.frontWheelPivots) fp.rotation.y = v.state.steer * 0.35;
      }
      if (v.sirenLights) {
        const flash = Math.floor(performance.now() * 0.008) % 2 === 0;
        v.sirenLights.redMat.emissiveIntensity = flash ? 2.8 : 0.2;
        v.sirenLights.blueMat.emissiveIntensity = flash ? 0.2 : 2.8;
      }
    }

    // Animate exiting AI driver NPCs
    for (let i = exitingNPCs.length - 1; i >= 0; i--) {
      const n = exitingNPCs[i];
      n.life -= dt;
      n.phase += dt * 7;
      n.group.position.x += n.vx * dt;
      n.group.position.z += n.vz * dt;
      n.legL.rotation.x = Math.sin(n.phase) * 0.5;
      n.legR.rotation.x = -Math.sin(n.phase) * 0.5;
      if (n.armL) n.armL.rotation.x = -Math.sin(n.phase) * 0.4;
      if (n.armR) n.armR.rotation.x = Math.sin(n.phase) * 0.4;
      if (n.life <= 0) {
        scene.remove(n.group);
        exitingNPCs.splice(i, 1);
      }
    }
  }

  return {
    vehicles,
    findNearestVehicle,
    hijackOrEnter,
    updateEnvMap,
    updateAIAndNPCs,
    getTrafficDots: () =>
      vehicles
        .filter((v) => v.isAI && !v.state.occupied)
        .map((v) => ({ x: v.state.x, z: v.state.z, color: v.minimapColor, kind: v.category })),
  };
}
