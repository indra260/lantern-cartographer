// Juice layer: particles, floating score text, screen shake and hit flash.
// Pure presentation — it reads game events and never feeds back into the
// simulation, so determinism of the maze and the wardens is untouched.

export class Juice {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;
    this.flashColour = '255,90,90';
    this.time = 0;
  }

  burst(x, y, { count = 18, colour = '#ffd977', speed = 130, life = 0.7, size = 3, gravity = 160 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.35,
        life: life * (0.6 + Math.random() * 0.7),
        age: 0, size: size * (0.6 + Math.random() * 0.9),
        colour, gravity,
      });
    }
  }

  ring(x, y, colour = '#ffd977') {
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      this.particles.push({
        x, y, vx: Math.cos(angle) * 190, vy: Math.sin(angle) * 190,
        life: 0.55, age: 0, size: 2.6, colour, gravity: 0,
      });
    }
  }

  trail(x, y, colour) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 22,
      life: 0.8, age: 0, size: 2.2, colour, gravity: -30,
    });
  }

  floatText(x, y, text, colour = '#ffd977', size = 21) {
    this.floaters.push({ x, y, text, colour, size, age: 0, life: 1.25 });
  }

  addShake(amount) { this.shake = Math.min(14, this.shake + amount); }
  addFlash(colour = '255,90,90', amount = 0.32) {
    this.flashColour = colour;
    this.flash = Math.max(this.flash, amount);
  }

  update(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= (1 - 1.8 * dt);
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const f of this.floaters) { f.age += dt; f.y -= 42 * dt; }
    this.floaters = this.floaters.filter((f) => f.age < f.life);
    this.shake = Math.max(0, this.shake - dt * 46);
    this.flash = Math.max(0, this.flash - dt * 1.4);
  }

  shakeOffset() {
    if (this.shake <= 0.05) return { x: 0, y: 0 };
    const t = this.time * 71;
    return {
      x: Math.sin(t * 1.3) * this.shake,
      y: Math.cos(t * 1.7) * this.shake * 0.7,
    };
  }

  draw(ctx) {
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const fade = 1 - f.age / f.life;
      const pop = f.age < 0.14 ? 0.7 + (f.age / 0.14) * 0.45 : 1.15 - Math.min(0.15, (f.age - 0.14) * 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, fade * 1.6));
      ctx.font = `bold ${Math.round(f.size * pop)}px Georgia, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4,16,24,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx, w, h) {
    if (this.flash <= 0.01) return;
    ctx.fillStyle = `rgba(${this.flashColour},${this.flash.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}
