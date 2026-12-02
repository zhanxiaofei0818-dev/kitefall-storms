// input.js — keyboard and mouse state for the kite: WASD/arrows steer,
// mouse aims, hold to fire, Shift dashes. Presses are edge-triggered and
// consumed once per frame so menus and restarts answer in the same frame.

export function createInput(canvas, viewW, viewH) {
  const input = {
    keys: new Set(), pressed: new Set(),
    mouse: { x: viewW / 2, y: viewH / 3, down: false, clicked: false },
    moveX: 0, moveY: 0, firing: false, dashHeld: false,
  };
  function toView(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / Math.max(1, r.width) * viewW,
      y: (e.clientY - r.top) / Math.max(1, r.height) * viewH,
    };
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); input.mouse.down = false; });
  canvas.addEventListener('mousemove', (e) => { const p = toView(e); input.mouse.x = p.x; input.mouse.y = p.y; });
  canvas.addEventListener('mousedown', (e) => {
    const p = toView(e); input.mouse.x = p.x; input.mouse.y = p.y;
    input.mouse.down = true; input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

export function readMoveAxes(input) {
  const k = input.keys;
  input.moveX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  input.moveY = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  input.firing = input.mouse.down || k.has('Space');
  input.dashHeld = k.has('ShiftLeft') || k.has('ShiftRight');
  return input;
}

export function consumePress(input, code) {
  if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
  return false;
}

export function endInputFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
