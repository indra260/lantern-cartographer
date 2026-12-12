// Keyboard and mouse. Held keys become a movement vector each frame;
// discrete presses (chalk, hammer, pause, restart, mute, start) are queued
// as actions the main loop drains, so no press is lost between frames.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.keys = new Set();
    this.actions = [];
    this.clicks = [];
    canvas.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        if (key === 'x') this.actions.push('chalk');
        if (key === 'b') this.actions.push('hammer');
        if (key === 'p' || key === 'escape') this.actions.push('pause');
        if (key === 'r') this.actions.push('restart');
        if (key === 'm') this.actions.push('mute');
        if (key === 'enter' || key === ' ') this.actions.push('confirm');
        if (key === 'h') this.actions.push('pause');
      }
      this.keys.add(key);
    });
    canvas.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (event) => {
      canvas.focus();
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * (view.w / rect.width);
      const y = (event.clientY - rect.top) * (view.h / rect.height);
      this.clicks.push({ x, y });
    });
  }

  movement() {
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    return {
      x, y,
      sprint: k.has('shift'),
    };
  }

  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  drainClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
}

export function pointInRect(point, rect) {
  return rect && point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}
