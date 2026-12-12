// Dokunmatik + klavye girişi (yürüyüş ve araba modu).
// Yürüyüş: sol yarıda yüzen joystick, sağda zıpla ve atıl.
// Araba: sol yarıda direksiyon, sağda gaz/fren pedalları, turbo, korna ve in düğmesi.

export function createInput() {
  const state = {
    move: { x: 0, y: 0 },        // -1..1, y ileri
    jumpPressed: false,          // bu karede basıldı
    jumpHeld: false,
    dashPressed: false,
    actionPressed: false,
    camDrag: 0,                  // bu karedeki yatay sürükleme (px)
    camDragY: 0,
    recenter: false,
    car: {
      steer: 0,                  // -1 sol .. +1 sağ
      gas: false,
      brake: false,
      boostPressed: false,
      hornPressed: false,
      exitPressed: false,
    },
  };

  let mode = 'walk';
  const walkWrap = document.getElementById('yaya-kontroller');
  const carWrap = document.getElementById('araba-kontroller');

  const joy = document.getElementById('joystick');
  const knob = document.getElementById('joystick-top');
  const area = document.getElementById('joystick-alan');
  const jumpBtn = document.getElementById('ziplama');
  const dashBtn = document.getElementById('dash-dugme');
  const actBtn = document.getElementById('eylem');

  const steerArea = document.getElementById('direksiyon-alan');
  const steerWheel = document.getElementById('direksiyon');
  const gasBtn = document.getElementById('gaz');
  const brakeBtn = document.getElementById('fren');
  const boostBtn = document.getElementById('araba-boost');
  const hornBtn = document.getElementById('korna');
  const exitBtn = document.getElementById('araba-in');

  let RADIUS = 55;
  let joyId = null, joyCx = 0, joyCy = 0;

  function setKnob(dx, dy) { knob.style.transform = `translate(${dx}px, ${dy}px)`; }

  area.addEventListener('pointerdown', e => {
    if (joyId !== null) return;
    RADIUS=Math.max(36,Math.min(55,joy.clientWidth*.42));
    joyId = e.pointerId;
    area.setPointerCapture(e.pointerId);
    joyCx = e.clientX; joyCy = e.clientY;
    joy.style.left = joyCx + 'px'; joy.style.top = joyCy + 'px';
    joy.classList.add('aktif');
    e.preventDefault();
  });
  area.addEventListener('pointermove', e => {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - joyCx, dy = e.clientY - joyCy;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
    setKnob(dx, dy);
    const m = Math.min(1, d / RADIUS);
    // Ufak bir sürüklemeyle yavaş adım, dış çemberde tam hız.
    const u = Math.max(0, (m-.09)/.91);
    const k = u*(.53+.47*u) / (m || 1);
    state.move.x = dx / RADIUS * k;
    state.move.y = -dy / RADIUS * k;
  });
  const joyEnd = e => {
    if (e.pointerId !== joyId) return;
    joyId = null; state.move.x = state.move.y = 0; setKnob(0, 0);
    joy.classList.remove('aktif');
    joy.style.left = ''; joy.style.top = '';
  };
  area.addEventListener('pointerup', joyEnd);
  area.addEventListener('pointercancel', joyEnd);
  area.addEventListener('lostpointercapture', joyEnd);

  // Direksiyon dokunmatik kontrolü
  let steerId = null, touchSteer = 0, touchGas = false, touchBrake = false;
  function updateSteerFromX(clientX) {
    if (!steerWheel) return;
    const rect = steerWheel.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const rad = Math.max(36, steerWheel.clientWidth * 0.42);
    let s = Math.max(-1, Math.min(1, (clientX - cx) / rad));
    const t = Math.max(0,(Math.abs(s)-.055)/.945);
    touchSteer = Math.sign(s)*t*(.48+.52*t);
  }
  if (steerArea) {
    steerArea.addEventListener('pointerdown', e => {
      if (steerId !== null) return;
      steerId = e.pointerId;
      steerArea.setPointerCapture(e.pointerId);
      updateSteerFromX(e.clientX);
      e.preventDefault();
    });
    steerArea.addEventListener('pointermove', e => {
      if (e.pointerId !== steerId) return;
      updateSteerFromX(e.clientX);
    });
    const steerEnd = e => {
      if (e.pointerId !== steerId) return;
      steerId = null;
      touchSteer = 0;
    };
    steerArea.addEventListener('pointerup', steerEnd);
    steerArea.addEventListener('pointercancel', steerEnd);
    steerArea.addEventListener('lostpointercapture', steerEnd);
  }

  // Her düğmeyi basan parmak bırakır. Başka bir parmağın kalkması gazı kesmez.
  const presses = new Map();
  function bindButton(btn, onDown, onUp) {
    if (!btn) return;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (presses.has(btn)) return;
      btn.setPointerCapture(e.pointerId);
      presses.set(btn,e.pointerId);
      btn.classList.add('basili'); onDown();
    });
    const up = e => {
      if (presses.get(btn) !== e.pointerId) return;
      presses.delete(btn);
      btn.classList.remove('basili'); onUp?.();
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('click', e=>{if(e.detail===0){onDown();onUp?.();}});
  }
  bindButton(jumpBtn, () => { state.jumpPressed = true; state.jumpHeld = true; }, () => { state.jumpHeld = false; });
  bindButton(dashBtn, () => { state.dashPressed = true; });
  bindButton(actBtn, () => { state.actionPressed = true; });

  bindButton(gasBtn, () => { touchGas = true; }, () => { touchGas = false; });
  bindButton(brakeBtn, () => { touchBrake = true; }, () => { touchBrake = false; });
  bindButton(boostBtn, () => { state.car.boostPressed = true; });
  bindButton(hornBtn, () => { state.car.hornPressed = true; });
  bindButton(exitBtn, () => { state.car.exitPressed = true; });

  // Kamera: kanvas üzerinde sağ taraf sürükleme.
  const canvas = document.getElementById('sahne');
  let camId = null, lastX = 0, lastY = 0, lastTap = 0;
  canvas.addEventListener('pointerdown', e => {
    if (camId !== null) return;
    camId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    const now = performance.now();
    if (now - lastTap < 300) state.recenter = true;
    lastTap = now;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== camId) return;
    state.camDrag += e.clientX - lastX; state.camDragY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  const camEnd = e => { if (e.pointerId === camId) camId = null; };
  canvas.addEventListener('pointerup', camEnd);
  canvas.addEventListener('pointercancel', camEnd);
  canvas.addEventListener('lostpointercapture', camEnd);

  // Klavye (bilgisayarda deneme için).
  const keys = new Set();
  addEventListener('keydown', e => {
    if (!document.body.classList.contains('oyunda') || document.body.classList.contains('durdu') ||
        document.querySelector('#overlay:not(:empty)') || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (e.target.closest?.('button') && (e.code==='Enter'||e.code==='Space') && e.target.matches(':focus-visible')) return;
    if (e.code.startsWith('Arrow') || e.code==='Space' || e.code==='Enter') e.preventDefault();
    if (e.code==='KeyC') state.recenter=true;
    if (e.repeat) return;
    keys.add(e.code);
    if (mode === 'car') {
      if (e.code === 'Space') { state.car.boostPressed = true; e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') state.car.boostPressed = true;
      if (e.code === 'KeyH') state.car.hornPressed = true;
      if (e.code === 'KeyX') state.car.exitPressed = true;
      if (e.code === 'KeyE') {
        if (actBtn && !actBtn.hidden) state.actionPressed = true;
        else state.car.exitPressed = true;
      }
      if (e.code === 'Enter') state.actionPressed = true;
    } else {
      if (e.code === 'Space') { state.jumpPressed = true; state.jumpHeld = true; e.preventDefault(); }
      if (e.code === 'KeyE' || e.code === 'Enter') state.actionPressed = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') state.dashPressed = true;
    }
  });
  addEventListener('keyup', e => {
    keys.delete(e.code);
    if (e.code === 'Space') state.jumpHeld = false;
  });
  // Adres çubuğunun gizlenmesi sürüşü kesmesin. Gerçek dönüşte eski
  // koordinatlara ait tüm dokunuşları bırak; konum ve kamera oyuna ait.
  let yatay = innerWidth > innerHeight;
  addEventListener('resize', () => {
    const yeni = innerWidth > innerHeight;
    if (yeni !== yatay && matchMedia('(pointer:coarse)').matches) reset();
    yatay = yeni;
  });
  screen.orientation?.addEventListener('change', reset);
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)reset() });

  function poll(dt = 1/60) {
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);

    if (keys.size) {
      if (joyId === null) {
        const l = Math.hypot(kx, ky) || 1;
        state.move.x = kx / l; state.move.y = ky / l;
      }
      if (keys.has('KeyQ')) state.camDrag -= 360 * dt;
      if (keys.has('KeyR')) state.camDrag += 360 * dt;
    } else if (joyId === null) {
      state.move.x = state.move.y = 0;
    }

    // Araba girişleri (dokunmatik + klavye)
    state.car.steer = steerId !== null ? touchSteer : kx;
    state.car.brake = touchBrake || ky < 0;
    state.car.gas = !state.car.brake && (touchGas || ky > 0);

    if (mode === 'car') {
      if (steerWheel) steerWheel.style.transform = `rotate(${(state.car.steer * 72).toFixed(1)}deg)`;
      if (gasBtn) gasBtn.classList.toggle('basili', state.car.gas);
      if (brakeBtn) brakeBtn.classList.toggle('basili', state.car.brake);
    }

    return state;
  }

  function endFrame() {
    state.jumpPressed = false; state.dashPressed = false; state.actionPressed = false;
    state.camDrag = 0; state.camDragY = 0; state.recenter = false;
    state.car.boostPressed = false; state.car.hornPressed = false; state.car.exitPressed = false;
  }

  function showAction(icon, label) {
    if (icon) {
      if (actBtn.dataset.icon !== icon) {
        actBtn.dataset.icon = icon;
        actBtn.querySelector('span').textContent = icon;
        actBtn.querySelector('small').textContent = label;
      }
      actBtn.setAttribute('aria-label', label || 'Etkileşim');
      actBtn.hidden = false;
    } else actBtn.hidden = true;
  }

  function reset() {
    for (const [target,id] of [...presses, [area,joyId], [steerArea,steerId], [canvas,camId]]) {
      if (id !== null && target?.hasPointerCapture(id)) target.releasePointerCapture(id);
    }
    presses.clear();
    state.move.x = state.move.y = 0; state.jumpHeld = false;
    joyId = null; setKnob(0, 0); joy.classList.remove('aktif');
    joy.style.left = ''; joy.style.top = '';
    steerId = null; touchSteer = 0; touchGas = false; touchBrake = false;
    state.car.steer = 0; state.car.gas = false; state.car.brake = false;
    state.car.boostPressed = false; state.car.hornPressed = false; state.car.exitPressed = false;
    if (steerWheel) steerWheel.style.transform = '';
    gasBtn?.classList.remove('basili');
    brakeBtn?.classList.remove('basili');
    keys.clear(); camId=null; lastTap=0; endFrame();
    document.querySelectorAll('#kontroller .basili').forEach(el=>el.classList.remove('basili'));
  }

  function setMode(nextMode) {
    mode = nextMode === 'car' ? 'car' : 'walk';
    if (walkWrap) walkWrap.hidden = mode === 'car';
    if (carWrap) carWrap.hidden = mode !== 'car';
    document.body.classList.toggle('arabada', mode === 'car');
    reset();
  }

  return { state, poll, endFrame, showAction, reset, setMode };
}
