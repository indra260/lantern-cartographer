// The heads-up display and screens around the maze:
//
//   top strip   — the timed, counted run: TIME, STEPS, STARS, DEPTH, SCORE,
//                 in type big enough to read when the screenshot is shrunk
//   right panel — the parchment ATLAS that fills in as corridors are walked,
//                 the compass to the golden door, lantern oil, and the tools
//                 (brass key, chalk, hammer) with their counts
//   overlays    — title, pause, depth-clear and the final graded atlas

import { LAYOUT, LEVELS, PALETTE, VIEW, clamp, formatTime, gradeFor } from "./config.js";
import { DIRS, cellIndex } from "./pathfind.js";
import { compassBearing } from "./player.js";

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY + lineHeight;
}

export function drawTopHud(ctx, state) {
  const bar = LAYOUT.hud;
  ctx.fillStyle = "rgba(7,20,30,.94)";
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(bar.x, bar.y + bar.h - 3, bar.w, 3);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "900 25px Georgia, serif";
  ctx.fillText("LANTERN CARTOGRAPHER", 24, 34);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillText(LEVELS[state.levelIndex].name, 24, 58);

  const stats = [
    { label: "TIME", value: formatTime(state.time), color: "#ffffff" },
    { label: "STEPS", value: String(state.steps), color: "#ffffff" },
    { label: "STARS", value: state.starsGot + "/" + state.starsTotal, color: PALETTE.star },
    { label: "DEPTH", value: (state.levelIndex + 1) + "/6", color: PALETTE.teal },
    { label: "SCORE", value: String(Math.max(0, Math.round(state.score))), color: PALETTE.gold },
  ];
  let x = 452;
  for (const stat of stats) {
    ctx.fillStyle = "rgba(255,255,255,.07)";
    roundedRect(ctx, x, 10, 148, 56, 10); ctx.fill();
    ctx.strokeStyle = "rgba(224,168,60,.4)"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "900 12px Georgia, serif";
    ctx.fillText(stat.label, x + 74, 28);
    ctx.fillStyle = stat.color;
    ctx.font = "900 29px Georgia, serif";
    ctx.fillText(stat.value, x + 74, 58);
    x += 158;
  }
}

function drawAtlasMinimap(ctx, state, panel) {
  const maze = state.maze;
  const mapBox = { x: panel.x + 18, y: panel.y + 50, w: panel.w - 36, h: 194 };
  const tile = Math.min(mapBox.w / maze.cols, mapBox.h / maze.rows);
  const originX = mapBox.x + (mapBox.w - tile * maze.cols) / 2;
  const originY = mapBox.y + (mapBox.h - tile * maze.rows) / 2;

  ctx.fillStyle = "rgba(74,52,24,.14)";
  roundedRect(ctx, mapBox.x - 6, mapBox.y - 6, mapBox.w + 12, mapBox.h + 12, 10); ctx.fill();
  ctx.strokeStyle = "rgba(74,52,24,.55)"; ctx.lineWidth = 1.6; ctx.stroke();

  // Inked corridors: only explored cells appear on the parchment.
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      ctx.fillStyle = "#f7ead0";
      ctx.fillRect(originX + x * tile, originY + y * tile, tile + 0.5, tile + 0.5);
    }
  }
  ctx.strokeStyle = PALETTE.parchmentInk;
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      const walls = maze.walls[cellIndex(maze, x, y)];
      const px = originX + x * tile;
      const py = originY + y * tile;
      ctx.lineWidth = Math.max(1.4, tile * 0.22);
      for (const dir of DIRS) {
        if ((walls & dir.bit) === 0) continue;
        ctx.beginPath();
        if (dir.name === "north") { ctx.moveTo(px, py); ctx.lineTo(px + tile, py); }
        if (dir.name === "south") { ctx.moveTo(px, py + tile); ctx.lineTo(px + tile, py + tile); }
        if (dir.name === "west") { ctx.moveTo(px, py); ctx.lineTo(px, py + tile); }
        if (dir.name === "east") { ctx.moveTo(px + tile, py); ctx.lineTo(px + tile, py + tile); }
        ctx.stroke();
      }
    }
  }
  // Chalk markers, key and the golden door on the atlas.
  ctx.strokeStyle = "#b03a2e";
  ctx.lineWidth = 2;
  for (const idx of state.markers) {
    const mx = originX + (idx % maze.cols + 0.5) * tile;
    const my = originY + (Math.floor(idx / maze.cols) + 0.5) * tile;
    const r = Math.max(3, tile * 0.3);
    ctx.beginPath();
    ctx.moveTo(mx - r, my - r); ctx.lineTo(mx + r, my + r);
    ctx.moveTo(mx + r, my - r); ctx.lineTo(mx - r, my + r);
    ctx.stroke();
  }
  if (maze.keyCell && !state.keyTaken && state.explored.has(cellIndex(maze, maze.keyCell.x, maze.keyCell.y))) {
    ctx.fillStyle = "#b97e1e";
    ctx.font = `900 ${Math.max(11, tile * 0.95)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("K", originX + (maze.keyCell.x + 0.5) * tile, originY + (maze.keyCell.y + 0.82) * tile);
  }
  const exitX = originX + (maze.exit.x + 0.5) * tile;
  const exitY = originY + (maze.exit.y + 0.5) * tile;
  ctx.fillStyle = "#d9940d";
  ctx.beginPath(); ctx.arc(exitX, exitY, Math.max(5, tile * 0.42), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7a4a00"; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = "#fff3c4";
  ctx.font = `900 ${Math.max(9, tile * 0.62)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText("★", exitX, exitY + Math.max(3, tile * 0.22));
  // The cartographer.
  const playerX = originX + state.player.x * tile;
  const playerY = originY + state.player.y * tile;
  ctx.fillStyle = "#0d7a68";
  ctx.beginPath(); ctx.arc(playerX, playerY, Math.max(4.5, tile * 0.36), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();

  const exploredPct = Math.round((state.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.font = "900 15px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("CHARTED " + exploredPct + "%", mapBox.x, mapBox.y + mapBox.h + 30);
  ctx.textAlign = "right";
  ctx.font = "italic 13px Georgia, serif";
  ctx.fillText("fills as you walk", mapBox.x + mapBox.w, mapBox.y + mapBox.h + 30);
  return mapBox.y + mapBox.h + 42;
}

function drawToolRow(ctx, x, y, icon, label, value, dim) {
  ctx.globalAlpha = dim ? 0.42 : 1;
  ctx.font = "21px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.fillText(icon, x, y + 7);
  ctx.font = "900 15px Georgia, serif";
  ctx.fillText(label, x + 34, y + 6);
  ctx.textAlign = "right";
  ctx.font = "900 19px Georgia, serif";
  ctx.fillText(value, x + 300, y + 7);
  ctx.globalAlpha = 1;
}

export function drawSidePanel(ctx, state, time) {
  const panel = LAYOUT.panel;
  const gradient = ctx.createLinearGradient(panel.x, panel.y, panel.x, panel.y + panel.h);
  gradient.addColorStop(0, "#efdcb2");
  gradient.addColorStop(1, "#ddc28c");
  ctx.fillStyle = gradient;
  roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 16); ctx.fill();
  ctx.strokeStyle = "#8a6a34"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = "rgba(138,106,52,.5)"; ctx.lineWidth = 1.2;
  roundedRect(ctx, panel.x + 7, panel.y + 7, panel.w - 14, panel.h - 14, 12); ctx.stroke();

  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.textAlign = "center";
  ctx.font = "900 24px Georgia, serif";
  ctx.fillText("✦ THE ATLAS ✦", panel.x + panel.w / 2, panel.y + 36);

  let y = drawAtlasMinimap(ctx, state, panel);
  y += 8;

  // Compass to the golden door.
  const bearing = compassBearing(state);
  const compassX = panel.x + 52;
  const compassY = y + 30;
  ctx.fillStyle = "#f7ead0";
  ctx.beginPath(); ctx.arc(compassX, compassY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a6a34"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.font = "900 11px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("N", compassX, compassY - 17);
  ctx.save();
  ctx.translate(compassX, compassY);
  ctx.rotate(bearing.angle);
  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.moveTo(23, 0); ctx.lineTo(-6, -6); ctx.lineTo(-2, 0); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.beginPath(); ctx.arc(compassX, compassY, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "900 16px Georgia, serif";
  ctx.fillText("COMPASS → EXIT", panel.x + 96, compassY - 4);
  ctx.font = "15px Georgia, serif";
  ctx.fillText(Math.round(bearing.cells) + " cells to the golden door", panel.x + 96, compassY + 18);
  y = compassY + 48;

  // Lantern oil.
  ctx.font = "900 15px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.fillText("🪔 LANTERN OIL", panel.x + 18, y + 6);
  ctx.textAlign = "right";
  ctx.fillText(Math.round(state.oil) + "%", panel.x + panel.w - 18, y + 6);
  ctx.fillStyle = "rgba(74,52,24,.25)";
  roundedRect(ctx, panel.x + 18, y + 14, panel.w - 36, 15, 7); ctx.fill();
  const oilRatio = clamp(state.oil / 100, 0, 1);
  ctx.fillStyle = state.oil > 28 ? "#e0a83c" : (Math.floor(time * 4) % 2 === 0 ? "#ff6a5e" : "#c0392b");
  if (oilRatio > 0.01) {
    roundedRect(ctx, panel.x + 18, y + 14, (panel.w - 36) * oilRatio, 15, 7); ctx.fill();
  }
  y += 48;

  drawToolRow(ctx, panel.x + 18, y, "🗝", "BRASS KEY", state.keys > 0 ? "HELD" : (state.maze.doorEdge && !state.maze.doorOpen ? "FIND IT" : "—"), state.keys === 0);
  y += 32;
  drawToolRow(ctx, panel.x + 18, y, "✕", "CHALK  [X]", "× " + state.chalk, state.chalk === 0);
  y += 32;
  drawToolRow(ctx, panel.x + 18, y, "🔨", "HAMMER  [B]", "× " + state.hammer, state.hammer === 0);
  y += 40;

  ctx.strokeStyle = "rgba(138,106,52,.6)"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(panel.x + 18, y); ctx.lineTo(panel.x + panel.w - 18, y); ctx.stroke();
  y += 24;
  ctx.fillStyle = PALETTE.parchmentInk;
  ctx.font = "italic 15px Georgia, serif";
  ctx.textAlign = "left";
  y = wrapText(ctx, state.message || LEVELS[state.levelIndex].lesson, panel.x + 18, y, panel.w - 36, 20);
  y += 4;
  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = "rgba(74,52,24,.85)";
  wrapText(ctx, "WASD walk · click pathfinds · Shift sprints · P pause · R restart · M mute", panel.x + 18, y, panel.w - 36, 17);
}

function drawButton(ctx, state, x, y, w, h, label, action, primary = true) {
  ctx.fillStyle = primary ? PALETTE.brass : "rgba(255,255,255,.12)";
  roundedRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = primary ? PALETTE.gold : "rgba(255,255,255,.4)";
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = primary ? "#3a2408" : PALETTE.text;
  ctx.font = "900 21px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  state.buttons.push({ x, y, w, h, action });
}

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4,12,20,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitleScreen(ctx, state, time) {
  dimScreen(ctx, 0.58);
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "900 63px Georgia, serif";
  ctx.shadowColor = "rgba(255,183,77,.65)";
  ctx.shadowBlur = 26;
  ctx.fillText("LANTERN CARTOGRAPHER", VIEW.width / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "italic 30px Georgia, serif";
  ctx.fillText("— The Sunken Atlas —", VIEW.width / 2, 196);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = "#d8e6ee";
  ctx.textAlign = "left";
  wrapText(ctx,
    "Six flooded vaults. One brass lantern. Chart every corridor on your parchment atlas, "
    + "find the brass key, slip past the moth-wardens, and reach the golden EXIT door — timed and counted.",
    VIEW.width / 2 - 430, 240, 860, 27);

  const chips = ["6 DEPTHS", "FILLING ATLAS MAP", "KEY + LOCKED DOOR", "MOTH-WARDENS", "HAMMER SHORTCUTS", "CHALK MARKERS"];
  ctx.font = "900 14px Georgia, serif";
  ctx.textAlign = "center";
  const chipWidths = chips.map((chip) => ctx.measureText(chip).width + 24);
  let chipX = VIEW.width / 2 - (chipWidths.reduce((a, b) => a + b, 0) + 10 * (chips.length - 1)) / 2;
  for (const chip of chips) {
    const w = ctx.measureText(chip).width + 24;
    ctx.fillStyle = "rgba(63,214,192,.16)";
    roundedRect(ctx, chipX, 316, w, 34, 17); ctx.fill();
    ctx.strokeStyle = "rgba(63,214,192,.65)"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = "#bff3e8";
    ctx.fillText(chip, chipX + w / 2, 338);
    chipX += w + 10;
  }

  ctx.fillStyle = "rgba(7,20,30,.82)";
  roundedRect(ctx, VIEW.width / 2 - 430, 380, 860, 128, 16); ctx.fill();
  ctx.strokeStyle = "rgba(224,168,60,.5)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = "19px Georgia, serif";
  const lines = [
    "WASD / arrow keys — walk        Mouse click — pathfind to a corridor",
    "Shift — sprint (burns oil)        X — drop a chalk marker        B — hammer a cracked wall",
    "Grab ink-stars for score. Ink pools and warden touches cost oil, time and points.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 420 + i * 34));

  const pulse = 1 + Math.sin(time * 3) * 0.02;
  drawButton(ctx, state, VIEW.width / 2 - 170 * pulse, 540, 340 * pulse, 62, "▶  BEGIN DEPTH I", "start");
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "15px Georgia, serif";
  ctx.fillText("Enter also starts · best score " + state.bestScore, VIEW.width / 2, 640);
}

export function drawPauseScreen(ctx, state) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "900 56px Georgia, serif";
  ctx.fillText("PAUSED", VIEW.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "20px Georgia, serif";
  ctx.fillText("The lantern waits. " + LEVELS[state.levelIndex].name
    + " · " + formatTime(state.time) + " · " + state.steps + " steps", VIEW.width / 2, 348);
  drawButton(ctx, state, VIEW.width / 2 - 150, 390, 300, 56, "RESUME  [P]", "resume");
  drawButton(ctx, state, VIEW.width / 2 - 150, 462, 300, 56, "RESTART DEPTH  [R]", "restart", false);
}

export function drawDepthClearScreen(ctx, state) {
  dimScreen(ctx, 0.5);
  const stats = state.depthStats[state.depthStats.length - 1];
  const card = { x: VIEW.width / 2 - 330, y: 150, w: 660, h: 400 };
  ctx.fillStyle = "rgba(10,26,38,.95)";
  roundedRect(ctx, card.x, card.y, card.w, card.h, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "900 44px Georgia, serif";
  ctx.fillText("✦ DEPTH CHARTED ✦", VIEW.width / 2, card.y + 66);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "italic 21px Georgia, serif";
  ctx.fillText(stats.name, VIEW.width / 2, card.y + 102);
  const rows = [
    ["Time", formatTime(stats.time) + "  (par " + formatTime(stats.par) + ")"],
    ["Steps", String(stats.steps) + "  ·  shortest route " + stats.solutionLength],
    ["Ink-stars", stats.starsGot + " / " + stats.starsTotal],
    ["Atlas charted", stats.chartedPct + "%"],
    ["Depth score", String(stats.score)],
    ["Total score", String(Math.round(state.score))],
  ];
  ctx.font = "20px Georgia, serif";
  rows.forEach(([label, value], i) => {
    const y = card.y + 152 + i * 36;
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, card.x + 90, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 20px Georgia, serif";
    ctx.fillText(value, card.x + card.w - 90, y);
    ctx.font = "20px Georgia, serif";
  });
  drawButton(ctx, state, VIEW.width / 2 - 190, card.y + card.h - 78, 380, 56,
    "DESCEND TO " + LEVELS[state.levelIndex + 1].short.toUpperCase() + "  ▶", "next");
}

export function drawWinScreen(ctx, state) {
  dimScreen(ctx, 0.55);
  const grade = gradeFor(state.score, state.maxScore);
  const card = { x: VIEW.width / 2 - 400, y: 84, w: 800, h: 552 };
  ctx.fillStyle = "rgba(10,26,38,.96)";
  roundedRect(ctx, card.x, card.y, card.w, card.h, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "900 46px Georgia, serif";
  ctx.fillText("✦ THE ATLAS IS COMPLETE ✦", VIEW.width / 2, card.y + 64);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "italic 20px Georgia, serif";
  ctx.fillText("All six depths charted. The golden door closes behind you.", VIEW.width / 2, card.y + 98);

  // Grade seal.
  ctx.save();
  ctx.translate(card.x + 118, card.y + 196);
  ctx.fillStyle = "#b97e1e";
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "#fff3c4";
  ctx.font = "900 74px Georgia, serif";
  ctx.fillText(grade.letter, 0, 27);
  ctx.restore();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "900 24px Georgia, serif";
  ctx.fillText(grade.word, card.x + 118, card.y + 292);

  const totals = [
    ["Total time", formatTime(state.totalTime)],
    ["Total steps", String(state.totalSteps)],
    ["Ink-stars", state.totalStarsGot + " / " + state.totalStars],
    ["Final score", String(Math.round(state.score))],
    ["Best score", String(state.bestScore)],
  ];
  ctx.font = "20px Georgia, serif";
  totals.forEach(([label, value], i) => {
    const y = card.y + 150 + i * 38;
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, card.x + 230, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 21px Georgia, serif";
    ctx.fillText(value, card.x + card.w - 70, y);
    ctx.font = "20px Georgia, serif";
  });

  // Per-depth table.
  const tableY = card.y + 344;
  ctx.font = "900 14px Georgia, serif";
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = "left";
  ctx.fillText("DEPTH", card.x + 70, tableY);
  ctx.textAlign = "right";
  ctx.fillText("TIME", card.x + 470, tableY);
  ctx.fillText("STEPS", card.x + 570, tableY);
  ctx.fillText("STARS", card.x + 650, tableY);
  ctx.fillText("SCORE", card.x + card.w - 70, tableY);
  ctx.font = "16px Georgia, serif";
  state.depthStats.forEach((stats, i) => {
    const y = tableY + 25 + i * 22;
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(stats.short, card.x + 70, y);
    ctx.textAlign = "right";
    ctx.fillText(formatTime(stats.time), card.x + 470, y);
    ctx.fillText(String(stats.steps), card.x + 570, y);
    ctx.fillText(stats.starsGot + "/" + stats.starsTotal, card.x + 650, y);
    ctx.fillText(String(stats.score), card.x + card.w - 70, y);
  });
  drawButton(ctx, state, VIEW.width / 2 - 170, card.y + card.h - 72, 340, 54, "↻  CHART IT AGAIN", "again");
}

export function drawMessageBanner(ctx, state) {
  if (!state.banner || state.bannerClock <= 0) return;
  const alpha = clamp(state.bannerClock / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = "900 24px Georgia, serif";
  const w = ctx.measureText(state.banner).width + 44;
  const x = LAYOUT.maze.x + (LAYOUT.maze.w - w) / 2;
  ctx.fillStyle = "rgba(7,20,30,.88)";
  roundedRect(ctx, x, LAYOUT.maze.y + 16, w, 44, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.textAlign = "center";
  ctx.fillText(state.banner, x + w / 2, LAYOUT.maze.y + 45);
  ctx.restore();
}
