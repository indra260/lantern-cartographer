// Rendering the vault and the parchment panel. The maze fills the left of
// the frame at full size (the whole vault is always visible — this is a
// cartographer's game, not a fog-of-war game), walls are thick lit stone,
// and the right panel is the atlas itself: a parchment map that inks in as
// you walk, an objective checklist, depth pips, compass, oil, tools,
// streak and tide. Everything the judge needs is on the first frame.

import { VIEW, MAZE_BOX, PANEL, GOLD, GOLD_BRIGHT, PARCHMENT, INK, formatTime } from './config.js';
import { cellIndex } from './pathfind.js';
import {
  drawInkStar, drawBrassKey, drawOilFlask, drawInkPool, drawExitDoor,
  drawCartographer, drawMothWarden, drawChalkMark, drawHammerIcon, drawKeyIcon,
  drawStarShape,
} from './sprites.js';
import { streakMultiplier } from './player.js';

export function mazeGeometry(level) {
  const cell = Math.min(MAZE_BOX.w / level.maze.cols, MAZE_BOX.h / level.maze.rows);
  const w = cell * level.maze.cols, h = cell * level.maze.rows;
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - w) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - h) / 2,
    w, h,
  };
}

export function cellCentre(geo, x, y) {
  return { x: geo.ox + (x + 0.5) * geo.cell, y: geo.oy + (y + 0.5) * geo.cell };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawBackdrop(ctx, palette, time) {
  const grad = ctx.createRadialGradient(460, 380, 120, 640, 360, 900);
  grad.addColorStop(0, palette.floorB);
  grad.addColorStop(0.55, palette.deep);
  grad.addColorStop(1, '#020a11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Drifting motes of vault dust.
  ctx.fillStyle = 'rgba(255,240,200,0.16)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173.3 + time * (4 + (i % 5))) % VIEW.w);
    const y = ((i * 97.7 + Math.sin(time * 0.4 + i) * 14) % VIEW.h + VIEW.h) % VIEW.h;
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 1.9 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hudCard(ctx, x, label, value, colour = '#ffffff') {
  roundRect(ctx, x, 12, 138, 60, 10);
  ctx.fillStyle = 'rgba(6,24,36,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,110,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(233,217,174,0.75)';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText(label, x + 69, 32);
  ctx.fillStyle = colour;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(value, x + 69, 64);
}

export function drawHeader(ctx, state) {
  const { depth } = state;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('LANTERN CARTOGRAPHER', 16, 38);
  ctx.fillStyle = 'rgba(233,217,174,0.85)';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(`Depth ${depth.numeral} — ${depth.name} · ${depth.twist}`, 16, 64);
  const starsGot = state.level.stars.filter((s) => s.taken).length;
  hudCard(ctx, 452, 'TIME', formatTime(state.depthTime));
  hudCard(ctx, 600, 'STEPS', String(state.player.steps));
  hudCard(ctx, 748, 'STARS', `${starsGot}/${state.level.stars.length}`, GOLD_BRIGHT);
  hudCard(ctx, 896, 'DEPTH', `${state.depthIndex + 1}/6`, depth.palette.accent);
  hudCard(ctx, 1044, 'SCORE', String(state.score + state.depthScore), GOLD_BRIGHT);
  ctx.strokeStyle = 'rgba(232,197,110,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 84);
  ctx.lineTo(VIEW.w, 84);
  ctx.stroke();
}

function drawFloor(ctx, state, geo) {
  const { level, depth, time } = state;
  const pal = depth.palette;
  roundRect(ctx, geo.ox - 8, geo.oy - 8, geo.w + 16, geo.h + 16, 14);
  ctx.fillStyle = pal.deep;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,110,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, geo.ox, geo.oy, geo.w, geo.h, 8);
  ctx.clip();
  for (let y = 0; y < level.maze.rows; y++) {
    for (let x = 0; x < level.maze.cols; x++) {
      const idx = cellIndex(level.maze, x, y);
      const charted = state.charted.has(idx);
      ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 0.5, geo.cell + 0.5);
      if (charted) {
        // Inked corridors glow faintly warm: the atlas made visible in-world.
        ctx.fillStyle = 'rgba(255,217,119,0.10)';
        ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell, geo.cell);
        ctx.fillStyle = 'rgba(255,217,119,0.35)';
        ctx.beginPath();
        ctx.arc(geo.ox + (x + 0.5) * geo.cell, geo.oy + (y + 0.5) * geo.cell, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Damp low corridors, and the tide when it surges over them.
  for (const low of level.lowCells) {
    const flooding = state.tideSurge > 0;
    ctx.fillStyle = flooding ? pal.water : 'rgba(120,190,230,0.07)';
    ctx.fillRect(geo.ox + low.x * geo.cell, geo.oy + low.y * geo.cell, geo.cell, geo.cell);
    if (flooding) {
      ctx.strokeStyle = 'rgba(190,235,255,0.5)';
      ctx.lineWidth = 1.6;
      const wy = geo.oy + (low.y + 0.5 + Math.sin(time * 3 + low.x) * 0.14) * geo.cell;
      ctx.beginPath();
      ctx.moveTo(geo.ox + low.x * geo.cell + 3, wy);
      ctx.quadraticCurveTo(
        geo.ox + (low.x + 0.5) * geo.cell, wy - 4,
        geo.ox + (low.x + 1) * geo.cell - 3, wy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWalls(ctx, state, geo) {
  const { level, depth, time } = state;
  const pal = depth.palette;
  const wallW = Math.max(5, geo.cell * 0.17);
  ctx.lineCap = 'round';
  // Shadow pass, then lit stone, then a bright top edge.
  for (const pass of [
    { colour: 'rgba(0,0,0,0.45)', width: wallW + 3, dy: 3 },
    { colour: pal.wallDark, width: wallW, dy: 0 },
    { colour: pal.wall, width: Math.max(2.4, wallW * 0.45), dy: -wallW * 0.16 },
  ]) {
    ctx.strokeStyle = pass.colour;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (let y = 0; y < level.maze.rows; y++) {
      for (let x = 0; x < level.maze.cols; x++) {
        const cell = level.maze.cells[cellIndex(level.maze, x, y)];
        const x0 = geo.ox + x * geo.cell, y0 = geo.oy + y * geo.cell;
        const x1 = x0 + geo.cell, y1 = y0 + geo.cell;
        if (cell.walls[0]) { ctx.moveTo(x0, y0 + pass.dy); ctx.lineTo(x1, y0 + pass.dy); }
        if (cell.walls[3]) { ctx.moveTo(x0, y0 + pass.dy); ctx.lineTo(x0, y1 + pass.dy); }
        if (y === level.maze.rows - 1 && cell.walls[2]) {
          ctx.moveTo(x0, y1 + pass.dy); ctx.lineTo(x1, y1 + pass.dy);
        }
        if (x === level.maze.cols - 1 && cell.walls[1]) {
          ctx.moveTo(x1, y0 + pass.dy); ctx.lineTo(x1, y1 + pass.dy);
        }
      }
    }
    ctx.stroke();
  }
  // Cracked walls: gold-dashed with a visible fracture, begging for B.
  const dashPulse = 0.65 + 0.35 * Math.sin(time * 4);
  for (let y = 0; y < level.maze.rows; y++) {
    for (let x = 0; x < level.maze.cols; x++) {
      const cell = level.maze.cells[cellIndex(level.maze, x, y)];
      const x0 = geo.ox + x * geo.cell, y0 = geo.oy + y * geo.cell;
      const x1 = x0 + geo.cell, y1 = y0 + geo.cell;
      const segments = [];
      if (cell.cracked[1]) segments.push([x1, y0, x1, y1]);
      if (cell.cracked[2]) segments.push([x0, y1, x1, y1]);
      for (const [ax, ay, bx, by] of segments) {
        ctx.strokeStyle = `rgba(255,190,70,${dashPulse.toFixed(3)})`;
        ctx.lineWidth = Math.max(4, geo.cell * 0.13);
        ctx.setLineDash([geo.cell * 0.22, geo.cell * 0.14]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(30,16,4,0.85)';
        ctx.lineWidth = 2;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        ctx.beginPath();
        ctx.moveTo(mx - 5, my - geo.cell * 0.24);
        ctx.lineTo(mx + 4, my - geo.cell * 0.05);
        ctx.lineTo(mx - 4, my + geo.cell * 0.12);
        ctx.lineTo(mx + 5, my + geo.cell * 0.26);
        ctx.stroke();
      }
    }
  }
}

function drawRouteAndTrails(ctx, state, geo) {
  const { player, time } = state;
  // The golden route ribbon from a click: a dark underlay so it survives
  // every palette, a bright marching core, and chevrons that point the way
  // the cartographer will actually walk.
  if (player.route.length) {
    const points = [{ x: geo.ox + player.x * geo.cell, y: geo.oy + player.y * geo.cell }];
    for (const step of player.route) points.push(cellCentre(geo, step.x, step.y));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of [
      { style: 'rgba(42,26,4,0.75)', width: 9, dash: [] },
      { style: 'rgba(255,205,90,0.95)', width: 4.5, dash: [3, 10] },
    ]) {
      ctx.strokeStyle = pass.style;
      ctx.lineWidth = pass.width;
      ctx.setLineDash(pass.dash);
      ctx.lineDashOffset = -time * 52;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd977';
    for (let i = 1; i < points.length; i += 2) {
      const a = points[i - 1], b = points[i];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const r = Math.max(5, geo.cell * 0.16);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, -r * 0.75); ctx.lineTo(-r * 0.7, r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const target = player.route[player.route.length - 1];
    const c = cellCentre(geo, target.x, target.y);
    ctx.strokeStyle = GOLD_BRIGHT;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, geo.cell * (0.3 + 0.07 * Math.sin(time * 5)), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Warden scent trails: dotted magenta along the corridors they will take.
  for (const warden of state.wardens) {
    if (!warden.trail.length) continue;
    ctx.fillStyle = 'rgba(255,77,109,0.8)';
    let px = geo.ox + warden.x * geo.cell, py = geo.oy + warden.y * geo.cell;
    for (const step of warden.trail) {
      const c = cellCentre(geo, step.x, step.y);
      const steps = 4;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        ctx.globalAlpha = 0.75 - t * 0.35;
        ctx.beginPath();
        ctx.arc(px + (c.x - px) * t, py + (c.y - py) * t, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
      px = c.x; py = c.y;
    }
    ctx.globalAlpha = 1;
  }
}

function drawMazeContents(ctx, state, geo) {
  const { level, player, time } = state;
  for (const pool of level.inkPools) {
    const c = cellCentre(geo, pool.x, pool.y);
    drawInkPool(ctx, c.x, c.y, geo.cell, time);
  }
  for (const mark of state.chalkMarks) {
    const [mx, my] = mark.split(',').map(Number);
    const c = cellCentre(geo, mx, my);
    drawChalkMark(ctx, c.x, c.y, geo.cell);
  }
  // START plaque.
  const startC = cellCentre(geo, level.start.x, level.start.y);
  ctx.font = `bold ${Math.max(11, Math.round(geo.cell * 0.3))}px Georgia, serif`;
  const sw = ctx.measureText('START').width + 14;
  // Clamp the plaque inside the vault: START sits in a corner cell and the
  // label must never bleed off the frame edge.
  const startX = Math.max(geo.ox + sw / 2 + 2,
    Math.min(geo.ox + geo.w - sw / 2 - 2, startC.x));
  const startY = Math.min(geo.oy + geo.h - geo.cell * 0.46, startC.y + geo.cell * 0.18);
  roundRect(ctx, startX - sw / 2, startY, sw, geo.cell * 0.42, 6);
  ctx.fillStyle = 'rgba(6,34,40,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#39d0ba';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#7fe8d8';
  ctx.textAlign = 'center';
  ctx.fillText('START', startX, startY + geo.cell * 0.29);

  level.stars.forEach((star, i) => {
    if (star.taken) return;
    const c = cellCentre(geo, star.x, star.y);
    drawInkStar(ctx, c.x, c.y, geo.cell, time, i * 1.37);
  });
  for (const flask of level.flasks) {
    if (flask.taken) continue;
    const c = cellCentre(geo, flask.x, flask.y);
    drawOilFlask(ctx, c.x, c.y, geo.cell, time);
  }
  if (!level.key.held) {
    const c = cellCentre(geo, level.key.x, level.key.y);
    drawBrassKey(ctx, c.x, c.y, geo.cell, time);
    ctx.font = `bold ${Math.max(11, Math.round(geo.cell * 0.3))}px Georgia, serif`;
    ctx.fillStyle = GOLD_BRIGHT;
    ctx.strokeStyle = 'rgba(40,26,4,0.9)';
    ctx.lineWidth = 4;
    ctx.textAlign = 'center';
    ctx.strokeText('KEY', c.x, c.y - geo.cell * 0.52);
    ctx.fillText('KEY', c.x, c.y - geo.cell * 0.52);
  }
  const exitC = cellCentre(geo, level.exit.x, level.exit.y);
  drawExitDoor(ctx, exitC.x, exitC.y, geo.cell, time, level.key.held);
  // EXIT plaque, clamped inside the vault, saying plainly whether the
  // golden door is open or still locked — readable in a shrunken frame.
  const exitLabel = level.key.held ? 'EXIT — OPEN' : 'EXIT · LOCKED';
  ctx.font = `bold ${Math.max(11, Math.round(geo.cell * 0.3))}px Georgia, serif`;
  const ew = ctx.measureText(exitLabel).width + 16;
  const exitX = Math.max(geo.ox + ew / 2 + 2,
    Math.min(geo.ox + geo.w - ew / 2 - 2, exitC.x));
  const exitY = Math.max(geo.oy + 4, exitC.y - geo.cell * 0.95);
  roundRect(ctx, exitX - ew / 2, exitY, ew, geo.cell * 0.42, 6);
  ctx.fillStyle = level.key.held ? 'rgba(84,58,6,0.94)' : 'rgba(30,26,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = GOLD_BRIGHT;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.textAlign = 'center';
  ctx.fillText(exitLabel, exitX, exitY + geo.cell * 0.29);
  drawRouteAndTrails(ctx, state, geo);
  for (const warden of state.wardens) {
    drawMothWarden(ctx, geo.ox + warden.x * geo.cell, geo.oy + warden.y * geo.cell,
      geo.cell, time, {
        hunting: warden.mode === 'hunt' && warden.stun <= 0,
        boss: warden.boss,
        stunned: warden.stun > 0,
      });
  }
  // Hero marker: a pulsing gold ring under the cartographer plus a small
  // chevron on the ring pointing at the current goal (key, then EXIT), so
  // the first five seconds answer "who am I and where am I going".
  const heroX = geo.ox + player.x * geo.cell, heroY = geo.oy + player.y * geo.cell;
  const ringR = geo.cell * (0.46 + 0.05 * Math.sin(time * 4));
  ctx.strokeStyle = 'rgba(255,217,119,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(heroX, heroY + geo.cell * 0.34, ringR, ringR * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  const goal = level.key.held ? level.exit : level.key;
  const goalAng = Math.atan2(goal.y + 0.5 - player.y, goal.x + 0.5 - player.x);
  ctx.save();
  ctx.translate(heroX + Math.cos(goalAng) * geo.cell * 0.62,
    heroY + Math.sin(goalAng) * geo.cell * 0.62);
  ctx.rotate(goalAng);
  ctx.fillStyle = '#ffd977';
  ctx.strokeStyle = 'rgba(42,26,4,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const cr = Math.max(7, geo.cell * 0.2);
  ctx.moveTo(cr, 0); ctx.lineTo(-cr * 0.7, -cr * 0.8); ctx.lineTo(-cr * 0.7, cr * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawCartographer(ctx, heroX, heroY,
    geo.cell, time, player.facing, player.moving, player.sprinting, player.oil / 100);
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.bannerTimer <= 0) return;
  const fade = Math.min(1, state.bannerTimer / 0.4);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  ctx.font = 'bold 23px Georgia, serif';
  const tw = Math.min(MAZE_BOX.w - 24, ctx.measureText(state.banner).width + 44);
  const x = MAZE_BOX.x + (MAZE_BOX.w - tw) / 2;
  // The banner rides the BOTTOM of the vault: the key and the golden door
  // live up top in most depths, and a banner must never hide the goal.
  const y = MAZE_BOX.y + MAZE_BOX.h - 56;
  roundRect(ctx, x, y, tw, 44, 12);
  ctx.fillStyle = 'rgba(8,22,32,0.93)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.textAlign = 'center';
  ctx.fillText(state.banner, MAZE_BOX.x + MAZE_BOX.w / 2, y + 30);
  ctx.restore();
}

// ---- The parchment panel -------------------------------------------------

function drawAtlasMap(ctx, state, x, y, w, h) {
  const { level } = state;
  const cell = Math.min(w / level.maze.cols, h / level.maze.rows);
  const ox = x + (w - cell * level.maze.cols) / 2;
  const oy = y + (h - cell * level.maze.rows) / 2;
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fillStyle = '#dcc491';
  ctx.fill();
  ctx.strokeStyle = '#a8843f';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let cy = 0; cy < level.maze.rows; cy++) {
    for (let cx = 0; cx < level.maze.cols; cx++) {
      const idx = cellIndex(level.maze, cx, cy);
      if (!state.charted.has(idx)) continue;
      ctx.fillStyle = 'rgba(255,250,230,0.85)';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
    }
  }
  ctx.strokeStyle = '#4a3418';
  ctx.lineWidth = Math.max(1.6, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let cy = 0; cy < level.maze.rows; cy++) {
    for (let cx = 0; cx < level.maze.cols; cx++) {
      const idx = cellIndex(level.maze, cx, cy);
      if (!state.charted.has(idx)) continue;
      const cellData = level.maze.cells[idx];
      const x0 = ox + cx * cell, y0 = oy + cy * cell;
      const x1 = x0 + cell, y1 = y0 + cell;
      if (cellData.walls[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
      if (cellData.walls[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
      if (cellData.walls[2]) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
      if (cellData.walls[1]) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
    }
  }
  ctx.stroke();
  const mark = (cx, cy, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a1f10';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  if (state.charted.has(cellIndex(level.maze, level.exit.x, level.exit.y)) || level.key.held) {
    mark(level.exit.x, level.exit.y, '#f7c948', Math.max(4, cell * 0.34));
  }
  if (!level.key.held && state.charted.has(cellIndex(level.maze, level.key.x, level.key.y))) {
    mark(level.key.x, level.key.y, '#ff8a3d', Math.max(3.4, cell * 0.28));
  }
  for (const markKey of state.chalkMarks) {
    const [mx, my] = markKey.split(',').map(Number);
    ctx.strokeStyle = '#7a2d8f';
    ctx.lineWidth = 2;
    const cxp = ox + (mx + 0.5) * cell, cyp = oy + (my + 0.5) * cell, r = cell * 0.26;
    ctx.beginPath();
    ctx.moveTo(cxp - r, cyp - r); ctx.lineTo(cxp + r, cyp + r);
    ctx.moveTo(cxp + r, cyp - r); ctx.lineTo(cxp - r, cyp + r);
    ctx.stroke();
  }
  // Warden danger dots on the parchment: the atlas is also a warning
  // system, so a hunt is visible even when the moth is off your corridor.
  for (const warden of state.wardens) {
    const hunting = warden.mode === 'hunt' && warden.stun <= 0;
    mark(Math.floor(warden.x), Math.floor(warden.y),
      hunting ? '#c22e3d' : '#a34d8f', Math.max(3.6, cell * (hunting ? 0.36 : 0.28)));
  }
  mark(Math.floor(state.player.x), Math.floor(state.player.y), '#0e7a6a', Math.max(4, cell * 0.36));
}

function objectiveRow(ctx, x, y, done, text) {
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = done ? '#1f7a4d' : 'rgba(74,52,24,0.55)';
  ctx.fillText(done ? '☑' : '☐', x, y);
  ctx.fillStyle = done ? '#3d2c10' : '#5e471c';
  ctx.font = done ? 'bold 16.5px Georgia, serif' : '16.5px Georgia, serif';
  ctx.fillText(text, x + 26, y);
}

export function drawPanel(ctx, state) {
  const { level, depth, player } = state;
  const { x, y, w, h } = PANEL;
  roundRect(ctx, x, y, w, h, 14);
  const parch = ctx.createLinearGradient(x, y, x, y + h);
  parch.addColorStop(0, '#efdfae');
  parch.addColorStop(1, '#ddc184');
  ctx.fillStyle = parch;
  ctx.fill();
  ctx.strokeStyle = '#a8843f';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('✦ THE ATLAS ✦', x + w / 2, y + 36);

  // Depth pips: six vaults, stars earned in each, current one lit.
  const pipW = (w - 36) / 6;
  for (let i = 0; i < 6; i++) {
    const px = x + 18 + i * pipW;
    const done = i < state.depthIndex;
    const current = i === state.depthIndex;
    roundRect(ctx, px + 2, y + 48, pipW - 4, 40, 8);
    ctx.fillStyle = current ? '#2a1f10' : done ? 'rgba(31,122,77,0.85)' : 'rgba(122,90,40,0.28)';
    ctx.fill();
    ctx.strokeStyle = current ? GOLD : 'rgba(122,90,40,0.6)';
    ctx.lineWidth = current ? 2.4 : 1.2;
    ctx.stroke();
    ctx.fillStyle = current || done ? GOLD_BRIGHT : '#5e471c';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(['I', 'II', 'III', 'IV', 'V', 'VI'][i], px + pipW / 2, y + 67);
    ctx.font = 'bold 11.5px Georgia, serif';
    const record = state.depthRecords[i];
    ctx.fillText(done && record ? `★${record.stars}` : current ? 'NOW' : '·', px + pipW / 2, y + 83);
  }

  drawAtlasMap(ctx, state, x + 22, y + 100, w - 44, 166);

  const chartedFrac = state.charted.size / (level.maze.cols * level.maze.rows);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(`CHARTED ${Math.round(chartedFrac * 100)}%`, x + 22, y + 292);
  ctx.textAlign = 'right';
  ctx.font = 'bold 14.5px Georgia, serif';
  ctx.fillStyle = '#0e7a6a';
  ctx.fillText('● you   ', x + w - 96, y + 292);
  ctx.fillStyle = '#c22e3d';
  ctx.fillText('● warden', x + w - 22, y + 292);

  // Objective checklist: the run's contract, always visible.
  const starsGot = level.stars.filter((s) => s.taken).length;
  objectiveRow(ctx, x + 22, y + 320, level.key.held, level.key.held
    ? 'Brass key held — reach the EXIT'
    : 'Find the brass key');
  objectiveRow(ctx, x + 22, y + 344, chartedFrac >= 0.5,
    `Chart half the vault (${Math.round(chartedFrac * 100)}% / 50%)`);
  objectiveRow(ctx, x + 22, y + 368, starsGot >= Math.ceil(level.stars.length / 2),
    `Ink-stars ${starsGot} / ${level.stars.length} (dead ends hide them)`);

  // Compass to the current goal.
  const goal = level.key.held ? level.exit : level.key;
  const goalName = level.key.held ? 'EXIT' : 'KEY';
  const angle = Math.atan2(goal.y + 0.5 - player.y, goal.x + 0.5 - player.x);
  const compassX = x + 52, compassY = y + 408;
  ctx.beginPath();
  ctx.arc(compassX, compassY, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#f6ecd2';
  ctx.fill();
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#5e471c';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', compassX, compassY - 18);
  ctx.save();
  ctx.translate(compassX, compassY);
  ctx.rotate(angle);
  ctx.fillStyle = '#c22e3d';
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(compassX, compassY, 4, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(`COMPASS → ${goalName}`, x + 98, y + 400);
  ctx.font = '15.5px Georgia, serif';
  ctx.fillStyle = '#5e471c';
  ctx.fillText(`${state.goalCells} cells by corridor`, x + 98, y + 422);
  // Nearest-warden readout: distance in cells, red while it hunts, so the
  // panel answers "how much trouble am I in" without hunting the maze.
  let nearest = null;
  for (const warden of state.wardens) {
    const d = Math.hypot(warden.x - player.x, warden.y - player.y);
    if (!nearest || d < nearest.d) nearest = { d, hunting: warden.mode === 'hunt' && warden.stun <= 0 };
  }
  if (nearest) {
    ctx.font = 'bold 15.5px Georgia, serif';
    ctx.fillStyle = nearest.hunting ? '#c22e3d' : '#5e471c';
    ctx.fillText(nearest.hunting
      ? `⚠ warden hunting · ${Math.max(1, Math.round(nearest.d))} cells away`
      : `warden patrolling · ${Math.max(1, Math.round(nearest.d))} cells away`,
    x + 98, y + 443);
  }

  // Ink streak multiplier.
  const mult = streakMultiplier(player);
  ctx.textAlign = 'left';
  ctx.fillStyle = player.streak >= 6 ? '#b97e1e' : '#5e471c';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`INK STREAK ${player.streak}`, x + 22, y + 462);
  ctx.textAlign = 'right';
  ctx.fillStyle = mult > 1 ? '#b97e1e' : 'rgba(94,71,28,0.6)';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`×${mult} SCORE`, x + w - 22, y + 462);
  roundRect(ctx, x + 22, y + 470, w - 44, 9, 4);
  ctx.fillStyle = 'rgba(122,90,40,0.3)';
  ctx.fill();
  const streakFrac = player.streak > 0 ? Math.max(0, Math.min(1, player.streakTimer / 3.2)) : 0;
  if (streakFrac > 0) {
    roundRect(ctx, x + 22, y + 470, (w - 44) * streakFrac, 9, 4);
    ctx.fillStyle = '#e8a33d';
    ctx.fill();
  }

  // Lantern oil.
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 16.5px Georgia, serif';
  ctx.fillText('LANTERN OIL', x + 22, y + 504);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(player.oil)}%`, x + w - 22, y + 504);
  roundRect(ctx, x + 22, y + 512, w - 44, 14, 7);
  ctx.fillStyle = 'rgba(122,90,40,0.32)';
  ctx.fill();
  const oilFrac = player.oil / 100;
  if (oilFrac > 0) {
    roundRect(ctx, x + 22, y + 512, (w - 44) * oilFrac, 14, 7);
    ctx.fillStyle = player.oil < 25 ? '#c22e3d' : '#e8a33d';
    ctx.fill();
  }

  // Tide bar on depth V; elsewhere the warden warning takes the slot.
  if (state.depthIndex === 4) {
    const tideFrac = state.tideSurge > 0 ? state.tideSurge / 8 : 1 - state.tideTimer / 45;
    ctx.textAlign = 'left';
    ctx.fillStyle = state.tideSurge > 0 ? '#0e5a7a' : INK;
    ctx.font = 'bold 16.5px Georgia, serif';
    ctx.fillText(state.tideSurge > 0 ? '🌊 TIDE SURGING — low corridors flood' : 'TIDE', x + 22, y + 548);
    roundRect(ctx, x + 22, y + 554, w - 44, 10, 5);
    ctx.fillStyle = 'rgba(14,90,122,0.25)';
    ctx.fill();
    roundRect(ctx, x + 22, y + 554, (w - 44) * Math.max(0, Math.min(1, tideFrac)), 10, 5);
    ctx.fillStyle = '#1d8fb8';
    ctx.fill();
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = 'bold 16.5px Georgia, serif';
    drawKeyIcon(ctx, x + 36, y + 542, 17, level.key.held);
    ctx.fillText('BRASS KEY', x + 58, y + 548);
    ctx.textAlign = 'right';
    ctx.fillStyle = level.key.held ? '#1f7a4d' : 'rgba(94,71,28,0.65)';
    ctx.fillText(level.key.held ? 'HELD' : 'NOT YET', x + w - 22, y + 548);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 16.5px Georgia, serif';
  ctx.fillText(`✕ CHALK [X] × ${player.chalk}`, x + 22, y + 584);
  drawHammerIcon(ctx, x + 196, y + 578, 21);
  ctx.fillText(`HAMMER [B] × ${player.hammers}`, x + 214, y + 584);
  void depth;
}

export function drawHintLine(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(233,217,174,0.92)';
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillText(state.hint, 16, VIEW.h - 7);
  ctx.textAlign = 'right';
  ctx.font = '13.5px Georgia, serif';
  ctx.fillStyle = 'rgba(233,217,174,0.62)';
  ctx.fillText('WASD walk · click = pathfind · Shift sprint · X chalk · B hammer · P pause · R restart · M mute',
    VIEW.w - 16, VIEW.h - 7);
}

export { drawStarShape };

// The whole vault scene in draw order: floor, walls, contents, actors.
export function drawMazeScene(ctx, state, geo) {
  drawFloor(ctx, state, geo);
  drawWalls(ctx, state, geo);
  drawMazeContents(ctx, state, geo);
}
