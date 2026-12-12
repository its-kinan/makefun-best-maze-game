// HUD, side panel and screens: the timed, counted, mapped frame around the
// maze. Top strip carries level / time / steps / score / hearts / keys / oil
// in big readable type; the side panel holds the fog-of-war vault map that
// fills as you explore, the current objective and a legend. Start, level
// clear, game over and pause are drawn here as overlays over the live board.

import { HUD_RECT, MINIMAP_RECT, PANEL_RECT, STAGE_H, STAGE_W } from './layout.js';
import { key } from './maze.js';

export const BUTTONS = {
  start: { x: STAGE_W / 2 - 170, y: 556, w: 340, h: 64 },
  next: { x: STAGE_W / 2 - 170, y: 548, w: 340, h: 62 },
  retry: { x: STAGE_W / 2 - 170, y: 528, w: 340, h: 62 },
};

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenth = Math.floor((seconds * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenth}`;
}

function panel(ctx, x, y, w, h, fill = 'rgba(8,26,28,0.92)') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,0.30)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function statBlock(ctx, x, label, value, color = '#ffe9c4') {
  ctx.textAlign = 'left';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,220,170,0.62)';
  ctx.fillText(label, x, 30);
  ctx.font = '700 34px Georgia, serif';
  ctx.fillStyle = color;
  ctx.fillText(value, x, 64);
  return ctx.measureText(value).width;
}

export function drawHud(ctx, game) {
  const theme = game.world.config.theme;
  panel(ctx, 14, 10, STAGE_W - 28, HUD_RECT.h - 14);
  // Title block.
  ctx.textAlign = 'left';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillStyle = '#ffc460';
  ctx.fillText('LANTERNDEEP', 34, 42);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = 'rgba(210,240,235,0.78)';
  ctx.fillText(`${theme.name} · vault ${game.levelIndex + 1}`, 34, 64);

  statBlock(ctx, 330, 'LEVEL', String(game.levelIndex + 1));
  const overPar = game.elapsed > game.world.config.parSeconds;
  statBlock(ctx, 440, 'TIME', formatTime(game.elapsed), overPar ? '#ffb08a' : '#ffe9c4');
  statBlock(ctx, 612, 'STEPS', String(game.steps));
  statBlock(ctx, 730, 'SCORE', game.score.toLocaleString('en-US'), '#7ef0d4');

  // Hearts.
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,220,170,0.62)';
  ctx.fillText('LIGHT', 884, 30);
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, 900 + i * 34, 52, 13, i < game.hearts ? '#ff7a6e' : 'rgba(255,255,255,0.16)');
  }

  // Keys held, in gate colours.
  ctx.fillStyle = 'rgba(255,220,170,0.62)';
  ctx.fillText('KEYS', 1010, 30);
  const kinds = game.world.gates.map((g) => g.kind);
  kinds.forEach((kind, i) => {
    const held = game.keysHeld.has(kind.id);
    const opened = game.world.gates[i].open;
    ctx.save();
    ctx.globalAlpha = held ? 1 : 0.22;
    ctx.strokeStyle = kind.color;
    ctx.lineWidth = 3.4;
    const kx = 1026 + i * 44;
    ctx.beginPath();
    ctx.arc(kx, 50, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx + 7, 50);
    ctx.lineTo(kx + 24, 50);
    ctx.moveTo(kx + 17, 50);
    ctx.lineTo(kx + 17, 59);
    ctx.moveTo(kx + 24, 50);
    ctx.lineTo(kx + 24, 61);
    ctx.stroke();
    ctx.restore();
    if (opened) {
      ctx.font = '700 11px Georgia, serif';
      ctx.fillStyle = '#8dffbe';
      ctx.fillText('OPEN', 1012 + i * 44, 71);
    }
  });

  // Lantern oil bar.
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,220,170,0.62)';
  ctx.fillText('LAMP OIL', 1128, 30);
  ctx.beginPath();
  ctx.roundRect(1128, 40, 118, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  const oilW = Math.max(0, Math.min(1, game.oil / 100)) * 118;
  if (oilW > 2) {
    const grad = ctx.createLinearGradient(1128, 0, 1246, 0);
    grad.addColorStop(0, '#ff9a3c');
    grad.addColorStop(1, '#ffd98a');
    ctx.beginPath();
    ctx.roundRect(1128, 40, oilW, 16, 8);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.font = '700 12.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(20,12,2,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeText(`${Math.round(game.oil)}%`, 1128 + 59, 52.5);
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(`${Math.round(game.oil)}%`, 1128 + 59, 52.5);
  ctx.textAlign = 'left';
}

function drawHeart(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.25, cy - r * 0.1, cx - r * 0.62, cy - r * 1.05, cx, cy - r * 0.38);
  ctx.bezierCurveTo(cx + r * 0.62, cy - r * 1.05, cx + r * 1.25, cy - r * 0.1, cx, cy + r * 0.85);
  ctx.fill();
}

export function drawSidePanel(ctx, game) {
  panel(ctx, PANEL_RECT.x, PANEL_RECT.y, PANEL_RECT.w, PANEL_RECT.h);
  ctx.textAlign = 'left';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = '#ffc460';
  ctx.fillText('VAULT MAP', MINIMAP_RECT.x, PANEL_RECT.y + 32);
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = '#7ef0d4';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(game.exploredFraction() * 100)}% explored`, MINIMAP_RECT.x + MINIMAP_RECT.w, PANEL_RECT.y + 32);
  ctx.textAlign = 'left';
  drawMinimap(ctx, game);

  // Objective.
  const objY = MINIMAP_RECT.y + MINIMAP_RECT.h + 18;
  ctx.beginPath();
  ctx.roundRect(MINIMAP_RECT.x, objY, MINIMAP_RECT.w, 58, 10);
  ctx.fillStyle = 'rgba(255,196,96,0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,0.45)';
  ctx.stroke();
  ctx.font = '700 12.5px Georgia, serif';
  ctx.fillStyle = 'rgba(255,220,170,0.7)';
  ctx.fillText('OBJECTIVE', MINIMAP_RECT.x + 14, objY + 21);
  ctx.font = '700 20px Georgia, serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(game.objectiveText(), MINIMAP_RECT.x + 14, objY + 46);

  drawLegend(ctx, game, objY + 78);

  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(205,235,230,0.72)';
  const footY = PANEL_RECT.y + PANEL_RECT.h - 44;
  ctx.fillText('WASD / arrows — walk      click — pathfind', MINIMAP_RECT.x, footY);
  ctx.fillText('P pause · R restart vault · M mute', MINIMAP_RECT.x, footY + 22);
}

/** Fog-of-war minimap: explored corridors fill in, the rest stays dark. */
function drawMinimap(ctx, game) {
  const { maze, exit } = game.world;
  const theme = game.world.config.theme;
  const cell = Math.min(MINIMAP_RECT.w / maze.cols, MINIMAP_RECT.h / maze.rows);
  const ox = MINIMAP_RECT.x + (MINIMAP_RECT.w - cell * maze.cols) / 2;
  const oy = MINIMAP_RECT.y + (MINIMAP_RECT.h - cell * maze.rows) / 2;
  ctx.beginPath();
  ctx.roundRect(MINIMAP_RECT.x, MINIMAP_RECT.y, MINIMAP_RECT.w, MINIMAP_RECT.h, 10);
  ctx.fillStyle = '#04141a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,210,0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MINIMAP_RECT.x, MINIMAP_RECT.y, MINIMAP_RECT.w, MINIMAP_RECT.h, 10);
  ctx.clip();
  for (const c of maze.cells) {
    if (!game.explored.has(key(c.x, c.y))) continue;
    ctx.fillStyle = game.world.flooded.has(key(c.x, c.y)) ? 'rgba(80,180,220,0.75)' : theme.wallTop;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell + 0.4, cell + 0.4);
  }
  ctx.globalAlpha = 1;
  // Walls between explored cells, so corridors read as corridors.
  ctx.strokeStyle = 'rgba(3,16,20,0.92)';
  ctx.lineWidth = Math.max(1.4, cell * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const c of maze.cells) {
    if (!game.explored.has(key(c.x, c.y))) continue;
    const x = ox + c.x * cell;
    const y = oy + c.y * cell;
    if (c.n) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (c.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    if (c.e && c.x === maze.cols - 1) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    if (c.s && c.y === maze.rows - 1) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
  }
  ctx.stroke();

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const gem of game.world.gems) {
    if (!gem.taken && game.explored.has(key(gem.x, gem.y))) dot(gem.x, gem.y, Math.max(1.8, cell * 0.16), '#5ff2d0');
  }
  for (const gate of game.world.gates) {
    if (!gate.open && game.explored.has(key(gate.x, gate.y))) {
      ctx.fillStyle = gate.kind.color;
      ctx.fillRect(ox + gate.x * cell + 1, oy + gate.y * cell + 1, cell - 2, cell - 2);
    }
  }
  for (const keyItem of game.world.keys) {
    if (!keyItem.taken && game.explored.has(key(keyItem.x, keyItem.y))) {
      dot(keyItem.x, keyItem.y, Math.max(2.6, cell * 0.26), keyItem.kind.color);
    }
  }
  if (game.explored.has(key(game.warden.x, game.warden.y))) {
    dot(game.warden.x, game.warden.y, Math.max(3, cell * 0.3), '#6ee7e0');
  }
  // Exit star always burns; keeper dot pulses.
  const ex = ox + (exit.x + 0.5) * cell;
  const ey = oy + (exit.y + 0.5) * cell;
  ctx.save();
  ctx.shadowColor = '#8dffbe';
  ctx.shadowBlur = 9;
  ctx.fillStyle = '#a9ffc9';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? Math.max(5, cell * 0.52) : Math.max(2.2, cell * 0.22);
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const x = ex + Math.cos(a) * r;
    const y = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const pulse = 1 + Math.sin(game.time / 300) * 0.18;
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (game.player.px + 0.5) * cell, oy + (game.player.py + 0.5) * cell, Math.max(4.4, cell * 0.42) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  dot(game.player.px, game.player.py, Math.max(3.2, cell * 0.3), '#ffc460');
  ctx.restore();
}

function drawLegend(ctx, game, y) {
  const rows = [
    ['#ffc460', 'You, the lantern-keeper'],
    ['#a9ffc9', 'Exit stair — reach it to descend'],
    [game.world.gates[0].kind.color, `${game.world.gates[0].kind.label} key opens the ${game.world.gates[0].kind.label} gate`],
    ['#5ff2d0', 'Gem +100 · lamp oil refills your light'],
    ['#6ee7e0', 'The Drowned Warden — it hunts you'],
  ];
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,220,170,0.62)';
  ctx.fillText('LEGEND', MINIMAP_RECT.x, y);
  ctx.font = '16.5px Georgia, serif';
  rows.forEach(([color, label], i) => {
    const ry = y + 26 + i * 27;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(MINIMAP_RECT.x + 9, ry - 5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(230,245,240,0.92)';
    ctx.fillText(label, MINIMAP_RECT.x + 28, ry);
  });
}

/** Transient message banner over the board's lower edge. */
export function drawToast(ctx, game) {
  if (!game.toast || game.time > game.toast.until || game.mode !== 'playing') return;
  ctx.font = '700 21px Georgia, serif';
  const w = ctx.measureText(game.toast.text).width + 44;
  const x = 22 + (884 - w) / 2;
  const y = STAGE_H - 62;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 42, 12);
  ctx.fillStyle = 'rgba(6,22,24,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(game.toast.text, x + w / 2, y + 28);
  ctx.textAlign = 'left';
}

function drawButton(ctx, rect, label) {
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, '#ffb84d');
  grad.addColorStop(1, '#e07f24');
  ctx.save();
  ctx.shadowColor = 'rgba(255,160,60,0.55)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#ffe2ae';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillStyle = '#331b04';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 10);
  ctx.textAlign = 'left';
}

function dimStage(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(2,10,13,${alpha})`;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
}

export function drawOverlay(ctx, game) {
  if (game.mode === 'start') drawStartScreen(ctx, game);
  else if (game.mode === 'clear') drawClearScreen(ctx, game);
  else if (game.mode === 'over') drawGameOverScreen(ctx, game);
  else if (game.mode === 'paused') drawPausedScreen(ctx);
}

function drawStartScreen(ctx, game) {
  dimStage(ctx, 0.58);
  panel(ctx, 190, 66, 900, 588, 'rgba(6,24,26,0.94)');
  ctx.textAlign = 'center';
  ctx.font = '700 76px Georgia, serif';
  ctx.save();
  ctx.shadowColor = 'rgba(255,170,70,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffc460';
  ctx.fillText('LANTERNDEEP', STAGE_W / 2, 168);
  ctx.restore();
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillStyle = '#a9e8dd';
  ctx.fillText('Escape the Flooded Vault', STAGE_W / 2, 208);
  ctx.font = '19.5px Georgia, serif';
  ctx.fillStyle = 'rgba(235,246,240,0.94)';
  const story = [
    'You keep the last lantern of a drowned vault, and the water is still rising.',
    'Find the key in the dead ends, unlock the gate barring the way out, and climb',
    'the glowing stair — before the Drowned Warden snuffs your light.',
  ];
  story.forEach((line, i) => ctx.fillText(line, STAGE_W / 2, 252 + i * 29));

  const rules = [
    ['WASD / ←↑↓→', 'walk the corridors'],
    ['Click a corridor', 'pathfind there'],
    ['Brass & silver keys', 'open the gates on the exit route'],
    ['Gems +100 · oil', 'score, and a wider lantern light'],
    ['Flooded cells', 'wading is slow — plan around water'],
    ['The Warden', 'hunts through gates; 3 catches end the run'],
  ];
  ctx.textAlign = 'left';
  rules.forEach(([left, right], i) => {
    const x = 300 + (i % 2) * 400;
    const y = 372 + Math.floor(i / 2) * 56;
    ctx.font = '700 19px Georgia, serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(left, x, y);
    ctx.font = '16.5px Georgia, serif';
    ctx.fillStyle = 'rgba(220,240,235,0.88)';
    ctx.fillText(right, x, y + 24);
  });

  drawButton(ctx, BUTTONS.start, '▶  LIGHT THE LANTERN');
  ctx.textAlign = 'center';
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(200,230,225,0.65)';
  ctx.fillText(`seed ${game.runSeed} · every vault is generated fresh · Enter also starts`, STAGE_W / 2, 648);
  ctx.textAlign = 'left';
}

function drawClearScreen(ctx, game) {
  const s = game.clearStats;
  if (!s) return;
  dimStage(ctx, 0.55);
  panel(ctx, 330, 92, 620, 536, 'rgba(6,26,24,0.95)');
  ctx.textAlign = 'center';
  ctx.font = '700 52px Georgia, serif';
  ctx.save();
  ctx.shadowColor = 'rgba(140,255,190,0.75)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#a9ffc9';
  ctx.fillText('VAULT ESCAPED!', STAGE_W / 2, 172);
  ctx.restore();
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#cfeee6';
  ctx.fillText(`You climb from ${game.world.config.theme.name} — deeper water waits.`, STAGE_W / 2, 208);

  const rows = [
    ['Time', `${formatTime(s.elapsed)}  (par ${formatTime(s.par)}${s.beatPar ? ' — beaten!' : ''})`],
    ['Steps', String(s.steps)],
    ['Gems', `${s.gems} of ${s.gemsTotal}`],
    ['Map explored', `${Math.round(s.explored * 100)}%`],
    ['Escape bonus', `+${s.clearBonus}`],
    ['Time bonus', `+${s.timeBonus}`],
    ['Light kept', `+${s.heartBonus}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 258 + i * 37;
    ctx.textAlign = 'left';
    ctx.font = '20px Georgia, serif';
    ctx.fillStyle = 'rgba(220,240,235,0.85)';
    ctx.fillText(label, 440, y);
    ctx.textAlign = 'right';
    ctx.font = '700 21px Georgia, serif';
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText(value, 840, y);
  });
  ctx.strokeStyle = 'rgba(255,196,96,0.4)';
  ctx.beginPath();
  ctx.moveTo(440, 258 + rows.length * 37 - 24);
  ctx.lineTo(840, 258 + rows.length * 37 - 24);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillStyle = '#ffc460';
  ctx.fillText('SCORE', 440, 258 + rows.length * 37 + 12);
  ctx.textAlign = 'right';
  ctx.font = '700 34px Georgia, serif';
  ctx.fillStyle = '#7ef0d4';
  ctx.fillText(s.score.toLocaleString('en-US'), 840, 258 + rows.length * 37 + 14);

  drawButton(ctx, BUTTONS.next, `DESCEND TO VAULT ${game.levelIndex + 2}  ▶`);
  ctx.textAlign = 'left';
}

function drawGameOverScreen(ctx, game) {
  dimStage(ctx, 0.66);
  panel(ctx, 330, 130, 620, 470, 'rgba(10,20,26,0.95)');
  ctx.textAlign = 'center';
  ctx.font = '700 54px Georgia, serif';
  ctx.save();
  ctx.shadowColor = 'rgba(110,231,224,0.8)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#9fe8f2';
  ctx.fillText('THE LIGHT IS OUT', STAGE_W / 2, 226);
  ctx.restore();
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#cfeee6';
  ctx.fillText('The Warden keeps the vault. The water keeps the rest.', STAGE_W / 2, 266);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = 'rgba(230,245,240,0.92)';
  ctx.fillText(`Reached vault ${game.levelIndex + 1} · ${game.world.config.theme.name}`, STAGE_W / 2, 330);
  ctx.fillText(`Time ${formatTime(game.elapsed)} · ${game.steps} steps`, STAGE_W / 2, 366);
  ctx.font = '700 30px Georgia, serif';
  ctx.fillStyle = '#7ef0d4';
  ctx.fillText(`SCORE  ${game.score.toLocaleString('en-US')}`, STAGE_W / 2, 424);
  drawButton(ctx, BUTTONS.retry, '↻  RELIGHT THE LANTERN');
  ctx.textAlign = 'left';
}

function drawPausedScreen(ctx) {
  dimStage(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText('PAUSED', STAGE_W / 2, 350);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = 'rgba(220,240,235,0.9)';
  ctx.fillText('P or Esc to keep escaping', STAGE_W / 2, 392);
  ctx.textAlign = 'left';
}
