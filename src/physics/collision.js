import * as THREE from 'three';
import { WORLD_HALF, ROADS, GAMEPLAY_MARKERS, WATER_BODIES } from '../data/auraiyaLocations.js';

/**
 * Spatial Occupancy Grid + Solid Box3 Minimum Translation Vector (MTV) Collision Engine.
 * - Guarantees ZERO overlapping buildings, trees, poles, or props during world gen.
 * - Exact world-space THREE.Box3 static colliders for buildings, walls, railings, pillars, dispensers.
 * - Solid sliding MTV push-out for Player vs World/Vehicles and Vehicle vs World/Vehicles.
 * - Supports elevated surfaces: Nehar Pul bridge deck & Numaish Maidan stunt ramps.
 */

export class SpatialOccupancyGrid {
  constructor(cellSize = 4, worldHalf = WORLD_HALF) {
    this.cellSize = cellSize;
    this.worldHalf = worldHalf;
    this.cells = new Set();
    this.rects = [];
  }

  _key(ix, iz) {
    return `${ix},${iz}`;
  }

  _toCell(v) {
    return Math.floor((v + this.worldHalf) / this.cellSize);
  }

  reserveRect(minX, maxX, minZ, maxZ, tag = 'obj') {
    const x0 = this._toCell(minX);
    const x1 = this._toCell(maxX);
    const z0 = this._toCell(minZ);
    const z1 = this._toCell(maxZ);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        this.cells.add(this._key(ix, iz));
      }
    }
    this.rects.push({ minX, maxX, minZ, maxZ, tag });
  }

  isRectFree(minX, maxX, minZ, maxZ, padding = 0) {
    const x0 = this._toCell(minX - padding);
    const x1 = this._toCell(maxX + padding);
    const z0 = this._toCell(minZ - padding);
    const z1 = this._toCell(maxZ + padding);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        if (this.cells.has(this._key(ix, iz))) return false;
      }
    }
    return true;
  }

  reserveCircle(cx, cz, radius, tag = 'circle') {
    this.reserveRect(cx - radius, cx + radius, cz - radius, cz + radius, tag);
  }

  reserveAllRoads(extraMargin = 2.0) {
    for (const r of ROADS) {
      const halfW = r.width * 0.5 + extraMargin;
      const minX = Math.min(r.x1, r.x2) - halfW;
      const maxX = Math.max(r.x1, r.x2) + halfW;
      const minZ = Math.min(r.z1, r.z2) - halfW;
      const maxZ = Math.max(r.z1, r.z2) + halfW;
      this.reserveRect(minX, maxX, minZ, maxZ, `road:${r.id}`);
    }
    // Keep water bodies reserved against building spawns
    for (const wt of WATER_BODIES) {
      if (wt.type === 'canal' || wt.type === 'river') {
        this.reserveRect(wt.x, wt.x + wt.w, wt.z - 2, wt.z + wt.h + 2, `water:${wt.id}`);
      } else {
        this.reserveRect(wt.x - 2, wt.x + wt.w + 2, wt.z - 2, wt.z + wt.h + 2, `water:${wt.id}`);
      }
    }
  }
}

export class CollisionWorld {
  constructor() {
    this.boxes = []; // { box: THREE.Box3, label, kind, meta }
    this.circles = []; // { x, z, radius, height, label }
    this.grid = new SpatialOccupancyGrid(4, WORLD_HALF);
    this.occupancyMap = new Map(); // spatial hash buckets for fast O(1) broadphase queries
    this.bucketSize = 24;
  }

  _bucketKey(bx, bz) {
    return `${bx},${bz}`;
  }

  _registerBoxInBuckets(entry) {
    const { min, max } = entry.box;
    const x0 = Math.floor(min.x / this.bucketSize);
    const x1 = Math.floor(max.x / this.bucketSize);
    const z0 = Math.floor(min.z / this.bucketSize);
    const z1 = Math.floor(max.z / this.bucketSize);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = this._bucketKey(ix, iz);
        if (!this.occupancyMap.has(k)) this.occupancyMap.set(k, []);
        this.occupancyMap.get(k).push(entry);
      }
    }
  }

  addBox(minX, maxX, minZ, maxZ, height = 8, label = 'Solid', kind = 'static', meta = null) {
    if (maxX <= minX || maxZ <= minZ) return null;
    const box = new THREE.Box3(
      new THREE.Vector3(minX, 0, minZ),
      new THREE.Vector3(maxX, height, maxZ)
    );
    const entry = { box, label, kind, meta, id: this.boxes.length };
    this.boxes.push(entry);
    this._registerBoxInBuckets(entry);
    return entry;
  }

  addCenterBox(cx, cz, w, d, height = 8, label = 'Solid', kind = 'static', meta = null) {
    return this.addBox(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5, height, label, kind, meta);
  }

  addCircle(x, z, radius, height = 6, label = 'Pillar') {
    this.circles.push({ x, z, radius, height, label });
  }

  getNearbyBoxes(x, z, margin = 4) {
    const out = [];
    const seen = new Set();
    const x0 = Math.floor((x - margin) / this.bucketSize);
    const x1 = Math.floor((x + margin) / this.bucketSize);
    const z0 = Math.floor((z - margin) / this.bucketSize);
    const z1 = Math.floor((z + margin) / this.bucketSize);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const list = this.occupancyMap.get(this._bucketKey(ix, iz));
        if (!list) continue;
        for (const e of list) {
          if (!seen.has(e.id)) {
            seen.add(e.id);
            out.push(e);
          }
        }
      }
    }
    return out;
  }

  /**
   * Elevated ground height lookup for Nehar Pul bridge deck & Numaish Maidan stunt ramps.
   */
  getGroundHeight(x, z) {
    let groundY = 0;

    // Concrete bridge deck with approach ramps
    for (const b of GAMEPLAY_MARKERS.bridges) {
      if (Math.abs(x - b.x) <= b.w * 0.5) {
        const dz = Math.abs(z - b.z);
        const halfFlat = b.l * 0.5 - b.rampL;
        if (dz <= halfFlat) {
          groundY = Math.max(groundY, b.deckY);
        } else if (dz <= b.l * 0.5) {
          const t = 1 - (dz - halfFlat) / b.rampL;
          groundY = Math.max(groundY, b.deckY * t);
        }
      }
    }

    // Vehicle stunt ramps in Numaish Maidan
    for (const r of GAMEPLAY_MARKERS.stuntRamps) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cosR = Math.cos(-r.rotY);
      const sinR = Math.sin(-r.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= r.w * 0.5 && Math.abs(lz) <= r.l * 0.5) {
        // Low end at +l/2, high lip at -l/2
        const t = (r.l * 0.5 - lz) / r.l;
        if (t >= 0 && t <= 1) {
          groundY = Math.max(groundY, t * r.h);
        }
      }
    }

    return groundY;
  }

  /**
   * Check if position is inside water (canal/river) off a bridge
   */
  isDeepWater(x, z) {
    const gy = this.getGroundHeight(x, z);
    if (gy > 0.5) return false; // safely on Nehar Pul bridge!
    for (const wt of WATER_BODIES) {
      if (wt.type === 'pond') continue;
      if (x >= wt.x && x <= wt.x + wt.w && z >= wt.z && z <= wt.z + wt.h) {
        return true;
      }
    }
    return false;
  }

  /**
   * Exact Box3 MTV (Minimum Translation Vector) push-out in XZ plane.
   */
  resolveCircleMTV(x, z, radius, y = 0, options = {}) {
    let nx = Math.max(-WORLD_HALF + radius + 4, Math.min(WORLD_HALF - radius - 4, x));
    let nz = Math.max(-WORLD_HALF + radius + 4, Math.min(WORLD_HALF - radius - 4, z));
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;
    let hitEntry = null;

    // 1) Static world Box3 colliders (broadphase bucket query!)
    const nearby = this.getNearbyBoxes(nx, nz, radius + 2);
    for (let pass = 0; pass < 2; pass++) {
      for (const entry of nearby) {
        const b = entry.box;
        if (b.max.y < y + 0.15) continue;
        // Skip exploded dispenser colliders? Keep base intact unless specified
        const cx = Math.max(b.min.x, Math.min(nx, b.max.x));
        const cz = Math.max(b.min.z, Math.min(nz, b.max.z));
        const dx = nx - cx;
        const dz = nz - cz;
        const dSq = dx * dx + dz * dz;

        if (dSq < radius * radius) {
          hit = true;
          hitEntry = entry;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const push = radius - d;
            const px = dx / d;
            const pz = dz / d;
            nx += px * push;
            nz += pz * push;
            hitNx = px;
            hitNz = pz;
          } else {
            // Inside box center — push along shortest Box3 face MTV!
            const dl = Math.abs(nx - b.min.x);
            const dr = Math.abs(b.max.x - nx);
            const dt = Math.abs(nz - b.min.z);
            const db = Math.abs(b.max.z - nz);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) { nx = b.min.x - radius; hitNx = -1; hitNz = 0; }
            else if (m === dr) { nx = b.max.x + radius; hitNx = 1; hitNz = 0; }
            else if (m === dt) { nz = b.min.z - radius; hitNx = 0; hitNz = -1; }
            else { nz = b.max.z + radius; hitNx = 0; hitNz = 1; }
          }
          if (options.onHit && entry.kind !== 'static') {
            options.onHit(entry);
          }
        }
      }
    }

    // 2) Circular colliders (roundabout monuments, pillars, trees)
    for (const c of this.circles) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const minD = radius + c.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = minD - d;
        const px = dx / d;
        const pz = dz / d;
        nx += px * push;
        nz += pz * push;
        hit = true;
        hitNx = px;
        hitNz = pz;
      }
    }

    // 3) Keep vehicles/players from driving straight into deep Nehar/Yamuna water
    if (!options.allowWater && this.isDeepWater(nx, nz)) {
      if (z < -155 && nz >= -168) { nz = -168.5; hit = true; hitNx = 0; hitNz = -1; }
      else if (z > -155 && z < 0 && nz <= -142) { nz = -141.5; hit = true; hitNx = 0; hitNz = 1; }
      else if (nz >= 411) { nz = 410.5; hit = true; hitNx = 0; hitNz = -1; }
    }

    return { x: nx, z: nz, hit, nx: hitNx, nz: hitNz, hitEntry };
  }

  /**
   * Solid oriented-approx Box3 push-out against a vehicle (prevents clipping inside buses/SUVs!)
   */
  resolveAgainstVehicles(x, z, radius, vehicles = [], ignoreVehicle = null) {
    let nx = x;
    let nz = z;
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;

    for (const v of vehicles) {
      if (v === ignoreVehicle) continue;
      const hw = (v.halfWidth || 1.1) + radius;
      const hl = (v.halfLength || 2.2) + radius;
      const cos = Math.cos(v.state.yaw);
      const sin = Math.sin(v.state.yaw);
      const dx = nx - v.state.x;
      const dz = nz - v.state.z;
      // Rotate into vehicle local XZ frame (forward = -Z)
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        const px = hw - Math.abs(lx);
        const pz = hl - Math.abs(lz);
        let pushLX = 0;
        let pushLZ = 0;
        if (px < pz) {
          pushLX = lx >= 0 ? px : -px;
        } else {
          pushLZ = lz >= 0 ? pz : -pz;
        }
        // Transform push vector back to world space
        const wx = pushLX * cos + pushLZ * sin;
        const wz = -pushLX * sin + pushLZ * cos;
        nx += wx;
        nz += wz;
        const plen = Math.hypot(wx, wz) || 1;
        hitNx = wx / plen;
        hitNz = wz / plen;
        hit = true;
      }
    }
    return { x: nx, z: nz, hit, nx: hitNx, nz: hitNz };
  }
}
