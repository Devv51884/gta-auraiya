/**
 * Dedicated Mobile Multi-Touch Controls Controller.
 * Extracted cleanly from hud.js so joystick, steering pads, pedals, horn, drift,
 * sprint, jump, and RIDE/EXIT never interfere with free-look camera touch drags.
 */
export function createMobileControls(rootEl, { isTouchDevice = false, onTouchInput = () => {}, onEnterExit = () => {}, onAction = () => {}, onHornChange = () => {} } = {}) {
  const touchLayer = rootEl.querySelector('#touch-layer');
  const touchFootLeft = rootEl.querySelector('#touch-foot-left');
  const touchFootRight = rootEl.querySelector('#touch-foot-right');
  const touchDriveLeft = rootEl.querySelector('#touch-drive-left');
  const touchDriveRight = rootEl.querySelector('#touch-drive-right');
  const joyBase = rootEl.querySelector('#touch-joy-base');
  const joyKnob = rootEl.querySelector('#touch-joy-knob');
  const tbtnEnter = rootEl.querySelector('#tbtn-enter');
  const tbtnActionFoot = rootEl.querySelector('#tbtn-action-foot');
  const elTouchBtn = rootEl.querySelector('#hud-touch-btn');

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
  const emitTouch = () => onTouchInput(touchState);

  if (elTouchBtn) {
    elTouchBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      touchEnabled = !touchEnabled;
      document.body.classList.toggle('touch-active', touchEnabled);
      touchLayer?.classList.toggle('enabled', touchEnabled);
      elTouchBtn.textContent = touchEnabled ? 'TOUCH ON' : 'TOUCH';
      if (!touchEnabled) {
        Object.keys(touchState).forEach((k) => { touchState[k] = false; });
        emitTouch();
      }
    });
  }

  // Independent-pointerId Analog Joystick
  let joyId = null;
  let joyCX = 0;
  let joyCY = 0;
  const JOY_MAX = 42;

  const resetJoy = () => {
    joyId = null;
    if (joyKnob) joyKnob.style.transform = 'translate(0px, 0px)';
    touchState.forward = touchState.backward = touchState.left = touchState.right = false;
    emitTouch();
  };

  const updJoy = (cx, cy) => {
    let dx = cx - joyCX;
    let dy = cy - joyCY;
    const d = Math.hypot(dx, dy);
    if (d > JOY_MAX) {
      dx = (dx / d) * JOY_MAX;
      dy = (dy / d) * JOY_MAX;
    }
    if (joyKnob) joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchState.left = dx / JOY_MAX < -0.26;
    touchState.right = dx / JOY_MAX > 0.26;
    touchState.forward = dy / JOY_MAX < -0.26;
    touchState.backward = dy / JOY_MAX > 0.26;
    emitTouch();
  };

  if (joyBase) {
    joyBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (joyId !== null) return;
      joyId = e.pointerId;
      joyBase.setPointerCapture?.(e.pointerId);
      const r = joyBase.getBoundingClientRect();
      joyCX = r.left + r.width / 2;
      joyCY = r.top + r.height / 2;
      updJoy(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId === joyId) {
        e.preventDefault();
        e.stopPropagation();
        updJoy(e.clientX, e.clientY);
      }
    });
    joyBase.addEventListener('pointerup', (e) => { if (e.pointerId === joyId) resetJoy(); });
    joyBase.addEventListener('pointercancel', (e) => { if (e.pointerId === joyId) resetJoy(); });
  }

  const bindHold = (el, onD, onU) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('pressed');
      el.setPointerCapture?.(e.pointerId);
      onD();
    });
    const up = (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('pressed');
      onU();
    };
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

  const bindTap = (el, fn) => {
    el?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
  };
  bindTap(tbtnEnter, onEnterExit);
  bindTap(rootEl.querySelector('#tbtn-exit'), onEnterExit);
  bindTap(tbtnActionFoot, onAction);

  function update({ activeVehicle, nearbyVehicle, actionPrompt }) {
    touchFootLeft?.classList.toggle('hidden', !!activeVehicle);
    touchFootRight?.classList.toggle('hidden', !!activeVehicle);
    touchDriveLeft?.classList.toggle('hidden', !activeVehicle);
    touchDriveRight?.classList.toggle('hidden', !activeVehicle);
    tbtnEnter?.classList.toggle('glow', !!nearbyVehicle);
    tbtnActionFoot?.classList.toggle('hidden', !actionPrompt);
  }

  return {
    update,
    isEnabled: () => touchEnabled,
  };
}
