// Boot: fit the 1280x720 stage to the window, run the frame loop, and
// honour ?demo=cover|start|deep|win for deterministic screenshot staging.
// A normal visit starts on the title screen over a live first vault; the
// run seed can be pinned with ?seed=N to replay an exact descent.

import { Game } from './game.js';
import { drawScene } from './render.js';
import { drawHud, drawOverlay, drawSidePanel, drawToast } from './hud.js';
import { attachInput } from './input.js';
import { STAGE_H, STAGE_W } from './layout.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = new Game();

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
if (Number.isFinite(seedParam)) {
  game.runSeed = seedParam >>> 0;
  game.loadLevel(0);
}
const demo = params.get('demo');
if (demo) game.stageDemo(demo);

/** Fit the canvas into the window while keeping the stage aspect ratio. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  canvas.style.width = `${Math.floor(STAGE_W * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/** Convert a client-space point to stage coordinates for input. */
function toStage(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / rect.width * STAGE_W,
    y: (clientY - rect.top) / rect.height * STAGE_H,
  };
}
attachInput(game, canvas, toStage);

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, Math.max(0, now - last));
  last = now;
  game.update(dt);
  drawScene(ctx, game);
  drawHud(ctx, game);
  drawSidePanel(ctx, game);
  drawToast(ctx, game);
  drawOverlay(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handle for automated screenshot checks: the live game object, once booted.
window.__lanterndeep = { game, ready: true };
