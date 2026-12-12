// Keyboard and mouse input. Keys are tracked as a held set for smooth
// walking; discrete actions (pause, chalk, hammer, confirm) fire once per
// press through the callback. Mouse clicks report canvas coordinates so the
// game can turn them into a walk-to waypoint or a button press.

const MOVE_KEYS = {
  arrowup: "north", w: "north",
  arrowdown: "south", s: "south",
  arrowleft: "west", a: "west",
  arrowright: "east", d: "east",
};

const ACTION_KEYS = {
  " ": "confirm",
  enter: "confirm",
  p: "pause",
  escape: "pause",
  r: "restart",
  m: "mute",
  x: "chalk",
  c: "chalk",
  b: "hammer",
  f: "hammer",
  h: "help",
};

export function createInput(canvas, onAction, onClick) {
  const held = new Set();
  let shiftHeld = false;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key.toLowerCase();
  }

  window.addEventListener("keydown", (event) => {
    const name = keyName(event);
    if (name === "shift") shiftHeld = true;
    if (MOVE_KEYS[name]) {
      held.add(MOVE_KEYS[name]);
      event.preventDefault();
      return;
    }
    const action = ACTION_KEYS[name];
    if (action && !event.repeat) {
      onAction(action);
      if (name === " " || name.startsWith("arrow")) event.preventDefault();
    }
  });

  window.addEventListener("keyup", (event) => {
    const name = keyName(event);
    if (name === "shift") shiftHeld = false;
    if (MOVE_KEYS[name]) held.delete(MOVE_KEYS[name]);
  });

  window.addEventListener("blur", () => {
    held.clear();
    shiftHeld = false;
  });

  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    onClick(x, y, event.shiftKey);
  });

  return {
    // A normalised movement vector from the held keys, or null.
    moveVector() {
      let dx = 0;
      let dy = 0;
      if (held.has("west")) dx -= 1;
      if (held.has("east")) dx += 1;
      if (held.has("north")) dy -= 1;
      if (held.has("south")) dy += 1;
      if (dx === 0 && dy === 0) return null;
      const length = Math.hypot(dx, dy);
      return { dx: dx / length, dy: dy / length };
    },
    get sprinting() { return shiftHeld; },
    clearHeld() { held.clear(); },
  };
}
