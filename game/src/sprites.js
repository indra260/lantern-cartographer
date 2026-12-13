// Hand-drawn canvas sprites, sized to read at contact-sheet scale: the
// cartographer with a swinging lantern, moth-wardens with beating wings,
// the golden EXIT door under its beacon, the brass key, ink-stars, oil
// flasks, chalk marks and the hammer. No image files anywhere.

export function drawStarShape(ctx, x, y, r, points = 5, inner = 0.48, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = rotation + (i / (points * 2)) * Math.PI * 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawInkStar(ctx, x, y, cell, time, seedPhase = 0) {
  const bob = Math.sin(time * 2.4 + seedPhase) * cell * 0.05;
  const r = cell * 0.30 * (1 + Math.sin(time * 3.1 + seedPhase) * 0.08);
  const glow = ctx.createRadialGradient(x, y + bob, 0, x, y + bob, cell * 0.62);
  glow.addColorStop(0, 'rgba(255,217,119,0.5)');
  glow.addColorStop(1, 'rgba(255,217,119,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - cell * 0.62, y + bob - cell * 0.62, cell * 1.24, cell * 1.24);
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,60,0.9)';
  ctx.shadowBlur = 12;
  drawStarShape(ctx, x, y + bob, r);
  ctx.fillStyle = '#ffd977';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#b97e1e';
  ctx.stroke();
  ctx.restore();
  drawStarShape(ctx, x, y + bob, r * 0.45);
  ctx.fillStyle = '#fff3cf';
  ctx.fill();
}

export function drawBrassKey(ctx, x, y, cell, time) {
  const bob = Math.sin(time * 2.8) * cell * 0.06;
  const s = cell * 0.34;
  const glow = ctx.createRadialGradient(x, y + bob, 0, x, y + bob, cell * 0.85);
  glow.addColorStop(0, 'rgba(255,205,90,0.55)');
  glow.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - cell * 0.85, y + bob - cell * 0.85, cell * 1.7, cell * 1.7);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.5 + Math.sin(time * 1.7) * 0.08);
  ctx.shadowColor = 'rgba(255,190,60,0.95)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = '#f7c948';
  ctx.lineWidth = Math.max(3, cell * 0.11);
  ctx.beginPath();
  ctx.arc(-s * 0.55, 0, s * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.15, 0);
  ctx.lineTo(s * 0.95, 0);
  ctx.stroke();
  ctx.lineWidth = Math.max(3, cell * 0.1);
  ctx.beginPath();
  ctx.moveTo(s * 0.62, 0); ctx.lineTo(s * 0.62, s * 0.42);
  ctx.moveTo(s * 0.95, 0); ctx.lineTo(s * 0.95, s * 0.55);
  ctx.stroke();
  ctx.restore();
  // Sparkles so the key pops even shrunk to a thumbnail.
  ctx.fillStyle = '#fff3cf';
  for (let i = 0; i < 3; i++) {
    const a = time * 2.2 + i * 2.1;
    const sx = x + Math.cos(a) * cell * 0.42;
    const sy = y + bob + Math.sin(a) * cell * 0.3;
    drawStarShape(ctx, sx, sy, 4.5, 4, 0.3, a);
    ctx.fill();
  }
}

export function drawOilFlask(ctx, x, y, cell, time) {
  const bob = Math.sin(time * 2.2 + x) * cell * 0.04;
  const w = cell * 0.3, h = cell * 0.44;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = 'rgba(255,160,60,0.8)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#7a4a16';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.35);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 2.5, -h * 0.05, w - 5, h * 0.45, w * 0.3);
  ctx.fill();
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(-w * 0.18, -h / 2 - cell * 0.09, w * 0.36, cell * 0.1);
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.beginPath();
  ctx.arc(0, h * 0.16, cell * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawInkPool(ctx, x, y, cell, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(5,6,18,0.88)';
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = cell * (0.4 + 0.09 * Math.sin(a * 3 + x * 0.7 + y));
    const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.82;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // Violet warning rim and rising bubbles: an ink pool must read as a
  // hazard that slows you, not as a hole in the floor.
  ctx.strokeStyle = 'rgba(190,120,255,0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const sheen = 0.25 + 0.2 * Math.sin(time * 1.6 + x);
  ctx.fillStyle = `rgba(190,160,255,${sheen.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(-cell * 0.12, -cell * 0.1, cell * 0.16, cell * 0.06, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,190,255,0.8)';
  for (let i = 0; i < 3; i++) {
    const bx = Math.sin(x * 1.7 + i * 2.4) * cell * 0.22;
    const by = -((time * 0.35 + i * 0.33 + x * 0.01) % 1) * cell * 0.3 + cell * 0.12;
    ctx.beginPath();
    ctx.arc(bx, by, 2.2 + i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `bold ${Math.max(9, Math.round(cell * 0.24))}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,205,255,0.95)';
  ctx.fillText('INK', 0, cell * 0.34);
  ctx.restore();
}

// The golden EXIT door with a beacon column: the way out must be findable
// from across the vault and from a shrunken screenshot alike.
export function drawExitDoor(ctx, x, y, cell, time, unlocked) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
  // Beacon of light rising from the door.
  const beam = ctx.createLinearGradient(x, y - cell * 2.6, x, y);
  beam.addColorStop(0, 'rgba(255,217,119,0)');
  beam.addColorStop(1, `rgba(255,217,119,${(0.22 + pulse * 0.16).toFixed(3)})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - cell * 0.16, y - cell * 0.2);
  ctx.lineTo(x - cell * 0.5, y - cell * 2.6);
  ctx.lineTo(x + cell * 0.5, y - cell * 2.6);
  ctx.lineTo(x + cell * 0.16, y - cell * 0.2);
  ctx.closePath();
  ctx.fill();
  // Pulsing ring on the floor.
  ctx.strokeStyle = `rgba(255,217,119,${(0.35 + pulse * 0.45).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + cell * 0.34, cell * (0.42 + pulse * 0.1), cell * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();

  const w = cell * 0.72, h = cell * 0.94;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(255,190,60,0.95)';
  ctx.shadowBlur = 18 + pulse * 10;
  ctx.fillStyle = unlocked ? '#f7c948' : '#c98f2a';
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2);
  ctx.lineTo(-w / 2, -h * 0.12);
  ctx.quadraticCurveTo(-w / 2, -h / 2, 0, -h / 2);
  ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h * 0.12);
  ctx.lineTo(w / 2, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7a5210';
  ctx.stroke();
  // Door planks and the great lock.
  ctx.strokeStyle = 'rgba(122,82,16,0.65)';
  ctx.lineWidth = 2;
  for (const fx of [-0.22, 0, 0.22]) {
    ctx.beginPath();
    ctx.moveTo(w * fx, -h * 0.34);
    ctx.lineTo(w * fx, h / 2 - 3);
    ctx.stroke();
  }
  ctx.fillStyle = unlocked ? '#fff3cf' : '#5e3d0c';
  ctx.beginPath();
  ctx.arc(0, h * 0.08, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = unlocked ? '#b97e1e' : '#ffd977';
  ctx.beginPath();
  ctx.arc(0, h * 0.05, cell * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-cell * 0.028, h * 0.05, cell * 0.056, cell * 0.11);
  ctx.restore();

  // EXIT sign.
  const label = unlocked ? 'EXIT — OPEN' : 'EXIT';
  ctx.font = `bold ${Math.max(13, Math.round(cell * 0.34))}px Georgia, serif`;
  const tw = ctx.measureText(label).width + 16;
  const ly = y - cell * 0.78;
  ctx.fillStyle = unlocked ? '#ffd977' : '#2a1f10';
  ctx.strokeStyle = '#ffd977';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, ly - cell * 0.24, tw, cell * 0.44, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = unlocked ? '#2a1f10' : '#ffd977';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, ly - cell * 0.01);
  ctx.textBaseline = 'alphabetic';
}

// The cartographer: green coat, brass lantern swinging at arm's length,
// a parchment roll on the back. Drawn large on purpose.
export function drawCartographer(ctx, x, y, cell, time, facing, moving, sprinting, oilFrac) {
  const bob = moving ? Math.abs(Math.sin(time * (sprinting ? 13 : 9))) * cell * 0.07 : Math.sin(time * 2) * cell * 0.02;
  // Drawn a fifth larger than the cell: the hero must hold the frame
  // against moth-wardens drawn at 1.12x, especially in deep small-cell vaults.
  const s = cell * 1.18;
  // Lantern light pool.
  const lightR = cell * (1.7 + oilFrac * 1.5);
  const light = ctx.createRadialGradient(x, y, 0, x, y, lightR);
  light.addColorStop(0, `rgba(255,205,110,${(0.20 + oilFrac * 0.16).toFixed(3)})`);
  light.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = light;
  ctx.fillRect(x - lightR, y - lightR, lightR * 2, lightR * 2);

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(facing, 1);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.42 + bob, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots.
  const stride = moving ? Math.sin(time * (sprinting ? 13 : 9)) * s * 0.13 : 0;
  ctx.fillStyle = '#4a2f18';
  ctx.beginPath(); ctx.roundRect(-s * 0.17 + stride, s * 0.3, s * 0.15, s * 0.13, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(s * 0.03 - stride, s * 0.3, s * 0.15, s * 0.13, 3); ctx.fill();
  // Coat.
  ctx.fillStyle = '#1f7a4d';
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.08, -s * 0.17, -s * 0.2);
  ctx.lineTo(s * 0.17, -s * 0.2);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.08, s * 0.24, s * 0.34);
  ctx.quadraticCurveTo(0, s * 0.42, -s * 0.24, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f4a2c';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Belt and parchment roll.
  ctx.fillStyle = '#8a5a22';
  ctx.fillRect(-s * 0.23, s * 0.12, s * 0.46, s * 0.09);
  ctx.fillStyle = '#e9d9ae';
  ctx.save();
  ctx.translate(-s * 0.26, -s * 0.02);
  ctx.rotate(0.5);
  ctx.beginPath(); ctx.roundRect(-s * 0.06, -s * 0.2, s * 0.12, s * 0.4, s * 0.06); ctx.fill();
  ctx.restore();
  // Scarf.
  ctx.fillStyle = '#e8c56e';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.2, s * 0.19, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  const scarfWave = Math.sin(time * 6) * s * 0.05;
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, -s * 0.16);
  ctx.quadraticCurveTo(-s * 0.4, -s * 0.05 + scarfWave, -s * 0.46, s * 0.14 + scarfWave);
  ctx.lineTo(-s * 0.3, s * 0.16);
  ctx.quadraticCurveTo(-s * 0.24, 0, -s * 0.05, -s * 0.08);
  ctx.closePath();
  ctx.fill();
  // Head and hat.
  ctx.fillStyle = '#f2c894';
  ctx.beginPath();
  ctx.arc(0, -s * 0.34, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1f10';
  ctx.beginPath(); ctx.arc(s * 0.07, -s * 0.35, s * 0.028, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14663c';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.44, s * 0.27, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.44);
  ctx.quadraticCurveTo(0, -s * 0.72, s * 0.16, -s * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd977';
  drawStarShape(ctx, 0, -s * 0.52, s * 0.06, 4, 0.35);
  ctx.fill();
  // Lantern arm.
  const swing = moving ? Math.sin(time * (sprinting ? 13 : 9)) * 0.35 : Math.sin(time * 2.2) * 0.1;
  ctx.save();
  ctx.translate(s * 0.2, -s * 0.1);
  ctx.rotate(0.5 + swing * 0.4);
  ctx.strokeStyle = '#1f7a4d';
  ctx.lineWidth = s * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.24, s * 0.12); ctx.stroke();
  ctx.translate(s * 0.26, s * 0.14);
  ctx.rotate(-0.5 - swing);
  const lw = s * 0.2, lh = s * 0.26;
  const flame = 0.75 + 0.25 * Math.sin(time * 11) * Math.cos(time * 7.3);
  ctx.shadowColor = 'rgba(255,190,80,0.95)';
  ctx.shadowBlur = 16 * oilFrac + 4;
  ctx.fillStyle = '#8a5a22';
  ctx.beginPath(); ctx.roundRect(-lw / 2, -lh / 2, lw, lh, 3); ctx.fill();
  ctx.fillStyle = `rgba(255,${Math.round(190 + flame * 40)},90,${(0.55 + oilFrac * 0.45).toFixed(3)})`;
  ctx.beginPath(); ctx.roundRect(-lw / 2 + 3, -lh / 2 + 3, lw - 6, lh - 6, 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#5e3d0c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -lh / 2 - 2, lw * 0.32, Math.PI, 0); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// A moth-warden: violet wings with eye-spots, a pale mask face, antennae.
// The Atlas Moth (boss) is the same creature grown huge and crowned.
export function drawMothWarden(ctx, x, y, cell, time, { hunting = false, boss = false, stunned = false } = {}) {
  const scale = boss ? 1.85 : 1.12;
  const hover = Math.sin(time * 3.4 + x * 0.05) * cell * 0.07;
  const flap = Math.sin(time * (hunting ? 17 : 10)) * 0.55;
  ctx.save();
  ctx.translate(x, y + hover);
  ctx.scale(scale, scale);
  const s = cell;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.44 - hover, s * 0.34, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  if (hunting) {
    const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.05);
    aura.addColorStop(0, 'rgba(255,80,110,0.30)');
    aura.addColorStop(1, 'rgba(255,80,110,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(-s * 1.05, -s * 1.05, s * 2.1, s * 2.1);
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-flap * 0.5);
    // Upper wing.
    ctx.fillStyle = boss ? '#7a2d8f' : '#a34d8f';
    ctx.beginPath();
    ctx.moveTo(s * 0.05, -s * 0.08);
    ctx.quadraticCurveTo(s * 0.62, -s * 0.52, s * 0.78, -s * 0.14);
    ctx.quadraticCurveTo(s * 0.6, s * 0.12, s * 0.08, s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a1d55';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Eye-spot.
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(s * 0.52, -s * 0.2, s * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1030';
    ctx.beginPath(); ctx.arc(s * 0.52, -s * 0.2, s * 0.055, 0, Math.PI * 2); ctx.fill();
    // Lower wing.
    ctx.rotate(flap * 0.35);
    ctx.fillStyle = boss ? '#5e2170' : '#843d75';
    ctx.beginPath();
    ctx.moveTo(s * 0.05, s * 0.08);
    ctx.quadraticCurveTo(s * 0.55, s * 0.12, s * 0.6, s * 0.42);
    ctx.quadraticCurveTo(s * 0.3, s * 0.5, s * 0.06, s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Body and mask.
  ctx.fillStyle = '#3a1d4a';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.16, s * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4e8d8';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.24, s * 0.17, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = hunting ? '#e02040' : '#2a1030';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * s * 0.07, -s * 0.27, s * 0.032, s * 0.055, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#2a1030';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -s * 0.13, s * 0.06, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Antennae with lantern-moth tips.
  ctx.strokeStyle = '#4a1d55';
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.06, -s * 0.42);
    ctx.quadraticCurveTo(side * s * 0.22, -s * 0.62, side * s * 0.34, -s * 0.56);
    ctx.stroke();
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(side * s * 0.35, -s * 0.55, s * 0.04, 0, Math.PI * 2); ctx.fill();
  }
  if (boss) {
    ctx.fillStyle = '#ffd977';
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, -s * 0.46);
    ctx.lineTo(-s * 0.16, -s * 0.62);
    ctx.lineTo(-s * 0.05, -s * 0.52);
    ctx.lineTo(0, -s * 0.68);
    ctx.lineTo(s * 0.05, -s * 0.52);
    ctx.lineTo(s * 0.16, -s * 0.62);
    ctx.lineTo(s * 0.16, -s * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b97e1e';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
  if (hunting && !stunned) {
    ctx.font = `bold ${Math.round(cell * 0.52)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(40,4,16,0.9)';
    const ly = y + hover - cell * (boss ? 1.35 : 0.82) + Math.sin(time * 8) * 2;
    ctx.strokeText('!', x, ly);
    ctx.fillStyle = '#ff4d6d';
    ctx.fillText('!', x, ly);
  }
  if (stunned) {
    ctx.fillStyle = '#ffd977';
    for (let i = 0; i < 3; i++) {
      const a = time * 4 + i * 2.1;
      drawStarShape(ctx, x + Math.cos(a) * cell * 0.34, y - cell * 0.62 + Math.sin(a) * cell * 0.1, 5, 4, 0.35, a);
      ctx.fill();
    }
  }
}

export function drawChalkMark(ctx, x, y, cell) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(3, cell * 0.09);
  ctx.lineCap = 'round';
  const r = cell * 0.22;
  ctx.beginPath();
  ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
  ctx.stroke();
}

export function drawHammerIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a22';
  ctx.beginPath(); ctx.roundRect(-size * 0.07, -size * 0.1, size * 0.14, size * 0.62, 3); ctx.fill();
  ctx.fillStyle = '#9aa7b4';
  ctx.beginPath(); ctx.roundRect(-size * 0.34, -size * 0.42, size * 0.68, size * 0.34, 4); ctx.fill();
  ctx.fillStyle = '#6e7c8a';
  ctx.beginPath(); ctx.roundRect(-size * 0.34, -size * 0.42, size * 0.2, size * 0.34, 4); ctx.fill();
  ctx.restore();
}

export function drawKeyIcon(ctx, x, y, size, held) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = held ? '#c98f2a' : 'rgba(90,70,40,0.45)';
  ctx.lineWidth = Math.max(2.5, size * 0.16);
  ctx.beginPath(); ctx.arc(-size * 0.34, 0, size * 0.26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.1, 0); ctx.lineTo(size * 0.62, 0);
  ctx.moveTo(size * 0.38, 0); ctx.lineTo(size * 0.38, size * 0.3);
  ctx.moveTo(size * 0.62, 0); ctx.lineTo(size * 0.62, size * 0.4);
  ctx.stroke();
  ctx.restore();
}
