import { buildBusModel, buildTrafficCarModel, buildRickshawModel } from './vehicleFactory.js';

/**
 * Autonomous AI Traffic Controller synced to the connected Auraiya Road Graph:
 * - Cruises smoothly over NH-19 Flyovers (Jalaun, Khanpur, Dayalpur!) using dual-level y height
 * - Circles Subhash Chowk, Market Road, Jalaun Road, JC Chauraha & Dayalpur loops
 * - Maintains safe AI braking distance & solid vehicle-to-vehicle push-out
 */
export function createBusAndTrafficController(scene, mats, collision) {
  const units = [];

  const loops = {
    // Subhash Chowk CCW roundabout orbit (GROUND LEVEL)
    chowkRing: Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return { x: Math.cos(a) * 16.5, z: -Math.sin(a) * 16.5 };
    }),
    // NH-19 Highway loop (rides right OVER all 3 elevated flyovers!)
    nh19: [
      { x: -420, z: -234 }, { x: 420, z: -234 },
      { x: 420, z: -246 }, { x: -420, z: -246 },
    ],
    // Inner Town Loop (Main Market -> Dayalpur Rd -> JC Ring -> Jalaun Rd)
    cityLoop: [
      { x: -224, z: -4 }, { x: 254, z: -4 },
      { x: 254, z: 190 }, { x: -224, z: 190 },
    ],
    // Central Khanpur -> Subhash Chowk -> JC Chauraha corridor
    jalaun: [
      { x: -4.5, z: 170 }, { x: -4.5, z: 28 },
      { x: 4.5, z: 28 }, { x: 4.5, z: 170 },
    ],
  };

  const specs = [
    { kind: 'bus', color: 0xfacc15, accent: 0x1e3a8a, label: 'औरैया - कानपुर - इटावा', plate: 'UP 79 T 1102', loop: loops.nh19, idx: 0, speed: 15, minimapColor: '#f59e0b' },
    { kind: 'bus', color: 0xf59e0b, accent: 0x991b1b, label: 'औरैया - जालौन रोडवेज', plate: 'UP 79 T 2408', loop: loops.cityLoop, idx: 1, speed: 11.5, minimapColor: '#f59e0b' },
    { kind: 'auto', plate: 'UP 79 AT 3319', loop: loops.chowkRing, idx: 3, speed: 7.4, minimapColor: '#facc15' },
    { kind: 'car', color: 0xef4444, loop: loops.cityLoop, idx: 0, speed: 13.5, minimapColor: '#f87171' },
    { kind: 'car', color: 0x3b82f6, loop: loops.nh19, idx: 1, speed: 18.0, minimapColor: '#60a5fa' },
    { kind: 'car', color: 0xf8fafc, loop: loops.jalaun, idx: 0, speed: 10.5, minimapColor: '#e2e8f0' },
    { kind: 'car', color: 0x10b981, loop: loops.chowkRing, idx: 11, speed: 7.2, minimapColor: '#34d399' },
    { kind: 'car', color: 0xa855f7, loop: loops.cityLoop, idx: 2, speed: 12.8, minimapColor: '#c084fc' },
  ];

  specs.forEach((sp, i) => {
    const built = sp.kind === 'bus'
      ? buildBusModel({ primaryColor: sp.color, accentColor: sp.accent, labelText: sp.label, plate: sp.plate, mats })
      : sp.kind === 'auto'
        ? buildRickshawModel({ isAuto: true, plate: sp.plate, mats })
        : buildTrafficCarModel({ color: sp.color, mats });
    const start = sp.loop[sp.idx % sp.loop.length];
    const startY = collision.getGroundHeight(start.x, start.z, 0);
    built.group.position.set(start.x, startY, start.z);
    scene.add(built.group);
    units.push({
      id: `ai_${i}`,
      kind: sp.kind,
      group: built.group,
      x: start.x, y: startY, z: start.z, yaw: 0,
      speed: sp.speed, baseSpeed: sp.speed,
      halfWidth: built.halfWidth, halfLength: built.halfLength,
      loop: sp.loop,
      wpIdx: (sp.idx + 1) % sp.loop.length,
      minimapColor: sp.minimapColor,
    });
  });

  function update(dt, player, activeVehicle, drivableVehicles, onImpact) {
    const px = activeVehicle ? activeVehicle.state.x : player.state.x;
    const py = activeVehicle ? activeVehicle.state.y : player.state.y;
    const pz = activeVehicle ? activeVehicle.state.z : player.state.z;

    for (const u of units) {
      const wp = u.loop[u.wpIdx];
      const tx = wp.x - u.x, tz = wp.z - u.z;
      if (Math.hypot(tx, tz) < 5.5) u.wpIdx = (u.wpIdx + 1) % u.loop.length;

      const desiredYaw = Math.atan2(-tx, -tz);
      let diff = desiredYaw - u.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      u.yaw += diff * Math.min(1, 3.8 * dt);

      let blocked = false;
      const fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw);
      const safeDist = u.halfLength + 6.5;

      const checkObstacle = (ox, oy, oz, rad = 1.6) => {
        if (Math.abs(oy - u.y) > 3.2) return; // ignore cars above/below flyover!
        const dx = ox - u.x, dz = oz - u.z;
        const d = Math.hypot(dx, dz);
        if (d < safeDist + rad && (dx * fx + dz * fz) > 0.35 * d) blocked = true;
      };
      checkObstacle(px, py, pz, activeVehicle ? activeVehicle.halfLength : 0.8);
      for (const dv of drivableVehicles) {
        if (dv !== activeVehicle) checkObstacle(dv.state.x, dv.state.y || 0, dv.state.z, dv.halfLength);
      }
      for (const other of units) {
        if (other !== u) checkObstacle(other.x, other.y, other.z, other.halfLength);
      }

      const targetSpeed = blocked ? 0 : u.baseSpeed;
      u.speed += (targetSpeed - u.speed) * Math.min(1, (blocked ? 6.5 : 2.5) * dt);
      u.x += fx * u.speed * dt;
      u.z += fz * u.speed * dt;

      if (activeVehicle && Math.abs((activeVehicle.state.y || 0) - u.y) <= 3.2) {
        const dx = activeVehicle.state.x - u.x, dz = activeVehicle.state.z - u.z;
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

      const prevY = u.y;
      u.y = collision.getGroundHeight(u.x, u.z, u.y);
      const pitch = Math.max(-0.22, Math.min(0.22, Math.atan2(u.y - prevY, Math.max(0.05, Math.abs(u.speed) * dt))));
      u.group.position.set(u.x, u.y, u.z);
      u.group.rotation.order = 'YXZ';
      u.group.rotation.y = u.yaw;
      u.group.rotation.x = u.speed > 0.5 ? pitch : 0;
    }
  }

  return {
    units,
    update,
    getMinimapDots: () => units.map((u) => ({ x: u.x, z: u.z, color: u.minimapColor, kind: u.kind })),
  };
}
