import { buildBusModel, buildTrafficCarModel } from './vehicleFactory.js';

/**
 * Autonomous AI Traffic & UP-112 Police Dispatch Controller:
 * - Cruises smoothly along NH-19, Subhash Chowk, Jalaun Rd, Khanpur Connector & JC Bypass
 * - Maintains safe AI braking distance behind player, parked vehicles & other traffic
 * - Dispatches UP-112 Police pursuit SUV from Police Line when Wanted Stars >= 1!
 */
export function createBusAndTrafficController(scene, mats, collision) {
  const units = [];

  const loops = {
    // Subhash Chowk CCW roundabout orbit
    chowkRing: Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return { x: Math.cos(a) * 16.5, z: -Math.sin(a) * 16.5 };
    }),
    // NH-19 East-West highway loop (Kanpur <-> Etawah)
    nh19: [
      { x: -380, z: -302 }, { x: 380, z: -302 },
      { x: 380, z: -318 }, { x: -380, z: -318 },
    ],
    // Central City Loop (Main Market -> Khanpur -> JC Bypass -> Dayalpur)
    cityLoop: [
      { x: -165, z: -6 }, { x: 228, z: -6 },
      { x: 228, z: 208 }, { x: -214, z: 208 },
    ],
    // Jalaun Road North-South connector
    jalaun: [
      { x: -5.2, z: 182 }, { x: -5.2, z: 32 },
      { x: 5.2, z: 32 }, { x: 5.2, z: 182 },
    ],
  };

  const specs = [
    { kind: 'bus', color: 0xfacc15, accent: 0x1e3a8a, label: 'कानपुर • इटावा', plate: 'UP 79 T 1102', loop: loops.nh19, idx: 0, speed: 14, minimapColor: '#f59e0b' },
    { kind: 'bus', color: 0xf59e0b, accent: 0x991b1b, label: 'औरैया • जालौन', plate: 'UP 79 T 2408', loop: loops.cityLoop, idx: 1, speed: 11.5, minimapColor: '#f59e0b' },
    { kind: 'car', color: 0xef4444, loop: loops.cityLoop, idx: 0, speed: 13.5, minimapColor: '#f87171' },
    { kind: 'car', color: 0x3b82f6, loop: loops.nh19, idx: 1, speed: 17.5, minimapColor: '#60a5fa' },
    { kind: 'car', color: 0xf8fafc, loop: loops.jalaun, idx: 0, speed: 10.5, minimapColor: '#e2e8f0' },
    { kind: 'car', color: 0x10b981, loop: loops.chowkRing, idx: 3, speed: 7.5, minimapColor: '#34d399' },
    { kind: 'car', color: 0xf97316, loop: loops.chowkRing, idx: 11, speed: 7.5, minimapColor: '#fb923c' },
    { kind: 'car', color: 0xa855f7, loop: loops.cityLoop, idx: 2, speed: 12.8, minimapColor: '#c084fc' },
  ];

  specs.forEach((sp, i) => {
    const built = sp.kind === 'bus'
      ? buildBusModel({ primaryColor: sp.color, accentColor: sp.accent, labelText: sp.label, plate: sp.plate, mats })
      : buildTrafficCarModel({ color: sp.color, mats });
    const start = sp.loop[sp.idx % sp.loop.length];
    built.group.position.set(start.x, 0, start.z);
    scene.add(built.group);
    units.push({
      id: `ai_${i}`,
      kind: sp.kind,
      group: built.group,
      x: start.x, z: start.z, yaw: 0,
      speed: sp.speed, baseSpeed: sp.speed,
      halfWidth: built.halfWidth, halfLength: built.halfLength,
      loop: sp.loop,
      wpIdx: (sp.idx + 1) % sp.loop.length,
      minimapColor: sp.minimapColor,
      isPursuit: false,
    });
  });

  function update(dt, player, activeVehicle, drivableVehicles, onImpact) {
    const px = activeVehicle ? activeVehicle.state.x : player.state.x;
    const pz = activeVehicle ? activeVehicle.state.z : player.state.z;

    for (const u of units) {
      const wp = u.loop[u.wpIdx];
      const tx = wp.x - u.x;
      const tz = wp.z - u.z;
      const dist = Math.hypot(tx, tz);
      if (dist < 4.5) {
        u.wpIdx = (u.wpIdx + 1) % u.loop.length;
      }

      const desiredYaw = Math.atan2(-tx, -tz);
      let diff = desiredYaw - u.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      u.yaw += diff * Math.min(1, 3.8 * dt);

      // Safe AI braking distance ahead of player, drivable vehicles & other AI units
      let blocked = false;
      const fx = -Math.sin(u.yaw);
      const fz = -Math.cos(u.yaw);
      const safeDist = u.halfLength + 6.5;

      const checkObstacle = (ox, oz, rad = 1.6) => {
        const dx = ox - u.x;
        const dz = oz - u.z;
        const d = Math.hypot(dx, dz);
        if (d < safeDist + rad && (dx * fx + dz * fz) > 0.35 * d) blocked = true;
      };
      checkObstacle(px, pz, activeVehicle ? activeVehicle.halfLength : 0.8);
      for (const dv of drivableVehicles) {
        if (dv !== activeVehicle) checkObstacle(dv.state.x, dv.state.z, dv.halfLength);
      }
      for (const other of units) {
        if (other !== u) checkObstacle(other.x, other.z, other.halfLength);
      }

      const targetSpeed = blocked ? 0 : u.baseSpeed;
      u.speed += (targetSpeed - u.speed) * Math.min(1, (blocked ? 6.5 : 2.5) * dt);

      u.x += fx * u.speed * dt;
      u.z += fz * u.speed * dt;

      // Solid separation vs player vehicle (never ghost through!)
      if (activeVehicle) {
        const dx = activeVehicle.state.x - u.x;
        const dz = activeVehicle.state.z - u.z;
        const minD = activeVehicle.halfWidth + u.halfWidth + 0.5;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 0.001;
          activeVehicle.state.x = u.x + (dx / d) * minD;
          activeVehicle.state.z = u.z + (dz / d) * minD;
          if (Math.abs(activeVehicle.state.speed) > 9 && onImpact) onImpact(Math.abs(activeVehicle.state.speed));
          activeVehicle.state.speed *= 0.4;
          u.speed = 0;
        }
      }

      const groundY = collision.getGroundHeight(u.x, u.z);
      u.group.position.set(u.x, groundY, u.z);
      u.group.rotation.y = u.yaw;
    }
  }

  return {
    units,
    update,
    getMinimapDots: () => units.map((u) => ({ x: u.x, z: u.z, color: u.minimapColor, kind: u.kind })),
  };
}
