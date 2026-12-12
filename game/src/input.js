// Input: WASD/arrows to walk (hold to keep walking), click any corridor to
// pathfind there, swipe on touch screens. Enter advances screens, P pauses,
// R restarts the vault, M mutes. Every gesture also unlocks WebAudio.

import { DIRS } from './maze.js';
import { boardGeometry, pixelToCell } from './layout.js';
import { BUTTONS } from './hud.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** The primary action for the current screen (Enter key / button click). */
function primaryAction(game) {
  if (game.mode === 'start' || game.mode === 'over') game.startRun();
  else if (game.mode === 'clear') game.nextLevel();
}

export function attachInput(game, canvas, toStage) {
  const held = [];
  const refreshHeld = () => {
    game.heldDir = held.length ? KEY_DIRS[held[held.length - 1]] : null;
  };

  window.addEventListener('keydown', (event) => {
    game.sound.unlock();
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      game.autoPath = [];
      refreshHeld();
      if (game.mode === 'playing' && !game.player.moving) game.tryStep(game.heldDir);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      primaryAction(game);
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (game.mode === 'playing') game.mode = 'paused';
      else if (game.mode === 'paused') game.mode = 'playing';
    } else if (event.code === 'KeyR' && (game.mode === 'playing' || game.mode === 'paused')) {
      game.restartLevel();
    } else if (event.code === 'KeyM') {
      const muted = game.sound.toggleMute();
      game.setToast(muted ? 'Sound off' : 'Sound on', 1400);
    }
  });

  window.addEventListener('keyup', (event) => {
    const at = held.indexOf(event.code);
    if (at >= 0) held.splice(at, 1);
    refreshHeld();
  });

  canvas.addEventListener('pointerdown', (event) => {
    game.sound.unlock();
    const { x, y } = toStage(event.clientX, event.clientY);
    if (game.mode === 'start' && inside(BUTTONS.start, x, y)) return primaryAction(game);
    if (game.mode === 'clear' && inside(BUTTONS.next, x, y)) return primaryAction(game);
    if (game.mode === 'over' && inside(BUTTONS.retry, x, y)) return primaryAction(game);
    if (game.mode !== 'playing') return;
    const { maze } = game.world;
    const cell = pixelToCell(boardGeometry(maze.cols, maze.rows), maze.cols, maze.rows, x, y);
    if (cell) game.walkTo(cell);
  });

  // Swipe to step on touch screens.
  let touchStart = null;
  canvas.addEventListener('touchstart', (event) => {
    game.sound.unlock();
    const t = event.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  canvas.addEventListener('touchend', (event) => {
    if (!touchStart || game.mode !== 'playing') return;
    const t = event.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    const dir = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? DIRS[1] : DIRS[3])
      : (dy > 0 ? DIRS[2] : DIRS[0]);
    game.autoPath = [];
    game.tryStep(dir);
  }, { passive: true });
}
