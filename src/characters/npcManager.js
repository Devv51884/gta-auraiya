import * as THREE from 'three';
import { CHARACTER_FILES, loadCharacterModel } from './characterLoader.js';

/**
 * Pedestrian NPC Manager:
 * Spawns all 5 downloaded NPC character models (npc1.fbx, npc2.glb, npc3.fbx, npc4.FBX, npc5.fbx)
 * across iconic Auraiya streets & markets (Subhash Chowk, Sanjay Gate, Ladies Market,
 * Homeganj, Numaish Maidan) with walking patrol loops & smooth AnimationMixer cross-fades!
 */
const NPC_SPECS = [
  { key: 'npc1', name: 'Subhash Chowk Resident', path: [[8, 6], [14, -8], [-8, -14], [-14, 8]], speed: 1.4 },
  { key: 'npc2', name: 'Sanjay Gate Shopper', path: [[82, 8], [108, 8], [108, -8], [82, -8]], speed: 1.3 },
  { key: 'npc3', name: 'Ladies Market Visitor', path: [[78, -28], [78, -64]], speed: 1.25 },
  { key: 'npc4', name: 'Homeganj Walker', path: [[-132, -88], [-98, -88], [-98, -74]], speed: 1.35 },
  { key: 'npc5', name: 'Numaish Maidan Visitor', path: [[322, 294], [362, 294], [362, 316], [322, 316]], speed: 1.4 },
];

export function createNPCManager(scene, collision, { envMap = null } = {}) {
  const npcs = [];
  const shadowGeo = new THREE.CircleGeometry(0.4, 12);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  async function init() {
    const loads = NPC_SPECS.map(async (spec) => {
      const url = CHARACTER_FILES[spec.key];
      if (!url) return;
      try {
        const loaded = await loadCharacterModel(url, { envMap, isPlayer: false });
        const start = spec.path[0];
        const gy = collision.getGroundHeight(start[0], start[1], 0);
        const container = new THREE.Group();
        container.add(loaded.group);

        // Ground contact AO disc so NPC feet never look floating
        const shadow = new THREE.Mesh(shadowGeo, shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.03;
        container.add(shadow);

        container.position.set(start[0], gy, start[1]);
        scene.add(container);

        npcs.push({
          ...spec,
          container,
          anim: loaded.anim,
          x: start[0],
          y: gy,
          z: start[1],
          yaw: 0,
          wpIdx: 1 % spec.path.length,
          bobPhase: Math.random() * Math.PI * 2,
        });
      } catch (err) {
        console.warn(`[npcManager] Skipping ${spec.key} (${url}):`, err?.message || err);
      }
    });
    await Promise.allSettled(loads);
  }

  function update(dt) {
    for (const n of npcs) {
      const target = n.path[n.wpIdx];
      const dx = target[0] - n.x;
      const dz = target[1] - n.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.2) {
        n.wpIdx = (n.wpIdx + 1) % n.path.length;
      } else {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        n.x += dirX * n.speed * dt;
        n.z += dirZ * n.speed * dt;
        n.yaw = Math.atan2(dirX, dirZ);
      }

      n.y = collision.getGroundHeight(n.x, n.z, n.y);
      n.container.position.set(n.x, n.y, n.z);
      n.container.rotation.y = n.yaw;

      if (n.anim.hasClips) {
        n.anim.setState('walk');
        n.anim.update(dt);
      } else {
        // Gentle procedural walk bob if FBX/GLB lacks embedded clip
        n.bobPhase += dt * 7.0;
        n.container.children[0].position.y = Math.abs(Math.sin(n.bobPhase)) * 0.04;
      }
    }
  }

  return { init, update, getCount: () => npcs.length };
}
