// Rendering the flooded vault: stone walls and watery floors, a lantern
// that lights the corridors around the cartographer, remembered corridors
// kept at half-light, and unexplored stone as a faint silhouette — so the
// maze always reads at a glance while the parchment atlas (hud.js) is the
// map that visibly fills in as you walk. The golden exit door glows through
// the dark with a beacon and an EXIT sign: always findable, never free.

import { LAYOUT, PALETTE, PLAYER, clamp } from "./config.js";
import { DIRS, cellIndex } from "./pathfind.js";

export function mazeGeometry(maze) {
  const box = LAYOUT.maze;
  const tile = Math.min(box.w / maze.cols, box.h / maze.rows);
  const width = tile * maze.cols;
  const height = tile * maze.rows;
  return {
    tile,
    originX: box.x + (box.w - width) / 2,
    originY: box.y + (box.h - height) / 2,
    width,
    height,
  };
}

export function cellCentre(geo, x, y) {
  return { x: geo.originX + (x + 0.5) * geo.tile, y: geo.originY + (y + 0.5) * geo.tile };
}

function visibilityOf(state, x, y) {
  const player = state.player;
  const distance = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
  const radius = state.oil > 0 ? PLAYER.lanternRadius : PLAYER.dimRadius;
  if (distance <= radius) return 2; // lantern-lit
  if (state.explored.has(cellIndex(state.maze, x, y))) return 1; // remembered
  return 0; // silhouette
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, state, geo, time) {
  const box = LAYOUT.maze;
  const gradient = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
  gradient.addColorStop(0, "#102a3e");
  gradient.addColorStop(1, "#081826");
  ctx.fillStyle = gradient;
  roundedRect(ctx, box.x - 6, box.y - 6, box.w + 12, box.h + 12, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(224,168,60,.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Slow water shimmer behind the vault.
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.strokeStyle = "rgba(63,214,192,.07)";
  ctx.lineWidth = 7;
  for (let i = 0; i < 7; i += 1) {
    const y = box.y + 40 + i * 88 + Math.sin(time * 0.5 + i * 1.7) * 9;
    ctx.beginPath();
    for (let x = box.x; x <= box.x + box.w; x += 36) {
      const yy = y + Math.sin(x * 0.018 + time * 0.8 + i) * 6;
      if (x === box.x) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  void geo;
}

function drawFloors(ctx, state, geo) {
  const maze = state.maze;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const vis = visibilityOf(state, x, y);
      const px = geo.originX + x * geo.tile;
      const py = geo.originY + y * geo.tile;
      const checker = (x + y) % 2 === 0;
      if (vis === 2) ctx.fillStyle = checker ? "#2a5a68" : "#24505e";
      else if (vis === 1) ctx.fillStyle = checker ? "#1b4256" : "#173a4e";
      else ctx.fillStyle = checker ? "#102635" : "#0e2231";
      ctx.fillRect(px, py, geo.tile + 0.5, geo.tile + 0.5);
      if (vis > 0 && (x * 7 + y * 13) % 11 === 0) {
        // A worn mosaic diamond in some remembered tiles.
        ctx.fillStyle = vis === 2 ? "rgba(255,215,94,.20)" : "rgba(255,215,94,.10)";
        const c = cellCentre(geo, x, y);
        const r = geo.tile * 0.16;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - r); ctx.lineTo(c.x + r, c.y);
        ctx.lineTo(c.x, c.y + r); ctx.lineTo(c.x - r, c.y);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function wallSegment(geo, x, y, dir) {
  const px = geo.originX + x * geo.tile;
  const py = geo.originY + y * geo.tile;
  if (dir.name === "north") return [px, py, px + geo.tile, py];
  if (dir.name === "south") return [px, py + geo.tile, px + geo.tile, py + geo.tile];
  if (dir.name === "west") return [px, py, px, py + geo.tile];
  return [px + geo.tile, py, px + geo.tile, py + geo.tile];
}

function drawWalls(ctx, state, geo) {
  const maze = state.maze;
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const walls = maze.walls[cellIndex(maze, x, y)];
      const vis = visibilityOf(state, x, y);
      for (const dir of DIRS) {
        if ((walls & dir.bit) === 0) continue;
        // Draw each interior wall once (from its north/west cell), borders always.
        if ((dir.name === "south" && y < maze.rows - 1) || (dir.name === "east" && x < maze.cols - 1)) {
          const nVis = visibilityOf(state, x + dir.dx, y + dir.dy);
          if (Math.max(vis, nVis) === 0 && vis === 0) {
            // still draw silhouette below via the max check
          }
          var drawVis = Math.max(vis, nVis);
        } else {
          var drawVis = vis;
        }
        const [x1, y1, x2, y2] = wallSegment(geo, x, y, dir);
        ctx.strokeStyle = drawVis === 2 ? "#5d8aa6" : drawVis === 1 ? "#3d637e" : "#22435c";
        ctx.lineWidth = Math.max(4, geo.tile * 0.24);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = drawVis === 2 ? "#8fb8cf" : drawVis === 1 ? "#5d84a0" : "#2e546f";
        ctx.lineWidth = Math.max(1.6, geo.tile * 0.09);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
  }
}

function drawCrackedWalls(ctx, state, geo, time) {
  ctx.save();
  ctx.strokeStyle = "#ffd75e";
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  for (const edge of state.maze.cracked) {
    if (state.brokenWalls.has(edge)) continue;
    const [kind, coords] = edge.split(":");
    const [ex, ey] = coords.split(",").map(Number);
    const cx = kind === "v" ? ex + 1 : ex + 0.5;
    const cy = kind === "v" ? ey + 0.5 : ey + 1;
    const px = geo.originX + cx * geo.tile;
    const py = geo.originY + cy * geo.tile;
    const r = geo.tile * (0.30 + Math.sin(time * 3) * 0.03);
    ctx.beginPath();
    ctx.moveTo(px - r, py - r * 0.6);
    ctx.lineTo(px - r * 0.2, py);
    ctx.lineTo(px + r * 0.3, py - r * 0.5);
    ctx.lineTo(px + r, py + r * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLockedDoor(ctx, state, geo, time) {
  const maze = state.maze;
  if (!maze.doorEdge || maze.doorOpen) return;
  const [kind, coords] = maze.doorEdge.split(":");
  const [ex, ey] = coords.split(",").map(Number);
  const cx = kind === "v" ? ex + 1 : ex + 0.5;
  const cy = kind === "v" ? ey + 0.5 : ey + 1;
  const px = geo.originX + cx * geo.tile;
  const py = geo.originY + cy * geo.tile;
  const t = geo.tile;
  ctx.save();
  ctx.shadowColor = "rgba(255,183,77,.9)";
  ctx.shadowBlur = 14 + Math.sin(time * 4) * 5;
  ctx.fillStyle = "#8a5a14";
  if (kind === "v") roundedRect(ctx, px - t * 0.17, py - t * 0.52, t * 0.34, t * 1.04, 5);
  else roundedRect(ctx, px - t * 0.52, py - t * 0.17, t * 1.04, t * 0.34, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Padlock.
  ctx.fillStyle = PALETTE.gold;
  roundedRect(ctx, px - t * 0.17, py - t * 0.05, t * 0.34, t * 0.30, 4);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2, t * 0.09);
  ctx.beginPath();
  ctx.arc(px, py - t * 0.05, t * 0.14, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = "#5a3c08";
  ctx.beginPath(); ctx.arc(px, py + t * 0.09, t * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawExitDoor(ctx, state, geo, time) {
  const { exit } = state.maze;
  const c = cellCentre(geo, exit.x, exit.y);
  const t = geo.tile;
  ctx.save();
  // Beacon pillar so the way out is findable from anywhere.
  const beam = ctx.createLinearGradient(c.x, c.y - t * 3.2, c.x, c.y);
  beam.addColorStop(0, "rgba(255,215,94,0)");
  beam.addColorStop(1, "rgba(255,215,94,.34)");
  ctx.fillStyle = beam;
  ctx.fillRect(c.x - t * 0.30, c.y - t * 3.2, t * 0.60, t * 3.2);
  ctx.shadowColor = "rgba(255,200,60,.95)";
  ctx.shadowBlur = 22 + Math.sin(time * 3.2) * 7;
  // Golden arch door.
  ctx.fillStyle = "#b97e1e";
  ctx.beginPath();
  ctx.moveTo(c.x - t * 0.36, c.y + t * 0.44);
  ctx.lineTo(c.x - t * 0.36, c.y - t * 0.10);
  ctx.arc(c.x, c.y - t * 0.10, t * 0.36, Math.PI, 0);
  ctx.lineTo(c.x + t * 0.36, c.y + t * 0.44);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = "rgba(90,60,8,.8)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(c.x, c.y - t * 0.44); ctx.lineTo(c.x, c.y + t * 0.44); ctx.stroke();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.arc(c.x - t * 0.12, c.y + t * 0.08, t * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(c.x + t * 0.12, c.y + t * 0.08, t * 0.055, 0, Math.PI * 2); ctx.fill();
  // EXIT sign.
  ctx.font = `900 ${Math.max(11, t * 0.42)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#081826";
  const labelW = ctx.measureText("EXIT").width + 12;
  roundedRect(ctx, c.x - labelW / 2, c.y - t * 1.02, labelW, Math.max(16, t * 0.56), 6);
  ctx.fillStyle = PALETTE.gold; ctx.fill();
  ctx.fillStyle = "#4a2f04";
  ctx.fillText("EXIT", c.x, c.y - t * 1.02 + Math.max(16, t * 0.56) * 0.76);
  ctx.restore();
}

function drawStar(ctx, x, y, r, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = rotation + (i * Math.PI) / 5 - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPickupsAndTraps(ctx, state, geo, time) {
  const maze = state.maze;
  const t = geo.tile;
  const eachCell = (set, draw) => {
    for (const idx of set) {
      const x = idx % maze.cols;
      const y = Math.floor(idx / maze.cols);
      if (visibilityOf(state, x, y) === 0) continue;
      const c = cellCentre(geo, x, y);
      draw(c.x, c.y, x, y);
    }
  };
  // Ink pools first, under everything.
  eachCell(maze.traps, (px, py) => {
    ctx.fillStyle = "rgba(10,10,28,.88)";
    ctx.beginPath();
    ctx.ellipse(px, py, t * 0.40, t * 0.30, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(150,120,255,.55)";
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "rgba(201,167,255,.8)";
    ctx.beginPath();
    ctx.ellipse(px - t * 0.12, py - t * 0.08, t * 0.13, t * 0.06, 0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  eachCell(maze.stars, (px, py, x, y) => {
    const bob = Math.sin(time * 2.6 + x * 1.3 + y) * t * 0.05;
    ctx.save();
    ctx.shadowColor = "rgba(255,226,122,.95)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = PALETTE.star;
    drawStar(ctx, px, py + bob, t * 0.30, time * 0.7);
    ctx.fill();
    ctx.restore();
  });
  eachCell(maze.oils, (px, py) => {
    ctx.fillStyle = "#7a4a12";
    roundedRect(ctx, px - t * 0.16, py - t * 0.26, t * 0.32, t * 0.52, 5); ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    roundedRect(ctx, px - t * 0.11, py - t * 0.05, t * 0.22, t * 0.26, 3); ctx.fill();
    ctx.fillStyle = "#3a2408";
    ctx.fillRect(px - t * 0.07, py - t * 0.36, t * 0.14, t * 0.12);
  });
  eachCell(maze.chalks, (px, py) => {
    ctx.save();
    ctx.translate(px, py); ctx.rotate(-0.6);
    ctx.fillStyle = "#f4ead2";
    roundedRect(ctx, -t * 0.26, -t * 0.09, t * 0.52, t * 0.18, 4); ctx.fill();
    ctx.fillStyle = PALETTE.teal;
    ctx.fillRect(t * 0.12, -t * 0.09, t * 0.14, t * 0.18);
    ctx.restore();
  });
  eachCell(maze.hammers, (px, py) => {
    ctx.save();
    ctx.translate(px, py); ctx.rotate(0.7);
    ctx.fillStyle = "#8a5a2a";
    ctx.fillRect(-t * 0.06, -t * 0.05, t * 0.12, t * 0.44);
    ctx.fillStyle = "#b9c9d4";
    roundedRect(ctx, -t * 0.30, -t * 0.30, t * 0.60, t * 0.26, 4); ctx.fill();
    ctx.restore();
  });
  // The brass key, big and unmissable once seen.
  if (maze.keyCell && !state.keyTaken && visibilityOf(state, maze.keyCell.x, maze.keyCell.y) > 0) {
    const c = cellCentre(geo, maze.keyCell.x, maze.keyCell.y);
    const bob = Math.sin(time * 3) * t * 0.06;
    ctx.save();
    ctx.translate(c.x, c.y + bob); ctx.rotate(-0.5);
    ctx.shadowColor = "rgba(255,200,60,.95)"; ctx.shadowBlur = 16;
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = Math.max(3, t * 0.13);
    ctx.beginPath(); ctx.arc(-t * 0.20, 0, t * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-t * 0.04, 0); ctx.lineTo(t * 0.36, 0); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(t * 0.22, 0); ctx.lineTo(t * 0.22, t * 0.17);
    ctx.moveTo(t * 0.36, 0); ctx.lineTo(t * 0.36, t * 0.22);
    ctx.stroke();
    ctx.restore();
  }
  // Chalk markers the player dropped.
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(2.4, t * 0.11);
  ctx.lineCap = "round";
  for (const idx of state.markers) {
    const x = idx % maze.cols;
    const y = Math.floor(idx / maze.cols);
    const c = cellCentre(geo, x, y);
    const r = t * 0.26;
    ctx.beginPath();
    ctx.moveTo(c.x - r, c.y - r); ctx.lineTo(c.x + r, c.y + r);
    ctx.moveTo(c.x + r, c.y - r); ctx.lineTo(c.x - r, c.y + r);
    ctx.stroke();
  }
}

// The START label, drawn over the walls so it never hides behind stone.
function drawStartLabel(ctx, state, geo) {
  const start = cellCentre(geo, state.maze.start.x, state.maze.start.y);
  const labelX = Math.max(geo.originX + 32, Math.min(geo.originX + geo.width - 32, start.x));
  ctx.save();
  ctx.fillStyle = "rgba(7,20,30,.82)";
  roundedRect(ctx, labelX - 31, start.y - 11, 62, 22, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(63,214,192,.8)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#3fd6c0";
  ctx.font = "900 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("START", labelX, start.y + 5);
  ctx.restore();
}

function drawWaypoint(ctx, state, geo, time) {
  if (!state.waypointPath || state.waypointPath.length < 2) return;
  ctx.save();
  ctx.strokeStyle = "rgba(63,214,192,.75)";
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath();
  const p = state.player;
  ctx.moveTo(geo.originX + p.x * geo.tile, geo.originY + p.y * geo.tile);
  for (const cell of state.waypointPath) {
    const c = cellCentre(geo, cell.x, cell.y);
    ctx.lineTo(c.x, c.y);
  }
  ctx.stroke();
  const goal = state.waypointPath[state.waypointPath.length - 1];
  const c = cellCentre(geo, goal.x, goal.y);
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(c.x, c.y, geo.tile * 0.30, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawWarden(ctx, state, geo, warden, time) {
  const px = geo.originX + warden.x * geo.tile;
  const py = geo.originY + warden.y * geo.tile;
  const t = geo.tile;
  const flap = Math.sin(warden.wingPhase) * 0.55;
  ctx.save();
  ctx.translate(px, py);
  ctx.shadowColor = warden.hunting ? "rgba(255,106,94,.9)" : "rgba(201,167,255,.8)";
  ctx.shadowBlur = 14;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.5));
    ctx.fillStyle = warden.hunting ? "rgba(255,170,160,.92)" : "rgba(220,200,255,.92)";
    ctx.beginPath();
    ctx.ellipse(side * t * 0.34, -t * 0.10, t * 0.36, t * 0.18, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(90,60,140,.55)";
    ctx.beginPath();
    ctx.ellipse(side * t * 0.40, -t * 0.12, t * 0.13, t * 0.08, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#4a3566";
  ctx.beginPath();
  ctx.ellipse(0, 0, t * 0.17, t * 0.30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6a4f8f";
  ctx.beginPath(); ctx.arc(0, -t * 0.30, t * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = warden.hunting ? "#ff3b30" : "#ffe27a";
  ctx.beginPath(); ctx.arc(-t * 0.07, -t * 0.32, t * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(t * 0.07, -t * 0.32, t * 0.045, 0, Math.PI * 2); ctx.fill();
  if (warden.hunting) {
    ctx.fillStyle = "#ff6a5e";
    ctx.font = `900 ${Math.max(13, t * 0.55)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("!", 0, -t * 0.62 + Math.sin(time * 8) * 2);
  }
  ctx.restore();
}

function drawPlayer(ctx, state, geo, time) {
  const player = state.player;
  const px = geo.originX + player.x * geo.tile;
  const py = geo.originY + player.y * geo.tile;
  const t = geo.tile;
  const blink = player.invulnerable > 0 && Math.floor(time * 10) % 2 === 0;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1.14, 1.14);
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(0, t * 0.40, t * 0.30, t * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  const swing = player.moving ? Math.sin(player.walkPhase) * t * 0.16 : 0;
  // Boots.
  ctx.fillStyle = "#3a2a18";
  roundedRect(ctx, -t * 0.20 + swing, t * 0.26, t * 0.17, t * 0.16, 4); ctx.fill();
  roundedRect(ctx, t * 0.04 - swing, t * 0.26, t * 0.17, t * 0.16, 4); ctx.fill();
  // Teal cloak.
  ctx.fillStyle = "#12806e";
  ctx.beginPath();
  ctx.moveTo(-t * 0.30, t * 0.34);
  ctx.quadraticCurveTo(-t * 0.34, -t * 0.28, 0, -t * 0.34);
  ctx.quadraticCurveTo(t * 0.34, -t * 0.28, t * 0.30, t * 0.34);
  ctx.quadraticCurveTo(0, t * 0.44, -t * 0.30, t * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#0a5a4e"; ctx.lineWidth = 2; ctx.stroke();
  // Brass belt and map tube.
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(-t * 0.24, t * 0.10, t * 0.48, t * 0.09);
  ctx.save();
  ctx.rotate(0.7);
  ctx.fillStyle = PALETTE.parchment;
  roundedRect(ctx, -t * 0.07, -t * 0.42, t * 0.14, t * 0.52, 5); ctx.fill();
  ctx.restore();
  // Head, hood and scarf.
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(0, -t * 0.38, t * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0d6a5a";
  ctx.beginPath(); ctx.arc(0, -t * 0.44, t * 0.23, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = "#e0a83c";
  roundedRect(ctx, -t * 0.20, -t * 0.24, t * 0.40, t * 0.11, 5); ctx.fill();
  ctx.fillStyle = "#22303c";
  ctx.beginPath(); ctx.arc(player.facing * t * 0.08, -t * 0.38, t * 0.035, 0, Math.PI * 2); ctx.fill();
  // The brass lantern, held out front.
  const lx = player.facing * t * 0.42;
  const ly = t * 0.02 + Math.sin(time * 2.4) * t * 0.03;
  ctx.strokeStyle = "#f2c79b"; ctx.lineWidth = Math.max(3, t * 0.11); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(player.facing * t * 0.18, -t * 0.05); ctx.lineTo(lx, ly - t * 0.14); ctx.stroke();
  ctx.save();
  ctx.shadowColor = "rgba(255,184,77,1)";
  ctx.shadowBlur = 20;
  ctx.fillStyle = state.oil > 0 ? "#ffd75e" : "#8a7a4a";
  roundedRect(ctx, lx - t * 0.13, ly - t * 0.14, t * 0.26, t * 0.34, 5); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#7a4a12"; ctx.lineWidth = 2.2;
  roundedRect(ctx, lx - t * 0.13, ly - t * 0.14, t * 0.26, t * 0.34, 5); ctx.stroke();
  ctx.beginPath(); ctx.arc(lx, ly - t * 0.14, t * 0.10, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

function drawLanternGlow(ctx, state, geo) {
  const player = state.player;
  const px = geo.originX + player.x * geo.tile;
  const py = geo.originY + player.y * geo.tile;
  const radius = (state.oil > 0 ? PLAYER.lanternRadius : PLAYER.dimRadius) * geo.tile;
  const glow = ctx.createRadialGradient(px, py, radius * 0.1, px, py, radius);
  glow.addColorStop(0, "rgba(255,190,90,.30)");
  glow.addColorStop(0.55, "rgba(255,170,70,.13)");
  glow.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI * 2); ctx.fill();
}

function drawParticlesAndFloaters(ctx, state, geo) {
  for (const p of state.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(geo.originX + p.x * geo.tile, geo.originY + p.y * geo.tile, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.font = "900 19px Georgia, serif";
    ctx.fillStyle = f.color;
    ctx.strokeStyle = "rgba(6,16,24,.85)";
    ctx.lineWidth = 4;
    const px = geo.originX + f.x * geo.tile;
    const py = geo.originY + f.y * geo.tile;
    ctx.strokeText(f.text, px, py);
    ctx.fillText(f.text, px, py);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, state, time) {
  const geo = mazeGeometry(state.maze);
  ctx.save();
  if (state.shake > 0) {
    const amount = state.shake * 7;
    ctx.translate(Math.sin(time * 71) * amount, Math.cos(time * 83) * amount);
  }
  drawBackdrop(ctx, state, geo, time);
  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, LAYOUT.maze.x, LAYOUT.maze.y, LAYOUT.maze.w, LAYOUT.maze.h, 14);
  ctx.clip();
  drawFloors(ctx, state, geo);
  drawWaypoint(ctx, state, geo, time);
  drawPickupsAndTraps(ctx, state, geo, time);
  drawWalls(ctx, state, geo);
  drawStartLabel(ctx, state, geo);
  drawCrackedWalls(ctx, state, geo, time);
  drawLockedDoor(ctx, state, geo, time);
  drawExitDoor(ctx, state, geo, time);
  for (const warden of state.wardens) {
    const cellX = Math.floor(warden.x);
    const cellY = Math.floor(warden.y);
    if (visibilityOf(state, cellX, cellY) > 0 || warden.hunting) {
      drawWarden(ctx, state, geo, warden, time);
    }
  }
  drawPlayer(ctx, state, geo, time);
  drawLanternGlow(ctx, state, geo);
  drawParticlesAndFloaters(ctx, state, geo);
  ctx.restore();
  ctx.restore();
  return geo;
}
