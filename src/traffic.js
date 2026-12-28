import * as THREE from 'three';
import { createVehicleClearcoatMaterial } from './graphics/materials.js';

/**
 * Lightweight AI Traffic system for GTA Auraiya.
 * Autonomous low-poly UP Roadways buses, hatchbacks, sedans, and E-Rickshaws
 * cruising cleanly along NH-19, Subhash Chowk, Phaphund/Jalaun Rd, and outer loops.
 */
export function createTrafficSystem(scene, materialLib = null) {
  const vehicles = [];

  // Shared PBR materials (ultra-low draw calls!)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x112538, roughness: 0.1, metalness: 0.65, clearcoat: 1.0, envMapIntensity: 1.5 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 0.65, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.55, roughness: 0.2 });
  if (materialLib?.emissiveRegistry) {
    materialLib.emissiveRegistry.headlights.push(headMat);
    materialLib.emissiveRegistry.taillights.push(tailMat);
  }
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 8);
  wheelGeo.rotateZ(Math.PI / 2);

  function buildTrafficMesh(kind, primaryColor, accentColor = 0xffffff) {
    const g = new THREE.Group();
    const pMat = createVehicleClearcoatMaterial(primaryColor, { roughness: 0.26, metalness: 0.22, clearcoat: 0.95 });
    const aMat = createVehicleClearcoatMaterial(accentColor, { roughness: 0.34, metalness: 0.15, clearcoat: 0.7 });

    let radius = 1.45;
    if (kind === 'bus') {
      // Iconic Yellow-Blue UP Roadways Bus
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.3, 7.6), pMat);
      body.position.y = 1.6;
      body.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 7.64), aMat);
      stripe.position.y = 1.25;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.62, 6.8), glassMat);
      win.position.y = 2.15;
      const hl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.2, 0.08), headMat);
      hl.position.set(0, 0.85, -3.82);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.2, 0.08), tailMat);
      tl.position.set(0, 0.85, 3.82);
      g.add(body, stripe, win, hl, tl);
      for (const [wx, wz] of [[-1.12, -2.3], [1.12, -2.3], [-1.12, 2.2], [1.12, 2.2]]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.scale.set(1.25, 1.25, 1.25);
        w.position.set(wx, 0.42, wz);
        g.add(w);
      }
      radius = 2.1;
    } else if (kind === 'rickshaw') {
      // Small Yellow-Green AI E-Rickshaw (Toto)
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.55, 2.15), pMat);
      lower.position.y = 0.55;
      lower.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 2.15), aMat);
      roof.position.y = 1.82;
      roof.castShadow = true;
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.15, 0.08), tireMat);
      post.position.set(0, 1.25, 0.92);
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.06), glassMat);
      frontGlass.position.set(0, 1.38, -0.78);
      g.add(lower, roof, post, frontGlass);
      for (const [wx, wz] of [[0, -0.9], [-0.58, 0.86], [0.58, 0.86]]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.scale.set(0.85, 0.85, 0.85);
        w.position.set(wx, 0.28, wz);
        g.add(w);
      }
      radius = 1.05;
    } else {
      // Compact Indian Hatchback / Sedan
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 3.65), pMat);
      body.position.y = 0.72;
      body.castShadow = true;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.62, 2.1), pMat);
      cabin.position.set(0, 1.34, 0.18);
      cabin.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.46, 1.8), glassMat);
      win.position.set(0, 1.36, 0.18);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.08), headMat);
      hl.position.set(0, 0.78, -1.84);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.08), tailMat);
      tl.position.set(0, 0.78, 1.84);
      g.add(body, cabin, win, hl, tl);
      for (const [wx, wz] of [[-0.86, -1.16], [0.86, -1.16], [-0.86, 1.16], [0.86, 1.16]]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.34, wz);
        g.add(w);
      }
      radius = 1.45;
    }
    scene.add(g);
    return { group: g, radius };
  }

  // Real Auraiya lane-accurate closed waypoint loops!
  const loops = {
    // NH-19 Westbound & Eastbound (straight fast lanes curving cleanly through town bypass)
    outerCW: [
      { x: -79, z: -63.5 }, { x: 71, z: -63.5 },
      { x: 71, z: 59 }, { x: -79, z: 59 },
    ],
    outerCCW: [
      { x: 77, z: -69.5 }, { x: -73, z: -69.5 },
      { x: -73, z: 65 }, { x: 77, z: 65 },
    ],
    // Subhash Chowk central roundabout CCW orbit (Indian left-hand traffic vibe!)
    chowkRing: Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return { x: Math.cos(a) * 16.0, z: -Math.sin(a) * 16.0 };
    }),
    // NH-19 East Highway loop (Khanpur Rd ↔ Etawah)
    nhEast: [
      { x: 26, z: 4.5 }, { x: 132, z: 4.5 },
      { x: 132, z: -4.5 }, { x: 26, z: -4.5 },
    ],
    // NH-19 West Highway loop (Sadar Bazaar ↔ Etawah)
    nhWest: [
      { x: -26, z: -4.5 }, { x: -132, z: -4.5 },
      { x: -132, z: 4.5 }, { x: -26, z: 4.5 },
    ],
  };

  const specs = [
    // Iconic UP Roadways Buses on NH-19 & Outer Ring
    { kind: 'bus', color: 0xfacc15, accent: 0x1e3a8a, loop: loops.outerCW, idx: 0, speed: 11.2, minimapColor: '#f59e0b' },
    { kind: 'bus', color: 0xf59e0b, accent: 0x991b1b, loop: loops.nhWest, idx: 0, speed: 13.0, minimapColor: '#f59e0b' },
    // Colorful E-Rickshaws circling Subhash Chowk & markets
    { kind: 'rickshaw', color: 0x16a34a, accent: 0xfacc15, loop: loops.chowkRing, idx: 2, speed: 6.4, minimapColor: '#a3e635' },
    { kind: 'rickshaw', color: 0x059669, accent: 0xfde047, loop: loops.chowkRing, idx: 10, speed: 6.0, minimapColor: '#a3e635' },
    { kind: 'rickshaw', color: 0x15803d, accent: 0xfacc15, loop: loops.outerCCW, idx: 1, speed: 7.2, minimapColor: '#a3e635' },
    // Everyday Auraiya Cars on NH-19 & Town Loops
    { kind: 'car', color: 0xe11d48, loop: loops.nhEast, idx: 0, speed: 15.5, minimapColor: '#fb7185' },
    { kind: 'car', color: 0xe2e8f0, loop: loops.nhEast, idx: 2, speed: 14.5, minimapColor: '#e2e8f0' },
    { kind: 'car', color: 0x0284c7, loop: loops.nhWest, idx: 2, speed: 15.0, minimapColor: '#38bdf8' },
    { kind: 'car', color: 0x64748b, loop: loops.outerCCW, idx: 3, speed: 11.5, minimapColor: '#94a3b8' },
    { kind: 'car', color: 0xf97316, loop: loops.outerCW, idx: 2, speed: 11.8, minimapColor: '#fb923c' },
  ];

  for (const s of specs) {
    const built = buildTrafficMesh(s.kind, s.color, s.accent);
    const wp = s.loop[s.idx % s.loop.length];
    const nextWp = s.loop[(s.idx + 1) % s.loop.length];
    const yaw = Math.atan2(-(nextWp.x - wp.x), -(nextWp.z - wp.z));
    built.group.position.set(wp.x, 0, wp.z);
    built.group.rotation.y = yaw;

    vehicles.push({
      kind: s.kind,
      group: built.group,
      radius: built.radius,
      minimapColor: s.minimapColor,
      loop: s.loop,
      wpIdx: (s.idx + 1) % s.loop.length,
      x: wp.x,
      z: wp.z,
      yaw,
      baseSpeed: s.speed,
      speed: s.speed,
    });
  }

  function shortestDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function update(dt, playerActor, activeVehicle, allPlayerVehicles, onBump) {
    const px = activeVehicle ? activeVehicle.state.x : playerActor.state.x;
    const pz = activeVehicle ? activeVehicle.state.z : playerActor.state.z;

    for (const v of vehicles) {
      const target = v.loop[v.wpIdx];
      const dx = target.x - v.x;
      const dz = target.z - v.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 2.2) {
        v.wpIdx = (v.wpIdx + 1) % v.loop.length;
      }

      const desiredYaw = Math.atan2(-dx, -dz);
      v.yaw += shortestDiff(v.yaw, desiredYaw) * Math.min(1, 6.2 * dt);

      // Polite Indian traffic braking when player is directly ahead
      const fwdX = -Math.sin(v.yaw);
      const fwdZ = -Math.cos(v.yaw);
      const toPx = px - v.x;
      const toPz = pz - v.z;
      const pDist = Math.hypot(toPx, toPz);
      const ahead = (toPx * fwdX + toPz * fwdZ);
      const side = Math.abs(toPx * (-fwdZ) + toPz * fwdX);

      let targetSpeed = v.baseSpeed;
      if (ahead > 0 && ahead < 8.5 && side < v.radius + 1.8 && pDist < 9.5) {
        targetSpeed = 0.0;
      } else if (ahead > 0 && ahead < 13 && side < v.radius + 2.4) {
        targetSpeed = v.baseSpeed * 0.4;
      }

      v.speed += (targetSpeed - v.speed) * Math.min(1, 4.5 * dt);
      v.x += fwdX * v.speed * dt;
      v.z += fwdZ * v.speed * dt;

      // Soft bump interaction with player on foot or driving
      if (activeVehicle) {
        const bx = activeVehicle.state.x - v.x;
        const bz = activeVehicle.state.z - v.z;
        const minD = activeVehicle.colliderRadius + v.radius;
        const dSq = bx * bx + bz * bz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 0.001;
          const ux = bx / d;
          const uz = bz / d;
          const push = minD - d;
          activeVehicle.state.x += ux * push * 0.85;
          activeVehicle.state.z += uz * push * 0.85;
          const relSpeed = Math.abs(activeVehicle.state.speed);
          activeVehicle.state.vx *= 0.58;
          activeVehicle.state.vz *= 0.58;
          v.speed = 0;
          if (relSpeed > 9 && onBump) onBump(relSpeed);
        }
      } else {
        const bx = playerActor.state.x - v.x;
        const bz = playerActor.state.z - v.z;
        const minD = playerActor.state.radius + v.radius * 0.9;
        const dSq = bx * bx + bz * bz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 0.001;
          playerActor.state.x = v.x + (bx / d) * minD;
          playerActor.state.z = v.z + (bz / d) * minD;
        }
      }

      // Also avoid clipping parked player vehicles
      for (const pv of allPlayerVehicles) {
        if (pv === activeVehicle) continue;
        const ox = pv.state.x - v.x;
        const oz = pv.state.z - v.z;
        const oDist = Math.hypot(ox, oz);
        if (oDist < pv.colliderRadius + v.radius + 1.5 && (ox * fwdX + oz * fwdZ) > 0) {
          v.speed *= 0.4;
        }
      }

      v.group.position.set(v.x, 0, v.z);
      v.group.rotation.y = v.yaw;
    }
  }

  return {
    vehicles,
    update,
    getMinimapDots: () => vehicles.map((v) => ({ x: v.x, z: v.z, yaw: v.yaw, color: v.minimapColor, kind: v.kind })),
  };
}
