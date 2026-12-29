import { ROADS, WATER_BODIES, LANDMARKS, MOHALLAS, FLYOVERS } from '../data/auraiyaLocations.js';
import { createFullMap } from './fullMap.js';

/**
 * Modular GTA-Style HUD (100% synced to auraiyaLocations.js):
 * - Top-left: Brand, Controls hint, FPS, 24h Clock + Pause/Fast-Forward, Day/Night jump, Graphics Quality (LOW/MED/HIGH), SFX, TOUCH
 * - Top-right: Health, Cash (₹), 5 Wanted Stars, Bilingual Zone Banner, GPS Waypoint Distance pill
 * - Bottom-left: Fully clickable/touchable Minimap + "MAP" button (touchend + click, high z-index)
 * - Bottom-right: Radial SVG Speedometer when driving
 * - Zero-overlap Mobile Multi-Touch Controls (Horn/Exit cleanly separated from prompt bar!)
 */
export function createHUD(rootEl, callbacks = {}) {
  const {
    initialQuality = 'HIGH',
    initialTimeMode = 'day',
    initialClockText = '04:30 PM',
    onToggleMute = () => false,
    onToggleDayNight = () => 'day',
    onTogglePauseClock = () => false,
    onToggleFastForward = () => false,
    onChangeQuality = () => {},
    onEnterExit = () => {},
    onAction = () => {}, // E: Darshan / Bail
    onHornChange = () => {},
    onTouchInput = () => {},
    onSetWaypoint = () => {},
  } = callbacks;

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900);

  const starSvg = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4l2.92 6.08 6.68.93-4.86 4.68 1.18 6.63L12 17.56l-5.92 3.16 1.18-6.63L2.4 9.41l6.68-.93L12 2.4z"/></svg>`;

  rootEl.innerHTML = `
    <div class="hud-damage-flash" id="hud-damage-flash"></div>

    <div class="hud-top-left">
      <div class="hud-brand">
        <span class="hud-brand-badge">UP 79</span>
        <div>
          <div class="hud-brand-title">GTA Auraiya</div>
          <div class="hud-brand-sub">1000m Open World • Buses • Mohallas</div>
        </div>
      </div>

      <div class="hud-controls-bar">
        <span class="ctrl-item"><kbd>WASD</kbd> Move/Drive</span>
        <span class="ctrl-item"><kbd>F</kbd> Enter/Exit</span>
        <span class="ctrl-item"><kbd>Space</kbd> Jump/Drift</span>
        <span class="ctrl-item"><kbd>H</kbd> Horn</span>
        <span class="ctrl-item"><kbd>E</kbd> Interact</span>
        <span class="ctrl-item"><kbd>T</kbd> Day/Night</span>
        <span class="ctrl-item"><kbd>M</kbd> Map</span>
      </div>

      <div class="hud-fps-pill">
        <span id="hud-fps">60 FPS</span>
        <span class="hud-clock-badge" id="hud-clock">${initialClockText}</span>
        <button type="button" class="hud-sound-btn hud-clock-btn" id="hud-clock-pause" title="Pause / Resume 24h Cycle">⏸</button>
        <button type="button" class="hud-sound-btn hud-clock-btn" id="hud-clock-ff" title="Fast-Forward Time">⏩</button>
        <button type="button" class="hud-sound-btn hud-time-btn ${initialTimeMode === 'night' ? 'night' : ''}" id="hud-time-btn">${initialTimeMode === 'night' ? '🌙 NIGHT' : '☀️ DAY'}</button>
        <div class="hud-quality-group" id="hud-quality-group" role="group" aria-label="Graphics Quality">
          <button type="button" class="hud-q-btn ${initialQuality === 'LOW' ? 'active' : ''}" data-q="LOW">LOW</button>
          <button type="button" class="hud-q-btn ${initialQuality === 'MED' ? 'active' : ''}" data-q="MED">MED</button>
          <button type="button" class="hud-q-btn ${initialQuality === 'HIGH' ? 'active' : ''}" data-q="HIGH">HIGH</button>
        </div>
        <button type="button" class="hud-sound-btn" id="hud-sound-btn">SFX ON</button>
        <button type="button" class="hud-sound-btn" id="hud-touch-btn">${isTouchDevice ? 'TOUCH ON' : 'TOUCH'}</button>
      </div>
    </div>

    <div class="hud-top-right">
      <div class="hud-stats-card">
        <div class="hud-health-wrap">
          <div class="hud-health-icon"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>
          <div class="hud-health-track"><div class="hud-health-fill" id="hud-health-fill"></div></div>
          <span class="hud-health-val" id="hud-health-val">100</span>
        </div>
        <div class="hud-row"><div class="hud-cash" id="hud-cash">₹12,500</div></div>
        <div class="hud-stars" id="hud-stars">${Array.from({ length: 5 }, (_, i) => `<div class="hud-star" data-star="${i}">${starSvg}</div>`).join('')}</div>
      </div>

      <div class="hud-district-pill">
        <span class="hud-district-dot"></span>
        <span id="hud-district">Subhash Chowk</span>
      </div>
      <div class="hud-gps-pill hidden" id="hud-gps-pill">📍 <span id="hud-gps-text"></span></div>
    </div>

    <div class="hud-toast" id="hud-toast"></div>
    <div class="hud-cam-hint" id="hud-cam-hint">${isTouchDevice ? 'Drag open screen to orbit camera' : 'Click canvas to orbit • M Map • Tap Map for GPS'}</div>

    <div class="hud-prompt" id="hud-prompt">
      <span class="prompt-key" id="hud-prompt-key">F</span>
      <span id="hud-prompt-text">Enter Vehicle</span>
    </div>

    <div class="hud-bottom-left" style="pointer-events:auto; z-index:40;">
      <div class="hud-minimap-frame" id="hud-minimap-frame" role="button" tabindex="0" aria-label="Open full Auraiya map" style="pointer-events:auto;">
        <canvas class="hud-minimap-canvas" id="hud-minimap-canvas" width="240" height="240"></canvas>
        <div class="hud-minimap-north">N</div>
        <button type="button" class="hud-map-toggle-btn" id="hud-map-toggle-btn" style="pointer-events:auto; z-index:42;">MAP</button>
      </div>
    </div>

    <div class="hud-bottom-right">
      <div class="hud-speedo" id="hud-speedo">
        <div class="hud-speedo-header">
          <span class="hud-vehicle-name" id="hud-vehicle-name">WHITE SUV</span>
          <span class="hud-plate-mini" id="hud-plate-mini">UP 79 AQ 4201</span>
        </div>
        <div class="hud-speedo-svg-wrap">
          <svg class="hud-speedo-svg" viewBox="0 0 140 92">
            <path d="M 16 78 A 56 56 0 1 1 124 78" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="11" stroke-linecap="round"/>
            <path id="hud-speed-arc" d="M 16 78 A 56 56 0 1 1 124 78" fill="none" stroke="#38bdf8" stroke-width="11" stroke-linecap="round" stroke-dasharray="238" stroke-dashoffset="238"/>
          </svg>
          <div class="hud-speedo-center">
            <div class="hud-speed-num" id="hud-speed-num">0</div>
            <div class="hud-speed-unit">KM/H</div>
          </div>
        </div>
        <div class="hud-speedo-footer">
          <div class="hud-gear">GEAR <span id="hud-gear-val">N</span></div>
          <div class="hud-drift-badge" id="hud-drift-badge">DRIFT</div>
        </div>
      </div>
    </div>

    <div class="touch-layer ${isTouchDevice ? 'enabled' : ''}" id="touch-layer">
      <div class="touch-foot-left" id="touch-foot-left">
        <div class="touch-joy-base" id="touch-joy-base"><div class="touch-joy-knob" id="touch-joy-knob"></div></div>
      </div>
      <div class="touch-foot-right" id="touch-foot-right">
        <button type="button" class="touch-btn touch-darshan hidden" id="tbtn-action-foot">E<small>ACT</small></button>
        <button type="button" class="touch-btn touch-enter" id="tbtn-enter">F<small>RIDE</small></button>
        <button type="button" class="touch-btn touch-sprint" id="tbtn-sprint">RUN</button>
        <button type="button" class="touch-btn touch-jump" id="tbtn-jump">JUMP</button>
      </div>
      <div class="touch-drive-left hidden" id="touch-drive-left">
        <button type="button" class="touch-steer-btn" id="tbtn-left" aria-label="Steer Left">◀</button>
        <button type="button" class="touch-steer-btn" id="tbtn-right" aria-label="Steer Right">▶</button>
      </div>
      <div class="touch-drive-right hidden" id="touch-drive-right">
        <div class="touch-drive-row">
          <button type="button" class="touch-btn touch-horn" id="tbtn-horn">📯</button>
          <button type="button" class="touch-btn touch-exit" id="tbtn-exit">EXIT</button>
        </div>
        <div class="touch-drive-row">
          <button type="button" class="touch-btn touch-drift" id="tbtn-drift">DRIFT</button>
          <button type="button" class="touch-pedal touch-brake" id="tbtn-brake">BRK</button>
          <button type="button" class="touch-pedal touch-gas" id="tbtn-gas">GAS</button>
        </div>
      </div>
    </div>

    <div class="hud-fullmap-overlay" id="hud-fullmap-overlay" style="z-index:80;">
      <div class="hud-fullmap-card">
        <div class="hud-fullmap-header">
          <div>
            <div class="hud-fullmap-title">औरैया शहर नक्शा • AURAIYA 1000m GPS MAP (UP 79)</div>
            <div class="hud-fullmap-sub">Pinch / +/- Zoom • Drag Pan • Tap any spot to set GPS Waypoint</div>
          </div>
          <div class="hud-fullmap-actions">
            <button type="button" class="hud-map-ctrl" id="hud-map-zoom-in">+</button>
            <button type="button" class="hud-map-ctrl" id="hud-map-zoom-out">−</button>
            <button type="button" class="hud-map-ctrl" id="hud-map-reset">↺</button>
            <button type="button" class="hud-map-ctrl" id="hud-map-clear-wp">✕ GPS</button>
            <button type="button" class="hud-fullmap-close" id="hud-fullmap-close">✕ CLOSE</button>
          </div>
        </div>
        <div class="hud-fullmap-body">
          <canvas id="hud-fullmap-canvas" width="840" height="600"></canvas>
          <div class="hud-fullmap-legend">
            <span><i class="leg-dot" style="background:#facc15"></i> Chowk</span>
            <span><i class="leg-dot" style="background:#ff7a18"></i> Mandir / Pump</span>
            <span><i class="leg-dot" style="background:#ec4899"></i> Numaish Maidan</span>
            <span><i class="leg-dot" style="background:#22c55e"></i> Schools</span>
            <span><i class="leg-dot" style="background:#3b82f6"></i> Police Line</span>
            <span><i class="leg-dot" style="background:#0ea5e9"></i> Bus Stand / Water</span>
          </div>
        </div>
      </div>
    </div>
  `;

  const elHealthFill = rootEl.querySelector('#hud-health-fill');
  const elHealthVal = rootEl.querySelector('#hud-health-val');
  const elCash = rootEl.querySelector('#hud-cash');
  const elStars = Array.from(rootEl.querySelectorAll('.hud-star'));
  const elDistrict = rootEl.querySelector('#hud-district');
  const elGpsPill = rootEl.querySelector('#hud-gps-pill');
  const elGpsText = rootEl.querySelector('#hud-gps-text');
  const elPrompt = rootEl.querySelector('#hud-prompt');
  const elPromptKey = rootEl.querySelector('#hud-prompt-key');
  const elPromptText = rootEl.querySelector('#hud-prompt-text');
  const elSpeedo = rootEl.querySelector('#hud-speedo');
  const elVehicleName = rootEl.querySelector('#hud-vehicle-name');
  const elPlateMini = rootEl.querySelector('#hud-plate-mini');
  const elSpeedArc = rootEl.querySelector('#hud-speed-arc');
  const elSpeedNum = rootEl.querySelector('#hud-speed-num');
  const elGearVal = rootEl.querySelector('#hud-gear-val');
  const elDriftBadge = rootEl.querySelector('#hud-drift-badge');
  const elFps = rootEl.querySelector('#hud-fps');
  const elClock = rootEl.querySelector('#hud-clock');
  const elClockPause = rootEl.querySelector('#hud-clock-pause');
  const elClockFF = rootEl.querySelector('#hud-clock-ff');
  const elTimeBtn = rootEl.querySelector('#hud-time-btn');
  const elQualityBtns = Array.from(rootEl.querySelectorAll('.hud-q-btn'));
  const elSoundBtn = rootEl.querySelector('#hud-sound-btn');
  const elTouchBtn = rootEl.querySelector('#hud-touch-btn');
  const elToast = rootEl.querySelector('#hud-toast');
  const elCamHint = rootEl.querySelector('#hud-cam-hint');
  const elDamageFlash = rootEl.querySelector('#hud-damage-flash');
  const minimapCanvas = rootEl.querySelector('#hud-minimap-canvas');
  const mctx = minimapCanvas.getContext('2d');
  const elMinimapFrame = rootEl.querySelector('#hud-minimap-frame');
  const elMapToggleBtn = rootEl.querySelector('#hud-map-toggle-btn');

  const fullMap = createFullMap(rootEl.querySelector('#hud-fullmap-overlay'), { onSetWaypoint });

  // Reliable mobile + desktop map open handlers (touchend + click deduplicated)
  let lastMapToggle = 0;
  function handleMapOpen(e) {
    if (e) { e.preventDefault?.(); e.stopPropagation(); }
    const now = performance.now();
    if (now - lastMapToggle < 240) return;
    lastMapToggle = now;
    fullMap.toggle();
  }
  elMinimapFrame.addEventListener('touchend', handleMapOpen, { passive: false });
  elMinimapFrame.addEventListener('click', handleMapOpen);
  elMapToggleBtn.addEventListener('touchend', handleMapOpen, { passive: false });
  elMapToggleBtn.addEventListener('click', handleMapOpen);

  function setTimeModeUI(mode) {
    const isNight = mode === 'night';
    elTimeBtn.textContent = isNight ? '🌙 NIGHT' : '☀️ DAY';
    elTimeBtn.classList.toggle('night', isNight);
  }
  function setQualityUI(q) {
    elQualityBtns.forEach((b) => b.classList.toggle('active', b.dataset.q === q));
  }
  elClockPause?.addEventListener('click', (e) => {
    e.stopPropagation();
    const paused = onTogglePauseClock();
    elClockPause.textContent = paused ? '▶' : '⏸';
    elClockPause.classList.toggle('active', paused);
  });
  elClockFF?.addEventListener('click', (e) => {
    e.stopPropagation();
    const ff = onToggleFastForward();
    elClockFF.classList.toggle('active', ff);
    elClockFF.textContent = ff ? '24×' : '⏩';
  });
  elTimeBtn.addEventListener('click', (e) => { e.stopPropagation(); setTimeModeUI(onToggleDayNight()); });
  elQualityBtns.forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); setQualityUI(b.dataset.q); onChangeQuality(b.dataset.q); }));
  elSoundBtn.addEventListener('click', (e) => { e.stopPropagation(); elSoundBtn.textContent = onToggleMute() ? 'SFX OFF' : 'SFX ON'; });

  // Mobile Touch Controls
  const touchLayer = rootEl.querySelector('#touch-layer');
  const touchFootLeft = rootEl.querySelector('#touch-foot-left');
  const touchFootRight = rootEl.querySelector('#touch-foot-right');
  const touchDriveLeft = rootEl.querySelector('#touch-drive-left');
  const touchDriveRight = rootEl.querySelector('#touch-drive-right');
  const joyBase = rootEl.querySelector('#touch-joy-base');
  const joyKnob = rootEl.querySelector('#touch-joy-knob');
  const tbtnEnter = rootEl.querySelector('#tbtn-enter');
  const tbtnActionFoot = rootEl.querySelector('#tbtn-action-foot');

  let touchEnabled = isTouchDevice;
  document.body.classList.toggle('touch-active', touchEnabled);
  const touchState = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, handbrake: false };
  const emitTouch = () => onTouchInput(touchState);

  elTouchBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    touchEnabled = !touchEnabled;
    document.body.classList.toggle('touch-active', touchEnabled);
    touchLayer.classList.toggle('enabled', touchEnabled);
    elTouchBtn.textContent = touchEnabled ? 'TOUCH ON' : 'TOUCH';
    if (!touchEnabled) { Object.keys(touchState).forEach((k) => { touchState[k] = false; }); emitTouch(); }
  });

  // Analog Joystick
  let joyId = null, joyCX = 0, joyCY = 0;
  const JOY_MAX = 42;
  const resetJoy = () => {
    joyId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    touchState.forward = touchState.backward = touchState.left = touchState.right = false;
    emitTouch();
  };
  const updJoy = (cx, cy) => {
    let dx = cx - joyCX, dy = cy - joyCY;
    const d = Math.hypot(dx, dy);
    if (d > JOY_MAX) { dx = (dx / d) * JOY_MAX; dy = (dy / d) * JOY_MAX; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchState.left = dx / JOY_MAX < -0.26;
    touchState.right = dx / JOY_MAX > 0.26;
    touchState.forward = dy / JOY_MAX < -0.26;
    touchState.backward = dy / JOY_MAX > 0.26;
    emitTouch();
  };
  joyBase.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    joyId = e.pointerId; joyBase.setPointerCapture?.(e.pointerId);
    const r = joyBase.getBoundingClientRect();
    joyCX = r.left + r.width / 2; joyCY = r.top + r.height / 2;
    updJoy(e.clientX, e.clientY);
  });
  joyBase.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) { e.preventDefault(); e.stopPropagation(); updJoy(e.clientX, e.clientY); } });
  joyBase.addEventListener('pointerup', (e) => { if (e.pointerId === joyId) resetJoy(); });
  joyBase.addEventListener('pointercancel', (e) => { if (e.pointerId === joyId) resetJoy(); });

  const bindHold = (el, onD, onU) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('pressed'); el.setPointerCapture?.(e.pointerId); onD(); });
    const up = (e) => { e.preventDefault(); e.stopPropagation(); el.classList.remove('pressed'); onU(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  bindHold(rootEl.querySelector('#tbtn-sprint'), () => { touchState.sprint = true; emitTouch(); }, () => { touchState.sprint = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-jump'), () => { touchState.jump = true; emitTouch(); }, () => { touchState.jump = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-left'), () => { touchState.left = true; emitTouch(); }, () => { touchState.left = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-right'), () => { touchState.right = true; emitTouch(); }, () => { touchState.right = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-gas'), () => { touchState.forward = true; emitTouch(); }, () => { touchState.forward = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-brake'), () => { touchState.backward = true; emitTouch(); }, () => { touchState.backward = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-drift'), () => { touchState.handbrake = true; emitTouch(); }, () => { touchState.handbrake = false; emitTouch(); });
  bindHold(rootEl.querySelector('#tbtn-horn'), () => onHornChange(true), () => onHornChange(false));

  const bindTap = (el, fn) => el?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  bindTap(tbtnEnter, onEnterExit);
  bindTap(rootEl.querySelector('#tbtn-exit'), onEnterExit);
  bindTap(tbtnActionFoot, onAction);

  let toastTimer = null, flashTimer = null, lastFps = 0, frames = 0, lastMode = initialTimeMode;
  const ARC_LEN = 238;

  function showToast(msg, ms = 2400) {
    elToast.textContent = msg; elToast.classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => elToast.classList.remove('visible'), ms);
  }
  function flashDamage() {
    elDamageFlash.classList.add('visible');
    clearTimeout(flashTimer); flashTimer = setTimeout(() => elDamageFlash.classList.remove('visible'), 220);
  }

  function drawMinimap(px, pz, pyaw, vehicles, trafficDots, waypoint) {
    const w = minimapCanvas.width, h = minimapCanvas.height;
    const cx = w / 2, cy = h / 2;
    const z = 0.62;
    const tx = (wx) => (wx - px) * z;
    const tz = (wz) => (wz - pz) * z;

    mctx.fillStyle = '#203025'; mctx.fillRect(0, 0, w, h);
    mctx.save(); mctx.translate(cx, cy);

    mctx.fillStyle = '#0c73a8';
    for (const wt of WATER_BODIES) mctx.fillRect(tx(wt.x), tz(wt.z), wt.w * z, wt.h * z);
    for (const m of MOHALLAS) {
      mctx.fillStyle = 'rgba(100,116,139,0.55)';
      mctx.fillRect(tx(m.x - m.w * 0.5), tz(m.z - m.d * 0.5), m.w * z, m.d * z);
    }
    for (const r of ROADS) {
      mctx.strokeStyle = r.tier === 'dirt' ? '#92704a' : '#0f172a';
      mctx.lineWidth = Math.max(2, r.width * z);
      mctx.beginPath(); mctx.moveTo(tx(r.x1), tz(r.z1)); mctx.lineTo(tx(r.x2), tz(r.z2)); mctx.stroke();
    }
    for (const f of FLYOVERS) {
      const halfTot = f.flatLen * 0.5 + f.rampLen;
      mctx.strokeStyle = '#f59e0b';
      mctx.lineWidth = Math.max(4, f.w * z);
      mctx.beginPath(); mctx.moveTo(tx(f.x - halfTot), tz(f.z)); mctx.lineTo(tx(f.x + halfTot), tz(f.z)); mctx.stroke();
      mctx.strokeStyle = '#0f172a';
      mctx.lineWidth = Math.max(2, (f.w - 6) * z);
      mctx.beginPath(); mctx.moveTo(tx(f.x - halfTot), tz(f.z)); mctx.lineTo(tx(f.x + halfTot), tz(f.z)); mctx.stroke();
    }
    for (const l of LANDMARKS) {
      mctx.fillStyle = l.color;
      mctx.beginPath(); mctx.arc(tx(l.x), tz(l.z), 4.2, 0, Math.PI * 2); mctx.fill();
    }
    for (const td of trafficDots) {
      mctx.fillStyle = td.color;
      mctx.beginPath(); mctx.arc(tx(td.x), tz(td.z), td.kind === 'bus' ? 3 : 2, 0, Math.PI * 2); mctx.fill();
    }
    for (const v of vehicles) {
      if (v.state.occupied) continue;
      mctx.fillStyle = v.minimapColor;
      mctx.fillRect(tx(v.state.x) - 3, tz(v.state.z) - 4, 6, 8);
    }
    if (waypoint) {
      mctx.strokeStyle = '#38bdf8'; mctx.lineWidth = 3; mctx.setLineDash([6, 4]);
      mctx.beginPath(); mctx.moveTo(0, 0); mctx.lineTo(tx(waypoint.x), tz(waypoint.z)); mctx.stroke();
      mctx.setLineDash([]);
      mctx.fillStyle = '#38bdf8'; mctx.beginPath(); mctx.arc(tx(waypoint.x), tz(waypoint.z), 5, 0, Math.PI * 2); mctx.fill();
    }
    mctx.restore();

    const ang = Math.atan2(-Math.sin(pyaw), Math.cos(pyaw));
    mctx.save(); mctx.translate(cx, cy); mctx.rotate(ang);
    mctx.fillStyle = '#fff'; mctx.strokeStyle = '#0b1019'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(6, 7); mctx.lineTo(0, 3); mctx.lineTo(-6, 7); mctx.closePath();
    mctx.fill(); mctx.stroke(); mctx.restore();
  }

  function update({ now, player, activeVehicle, nearbyVehicle, actionPrompt, vehicles, trafficDots, zone, timeMode, timeText, phaseLabel }) {
    if (timeMode && timeMode !== lastMode) { lastMode = timeMode; setTimeModeUI(timeMode); }
    if (timeText && elClock) {
      elClock.textContent = phaseLabel ? `${timeText} • ${phaseLabel}` : timeText;
    }
    frames++;
    if (now - lastFps > 500) {
      elFps.textContent = `${Math.round((frames * 1000) / (now - lastFps))} FPS`;
      frames = 0; lastFps = now;
    }

    const hp = Math.max(0, Math.min(100, Math.round(player.state.health)));
    elHealthFill.style.width = `${hp}%`;
    elHealthFill.classList.toggle('low', hp < 35);
    elHealthVal.textContent = `${hp}`;
    elCash.textContent = `₹${player.state.cash.toLocaleString('en-IN')}`;
    elStars.forEach((el, i) => el.classList.toggle('active', i < player.state.stars));
    elDistrict.textContent = zone ? `${zone.hi} • ${zone.en}` : 'Auraiya • UP 79';

    touchFootLeft.classList.toggle('hidden', !!activeVehicle);
    touchFootRight.classList.toggle('hidden', !!activeVehicle);
    touchDriveLeft.classList.toggle('hidden', !activeVehicle);
    touchDriveRight.classList.toggle('hidden', !activeVehicle);
    tbtnEnter.classList.toggle('glow', !!nearbyVehicle);
    tbtnActionFoot.classList.toggle('hidden', !actionPrompt);

    // Zero-overlap prompt pill: when mobile touch driving is active, hide driving prompt so Horn/Exit stay clear!
    if (actionPrompt) {
      elPromptKey.textContent = 'E';
      elPromptText.textContent = actionPrompt;
      elPrompt.classList.add('visible');
    } else if (activeVehicle && !touchEnabled) {
      elPromptKey.textContent = 'F';
      elPromptText.textContent = `Exit ${activeVehicle.name} • H Horn • Space Drift`;
      elPrompt.classList.add('visible');
    } else if (nearbyVehicle && !activeVehicle) {
      elPromptKey.textContent = 'F';
      elPromptText.textContent = `Enter ${nearbyVehicle.name} (${nearbyVehicle.plate})`;
      elPrompt.classList.add('visible');
    } else {
      elPrompt.classList.remove('visible');
    }

    if (activeVehicle) {
      elSpeedo.classList.add('visible');
      const kmh = Math.round(Math.abs(activeVehicle.state.speed) * 3.6);
      const maxKmh = Math.round(activeVehicle.maxSpeed * 3.6);
      elVehicleName.textContent = activeVehicle.name;
      elPlateMini.textContent = activeVehicle.plate;
      elPlateMini.classList.toggle('commercial', !!activeVehicle.isCommercial);
      elSpeedNum.textContent = `${kmh}`;
      elSpeedArc.style.strokeDashoffset = `${ARC_LEN * (1 - Math.min(1, kmh / maxKmh))}`;
      elGearVal.textContent = activeVehicle.state.speed < -0.6 ? 'R' : kmh === 0 ? 'N' : kmh < 30 ? '1' : kmh < 60 ? '2' : '3';
      elDriftBadge.classList.toggle('active', activeVehicle.state.drifting && kmh > 14);
    } else {
      elSpeedo.classList.remove('visible');
    }

    const px = activeVehicle ? activeVehicle.state.x : player.state.x;
    const pz = activeVehicle ? activeVehicle.state.z : player.state.z;
    const pyaw = activeVehicle ? activeVehicle.state.yaw : player.state.yaw;
    const wp = fullMap.getWaypoint();
    if (wp) {
      const dist = Math.round(Math.hypot(wp.x - px, wp.z - pz));
      elGpsPill.classList.remove('hidden');
      elGpsText.textContent = `${wp.en} • ${dist}m`;
    } else {
      elGpsPill.classList.add('hidden');
    }
    drawMinimap(px, pz, pyaw, vehicles, trafficDots, wp);
    fullMap.draw(px, pz, pyaw, vehicles, trafficDots);
  }

  return {
    update, showToast, flashDamage,
    hideCamHint: () => elCamHint.classList.add('hidden'),
    setTimeMode: setTimeModeUI,
    setQuality: setQualityUI,
    toggleFullMap: () => fullMap.toggle(),
    isFullMapOpen: () => fullMap.isOpen(),
    isTouchEnabled: () => touchEnabled,
    getWaypoint: () => fullMap.getWaypoint(),
    clearWaypoint: () => fullMap.clearWaypoint(),
  };
}
