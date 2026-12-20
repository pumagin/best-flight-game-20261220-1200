// Manta Relay — keyboard, mouse-drag and touch-stick input.
// Held keys feed the flight model; discrete presses go to the game shell.

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

export function createInput(canvas, onAction) {
  const keys = new Set();
  const input = {
    keys,
    pointer: { active: false, bank: 0, pitch: 0 },
    wheel: 0,
    read() {
      let bank = 0, pitch = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) bank -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) bank += 1;
      if (keys.has('ArrowUp')) pitch += 1;
      if (keys.has('ArrowDown')) pitch -= 1;
      if (input.pointer.active) {
        bank = input.pointer.bank;
        pitch = input.pointer.pitch;
      }
      const out = {
        bank, pitch,
        throttleUp: keys.has('KeyW') || keys.has('ShiftLeft'),
        throttleDown: keys.has('KeyS') || keys.has('ControlLeft'),
        wheel: input.wheel,
      };
      input.wheel = 0;
      return out;
    },
  };

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    const actions = {
      Enter: 'confirm', Space: 'flare', KeyF: 'flaps', KeyG: 'gear',
      KeyB: 'brake', KeyC: 'camera', KeyP: 'pause', KeyM: 'mute',
      KeyR: 'restart', KeyT: 'title',
      Digit1: 'mission0', Digit2: 'mission1', Digit3: 'mission2',
      Escape: 'pause',
    };
    if (actions[e.code]) onAction(actions[e.code]);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  let dragStart = null;
  canvas.addEventListener('pointerdown', (e) => {
    dragStart = { x: e.clientX, y: e.clientY };
    input.pointer.active = true;
    input.pointer.bank = 0;
    input.pointer.pitch = 0;
    canvas.setPointerCapture(e.pointerId);
    onAction('wake');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragStart) return;
    const dx = (e.clientX - dragStart.x) / 170;
    const dy = (e.clientY - dragStart.y) / 170;
    input.pointer.bank = Math.max(-1, Math.min(1, dx));
    input.pointer.pitch = Math.max(-1, Math.min(1, -dy));
  });
  const endDrag = () => {
    dragStart = null;
    input.pointer.active = false;
    input.pointer.bank = 0;
    input.pointer.pitch = 0;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheel += Math.sign(e.deltaY);
  }, { passive: false });
  canvas.addEventListener('dblclick', () => onAction('flare'));
  return input;
}
