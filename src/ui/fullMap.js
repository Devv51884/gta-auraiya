import { WORLD_SIZE, ROADS, WATER_BODIES, LANDMARKS, MOHALLAS, FLYOVERS, CANAL_BRIDGES, getAllWaypoints } from '../data/auraiyaLocations.js';

/**
 * Full-Screen Interactive Auraiya Map (100% synced to auraiyaLocations.js):
 * - Pinch-to-zoom + Zoom (+/- / Reset) buttons + mouse wheel zoom
 * - Touch & mouse drag panning
 * - Thick highways, medium market roads, thin mohalla lanes & rivers/canal
 * - Non-overlapping priority-sorted Hindi/English labels for landmarks & mohallas
 * - Tap any location to set/clear a glowing GPS waypoint & route line!
 */
export function createFullMap(overlayEl, { onSetWaypoint = () => {} } = {}) {
  const canvas = overlayEl.querySelector('#hud-fullmap-canvas');
  const ctx = canvas.getContext('2d');
  const closeBtn = overlayEl.querySelector('#hud-fullmap-close');
  const zoomInBtn = overlayEl.querySelector('#hud-map-zoom-in');
  const zoomOutBtn = overlayEl.querySelector('#hud-map-zoom-out');
  const resetBtn = overlayEl.querySelector('#hud-map-reset');
  const clearWpBtn = overlayEl.querySelector('#hud-map-clear-wp');

  let open = false;
  let zoom = 0.72; // fits full 1000m x 1000m cleanly on open!
  let panX = 0;
  let panZ = 0;
  let waypoint = null;

  function setOpen(next) {
    open = next;
    overlayEl.classList.toggle('visible', next);
    if (next && document.pointerLockElement) document.exitPointerLock?.();
  }

  closeBtn?.addEventListener('click', (e) => { e.stopPropagation(); setOpen(false); });
  closeBtn?.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); setOpen(false); });
  overlayEl.addEventListener('click', (e) => { if (e.target === overlayEl) setOpen(false); });

  zoomInBtn?.addEventListener('click', (e) => { e.stopPropagation(); zoom = Math.min(3.4, zoom * 1.28); });
  zoomOutBtn?.addEventListener('click', (e) => { e.stopPropagation(); zoom = Math.max(0.55, zoom / 1.28); });
  resetBtn?.addEventListener('click', (e) => { e.stopPropagation(); zoom = 0.72; panX = 0; panZ = 0; });
  clearWpBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    waypoint = null;
    onSetWaypoint(null);
  });

  // Coordinate conversions
  function worldToScreen(wx, wz) {
    return {
      sx: canvas.width * 0.5 + (wx - panX) * zoom,
      sy: canvas.height * 0.5 + (wz - panZ) * zoom,
    };
  }
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const cx = (clientX - rect.left) * (canvas.width / rect.width);
    const cy = (clientY - rect.top) * (canvas.height / rect.height);
    return {
      wx: panX + (cx - canvas.width * 0.5) / zoom,
      wz: panZ + (cy - canvas.height * 0.5) / zoom,
    };
  }

  // Pan + Tap-to-Set-GPS + Wheel Zoom
  let dragging = false;
  let moved = false;
  let lastX = 0, lastY = 0;
  let pinchDist = null;

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom = Math.max(0.55, Math.min(3.4, zoom * (e.deltaY < 0 ? 1.15 : 0.87)));
  }, { passive: false });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) > 3) moved = true;
    lastX = e.clientX;
    lastY = e.clientY;
    const rect = canvas.getBoundingClientRect();
    panX = Math.max(-460, Math.min(460, panX - (dx * (canvas.width / rect.width)) / zoom));
    panZ = Math.max(-460, Math.min(460, panZ - (dy * (canvas.height / rect.height)) / zoom));
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (!moved) {
      // Tap/Click any location to snap or set GPS waypoint!
      const { wx, wz } = screenToWorld(e.clientX, e.clientY);
      const all = getAllWaypoints();
      let picked = null;
      let bestD = 38 / zoom;
      for (const wp of all) {
        const d = Math.hypot(wp.x - wx, wp.z - wz);
        if (d < bestD) { bestD = d; picked = wp; }
      }
      waypoint = picked || { id: 'custom', x: Math.max(-480, Math.min(480, wx)), z: Math.max(-480, Math.min(480, wz)), en: 'Custom GPS Pin', hi: 'पिन', color: '#38bdf8' };
      onSetWaypoint(waypoint);
    }
  });

  // Two-finger touch pinch-to-zoom
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (pinchDist !== null && d > 0) {
        zoom = Math.max(0.55, Math.min(3.4, zoom * (d / pinchDist)));
      }
      pinchDist = d;
    }
  }, { passive: false });
  canvas.addEventListener('touchend', () => { pinchDist = null; });

  function draw(px, pz, pyaw, vehicles = [], trafficDots = []) {
    if (!open) return;
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#1d2d23';
    ctx.fillRect(0, 0, w, h);

    // Subtle 1000m border
    const tl = worldToScreen(-500, -500);
    ctx.fillStyle = '#2b3830';
    ctx.fillRect(tl.sx, tl.sy, WORLD_SIZE * zoom, WORLD_SIZE * zoom);

    // Water bodies (Yamuna River, Nehar Canal, Satti Talab)
    ctx.fillStyle = '#0e7490';
    for (const wt of WATER_BODIES) {
      const p = worldToScreen(wt.x, wt.z);
      ctx.fillRect(p.sx, p.sy, wt.w * zoom, wt.h * zoom);
    }

    // Residential mohalla footprints + thin galiyan
    for (const m of MOHALLAS) {
      const p = worldToScreen(m.x - m.w * 0.5, m.z - m.d * 0.5);
      ctx.fillStyle = 'rgba(71, 85, 105, 0.55)';
      ctx.fillRect(p.sx, p.sy, m.w * zoom, m.d * zoom);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.4)';
      ctx.lineWidth = Math.max(1, 2.2 * zoom);
      const c = worldToScreen(m.x, m.z);
      ctx.beginPath();
      ctx.moveTo(p.sx, c.sy); ctx.lineTo(p.sx + m.w * zoom, c.sy);
      ctx.moveTo(c.sx, p.sy); ctx.lineTo(c.sx, p.sy + m.d * zoom);
      ctx.stroke();
    }

    // Roads (thick highways, medium main roads, thin dirt tracks)
    for (const r of ROADS) {
      const a = worldToScreen(r.x1, r.z1);
      const b = worldToScreen(r.x2, r.z2);
      ctx.strokeStyle = r.tier === 'dirt' ? '#92704a' : r.tier === 'highway' ? '#090d16' : '#1e293b';
      ctx.lineWidth = Math.max(2, r.width * zoom);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      if (r.tier === 'highway') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1, 1.5 * zoom);
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      }
    }

    // Highlight 3 Nehar canal bridges
    for (const br of CANAL_BRIDGES) {
      const p0 = worldToScreen(br.x, br.z - br.l * 0.5);
      const p1 = worldToScreen(br.x, br.z + br.l * 0.5);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(4, br.w * zoom);
      ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.stroke();
    }

    // Highlight MANDATORY 3 Elevated NH-19 Flyovers (Jalaun, Khanpur, Dayalpur)
    for (const f of FLYOVERS) {
      const halfTot = f.flatLen * 0.5 + f.rampLen;
      const p0 = worldToScreen(f.x - halfTot, f.z);
      const p1 = worldToScreen(f.x + halfTot, f.z);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(6, (f.w + 2) * zoom);
      ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.stroke();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(3, (f.w - 4) * zoom);
      ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.stroke();
    }

    // Glowing GPS route line if waypoint set!
    if (waypoint) {
      const p0 = worldToScreen(px, pz);
      const p1 = worldToScreen(waypoint.x, waypoint.z);
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(p1.sx, p1.sy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }

    // Traffic dots
    for (const td of trafficDots) {
      const p = worldToScreen(td.x, td.z);
      ctx.fillStyle = td.color;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, td.kind === 'bus' ? 4 : 2.6, 0, Math.PI * 2); ctx.fill();
    }

    // Parked drivable vehicles
    for (const v of vehicles) {
      if (v.state.occupied) continue;
      const p = worldToScreen(v.state.x, v.state.z);
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.rotate(-v.state.yaw);
      ctx.fillStyle = v.minimapColor;
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4;
      const vw = v.isBus ? 6 : 4;
      const vh = v.isBus ? 12 : 7.5;
      ctx.fillRect(-vw * 0.5, -vh * 0.5, vw, vh);
      ctx.strokeRect(-vw * 0.5, -vh * 0.5, vw, vh);
      ctx.restore();
    }

    // Non-overlapping priority-sorted labels (Landmarks first, Mohallas second)
    const placedRects = [];
    const canPlace = (x, y, rw, rh) => {
      for (const r of placedRects) {
        if (x < r.x + r.w && x + rw > r.x && y < r.y + r.h && y + rh > r.y) return false;
      }
      return true;
    };
    ctx.textAlign = 'center';
    const items = [
      ...LANDMARKS.map((l) => ({ ...l, prio: 2 })),
      ...MOHALLAS.map((m) => ({ ...m, color: '#93c5fd', prio: 1, type: 'mohalla' })),
    ];
    for (const it of items) {
      const p = worldToScreen(it.x, it.z);
      if (p.sx < -20 || p.sx > w + 20 || p.sy < -20 || p.sy > h + 20) continue;
      if (it.prio === 2) {
        ctx.fillStyle = it.color || '#facc15';
        ctx.beginPath(); ctx.arc(p.sx, p.sy, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0b1019'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.font = it.prio === 2 ? 'bold 11px "Segoe UI", Arial, sans-serif' : '600 10px "Segoe UI", Arial, sans-serif';
      const label = it.en;
      const tw = ctx.measureText(label).width + 8;
      const th = 14;
      const lx = p.sx - tw * 0.5;
      const ly = p.sy - 19;
      if (canPlace(lx, ly, tw, th)) {
        placedRects.push({ x: lx, y: ly, w: tw, h: th });
        ctx.fillStyle = it.prio === 2 ? 'rgba(9, 13, 22, 0.88)' : 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(lx, ly, tw, th);
        ctx.fillStyle = it.prio === 2 ? '#f8fafc' : '#cbd5e1';
        ctx.fillText(label, p.sx, ly + 10.5);
      }
    }

    // Live player directional arrow
    const pl = worldToScreen(px, pz);
    const angle = Math.atan2(-Math.sin(pyaw), Math.cos(pyaw));
    ctx.save();
    ctx.translate(pl.sx, pl.sy);
    ctx.rotate(angle);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 3); ctx.lineTo(-7, 8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  return {
    draw,
    setOpen,
    toggle: () => setOpen(!open),
    isOpen: () => open,
    getWaypoint: () => waypoint,
    clearWaypoint: () => { waypoint = null; onSetWaypoint(null); },
  };
}
