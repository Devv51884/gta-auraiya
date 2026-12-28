/**
 * GTA-style HUD manager:
 * - Top-right: Health, Cash (₹), Wanted Stars, District pill
 * - Top-left: Title, controls hint, FPS, SFX toggle, TOUCH toggle (auto-on for mobile!)
 * - Bottom-left: Live 2D minimap with AI traffic dots, Mandirs, Tilak Stadium, Shergarh Ghat, Satti Talab & MAP button
 * - Bottom-right: Radial SVG speedometer when driving
 * - Full Auraiya City Map modal (Tab / MAP button)
 * - Native multi-touch mobile controls (Analog Joystick on foot + Steering/Pedals when driving!)
 */
export function createHUD(rootEl, worldMinimapData, callbacks = {}) {
  const {
    initialQuality = 'MED',
    initialTimeMode = 'day',
    onToggleMute = () => false,
    onToggleDayNight = () => 'day',
    onChangeQuality = () => {},
    onEnterExit = () => {},
    onDarshan = () => {},
    onHornChange = () => {},
    onTouchInput = () => {},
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
          <div class="hud-brand-sub">PBR Engine • Mandirs • Traffic</div>
        </div>
      </div>

      <div class="hud-controls-bar">
        <span class="ctrl-item"><kbd>WASD</kbd> Move/Drive</span>
        <span class="ctrl-item"><kbd>Shift</kbd> Sprint</span>
        <span class="ctrl-item"><kbd>F</kbd> Vehicle</span>
        <span class="ctrl-item"><kbd>Space</kbd> Jump/Drift</span>
        <span class="ctrl-item"><kbd>H</kbd> Horn</span>
        <span class="ctrl-item"><kbd>E</kbd> Darshan</span>
        <span class="ctrl-item"><kbd>T</kbd> Day/Night</span>
        <span class="ctrl-item"><kbd>M</kbd> Map</span>
      </div>

      <div class="hud-fps-pill">
        <span id="hud-fps">60 FPS</span>
        <button type="button" class="hud-sound-btn hud-time-btn ${initialTimeMode === 'night' ? 'night' : ''}" id="hud-time-btn" title="Toggle Day / Night (T)">${initialTimeMode === 'night' ? '🌙 NIGHT' : '☀️ DAY'}</button>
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
          <div class="hud-health-icon" aria-label="Health">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          </div>
          <div class="hud-health-track">
            <div class="hud-health-fill" id="hud-health-fill"></div>
          </div>
          <span class="hud-health-val" id="hud-health-val">100</span>
        </div>

        <div class="hud-row">
          <div class="hud-cash" id="hud-cash">₹12,500</div>
        </div>

        <div class="hud-stars" id="hud-stars" aria-label="Wanted level">
          ${Array.from({ length: 5 }, (_, i) => `<div class="hud-star" data-star="${i}">${starSvg}</div>`).join('')}
        </div>
      </div>

      <div class="hud-district-pill">
        <span class="hud-district-dot"></span>
        <span id="hud-district">Subhash Chowk</span>
      </div>
    </div>

    <div class="hud-toast" id="hud-toast"></div>
    <div class="hud-cam-hint" id="hud-cam-hint">${isTouchDevice ? 'Drag open screen to orbit camera' : 'Click canvas to orbit • M Map'}</div>

    <div class="hud-prompt" id="hud-prompt">
      <span class="prompt-key" id="hud-prompt-key">F</span>
      <span id="hud-prompt-text">Enter Vehicle</span>
    </div>

    <div class="hud-bottom-left">
      <div class="hud-minimap-frame" id="hud-minimap-frame" role="button" tabindex="0" aria-label="Open full Auraiya map">
        <canvas class="hud-minimap-canvas" id="hud-minimap-canvas" width="240" height="240"></canvas>
        <div class="hud-minimap-north">N</div>
        <button type="button" class="hud-map-toggle-btn" id="hud-map-toggle-btn" title="Open Full Auraiya Map (M)">MAP</button>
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

    <!-- Mobile Multi-Touch Controls Layer -->
    <div class="touch-layer ${isTouchDevice ? 'enabled' : ''}" id="touch-layer">
      <!-- On-Foot Left: Analog Joystick -->
      <div class="touch-foot-left" id="touch-foot-left">
        <div class="touch-joy-base" id="touch-joy-base">
          <div class="touch-joy-knob" id="touch-joy-knob"></div>
        </div>
      </div>

      <!-- On-Foot Right: Sprint / Jump / Enter / Darshan -->
      <div class="touch-foot-right" id="touch-foot-right">
        <button type="button" class="touch-btn touch-darshan hidden" id="tbtn-darshan-foot">ॐ<small>DARSHAN</small></button>
        <button type="button" class="touch-btn touch-enter" id="tbtn-enter">F<small>RIDE</small></button>
        <button type="button" class="touch-btn touch-sprint" id="tbtn-sprint">RUN</button>
        <button type="button" class="touch-btn touch-jump" id="tbtn-jump">JUMP</button>
      </div>

      <!-- Driving Left: Big Steering Arrows -->
      <div class="touch-drive-left hidden" id="touch-drive-left">
        <button type="button" class="touch-steer-btn" id="tbtn-left" aria-label="Steer Left">◀</button>
        <button type="button" class="touch-steer-btn" id="tbtn-right" aria-label="Steer Right">▶</button>
      </div>

      <!-- Driving Right: Gas / Brake / Drift / Horn / Exit / Darshan -->
      <div class="touch-drive-right hidden" id="touch-drive-right">
        <div class="touch-drive-row">
          <button type="button" class="touch-btn touch-darshan hidden" id="tbtn-darshan-drive">ॐ</button>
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

    <!-- Full Auraiya City Map Modal (toggle with M, Tab, minimap box, or MAP button) -->
    <div class="hud-fullmap-overlay" id="hud-fullmap-overlay">
      <div class="hud-fullmap-card">
        <div class="hud-fullmap-header">
          <div>
            <div class="hud-fullmap-title">औरैया शहर नक्शा • AURAIYA CITY MAP (UP 79)</div>
            <div class="hud-fullmap-sub">Subhash Chowk • Sanjay Gate • Jalaun Road • Mandir • Main Market</div>
          </div>
          <button type="button" class="hud-fullmap-close" id="hud-fullmap-close" aria-label="Close map">✕ CLOSE</button>
        </div>
        <div class="hud-fullmap-body">
          <canvas id="hud-fullmap-canvas" width="760" height="580"></canvas>
          <div class="hud-fullmap-legend">
            <span><i class="leg-dot" style="background:#ff7a18"></i> Mandir</span>
            <span><i class="leg-dot" style="background:#facc15"></i> Chowk / Ghat</span>
            <span><i class="leg-dot" style="background:#ef4444"></i> Hospital</span>
            <span><i class="leg-dot" style="background:#38bdf8"></i> Bus Stand</span>
            <span><i class="leg-dot" style="background:#22c55e"></i> Mandi / Stadium</span>
            <span><i class="leg-dot" style="background:#0ea5e9"></i> Yamuna / Satti Talab</span>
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
  const elTimeBtn = rootEl.querySelector('#hud-time-btn');
  const elQualityBtns = Array.from(rootEl.querySelectorAll('.hud-q-btn'));
  const elSoundBtn = rootEl.querySelector('#hud-sound-btn');
  const elTouchBtn = rootEl.querySelector('#hud-touch-btn');
  const elToast = rootEl.querySelector('#hud-toast');
  const elCamHint = rootEl.querySelector('#hud-cam-hint');
  const elDamageFlash = rootEl.querySelector('#hud-damage-flash');
  const minimapCanvas = rootEl.querySelector('#hud-minimap-canvas');
  const mctx = minimapCanvas.getContext('2d');
  const elMapToggleBtn = rootEl.querySelector('#hud-map-toggle-btn');
  const elFullMapOverlay = rootEl.querySelector('#hud-fullmap-overlay');
  const elFullMapClose = rootEl.querySelector('#hud-fullmap-close');
  const fullMapCanvas = rootEl.querySelector('#hud-fullmap-canvas');
  const fmctx = fullMapCanvas.getContext('2d');

  // Touch layer refs
  const touchLayer = rootEl.querySelector('#touch-layer');
  const touchFootLeft = rootEl.querySelector('#touch-foot-left');
  const touchFootRight = rootEl.querySelector('#touch-foot-right');
  const touchDriveLeft = rootEl.querySelector('#touch-drive-left');
  const touchDriveRight = rootEl.querySelector('#touch-drive-right');
  const joyBase = rootEl.querySelector('#touch-joy-base');
  const joyKnob = rootEl.querySelector('#touch-joy-knob');
  const tbtnEnter = rootEl.querySelector('#tbtn-enter');
  const tbtnDarshanFoot = rootEl.querySelector('#tbtn-darshan-foot');
  const tbtnDarshanDrive = rootEl.querySelector('#tbtn-darshan-drive');

  let touchEnabled = isTouchDevice;
  document.body.classList.toggle('touch-active', touchEnabled);
  const touchState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
    handbrake: false,
  };

  function emitTouchState() {
    onTouchInput(touchState);
  }

  // Toggle mobile touch overlay manually (great on desktop preview too!)
  elTouchBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    touchEnabled = !touchEnabled;
    document.body.classList.toggle('touch-active', touchEnabled);
    touchLayer.classList.toggle('enabled', touchEnabled);
    elTouchBtn.textContent = touchEnabled ? 'TOUCH ON' : 'TOUCH';
    if (!touchEnabled) {
      Object.keys(touchState).forEach((k) => { touchState[k] = false; });
      emitTouchState();
    }
  });

  // Analog Joystick with Pointer Capture (multi-touch safe!)
  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  const JOY_MAX = 42;

  function resetJoy() {
    joyPointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    touchState.forward = false;
    touchState.backward = false;
    touchState.left = false;
    touchState.right = false;
    emitTouchState();
  }

  joyBase.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    joyPointerId = e.pointerId;
    joyBase.setPointerCapture?.(e.pointerId);
    const rect = joyBase.getBoundingClientRect();
    joyCenterX = rect.left + rect.width / 2;
    joyCenterY = rect.top + rect.height / 2;
    updateJoy(e.clientX, e.clientY);
  });

  function updateJoy(cx, cy) {
    let dx = cx - joyCenterX;
    let dy = cy - joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX) {
      dx = (dx / dist) * JOY_MAX;
      dy = (dy / dist) * JOY_MAX;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / JOY_MAX;
    const ny = dy / JOY_MAX;
    touchState.left = nx < -0.26;
    touchState.right = nx > 0.26;
    touchState.forward = ny < -0.26;
    touchState.backward = ny > 0.26;
    emitTouchState();
  }

  joyBase.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  });
  joyBase.addEventListener('pointerup', (e) => { if (e.pointerId === joyPointerId) resetJoy(); });
  joyBase.addEventListener('pointercancel', (e) => { if (e.pointerId === joyPointerId) resetJoy(); });

  // Helper to bind hold buttons safely with multi-touch pointer capture
  function bindHoldButton(el, onDown, onUp) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('pressed');
      el.setPointerCapture?.(e.pointerId);
      onDown();
    };
    const up = (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('pressed');
      onUp();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  bindHoldButton(rootEl.querySelector('#tbtn-sprint'), () => { touchState.sprint = true; emitTouchState(); }, () => { touchState.sprint = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-jump'), () => { touchState.jump = true; emitTouchState(); }, () => { touchState.jump = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-left'), () => { touchState.left = true; emitTouchState(); }, () => { touchState.left = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-right'), () => { touchState.right = true; emitTouchState(); }, () => { touchState.right = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-gas'), () => { touchState.forward = true; emitTouchState(); }, () => { touchState.forward = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-brake'), () => { touchState.backward = true; emitTouchState(); }, () => { touchState.backward = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-drift'), () => { touchState.handbrake = true; emitTouchState(); }, () => { touchState.handbrake = false; emitTouchState(); });
  bindHoldButton(rootEl.querySelector('#tbtn-horn'), () => onHornChange(true), () => onHornChange(false));

  // Tap action buttons
  const bindTap = (el, fn) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('pressed');
      fn();
    });
    el.addEventListener('pointerup', () => el.classList.remove('pressed'));
    el.addEventListener('pointercancel', () => el.classList.remove('pressed'));
  };
  bindTap(tbtnEnter, onEnterExit);
  bindTap(rootEl.querySelector('#tbtn-exit'), onEnterExit);
  bindTap(tbtnDarshanFoot, onDarshan);
  bindTap(tbtnDarshanDrive, onDarshan);

  // Full map modal logic (entire minimap frame + MAP button are touch/click friendly!)
  const elMinimapFrame = rootEl.querySelector('#hud-minimap-frame');
  let fullMapOpen = false;
  let lastMapToggleAt = 0;
  function setFullMapOpen(open) {
    fullMapOpen = open;
    elFullMapOverlay.classList.toggle('visible', open);
    if (open && document.pointerLockElement) document.exitPointerLock?.();
  }
  function triggerMapToggle(e) {
    if (e) {
      e.preventDefault?.();
      e.stopPropagation();
    }
    const now = performance.now();
    if (now - lastMapToggleAt < 220) return;
    lastMapToggleAt = now;
    setFullMapOpen(!fullMapOpen);
  }
  elMinimapFrame.addEventListener('pointerup', triggerMapToggle);
  elMinimapFrame.addEventListener('click', triggerMapToggle);
  elMapToggleBtn.addEventListener('pointerup', triggerMapToggle);
  elMapToggleBtn.addEventListener('click', triggerMapToggle);
  elFullMapClose.addEventListener('click', (e) => { e.stopPropagation(); setFullMapOpen(false); });
  elFullMapClose.addEventListener('pointerup', (e) => { e.stopPropagation(); setFullMapOpen(false); });
  elFullMapOverlay.addEventListener('click', (e) => { if (e.target === elFullMapOverlay) setFullMapOpen(false); });

  function setTimeModeUI(mode) {
    const isNight = mode === 'night';
    elTimeBtn.textContent = isNight ? '🌙 NIGHT' : '☀️ DAY';
    elTimeBtn.classList.toggle('night', isNight);
  }

  function setQualityUI(q) {
    elQualityBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.q === q);
    });
  }

  elTimeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextMode = onToggleDayNight();
    setTimeModeUI(nextMode);
  });

  elQualityBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const q = btn.dataset.q;
      setQualityUI(q);
      onChangeQuality(q);
    });
  });

  elSoundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    elSoundBtn.textContent = onToggleMute() ? 'SFX OFF' : 'SFX ON';
  });

  const ARC_LEN = 238;
  let toastTimer = null;
  let flashTimer = null;
  let lastDistrict = '';
  let lastFpsUpdate = 0;
  let frameCounter = 0;

  function showToast(msg, duration = 2400) {
    elToast.textContent = msg;
    elToast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('visible'), duration);
  }

  function flashDamage() {
    elDamageFlash.classList.add('visible');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => elDamageFlash.classList.remove('visible'), 220);
  }

  function hideCamHint() {
    elCamHint.classList.add('hidden');
  }

  function drawLandmarkIcon(ctx, type, x, y, size = 5) {
    ctx.save();
    ctx.translate(x, y);
    if (type === 'mandir') {
      ctx.fillStyle = '#ff7a18';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -size - 1.5);
      ctx.lineTo(size, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (type === 'hospital') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -size * 0.65, 3, size * 1.3);
      ctx.fillRect(-size * 0.65, -1.5, size * 1.3, 3);
    } else if (type === 'bus') {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-size, -size * 0.75, size * 2, size * 1.5);
      ctx.strokeRect(-size, -size * 0.75, size * 2, size * 1.5);
    } else if (type === 'mandi' || type === 'stadium') {
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = type === 'stadium' ? '#ffffff' : '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (type === 'gate') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-size, -size * 0.45, size * 2, size * 0.9);
    }
    ctx.restore();
  }

  function drawMinimap(px, pz, pyaw, vehicles, trafficDots = []) {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const zoom = 1.18;

    mctx.fillStyle = '#233126';
    mctx.fillRect(0, 0, w, h);

    mctx.save();
    mctx.translate(cx, cy);
    const tx = (wx) => (wx - px) * zoom;
    const tz = (wz) => (wz - pz) * zoom;

    mctx.fillStyle = '#323a35';
    mctx.fillRect(tx(-124), tz(-92), 248 * zoom, 186 * zoom);

    if (worldMinimapData.water) {
      mctx.fillStyle = '#0c73a8';
      for (const wt of worldMinimapData.water) {
        mctx.fillRect(tx(wt.x), tz(wt.z), wt.w * zoom, wt.h * zoom);
      }
    }

    for (const b of worldMinimapData.buildings) {
      mctx.fillStyle = '#475569';
      mctx.fillRect(tx(b.x - b.w / 2), tz(b.z - b.d / 2), b.w * zoom, b.d * zoom);
    }

    for (const r of worldMinimapData.roads) {
      mctx.fillStyle = r.highway ? '#0f172a' : '#1f2937';
      mctx.fillRect(tx(r.x), tz(r.z), r.w * zoom, r.h * zoom);
      if (r.highway) {
        mctx.strokeStyle = '#facc15';
        mctx.lineWidth = 1.4;
        mctx.beginPath();
        mctx.moveTo(tx(r.x), tz(r.z + r.h / 2));
        mctx.lineTo(tx(r.x + r.w), tz(r.z + r.h / 2));
        mctx.stroke();
      }
    }

    const rb = worldMinimapData.roundabout;
    mctx.fillStyle = '#1f2937';
    mctx.beginPath();
    mctx.arc(tx(rb.x), tz(rb.z), rb.outerR * zoom, 0, Math.PI * 2);
    mctx.fill();
    mctx.fillStyle = '#15803d';
    mctx.beginPath();
    mctx.arc(tx(rb.x), tz(rb.z), rb.innerR * zoom, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = '#f59e0b';
    mctx.lineWidth = 1.5;
    mctx.stroke();

    if (worldMinimapData.secondaryRoundabout) {
      const rb2 = worldMinimapData.secondaryRoundabout;
      mctx.fillStyle = '#1f2937';
      mctx.beginPath();
      mctx.arc(tx(rb2.x), tz(rb2.z), rb2.outerR * zoom, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = '#15803d';
      mctx.beginPath();
      mctx.arc(tx(rb2.x), tz(rb2.z), rb2.innerR * zoom, 0, Math.PI * 2);
      mctx.fill();
    }

    for (const lm of worldMinimapData.landmarks || []) {
      if (lm.type === 'chowk' || lm.type === 'water') continue;
      drawLandmarkIcon(mctx, lm.type, tx(lm.x), tz(lm.z), 4.6);
    }

    // Moving AI traffic dots
    for (const td of trafficDots) {
      mctx.fillStyle = td.color;
      mctx.beginPath();
      mctx.arc(tx(td.x), tz(td.z), td.kind === 'bus' ? 3.2 : 2.3, 0, Math.PI * 2);
      mctx.fill();
    }

    // Drivable starter vehicles
    for (const v of vehicles) {
      if (v.state.occupied) continue;
      mctx.save();
      mctx.translate(tx(v.state.x), tz(v.state.z));
      mctx.rotate(-v.state.yaw);
      mctx.fillStyle = v.minimapColor;
      mctx.strokeStyle = '#0b1019';
      mctx.lineWidth = 1.3;
      mctx.fillRect(-3.4, -5.2, 6.8, 10.4);
      mctx.strokeRect(-3.4, -5.2, 6.8, 10.4);
      mctx.restore();
    }

    mctx.restore();

    const angle = Math.atan2(-Math.sin(pyaw), Math.cos(pyaw));
    mctx.save();
    mctx.translate(cx, cy);
    mctx.rotate(angle);
    const grad = mctx.createRadialGradient(0, 0, 2, 0, 0, 38);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    mctx.fillStyle = grad;
    mctx.beginPath();
    mctx.moveTo(0, 0);
    mctx.arc(0, 0, 38, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    mctx.closePath();
    mctx.fill();

    mctx.fillStyle = '#ffffff';
    mctx.strokeStyle = '#0b1019';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.moveTo(0, -9);
    mctx.lineTo(7, 7);
    mctx.lineTo(0, 3.5);
    mctx.lineTo(-7, 7);
    mctx.closePath();
    mctx.fill();
    mctx.stroke();
    mctx.restore();

    mctx.strokeStyle = 'rgba(255,255,255,0.14)';
    mctx.lineWidth = 2;
    mctx.strokeRect(1, 1, w - 2, h - 2);
  }

  function drawFullMap(px, pz, pyaw, vehicles, trafficDots = []) {
    const w = fullMapCanvas.width;
    const h = fullMapCanvas.height;
    const scale = 2.02;
    const ox = w / 2;
    const oy = h / 2 + 12;
    const tx = (wx) => ox + wx * scale;
    const tz = (wz) => oy + wz * scale;

    fmctx.fillStyle = '#243526';
    fmctx.fillRect(0, 0, w, h);

    fmctx.fillStyle = '#334155';
    fmctx.fillRect(tx(-124), tz(-92), 248 * scale, 186 * scale);

    fmctx.fillStyle = '#0e7490';
    for (const wt of worldMinimapData.water || []) {
      fmctx.fillRect(tx(wt.x), tz(wt.z), wt.w * scale, wt.h * scale);
    }

    for (const b of worldMinimapData.buildings) {
      fmctx.fillStyle = '#475569';
      fmctx.fillRect(tx(b.x - b.w / 2), tz(b.z - b.d / 2), b.w * scale, b.d * scale);
    }

    for (const r of worldMinimapData.roads) {
      fmctx.fillStyle = r.highway ? '#090d16' : '#1e293b';
      fmctx.fillRect(tx(r.x), tz(r.z), r.w * scale, r.h * scale);
      if (r.highway) {
        fmctx.strokeStyle = '#facc15';
        fmctx.lineWidth = 2;
        fmctx.beginPath();
        fmctx.moveTo(tx(r.x), tz(r.z + r.h / 2));
        fmctx.lineTo(tx(r.x + r.w), tz(r.z + r.h / 2));
        fmctx.stroke();
      }
    }

    const rb = worldMinimapData.roundabout;
    fmctx.fillStyle = '#1e293b';
    fmctx.beginPath();
    fmctx.arc(tx(rb.x), tz(rb.z), rb.outerR * scale, 0, Math.PI * 2);
    fmctx.fill();
    fmctx.fillStyle = '#16a34a';
    fmctx.beginPath();
    fmctx.arc(tx(rb.x), tz(rb.z), rb.innerR * scale, 0, Math.PI * 2);
    fmctx.fill();

    const rb2 = worldMinimapData.secondaryRoundabout;
    if (rb2) {
      fmctx.fillStyle = '#1e293b';
      fmctx.beginPath();
      fmctx.arc(tx(rb2.x), tz(rb2.z), rb2.outerR * scale, 0, Math.PI * 2);
      fmctx.fill();
      fmctx.fillStyle = '#16a34a';
      fmctx.beginPath();
      fmctx.arc(tx(rb2.x), tz(rb2.z), rb2.innerR * scale, 0, Math.PI * 2);
      fmctx.fill();
    }

    fmctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    fmctx.fillStyle = '#fde047';
    fmctx.textAlign = 'center';
    fmctx.fillText('↑ PHAPHUND / DIBIYAPUR', tx(0), tz(-126));
    fmctx.fillText('↓ JALAUN ROAD', tx(-6), tz(128));
    fmctx.textAlign = 'left';
    fmctx.fillText('← ETAWAH (NH-19)', tx(-152), tz(17));
    fmctx.textAlign = 'right';
    fmctx.fillText('KANPUR (NH-19) →', tx(152), tz(17));

    fmctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    fmctx.textAlign = 'center';
    for (const lm of worldMinimapData.landmarks || []) {
      const lx = tx(lm.x);
      const ly = tz(lm.z);
      if (lm.type !== 'water' && lm.type !== 'chowk') {
        drawLandmarkIcon(fmctx, lm.type, lx, ly, 6.5);
      }
      const labelY =
        lm.label === 'Satti Talab' ||
        lm.label === 'Naveen Mandi' ||
        lm.label === 'Shergarh Ghat' ||
        lm.label === 'Sanjay Gate' ||
        lm.label === 'Mandir (Badi Devi)'
          ? ly - 11
          : lm.label === 'Main Market'
          ? ly + 18
          : ly + 20;
      fmctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
      const tw = fmctx.measureText(lm.label).width + 10;
      fmctx.fillRect(lx - tw / 2, labelY - 12, tw, 16);
      fmctx.fillStyle = lm.type === 'mandir' ? '#fed7aa' : lm.type === 'water' ? '#bae6fd' : '#f8fafc';
      fmctx.fillText(lm.label, lx, labelY);
    }

    for (const td of trafficDots) {
      fmctx.fillStyle = td.color;
      fmctx.beginPath();
      fmctx.arc(tx(td.x), tz(td.z), td.kind === 'bus' ? 4 : 3, 0, Math.PI * 2);
      fmctx.fill();
    }

    for (const v of vehicles) {
      if (v.state.occupied) continue;
      fmctx.save();
      fmctx.translate(tx(v.state.x), tz(v.state.z));
      fmctx.rotate(-v.state.yaw);
      fmctx.fillStyle = v.minimapColor;
      fmctx.strokeStyle = '#0f172a';
      fmctx.lineWidth = 1.5;
      fmctx.fillRect(-4.5, -7, 9, 14);
      fmctx.strokeRect(-4.5, -7, 9, 14);
      fmctx.restore();
    }

    const angle = Math.atan2(-Math.sin(pyaw), Math.cos(pyaw));
    fmctx.save();
    fmctx.translate(tx(px), tz(pz));
    fmctx.rotate(angle);
    fmctx.fillStyle = '#38bdf8';
    fmctx.strokeStyle = '#ffffff';
    fmctx.lineWidth = 2;
    fmctx.beginPath();
    fmctx.moveTo(0, -11);
    fmctx.lineTo(8, 9);
    fmctx.lineTo(0, 4);
    fmctx.lineTo(-8, 9);
    fmctx.closePath();
    fmctx.fill();
    fmctx.stroke();
    fmctx.restore();
  }

  let lastTimeMode = initialTimeMode;
  function update({ now, player, activeVehicle, nearbyVehicle, nearbyMandir, vehicles, trafficDots, district, timeMode }) {
    if (timeMode && timeMode !== lastTimeMode) {
      lastTimeMode = timeMode;
      setTimeModeUI(timeMode);
    }
    frameCounter++;
    if (now - lastFpsUpdate > 500) {
      elFps.textContent = `${Math.round((frameCounter * 1000) / (now - lastFpsUpdate))} FPS`;
      frameCounter = 0;
      lastFpsUpdate = now;
    }

    const hp = Math.max(0, Math.min(100, Math.round(player.state.health)));
    elHealthFill.style.width = `${hp}%`;
    elHealthFill.classList.toggle('low', hp < 35);
    elHealthVal.textContent = `${hp}`;
    elCash.textContent = `₹${player.state.cash.toLocaleString('en-IN')}`;
    elStars.forEach((el, i) => el.classList.toggle('active', i < player.state.stars));

    if (district !== lastDistrict) {
      lastDistrict = district;
      elDistrict.textContent = district;
    }

    // Swap mobile touch layouts cleanly between on-foot and driving
    touchFootLeft.classList.toggle('hidden', !!activeVehicle);
    touchFootRight.classList.toggle('hidden', !!activeVehicle);
    touchDriveLeft.classList.toggle('hidden', !activeVehicle);
    touchDriveRight.classList.toggle('hidden', !activeVehicle);

    tbtnEnter.classList.toggle('glow', !!nearbyVehicle);
    tbtnDarshanFoot.classList.toggle('hidden', !nearbyMandir);
    tbtnDarshanDrive.classList.toggle('hidden', !nearbyMandir);

    // Context prompt priority: Mandir Darshan > Vehicle Enter > Desktop-only Driving hint
    // (When mobile touch controls are active, dedicated EXIT/HORN/DRIFT buttons replace the bottom pill so zero overlap!)
    if (nearbyMandir) {
      elPromptKey.textContent = 'E';
      elPromptText.textContent = `Darshan & Prasad — ${nearbyMandir.name}`;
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
      const pct = Math.min(1, kmh / maxKmh);
      elVehicleName.textContent = activeVehicle.name;
      elPlateMini.textContent = activeVehicle.plate;
      elPlateMini.classList.toggle('commercial', activeVehicle.isCommercial);
      elSpeedNum.textContent = `${kmh}`;
      elSpeedArc.style.strokeDashoffset = `${ARC_LEN * (1 - pct)}`;
      elSpeedArc.style.stroke = pct > 0.78 ? '#f97316' : activeVehicle.isCommercial ? '#facc15' : '#38bdf8';

      let gear = 'N';
      if (activeVehicle.state.speed < -0.6) gear = 'R';
      else if (kmh > 0) gear = activeVehicle.isCommercial ? 'D' : kmh < 28 ? '1' : kmh < 56 ? '2' : kmh < 84 ? '3' : '4';
      elGearVal.textContent = gear;
      elDriftBadge.classList.toggle('active', activeVehicle.state.drifting && kmh > 14);
    } else {
      elSpeedo.classList.remove('visible');
    }

    const px = activeVehicle ? activeVehicle.state.x : player.state.x;
    const pz = activeVehicle ? activeVehicle.state.z : player.state.z;
    const pyaw = activeVehicle ? activeVehicle.state.yaw : player.state.yaw;
    drawMinimap(px, pz, pyaw, vehicles, trafficDots);
    if (fullMapOpen) drawFullMap(px, pz, pyaw, vehicles, trafficDots);
  }

  return {
    update,
    showToast,
    flashDamage,
    hideCamHint,
    toggleFullMap: () => setFullMapOpen(!fullMapOpen),
    isFullMapOpen: () => fullMapOpen,
    isTouchEnabled: () => touchEnabled,
  };
}
