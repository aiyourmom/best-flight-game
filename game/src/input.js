// Kestrel Ridge — input. Keyboard and mouse, read once per frame into a
// single deflection object the flight model consumes. Nothing here knows
// about the game rules; it only reports what the pilot is doing.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const pressed = new Set();

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  }
  function onMouseLeave() { mouse.active = false; }
  function onBlur() { keys.clear(); mouse.active = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);

  const has = (...names) => names.some((n) => keys.has(n));

  // Read the current deflections. Mouse steers gently when it is moving;
  // keys always win, so a keyboard pilot is never fought by the mouse.
  function read() {
    let throttle = 0;
    if (has('w', 'arrowup')) throttle += 1;
    if (has('s', 'arrowdown')) throttle -= 1;
    let roll = 0;
    if (has('a', 'arrowleft')) roll -= 1;
    if (has('d', 'arrowright')) roll += 1;
    let pitch = 0;
    if (has('arrowup') && !has('w')) pitch += 0.6;
    if (has('arrowdown') && !has('s')) pitch -= 0.6;
    if (mouse.active && roll === 0 && pitch === 0) {
      roll = Math.max(-1, Math.min(1, mouse.x * 1.4));
      pitch = Math.max(-1, Math.min(1, -mouse.y * 1.1));
    }
    return { throttle, pitch, roll };
  }

  // One-shot keys: true once per press, for toggles and menus.
  function wasPressed(name) {
    if (pressed.has(name)) { pressed.delete(name); return true; }
    return false;
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
  }

  return { read, wasPressed, dispose };
}
