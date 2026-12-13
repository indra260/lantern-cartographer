// Title, depth-clear stamp, victory ledger and pause/help overlays.
// The title is staged over the live first vault but kept to the maze side
// of the frame, so the atlas panel stays readable in the screenshot: the
// game explains itself in one frame instead of hiding behind a menu.

import { VIEW, MAZE_BOX, GOLD, GOLD_BRIGHT, formatTime, gradeFor } from './config.js';
import { drawStarShape, drawMothWarden, drawCartographer } from './sprites.js';

function panel(ctx, x, y, w, h, fill = 'rgba(7,24,34,0.93)') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

function button(ctx, x, y, w, h, label, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.4);
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,60,0.65)';
  ctx.shadowBlur = 14 + pulse * 10;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#ffd977');
  grad.addColorStop(1, '#e8a33d');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#7a5210';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = '#2a1f10';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 9);
  return { x, y, w, h };
}

const FEATURE_CHIPS = [
  '6 DEPTHS · 66 STARS', 'FILLING ATLAS MAP', 'KEY + GOLDEN EXIT',
  '11 MOTH-WARDEN HUNTS', 'HAMMER SHORTCUTS', 'INK-STREAK ×5 SCORE',
  'TIDE SURGE · INK POOLS', 'MOTH STEALS THE KEY',
];

export function drawTitle(ctx, state) {
  const { time } = state;
  ctx.fillStyle = 'rgba(3,14,22,0.72)';
  ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
  const cx = MAZE_BOX.x + MAZE_BOX.w / 2;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,60,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.font = 'bold 63px Georgia, serif';
  ctx.fillText('LANTERN CARTOGRAPHER', cx, 196);
  ctx.restore();
  ctx.fillStyle = '#f6ecd2';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('— The Sunken Atlas —', cx, 240);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = 'rgba(246,236,210,0.95)';
  ctx.fillText('Six flooded vaults. One brass lantern. Chart every corridor on your', cx, 282);
  ctx.fillText('parchment atlas, find the brass key, slip past the moth-wardens,', cx, 308);
  ctx.fillText('and reach the golden EXIT door — timed and counted.', cx, 334);

  // The two rivals, drawn large so the cast reads at a glance.
  drawCartographer(ctx, cx - 210, 392, 46, time, 1, true, false, 1);
  drawMothWarden(ctx, cx + 210, 386, 42, time, { hunting: true });
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillStyle = 'rgba(246,236,210,0.85)';
  ctx.fillText('you, with the lantern', cx - 210, 448);
  ctx.fillText('a moth-warden, hunting', cx + 210, 448);

  // Feature chips in two rows of four.
  ctx.font = 'bold 14.5px Georgia, serif';
  FEATURE_CHIPS.forEach((chip, i) => {
    const row = Math.floor(i / 4), col = i % 4;
    const w = 196, h = 34;
    const x = cx - (w * 4 + 30) / 2 + col * (w + 10);
    const y = 468 + row * 44;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 17);
    ctx.fillStyle = 'rgba(10,52,58,0.92)';
    ctx.fill();
    ctx.strokeStyle = '#39d0ba';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#c9fff2';
    ctx.fillText(chip, x + w / 2, y + 22);
  });

  panel(ctx, cx - 380, 566, 760, 62, 'rgba(7,24,34,0.9)');
  ctx.fillStyle = '#f6ecd2';
  ctx.font = '18.5px Georgia, serif';
  ctx.fillText('WASD / arrows — walk      Mouse click — pathfind a golden route', cx, 592);
  ctx.fillText('Shift — sprint (burns oil)      X — chalk mark      B — hammer cracked walls', cx, 618);

  state.titleButton = button(ctx, cx - 180, 640, 360, 52, '▶  BEGIN DEPTH I', time);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(246,236,210,0.75)';
  if (state.bestScore > 0) ctx.fillText(`Enter also starts · best score ${state.bestScore}`, cx, 712 - 6);
}

export function drawDepthClear(ctx, state) {
  const record = state.depthRecords[state.depthIndex];
  const cx = VIEW.w / 2;
  ctx.fillStyle = 'rgba(3,14,22,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, cx - 340, 150, 680, 420);
  // The cartographer's stamp, slamming in with a slight rotation.
  const stampIn = Math.min(1, state.screenTimer / 0.35);
  const scale = 1.6 - stampIn * 0.6;
  ctx.save();
  ctx.translate(cx + 205, 252);
  ctx.rotate(-0.16);
  ctx.scale(scale, scale);
  ctx.globalAlpha = stampIn;
  ctx.strokeStyle = '#39d0ba';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#39d0ba';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHARTED', 0, -4);
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`${record.charted}%`, 0, 26);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(`✦ DEPTH ${state.depth.numeral} CHARTED ✦`, cx - 40, 232);
  ctx.fillStyle = '#f6ecd2';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(state.depth.name, cx - 40, 266);

  const rows = [
    ['Time', formatTime(record.time)],
    ['Steps', String(record.steps)],
    ['Ink-stars', `${record.stars} / ${record.starsTotal}`],
    ['Best ink streak', String(record.bestStreak)],
    ['Depth score', String(record.score)],
  ];
  ctx.font = '21px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = 322 + i * 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(246,236,210,0.8)';
    ctx.fillText(label, cx - 250, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText(value, cx + 60, y);
    ctx.font = '21px Georgia, serif';
  });
  const next = state.depthIndex + 1;
  state.clearButton = button(ctx, cx - 200, 492, 400, 54,
    next < 6 ? `DESCEND TO DEPTH ${['I', 'II', 'III', 'IV', 'V', 'VI'][next]}  ▶` : 'OPEN THE ATLAS  ▶',
    state.time);
}

export function drawVictory(ctx, state) {
  const cx = VIEW.w / 2;
  ctx.fillStyle = 'rgba(3,14,22,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, cx - 420, 92, 840, 540);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,60,0.6)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('✦ THE ATLAS IS COMPLETE ✦', cx, 162);
  ctx.restore();
  ctx.fillStyle = '#f6ecd2';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('All six depths charted. The golden door closes behind you.', cx, 196);

  const band = gradeFor(state.score);
  // Grade medallion.
  const mx = cx - 290, my = 300;
  const grad = ctx.createRadialGradient(mx - 20, my - 24, 8, mx, my, 78);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(1, '#c98f2a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(mx, my, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5210';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#2a1f10';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText(band.grade, mx, my + 30);
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(band.title, mx, my + 112);

  const totalTime = state.depthRecords.reduce((a, r) => a + r.time, 0);
  const totalSteps = state.depthRecords.reduce((a, r) => a + r.steps, 0);
  const totalStars = state.depthRecords.reduce((a, r) => a + r.stars, 0);
  const starsTotal = state.depthRecords.reduce((a, r) => a + r.starsTotal, 0);
  const rows = [
    ['Total time', formatTime(totalTime)],
    ['Total steps', String(totalSteps)],
    ['Ink-stars', `${totalStars} / ${starsTotal}`],
    ['Final score', String(state.score)],
    ['Best score', String(Math.max(state.bestScore, state.score))],
  ];
  ctx.font = '22px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = 246 + i * 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(246,236,210,0.82)';
    ctx.fillText(label, cx - 140, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText(value, cx + 330, y);
    ctx.font = '22px Georgia, serif';
  });

  // Per-depth ledger.
  const tableY = 478;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = 'rgba(233,217,174,0.7)';
  const cols = [
    ['DEPTH', cx - 360, 'left'], ['TIME', cx + 40, 'right'],
    ['STEPS', cx + 140, 'right'], ['STARS', cx + 230, 'right'],
    ['CHARTED', cx + 330, 'right'],
  ];
  for (const [label, x, align] of cols) {
    ctx.textAlign = align;
    ctx.fillText(label, x, tableY);
  }
  ctx.font = '17.5px Georgia, serif';
  state.depthRecords.forEach((record, i) => {
    const y = tableY + 26 + i * 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f6ecd2';
    ctx.fillText(record.name, cx - 360, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(record.time), cx + 40, y);
    ctx.fillText(String(record.steps), cx + 140, y);
    ctx.fillText(`${record.stars}/${record.starsTotal}`, cx + 230, y);
    ctx.fillText(`${record.charted}%`, cx + 330, y);
  });
  // Falling ink-stars, kept faint so the ledger stays readable.
  ctx.fillStyle = 'rgba(255,217,119,0.38)';
  for (let i = 0; i < 14; i++) {
    const x = cx - 400 + ((i * 137.5) % 800);
    const y = 110 + ((i * 89.3 + state.time * 26) % 500);
    drawStarShape(ctx, x, y, 5 + (i % 3) * 2, 5, 0.48, state.time + i);
    ctx.fill();
  }
  state.victoryButton = button(ctx, cx - 190, 640, 380, 52, '↻  CHART IT AGAIN', state.time);
}

export function drawPause(ctx, state) {
  const cx = VIEW.w / 2;
  ctx.fillStyle = 'rgba(3,14,22,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, cx - 330, 150, 660, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('THE LANTERN RESTS', cx, 222);
  ctx.fillStyle = '#f6ecd2';
  ctx.font = '20px Georgia, serif';
  const lines = [
    'WASD / arrow keys — walk the corridors',
    'Mouse click — pathfind a golden route',
    'Shift — sprint (burns lantern oil, wardens smell it)',
    'X — drop a chalk mark at a junction',
    'B — hammer a gold-dashed cracked wall',
    'Find the brass key, then reach the golden EXIT.',
    'Chart corridors in a flowing line to build the ink streak.',
    'Red dots on the atlas are wardens; the panel counts their distance.',
    'A warden touch costs oil, time and your streak.',
    'Depth V floods on the tide; the Atlas Moth steals keys.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 262 + i * 29));
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = 'rgba(246,236,210,0.8)';
  ctx.fillText('P or Esc — resume · R — restart depth · M — mute', cx, 548);
  void state;
}
