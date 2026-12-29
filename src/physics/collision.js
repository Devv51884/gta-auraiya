import * as THREE from 'three';
import { WORLD_HALF, ROADS, GAMEPLAY_MARKERS, WATER_BODIES, FLYOVERS, CANAL_BRIDGES } from '../data/auraiyaLocations.js';

/**
 * Spatial Occupancy Grid + Solid Box3 MTV Collision Engine with Dual-Level Flyover Support!
 * - Supports elevated NH-19 flyovers (Jalaun, Khanpur, Dayalpur) where vehicles drive
 *   BOTH on top of the bridge AND underneath through the ground-level chauraha seamlessly!
 * - Elevated Box3 colliders (minY > 0) only block entities at matching height (e.g. flyover railings).
 */

export class SpatialOccupancyGrid {
  constructor(cellSize = 4, worldHalf = WORLD_HALF) {
    this.cellSize = cellSize;
    this.worldHalf = worldHalf;
    this.cells = new Set();
    this.rects = [];
  }
  _key(ix, iz) { return `${ix},${iz}`; }
  _toCell(v) { return Math.floor((v + this.worldHalf) / this.cellSize); }

  reserveRect(minX, maxX, minZ, maxZ, tag = 'obj') {
    const x0 = this._toCell(minX), x1 = this._toCell(maxX);
    const z0 = this._toCell(minZ), z1 = this._toCell(maxZ);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) this.cells.add(this._key(ix, iz));
    this.rects.push({ minX, maxX, minZ, maxZ, tag });
  }

  isRectFree(minX, maxX, minZ, maxZ, padding = 0) {
    const x0 = this._toCell(minX - padding), x1 = this._toCell(maxX + padding);
    const z0 = this._toCell(minZ - padding), z1 = this._toCell(maxZ + padding);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      if (this.cells.has(this._key(ix, iz))) return false;
    }
    return true;
  }

  reserveCircle(cx, cz, radius, tag = 'circle') {
    this.reserveRect(cx - radius, cx + radius, cz - radius, cz + radius, tag);
  }

  reserveAllRoads(extraMargin = 2.0) {
    for (const r of ROADS) {
      const halfW = r.width * 0.5 + extraMargin;
      this.reserveRect(
        Math.min(r.x1, r.x2) - halfW,
        Math.max(r.x1, r.x2) + halfW,
        Math.min(r.z1, r.z2) - halfW,
        Math.max(r.z1, r.z2) + halfW,
        `road:${r.id}`
      );
    }
    for (const wt of WATER_BODIES) {
      this.reserveRect(wt.x - 2, wt.x + wt.w + 2, wt.z - 2, wt.z + wt.h + 2, `water:${wt.id}`);
    }
  }
}

export class CollisionWorld {
  constructor() {
    this.boxes = [];
    this.circles = [];
    this.grid = new SpatialOccupancyGrid(4, WORLD_HALF);
    this.occupancyMap = new Map();
    this.bucketSize = 24;
  }

  _bucketKey(bx, bz) { return `${bx},${bz}`; }

  _registerBoxInBuckets(entry) {
    const { min, max } = entry.box;
    const x0 = Math.floor(min.x / this.bucketSize), x1 = Math.floor(max.x / this.bucketSize);
    const z0 = Math.floor(min.z / this.bucketSize), z1 = Math.floor(max.z / this.bucketSize);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = this._bucketKey(ix, iz);
      if (!this.occupancyMap.has(k)) this.occupancyMap.set(k, []);
      this.occupancyMap.get(k).push(entry);
    }
  }

  addBox(minX, maxX, minZ, maxZ, height = 8, label = 'Solid', kind = 'static', meta = null, minY = 0) {
    if (maxX <= minX || maxZ <= minZ) return null;
    const box = new THREE.Box3(
      new THREE.Vector3(minX, minY, minZ),
      new THREE.Vector3(maxX, height, maxZ)
    );
    const entry = { box, label, kind, meta, id: this.boxes.length };
    this.boxes.push(entry);
    this._registerBoxInBuckets(entry);
    return entry;
  }

  addCenterBox(cx, cz, w, d, height = 8, label = 'Solid', kind = 'static', meta = null, minY = 0) {
    return this.addBox(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5, height, label, kind, meta, minY);
  }

  addCircle(x, z, radius, height = 6, label = 'Pillar') {
    this.circles.push({ x, z, radius, height, label });
  }

  getNearbyBoxes(x, z, margin = 4) {
    const out = [];
    const seen = new Set();
    const x0 = Math.floor((x - margin) / this.bucketSize), x1 = Math.floor((x + margin) / this.bucketSize);
    const z0 = Math.floor((z - margin) / this.bucketSize), z1 = Math.floor((z + margin) / this.bucketSize);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const list = this.occupancyMap.get(this._bucketKey(ix, iz));
      if (!list) continue;
      for (const e of list) {
        if (!seen.has(e.id)) { seen.add(e.id); out.push(e); }
      }
    }
    return out;
  }

  /**
   * Dual-Level Ground Height Query (Flyovers + Canal Bridges + Stunt Ramps):
   * Pass `currentY` so vehicles driving UNDERNEATH a flyover stay smoothly on ground (0m),
   * while vehicles on approach ramps or driving ON TOP smoothly follow deckY (6.2m)!
   */
  getGroundHeight(x, z, currentY = 0) {
    let groundY = 0;

    // 1) NH-19 Elevated Flyovers (aligned along X axis!) — smooth ramp climbing
    for (const f of FLYOVERS) {
      if (Math.abs(z - f.z) <= f.w * 0.58) {
        const halfFlat = f.flatLen * 0.5;
        const totalHalf = halfFlat + f.rampLen;
        const dx = Math.abs(x - f.x);
        if (dx <= halfFlat) {
          // Flat center span: snap when entity is already near deck level
          if (currentY >= f.deckY - 2.6) {
            groundY = Math.max(groundY, f.deckY);
          }
        } else if (dx <= totalHalf) {
          // Smooth linear/cosine-blended approach ramp (always climbable from ground!)
          const t = Math.max(0, Math.min(1, 1 - (dx - halfFlat) / f.rampLen));
          const rampH = f.deckY * t;
          if (currentY >= rampH - 2.8 || rampH <= 1.2) {
            groundY = Math.max(groundY, rampH);
          }
        }
      }
    }

    // 1b) Yamuna Bridge (Jalaun Road / Devkali Mandir crossing Yamuna River at x = -230, z = 416)
    if (Math.abs(x - (-230)) <= 8.8) {
      const dz = Math.abs(z - 416);
      const ybFlat = 44;
      const ybRamp = 32;
      const ybY = 5.4;
      if (dz <= ybFlat) {
        groundY = Math.max(groundY, ybY);
      } else if (dz <= ybFlat + ybRamp) {
        const t = Math.max(0, Math.min(1, 1 - (dz - ybFlat) / ybRamp));
        groundY = Math.max(groundY, ybY * t);
      }
    }

    // 2) Canal Bridges (Nehar Pul along Z axis)
    for (const b of CANAL_BRIDGES) {
      if (Math.abs(x - b.x) <= b.w * 0.54) {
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

    // 3) Numaish Maidan Stunt Ramps
    for (const r of GAMEPLAY_MARKERS.stuntRamps) {
      const dx = x - r.x, dz = z - r.z;
      const cosR = Math.cos(-r.rotY), sinR = Math.sin(-r.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= r.w * 0.5 && Math.abs(lz) <= r.l * 0.5) {
        const t = (r.l * 0.5 - lz) / r.l;
        if (t >= 0 && t <= 1) groundY = Math.max(groundY, t * r.h);
      }
    }

    return groundY;
  }

  isDeepWater(x, z) {
    const gy = this.getGroundHeight(x, z, 2.5);
    if (gy > 0.5) return false;
    for (const wt of WATER_BODIES) {
      if (wt.type === 'pond') continue;
      if (x >= wt.x && x <= wt.x + wt.w && z >= wt.z && z <= wt.z + wt.h) return true;
    }
    return false;
  }

  resolveCircleMTV(x, z, radius, y = 0, options = {}) {
    let nx = Math.max(-WORLD_HALF + radius + 4, Math.min(WORLD_HALF - radius - 4, x));
    let nz = Math.max(-WORLD_HALF + radius + 4, Math.min(WORLD_HALF - radius - 4, z));
    let hit = false, hitNx = 0, hitNz = 0, hitEntry = null;

    const nearby = this.getNearbyBoxes(nx, nz, radius + 2);
    for (let pass = 0; pass < 2; pass++) {
      for (const entry of nearby) {
        const b = entry.box;
        // Dual-level height filtering: skip flyover deck railings when driving underneath & vice versa!
        if (b.max.y < y + 0.15 || b.min.y > y + 2.6) continue;
        const cx = Math.max(b.min.x, Math.min(nx, b.max.x));
        const cz = Math.max(b.min.z, Math.min(nz, b.max.z));
        const dx = nx - cx, dz = nz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          hit = true;
          hitEntry = entry;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const push = radius - d;
            const px = dx / d, pz = dz / d;
            nx += px * push; nz += pz * push;
            hitNx = px; hitNz = pz;
          } else {
            const dl = Math.abs(nx - b.min.x), dr = Math.abs(b.max.x - nx);
            const dt = Math.abs(nz - b.min.z), db = Math.abs(b.max.z - nz);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) { nx = b.min.x - radius; hitNx = -1; hitNz = 0; }
            else if (m === dr) { nx = b.max.x + radius; hitNx = 1; hitNz = 0; }
            else if (m === dt) { nz = b.min.z - radius; hitNx = 0; hitNz = -1; }
            else { nz = b.max.z + radius; hitNx = 0; hitNz = 1; }
          }
          if (options.onHit && entry.kind !== 'static') options.onHit(entry);
        }
      }
    }

    for (const c of this.circles) {
      if (c.height < y + 0.2) continue;
      const dx = nx - c.x, dz = nz - c.z;
      const minD = radius + c.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = minD - d;
        nx += (dx / d) * push; nz += (dz / d) * push;
        hit = true; hitNx = dx / d; hitNz = dz / d;
      }
    }

    if (!options.allowWater && this.isDeepWater(nx, nz)) {
      if (z < -330 && nz >= -342) { nz = -342.8; hit = true; hitNx = 0; hitNz = -1; }
      else if (z > -330 && z < 0 && nz <= -318) { nz = -317.2; hit = true; hitNx = 0; hitNz = 1; }
      else if (nz >= 415) { nz = 414.5; hit = true; hitNx = 0; hitNz = -1; }
    }

    return { x: nx, z: nz, hit, nx: hitNx, nz: hitNz, hitEntry };
  }

  resolveAgainstVehicles(x, z, radius, vehicles = [], ignoreVehicle = null, y = 0) {
    let nx = x, nz = z, hit = false, hitNx = 0, hitNz = 0;
    for (const v of vehicles) {
      if (v === ignoreVehicle) continue;
      if (Math.abs((v.state.y || 0) - y) > 3.2) continue; // ignore vehicle on flyover above/below!
      const hw = (v.halfWidth || 1.1) + radius;
      const hl = (v.halfLength || 2.2) + radius;
      const cos = Math.cos(v.state.yaw), sin = Math.sin(v.state.yaw);
      const dx = nx - v.state.x, dz = nz - v.state.z;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        const px = hw - Math.abs(lx), pz = hl - Math.abs(lz);
        let pushLX = 0, pushLZ = 0;
        if (px < pz) pushLX = lx >= 0 ? px : -px;
        else pushLZ = lz >= 0 ? pz : -pz;
        const wx = pushLX * cos + pushLZ * sin;
        const wz = -pushLX * sin + pushLZ * cos;
        nx += wx; nz += wz;
        const plen = Math.hypot(wx, wz) || 1;
        hitNx = wx / plen; hitNz = wz / plen; hit = true;
      }
    }
    return { x: nx, z: nz, hit, nx: hitNx, nz: hitNz };
  }
}
