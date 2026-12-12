// Canvas rendering of the vault: stone floor, raised walls, flooded
// corridors, the glowing exit stair, gates, treasure, the keeper and the
// Warden — all under a flickering lantern light. Cells far from the lantern
// fall into darkness; explored cells stay as a dim memory, unexplored ones
// as silhouettes, and the exit beacon always burns through the dark so the
// way out is findable at a glance.

import { boardGeometry, cellCenter, BOARD_RECT, STAGE_W, STAGE_H } from './layout.js';
import { hash2 } from './rng.js';
import { key } from './maze.js';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Lantern light radius in cells; oil and flicker move it. */
export function lightRadius(game) {
  const flicker = Math.sin(game.time / 110) * 0.07 + Math.sin(game.time / 47) * 0.04;
  return 2.15 + (game.oil / 100) * 2.65 + flicker;
}

export function drawScene(ctx, game) {
  const { world } = game;
  const theme = world.config.theme;
  const geo = boardGeometry(world.maze.cols, world.maze.rows);

  // Backdrop and board frame.
  const bgGrad = ctx.createRadialGradient(STAGE_W / 2, STAGE_H / 2, 120, STAGE_W / 2, STAGE_H / 2, 820);
  bgGrad.addColorStop(0, theme.bg);
  bgGrad.addColorStop(1, '#02080a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, BOARD_RECT.x - 8, BOARD_RECT.y - 8, BOARD_RECT.w + 16, BOARD_RECT.h + 16, 16);
  ctx.fillStyle = '#0a1c1e';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, BOARD_RECT.x - 8, BOARD_RECT.y - 8, BOARD_RECT.w + 16, BOARD_RECT.h + 16, 16);
  ctx.strokeStyle = 'rgba(255,196,96,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  roundRect(ctx, geo.ox - 4, geo.oy - 4, geo.w + 8, geo.h + 8, 10);
  ctx.clip();
  drawFloor(ctx, game, geo);
  drawExit(ctx, game, geo);
  drawItems(ctx, game, geo);
  drawGates(ctx, game, geo);
  drawWalls(ctx, game, geo);
  drawDarkness(ctx, game, geo);
  drawGateBeacons(ctx, game, geo);
  drawExitBeacon(ctx, game, geo);
  drawWarden(ctx, game, geo);
  drawKeeper(ctx, game, geo);
  drawParticles(ctx, game, geo);
  drawFloaters(ctx, game, geo);
  ctx.restore();

  // Vignette over the board only, so the HUD stays crisp.
  const vg = ctx.createRadialGradient(
    BOARD_RECT.x + BOARD_RECT.w / 2, BOARD_RECT.y + BOARD_RECT.h / 2, 260,
    BOARD_RECT.x + BOARD_RECT.w / 2, BOARD_RECT.y + BOARD_RECT.h / 2, 640);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vg;
  roundRect(ctx, BOARD_RECT.x - 8, BOARD_RECT.y - 8, BOARD_RECT.w + 16, BOARD_RECT.h + 16, 16);
  ctx.fill();
}

function drawFloor(ctx, game, geo) {
  const { maze, flooded, start } = game.world;
  const theme = game.world.config.theme;
  const c = geo.cell;
  for (const cell of maze.cells) {
    const x = geo.ox + cell.x * c;
    const y = geo.oy + cell.y * c;
    const shade = hash2(cell.x, cell.y, 11);
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? theme.floorA : theme.floorB;
    ctx.fillRect(x, y, c + 0.5, c + 0.5);
    // Stone variation: a lighter worn patch and dark speckles, hash-placed.
    ctx.fillStyle = `rgba(255,255,240,${0.03 + shade * 0.05})`;
    ctx.fillRect(x + shade * c * 0.5, y + hash2(cell.x, cell.y, 12) * c * 0.5, c * 0.46, c * 0.4);
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    for (let i = 0; i < 3; i++) {
      const sx = x + hash2(cell.x, cell.y, 20 + i) * c;
      const sy = y + hash2(cell.x, cell.y, 30 + i) * c;
      ctx.fillRect(sx, sy, Math.max(1.4, c * 0.045), Math.max(1.4, c * 0.045));
    }
    // Occasional crack.
    if (hash2(cell.x, cell.y, 41) > 0.82) {
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + c * 0.2, y + c * 0.75);
      ctx.lineTo(x + c * 0.48, y + c * 0.5);
      ctx.lineTo(x + c * 0.72, y + c * 0.62);
      ctx.stroke();
    }
    if (flooded.has(key(cell.x, cell.y))) {
      ctx.fillStyle = theme.water;
      roundRect(ctx, x + 2, y + 2, c - 4, c - 4, c * 0.22);
      ctx.fill();
      // Animated ripple arcs.
      const phase = (game.time / 900 + hash2(cell.x, cell.y, 51)) % 1;
      ctx.strokeStyle = `rgba(210,245,255,${0.34 * (1 - phase)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x + c / 2, y + c / 2, c * 0.1 + phase * c * 0.3, (c * 0.1 + phase * c * 0.3) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The keeper's landing: a brass ring where every descent begins.
  const s = cellCenter(geo, start.x, start.y);
  ctx.strokeStyle = 'rgba(255,196,96,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.px, s.py, c * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,196,96,0.75)';
  ctx.font = `700 ${Math.max(9, c * 0.24)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('IN', s.px, s.py + c * 0.09);
}

function drawWalls(ctx, game, geo) {
  const { maze } = game.world;
  const theme = game.world.config.theme;
  const c = geo.cell;
  const t = Math.max(5, c * 0.3);
  const segments = [];
  for (const cell of maze.cells) {
    const x = geo.ox + cell.x * c;
    const y = geo.oy + cell.y * c;
    if (cell.n) segments.push({ x: x - t / 2, y: y - t / 2, w: c + t, h: t, horiz: true, cx: cell.x, cy: cell.y });
    if (cell.w) segments.push({ x: x - t / 2, y: y - t / 2, w: t, h: c + t, horiz: false, cx: cell.x, cy: cell.y });
    if (cell.x === maze.cols - 1 && cell.e) segments.push({ x: x + c - t / 2, y: y - t / 2, w: t, h: c + t, horiz: false, cx: cell.x, cy: cell.y });
    if (cell.y === maze.rows - 1 && cell.s) segments.push({ x: x - t / 2, y: y + c - t / 2, w: c + t, h: t, horiz: true, cx: cell.x, cy: cell.y });
  }
  // Drop shadows first, then stone bodies, then lit top edges: raised blocks.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (const s of segments) {
    roundRect(ctx, s.x + 2.5, s.y + 4, s.w, s.h, t * 0.42);
    ctx.fill();
  }
  for (const s of segments) {
    const shade = 0.88 + hash2(s.cx, s.cy, s.horiz ? 61 : 62) * 0.24;
    ctx.fillStyle = shadeColor(theme.wall, shade);
    roundRect(ctx, s.x, s.y, s.w, s.h, t * 0.42);
    ctx.fill();
    ctx.strokeStyle = theme.wallEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = theme.wallTop;
  for (const s of segments) {
    if (s.horiz) {
      roundRect(ctx, s.x + 1.5, s.y + 1.5, s.w - 3, Math.max(2, t * 0.34), t * 0.2);
    } else {
      roundRect(ctx, s.x + 1.5, s.y + 1.5, Math.max(2, t * 0.34), s.h - 3, t * 0.2);
    }
    ctx.globalAlpha = 0.75;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** Multiply a #rrggbb colour by a factor. */
function shadeColor(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${clamp((n >> 16) & 255)},${clamp((n >> 8) & 255)},${clamp(n & 255)})`;
}

function drawExit(ctx, game, geo) {
  const { exit } = game.world;
  const c = geo.cell;
  const { px, py } = cellCenter(geo, exit.x, exit.y);
  const pulse = 0.72 + Math.sin(game.time / 420) * 0.28;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, c * 1.5);
  glow.addColorStop(0, `rgba(140,255,190,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(140,255,190,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - c * 1.5, py - c * 1.5, c * 3, c * 3);
  // Arched doorway with steps climbing to daylight.
  const w = c * 0.62;
  const h = c * 0.8;
  ctx.fillStyle = '#0d2b1c';
  ctx.beginPath();
  ctx.moveTo(px - w / 2, py + h / 2);
  ctx.lineTo(px - w / 2, py - h * 0.12);
  ctx.arc(px, py - h * 0.12, w / 2, Math.PI, 0);
  ctx.lineTo(px + w / 2, py + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8dffbe';
  ctx.lineWidth = Math.max(2, c * 0.06);
  ctx.stroke();
  ctx.strokeStyle = `rgba(190,255,215,${0.85 * pulse})`;
  ctx.lineWidth = Math.max(1.6, c * 0.045);
  for (let i = 0; i < 3; i++) {
    const sy = py + h * 0.34 - i * h * 0.2;
    const sw = w * (0.78 - i * 0.17);
    ctx.beginPath();
    ctx.moveTo(px - sw / 2, sy);
    ctx.lineTo(px + sw / 2, sy);
    ctx.stroke();
  }
}

/** The beacon that survives the darkness overlay: star + EXIT label. */
function drawExitBeacon(ctx, game, geo) {
  const { exit } = game.world;
  const c = geo.cell;
  const { px, py } = cellCenter(geo, exit.x, exit.y);
  const pulse = 0.75 + Math.sin(game.time / 420) * 0.25;
  ctx.save();
  ctx.shadowColor = 'rgba(120,255,180,0.95)';
  ctx.shadowBlur = 16 * pulse;
  ctx.fillStyle = '#c9ffe0';
  star(ctx, px, py - c * 0.3, Math.max(6, c * 0.19), Math.max(2.6, c * 0.08));
  ctx.fill();
  ctx.restore();
  ctx.font = `700 ${Math.max(10, c * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,26,16,0.72)';
  const labelW = ctx.measureText('EXIT').width + 12;
  roundRect(ctx, px - labelW / 2, py + c * 0.34, labelW, Math.max(15, c * 0.42), 6);
  ctx.fill();
  ctx.fillStyle = '#a9ffc9';
  ctx.fillText('EXIT', px, py + c * 0.34 + Math.max(11.5, c * 0.32));
}

function star(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGates(ctx, game, geo) {
  const c = geo.cell;
  for (const gate of game.world.gates) {
    if (gate.open) continue;
    const { px, py } = cellCenter(geo, gate.x, gate.y);
    const w = c * 0.86;
    const h = c * 0.92;
    ctx.fillStyle = 'rgba(10,12,16,0.82)';
    roundRect(ctx, px - w / 2, py - h / 2, w, h, 5);
    ctx.fill();
    // Iron bars.
    ctx.strokeStyle = '#9fb2c4';
    ctx.lineWidth = Math.max(2.2, c * 0.07);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(px + i * w * 0.18, py - h / 2 + 3);
      ctx.lineTo(px + i * w * 0.18, py + h / 2 - 3);
      ctx.stroke();
    }
    ctx.strokeStyle = gate.kind.dark;
    ctx.lineWidth = Math.max(2.6, c * 0.09);
    ctx.beginPath();
    ctx.moveTo(px - w / 2, py - h * 0.28);
    ctx.lineTo(px + w / 2, py - h * 0.28);
    ctx.moveTo(px - w / 2, py + h * 0.28);
    ctx.lineTo(px + w / 2, py + h * 0.28);
    ctx.stroke();
    // Coloured padlock: the key it wants, readable from across the board.
    ctx.save();
    ctx.shadowColor = gate.kind.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = gate.kind.color;
    roundRect(ctx, px - c * 0.17, py - c * 0.05, c * 0.34, c * 0.3, c * 0.07);
    ctx.fill();
    ctx.strokeStyle = gate.kind.color;
    ctx.lineWidth = Math.max(2.4, c * 0.07);
    ctx.beginPath();
    ctx.arc(px, py - c * 0.05, c * 0.12, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#14100a';
    ctx.beginPath();
    ctx.arc(px, py + c * 0.08, Math.max(2, c * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawItems(ctx, game, geo) {
  const c = geo.cell;
  const bob = Math.sin(game.time / 380) * c * 0.05;
  for (const gem of game.world.gems) {
    if (gem.taken) continue;
    const { px, py } = cellCenter(geo, gem.x, gem.y);
    const pink = hash2(gem.x, gem.y, 71) > 0.55;
    const main = pink ? '#ff8fd0' : '#5ff2d0';
    ctx.save();
    ctx.shadowColor = main;
    ctx.shadowBlur = 13;
    ctx.fillStyle = main;
    const w = c * 0.3;
    const h = c * 0.42;
    ctx.beginPath();
    ctx.moveTo(px, py - h / 2 + bob);
    ctx.lineTo(px + w / 2, py - h * 0.08 + bob);
    ctx.lineTo(px, py + h / 2 + bob);
    ctx.lineTo(px - w / 2, py - h * 0.08 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(px, py - h / 2 + bob);
    ctx.lineTo(px + w * 0.26, py - h * 0.08 + bob);
    ctx.lineTo(px - w * 0.26, py - h * 0.08 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const flask of game.world.oilFlasks) {
    if (flask.taken) continue;
    const { px, py } = cellCenter(geo, flask.x, flask.y);
    ctx.save();
    ctx.shadowColor = '#ffc460';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#f5a83c';
    roundRect(ctx, px - c * 0.15, py - c * 0.14 + bob, c * 0.3, c * 0.38, c * 0.1);
    ctx.fill();
    ctx.fillStyle = '#8a5a12';
    ctx.fillRect(px - c * 0.07, py - c * 0.27 + bob, c * 0.14, c * 0.14);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(px - c * 0.09, py - c * 0.06 + bob, c * 0.07, c * 0.2);
    ctx.restore();
  }
  for (const keyItem of game.world.keys) {
    if (keyItem.taken) continue;
    const { px, py } = cellCenter(geo, keyItem.x, keyItem.y);
    ctx.save();
    ctx.translate(px, py + bob);
    ctx.rotate(-0.6);
    ctx.shadowColor = keyItem.kind.color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = keyItem.kind.color;
    ctx.lineWidth = Math.max(3, c * 0.1);
    ctx.beginPath();
    ctx.arc(-c * 0.17, 0, c * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-c * 0.02, 0);
    ctx.lineTo(c * 0.34, 0);
    ctx.moveTo(c * 0.22, 0);
    ctx.lineTo(c * 0.22, c * 0.16);
    ctx.moveTo(c * 0.34, 0);
    ctx.lineTo(c * 0.34, c * 0.2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Locked gates smoulder through the darkness: a coloured padlock glow so
 * the barred route (and the key it wants) is always findable, even before
 * the corridor itself is explored. Keys stay hidden until explored.
 */
function drawGateBeacons(ctx, game, geo) {
  const c = geo.cell;
  for (const gate of game.world.gates) {
    if (gate.open) continue;
    const { px, py } = cellCenter(geo, gate.x, gate.y);
    const pulse = 0.7 + Math.sin(game.time / 500) * 0.3;
    ctx.save();
    ctx.shadowColor = gate.kind.color;
    ctx.shadowBlur = 14 * pulse;
    ctx.fillStyle = gate.kind.color;
    roundRect(ctx, px - c * 0.16, py - c * 0.04, c * 0.32, c * 0.28, c * 0.06);
    ctx.fill();
    ctx.strokeStyle = gate.kind.color;
    ctx.lineWidth = Math.max(2.4, c * 0.07);
    ctx.beginPath();
    ctx.arc(px, py - c * 0.04, c * 0.11, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#14100a';
    ctx.beginPath();
    ctx.arc(px, py + c * 0.09, Math.max(2, c * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const keyItem of game.world.keys) {
    if (keyItem.taken || !game.explored.has(key(keyItem.x, keyItem.y))) continue;
    const { px, py } = cellCenter(geo, keyItem.x, keyItem.y);
    ctx.save();
    ctx.shadowColor = keyItem.kind.color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = keyItem.kind.color;
    ctx.lineWidth = Math.max(2.6, c * 0.08);
    ctx.beginPath();
    ctx.arc(px - c * 0.1, py, c * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + c * 0.02, py);
    ctx.lineTo(px + c * 0.3, py);
    ctx.moveTo(px + c * 0.3, py);
    ctx.lineTo(px + c * 0.3, py + c * 0.15);
    ctx.stroke();
    ctx.restore();
  }
}

/** Per-cell darkness: lit near the lantern, memory beyond, silhouette far. */
function drawDarkness(ctx, game, geo) {
  const { maze } = game.world;
  const c = geo.cell;
  const radius = lightRadius(game);
  const px = game.player.px;
  const py = game.player.py;
  for (const cell of maze.cells) {
    const d = Math.hypot(cell.x - px, cell.y - py);
    let alpha = Math.max(0, Math.min(1, (d - radius + 1.1) / 2.6)) * 0.76;
    if (game.explored.has(key(cell.x, cell.y))) alpha = Math.min(alpha, 0.3);
    else alpha = Math.max(alpha, 0.46);
    if (alpha <= 0.01) continue;
    ctx.fillStyle = `rgba(2,10,14,${alpha.toFixed(3)})`;
    ctx.fillRect(geo.ox + cell.x * c - 0.5, geo.oy + cell.y * c - 0.5, c + 1, c + 1);
  }
  // Warm lantern wash over the lit area.
  const center = cellCenter(geo, px, py);
  const theme = game.world.config.theme;
  const wash = ctx.createRadialGradient(center.px, center.py, 4, center.px, center.py, radius * c);
  wash.addColorStop(0, `${theme.glow}0.30)`);
  wash.addColorStop(0.55, `${theme.glow}0.13)`);
  wash.addColorStop(1, `${theme.glow}0)`);
  ctx.fillStyle = wash;
  ctx.fillRect(geo.ox, geo.oy, geo.w, geo.h);
}

function drawKeeper(ctx, game, geo) {
  const c = geo.cell;
  const { px, py } = cellCenter(geo, game.player.px, game.player.py);
  const moving = Boolean(game.player.moving);
  const bob = moving ? Math.abs(Math.sin(game.time / 55)) * c * 0.05 : Math.sin(game.time / 520) * c * 0.02;
  const face = game.player.face;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(px, py + c * 0.36, c * 0.3, c * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloakGrad = ctx.createLinearGradient(px, py - c * 0.42, px, py + c * 0.38);
  cloakGrad.addColorStop(0, '#c95f2e');
  cloakGrad.addColorStop(1, '#7e3517');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(px, py - c * 0.44 - bob);
  ctx.quadraticCurveTo(px + c * 0.34, py - c * 0.18 - bob, px + c * 0.3, py + c * 0.36);
  ctx.quadraticCurveTo(px, py + c * 0.46, px - c * 0.3, py + c * 0.36);
  ctx.quadraticCurveTo(px - c * 0.34, py - c * 0.18 - bob, px, py - c * 0.44 - bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,14,4,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Hood with a point, and a lamplit face inside it.
  ctx.fillStyle = '#a34a22';
  ctx.beginPath();
  ctx.moveTo(px - c * 0.2, py - c * 0.16 - bob);
  ctx.quadraticCurveTo(px - c * 0.22, py - c * 0.44 - bob, px + c * 0.02, py - c * 0.52 - bob);
  ctx.quadraticCurveTo(px + c * 0.24, py - c * 0.42 - bob, px + c * 0.2, py - c * 0.16 - bob);
  ctx.quadraticCurveTo(px, py - c * 0.06 - bob, px - c * 0.2, py - c * 0.16 - bob);
  ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath();
  ctx.arc(px + face * c * 0.03, py - c * 0.24 - bob, c * 0.135, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2110';
  ctx.beginPath();
  ctx.arc(px + face * c * 0.03 - c * 0.055, py - c * 0.26 - bob, Math.max(1.4, c * 0.028), 0, Math.PI * 2);
  ctx.arc(px + face * c * 0.03 + c * 0.055, py - c * 0.26 - bob, Math.max(1.4, c * 0.028), 0, Math.PI * 2);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = '#ffc460';
  roundRect(ctx, px - c * 0.16, py - c * 0.1 - bob, c * 0.32, c * 0.09, c * 0.045);
  ctx.fill();
  // The lantern, held out toward the facing side, flame flickering.
  const lx = px + face * c * 0.4;
  const ly = py + c * 0.02 - bob + Math.sin(game.time / 300) * c * 0.02;
  ctx.strokeStyle = '#5a3a16';
  ctx.lineWidth = Math.max(2, c * 0.05);
  ctx.beginPath();
  ctx.moveTo(px + face * c * 0.18, py - c * 0.02 - bob);
  ctx.lineTo(lx, ly - c * 0.16);
  ctx.stroke();
  const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, c * 0.55);
  flame.addColorStop(0, 'rgba(255,220,150,0.95)');
  flame.addColorStop(0.35, 'rgba(255,170,70,0.55)');
  flame.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(lx, ly, c * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - c * 0.1, ly - c * 0.16, c * 0.2, c * 0.32, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe6ae';
  roundRect(ctx, lx - c * 0.065, ly - c * 0.11, c * 0.13, c * 0.22, 2);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.ellipse(lx, ly + c * 0.02, c * 0.035, c * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWarden(ctx, game, geo) {
  const c = geo.cell;
  const w = game.warden;
  const { px, py } = cellCenter(geo, w.px, w.py);
  const grace = w.graceMs > 0;
  const hover = Math.sin(game.time / 430) * c * 0.06;
  ctx.save();
  ctx.globalAlpha = grace ? 0.42 : 0.92;
  const aura = ctx.createRadialGradient(px, py, 2, px, py, c * 0.85);
  aura.addColorStop(0, 'rgba(110,231,224,0.4)');
  aura.addColorStop(1, 'rgba(110,231,224,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(px, py, c * 0.85, 0, Math.PI * 2);
  ctx.fill();
  // Shroud with a wavy hem.
  const body = ctx.createLinearGradient(px, py - c * 0.45, px, py + c * 0.42);
  body.addColorStop(0, 'rgba(196,250,246,0.96)');
  body.addColorStop(1, 'rgba(64,170,178,0.55)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(px - c * 0.3, py + c * 0.34 + hover);
  ctx.quadraticCurveTo(px - c * 0.36, py - c * 0.3 + hover, px, py - c * 0.46 + hover);
  ctx.quadraticCurveTo(px + c * 0.36, py - c * 0.3 + hover, px + c * 0.3, py + c * 0.34 + hover);
  for (let i = 0; i < 4; i++) {
    const x0 = px + c * 0.3 - i * c * 0.15;
    const wave = Math.sin(game.time / 240 + i * 1.7) * c * 0.05;
    ctx.quadraticCurveTo(x0 - c * 0.075, py + c * 0.46 + hover + wave, x0 - c * 0.15, py + c * 0.34 + hover);
  }
  ctx.closePath();
  ctx.fill();
  // Drowned crown spikes.
  ctx.fillStyle = 'rgba(140,230,224,0.9)';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * c * 0.16 - c * 0.05, py - c * 0.4 + hover);
    ctx.lineTo(px + i * c * 0.16, py - c * 0.58 + hover);
    ctx.lineTo(px + i * c * 0.16 + c * 0.05, py - c * 0.4 + hover);
    ctx.closePath();
    ctx.fill();
  }
  // Hollow eyes and mouth.
  ctx.fillStyle = '#06333a';
  ctx.beginPath();
  ctx.ellipse(px - c * 0.12, py - c * 0.18 + hover, c * 0.055, c * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(px + c * 0.12, py - c * 0.18 + hover, c * 0.055, c * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(px, py + c * 0.08 + hover, c * 0.07, c * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (grace && game.mode === 'playing') {
    ctx.font = `700 ${Math.max(10, c * 0.27)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160,240,235,0.9)';
    ctx.fillText('the Warden stirs…', px, py - c * 0.72);
  }
}

function drawParticles(ctx, game, geo) {
  for (const p of game.particles) {
    const { px, py } = cellCenter(geo, p.x, p.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ambient dust motes drifting in the lantern light.
  ctx.fillStyle = 'rgba(255,230,180,0.5)';
  for (let i = 0; i < 26; i++) {
    const seedX = hash2(i, 7, 91);
    const seedY = hash2(i, 13, 92);
    const x = geo.ox + ((seedX + game.time / 90000 * (0.4 + seedY)) % 1) * geo.w;
    const y = geo.oy + ((seedY + Math.sin(game.time / 2600 + i) * 0.012 + 1) % 1) * geo.h;
    ctx.globalAlpha = 0.1 + 0.22 * Math.abs(Math.sin(game.time / 1400 + i * 2.1));
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, game, geo) {
  ctx.textAlign = 'center';
  for (const f of game.floaters) {
    const { px, py } = cellCenter(geo, f.x, f.y);
    const rise = (1 - f.life) * geo.cell * 0.9;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
    ctx.font = `700 ${Math.max(13, geo.cell * 0.36)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(f.text, px + 1.5, py - geo.cell * 0.55 - rise + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py - geo.cell * 0.55 - rise);
  }
  ctx.globalAlpha = 1;
}
