// Run state and rules: movement, pickups, gates, the Warden, scoring.
//
// The keeper moves cell to cell with a short tween; holding a direction (or
// clicking a corridor, which pathfinds) keeps them walking. Wrong turns cost
// three ways: the clock runs, the lantern oil drains, and the Drowned Warden
// hunts along the corridors — through gates, being a ghost — and snuffs a
// heart when it catches you. Keys open the gates barring the exit route.

import { bfsDistances, bfsPath, cellAt, DIRS, key } from './maze.js';
import { buildLevel } from './world.js';
import { levelSeed } from './rng.js';
import { SoundBank } from './audio.js';

const STEP_MS = 118;
const WADE_MS = 205;
const WARDEN_GRACE_MS = 3500;
const EXPLORE_RADIUS = 3;

export class Game {
  constructor() {
    this.sound = new SoundBank();
    this.mode = 'start';
    this.runSeed = 20261212;
    this.levelIndex = 0;
    this.score = 0;
    this.hearts = 3;
    this.heldDir = null;
    this.autoPath = [];
    this.particles = [];
    this.floaters = [];
    this.toast = null;
    this.time = 0; // animation clock, always running
    this.loadLevel(0);
  }

  /** (Re)build the current level and reset per-level run state. */
  loadLevel(levelIndex) {
    this.levelIndex = levelIndex;
    this.world = buildLevel(levelSeed(this.runSeed, levelIndex), levelIndex);
    const { start, wardenSpawn } = this.world;
    this.player = { x: start.x, y: start.y, px: start.x, py: start.y, face: 1, moving: null };
    this.warden = {
      x: wardenSpawn.x, y: wardenSpawn.y, px: wardenSpawn.x, py: wardenSpawn.y,
      moving: null, stepTimer: 0, graceMs: WARDEN_GRACE_MS,
    };
    this.keysHeld = new Set();
    this.explored = new Set();
    this.elapsed = 0;
    this.steps = 0;
    this.gemsTaken = 0;
    this.oil = 100;
    this.autoPath = [];
    this.heldDir = null;
    this.levelStartScore = this.score;
    this.clearStats = null;
    this.explore();
    this.setToast(this.objectiveText(), 4200);
  }

  startRun(seed = this.runSeed) {
    this.runSeed = seed;
    this.score = 0;
    this.hearts = 3;
    this.loadLevel(0);
    this.mode = 'playing';
  }

  nextLevel() {
    this.loadLevel(this.levelIndex + 1);
    this.mode = 'playing';
  }

  restartLevel() {
    this.score = this.levelStartScore;
    this.loadLevel(this.levelIndex);
    this.mode = 'playing';
  }

  /** One-line objective shown in the side panel and as a toast. */
  objectiveText() {
    const { gates, keys } = this.world;
    for (let i = 0; i < gates.length; i++) {
      if (gates[i].open) continue;
      if (this.keysHeld.has(gates[i].kind.id)) {
        return `Open the ${gates[i].kind.label} gate`;
      }
      if (!keys[i].taken) return `Find the ${keys[i].kind.label} key`;
    }
    return 'Reach the glowing stair!';
  }

  setToast(text, ms = 2600) {
    this.toast = { text, until: this.time + ms };
  }

  /** Mark everything within lantern sight of the keeper as explored. */
  explore() {
    const dist = bfsDistances(this.world.maze, this.player);
    for (const [k, d] of dist) {
      if (d <= EXPLORE_RADIUS) this.explored.add(k);
    }
  }

  exploredFraction() {
    const total = this.world.maze.cols * this.world.maze.rows;
    return this.explored.size / total;
  }

  /** Cells the keeper cannot enter right now (locked gates without a key). */
  blockedForPlayer() {
    const blocked = new Set();
    for (const gate of this.world.gates) {
      if (!gate.open && !this.keysHeld.has(gate.kind.id)) blocked.add(key(gate.x, gate.y));
    }
    return blocked;
  }

  gateAt(x, y) {
    return this.world.gates.find((g) => g.x === x && g.y === y) ?? null;
  }

  /** Try to start a step in a direction; returns true if the keeper moves. */
  tryStep(dir) {
    if (this.mode !== 'playing' || this.player.moving) return false;
    const cell = cellAt(this.world.maze, this.player.x, this.player.y);
    if (cell[dir.wall]) {
      this.sound.bump();
      return false;
    }
    const nx = this.player.x + dir.dx;
    const ny = this.player.y + dir.dy;
    const gate = this.gateAt(nx, ny);
    if (gate && !gate.open && !this.keysHeld.has(gate.kind.id)) {
      this.setToast(`Locked. You need the ${gate.kind.label} key.`);
      this.sound.bump();
      this.autoPath = [];
      return false;
    }
    const wading = this.world.flooded.has(key(nx, ny));
    this.player.moving = {
      fromX: this.player.x, fromY: this.player.y, toX: nx, toY: ny,
      t: 0, dur: wading ? WADE_MS : STEP_MS,
    };
    if (dir.dx !== 0) this.player.face = dir.dx;
    this.sound.step(wading);
    return true;
  }

  /** Click-to-move: pathfind to a cell, respecting locked gates. */
  walkTo(cell) {
    if (this.mode !== 'playing') return;
    const path = bfsPath(this.world.maze, this.player, cell, this.blockedForPlayer());
    if (!path || path.length < 2) {
      if (path === null) this.setToast('No way through — a locked gate bars that route.');
      return;
    }
    this.autoPath = path.slice(1);
  }

  /** Arrival in a new cell: steps, pickups, gates, exit, the Warden. */
  arrive() {
    this.steps++;
    const { x, y } = this.player;
    const k = key(x, y);
    this.explore();
    if (this.world.flooded.has(k)) this.splash(x, y);

    const gate = this.gateAt(x, y);
    if (gate && !gate.open) {
      gate.open = true;
      this.keysHeld.delete(gate.kind.id);
      this.score += 75;
      this.floaters.push({ x, y, text: `${gate.kind.label} gate open  +75`, color: gate.kind.color, life: 1 });
      this.setToast(this.objectiveText());
      this.sound.gateOpen();
      this.burst(x, y, gate.kind.color, 22);
    }
    for (const keyItem of this.world.keys) {
      if (!keyItem.taken && keyItem.x === x && keyItem.y === y) {
        keyItem.taken = true;
        this.keysHeld.add(keyItem.kind.id);
        this.score += 50;
        this.floaters.push({ x, y, text: `${keyItem.kind.label} key  +50`, color: keyItem.kind.color, life: 1 });
        this.setToast(this.objectiveText());
        this.sound.keyPickup();
        this.burst(x, y, keyItem.kind.color, 18);
      }
    }
    for (const gem of this.world.gems) {
      if (!gem.taken && gem.x === x && gem.y === y) {
        gem.taken = true;
        this.gemsTaken++;
        this.score += 100;
        this.floaters.push({ x, y, text: '+100', color: '#7ef0d4', life: 1 });
        this.sound.gem();
        this.burst(x, y, '#7ef0d4', 14);
      }
    }
    for (const flask of this.world.oilFlasks) {
      if (!flask.taken && flask.x === x && flask.y === y) {
        flask.taken = true;
        this.oil = Math.min(100, this.oil + 45);
        this.floaters.push({ x, y, text: 'Lamp oil +45', color: '#ffc460', life: 1 });
        this.sound.oil();
        this.burst(x, y, '#ffc460', 12);
      }
    }
    if (x === this.world.exit.x && y === this.world.exit.y) {
      this.levelClear();
      return;
    }
    this.checkCaught();
  }

  levelClear() {
    const par = this.world.config.parSeconds;
    const timeBonus = Math.max(0, Math.round(par - this.elapsed)) * 10;
    const heartBonus = this.hearts * 100;
    const clearBonus = 500;
    this.score += clearBonus + timeBonus + heartBonus;
    this.clearStats = {
      elapsed: this.elapsed, steps: this.steps, gems: this.gemsTaken,
      gemsTotal: this.world.gems.length, explored: this.exploredFraction(),
      clearBonus, timeBonus, heartBonus, score: this.score,
      par, beatPar: this.elapsed <= par,
    };
    this.mode = 'clear';
    this.autoPath = [];
    this.sound.levelClear();
    this.burst(this.player.x, this.player.y, '#ffe9a3', 46);
  }

  checkCaught() {
    if (this.mode !== 'playing' || this.warden.graceMs > 0) return;
    if (this.player.x !== this.warden.x || this.player.y !== this.warden.y) return;
    this.hearts--;
    this.sound.caught();
    this.burst(this.player.x, this.player.y, '#6ee7e0', 30);
    if (this.hearts <= 0) {
      this.mode = 'over';
      this.sound.gameOver();
      return;
    }
    const { start, wardenSpawn } = this.world;
    this.player.x = start.x; this.player.y = start.y;
    this.player.px = start.x; this.player.py = start.y;
    this.player.moving = null;
    this.warden.x = wardenSpawn.x; this.warden.y = wardenSpawn.y;
    this.warden.px = wardenSpawn.x; this.warden.py = wardenSpawn.y;
    this.warden.moving = null;
    this.warden.graceMs = WARDEN_GRACE_MS;
    this.autoPath = [];
    this.score = Math.max(this.levelStartScore, this.score - 150);
    this.setToast('The Warden snuffed your light! Back to the shallows. −150', 3400);
    this.explore();
  }

  /** Advance the Warden one cell along its hunt path. */
  wardenStep() {
    const path = bfsPath(this.world.maze, this.warden, this.player);
    if (!path || path.length < 2) return;
    const next = path[1];
    this.warden.moving = {
      fromX: this.warden.x, fromY: this.warden.y, toX: next.x, toY: next.y,
      t: 0, dur: this.world.config.wardenMs * 0.92,
    };
    this.warden.x = next.x;
    this.warden.y = next.y;
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
      const speed = 0.9 + (i % 7) * 0.22;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.4,
        life: 1, decay: 1.4 + (i % 4) * 0.3, color, size: 2 + (i % 3),
      });
    }
  }

  splash(x, y) {
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + ((i % 4) - 1.5) * 0.18, y: y + 0.25,
        vx: ((i % 4) - 1.5) * 0.5, vy: -1.1 - (i % 3) * 0.35,
        life: 0.7, decay: 2.2, color: '#9fe8f2', size: 2,
      });
    }
  }

  /** Main update; dt in milliseconds. */
  update(dt) {
    this.time += dt;
    // Particles and floaters animate in every mode (win-screen confetti).
    for (const p of this.particles) {
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      p.vy += 2.4 * dt / 1000;
      p.life -= p.decay * dt / 1000;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) f.life -= dt / 1400;
    this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.mode !== 'playing') return;

    this.elapsed += dt / 1000;
    this.oil = Math.max(0, this.oil - dt / 1000 * 0.85);

    // Keeper movement tween, then chain the next step immediately.
    const p = this.player;
    if (p.moving) {
      p.moving.t += dt;
      const t = Math.min(1, p.moving.t / p.moving.dur);
      const ease = t * t * (3 - 2 * t);
      p.px = p.moving.fromX + (p.moving.toX - p.moving.fromX) * ease;
      p.py = p.moving.fromY + (p.moving.toY - p.moving.fromY) * ease;
      if (t >= 1) {
        p.x = p.moving.toX;
        p.y = p.moving.toY;
        p.px = p.x; p.py = p.y;
        p.moving = null;
        this.arrive();
      }
    }
    if (this.mode === 'playing' && !p.moving) {
      if (this.autoPath.length > 0) {
        const next = this.autoPath[0];
        const dir = DIRS.find((d) => p.x + d.dx === next.x && p.y + d.dy === next.y);
        if (dir && this.tryStep(dir)) this.autoPath.shift();
        else this.autoPath = [];
      } else if (this.heldDir) {
        this.tryStep(this.heldDir);
      }
    }

    // The Warden: grace first, then a steady hunt, heartbeat when close.
    const w = this.warden;
    if (w.graceMs > 0) {
      w.graceMs -= dt;
    } else {
      w.stepTimer += dt;
      if (w.stepTimer >= this.world.config.wardenMs && !w.moving) {
        w.stepTimer = 0;
        this.wardenStep();
        const dist = Math.abs(w.x - p.x) + Math.abs(w.y - p.y);
        if (dist <= 4) this.sound.heartbeat();
      }
    }
    if (w.moving) {
      w.moving.t += dt;
      const t = Math.min(1, w.moving.t / w.moving.dur);
      w.px = w.moving.fromX + (w.moving.toX - w.moving.fromX) * t;
      w.py = w.moving.fromY + (w.moving.toY - w.moving.fromY) * t;
      if (t >= 1) {
        w.px = w.x; w.py = w.y;
        w.moving = null;
        this.checkCaught();
      }
    }
  }

  /**
   * Deterministic screenshot staging (?demo=cover|start|deep|win): walk a
   * real route through the real rules instantly — key, gate, gems, explored
   * map — so screenshots show an honest mid-run state, reproducibly.
   */
  stageDemo(kind) {
    const setups = {
      start: { level: 0, seed: 7117 },
      cover: { level: 1, seed: 4242 },
      deep: { level: 3, seed: 90210 },
      win: { level: 1, seed: 4242 },
    };
    const setup = setups[kind] ?? setups.cover;
    this.runSeed = setup.seed;
    this.score = kind === 'start' ? 0 : kind === 'deep' ? 3850 : 1450;
    this.hearts = kind === 'deep' ? 2 : 3;
    this.loadLevel(setup.level);
    this.mode = 'playing';
    if (kind === 'start') {
      this.mode = 'start';
      return;
    }
    // The win screen reads its stats at the moment of escape, so the clock
    // must already show a believable run before the final steps are walked.
    if (kind === 'win') this.elapsed = 88.2;

    // Route: start -> first key -> through its gate -> a gem detour ->
    // partway to the exit. Every step uses arrive(), so pickups, score and
    // the explored map are exactly what real play produces.
    const route = [];
    const leg = (from, to, blocked = null) => {
      const path = bfsPath(this.world.maze, from, to, blocked);
      if (path) route.push(...path.slice(route.length ? 1 : 0));
      return path ? path[path.length - 1] : from;
    };
    let cursor = { ...this.world.start };
    cursor = leg(cursor, this.world.keys[0]);
    cursor = leg(cursor, this.world.gates[0]);
    // Detour to the nearest gem that does not require a later gate's key.
    const laterGates = new Set(this.world.gates.slice(1).map((g) => key(g.x, g.y)));
    let bestGem = null;
    let bestGemPath = null;
    for (const gem of this.world.gems) {
      const path = bfsPath(this.world.maze, cursor, gem, laterGates);
      if (path && (!bestGemPath || path.length < bestGemPath.length)) {
        bestGem = gem;
        bestGemPath = path;
      }
    }
    if (bestGem && bestGemPath.length <= 16) cursor = leg(cursor, bestGem, laterGates);
    const towardExit = bfsPath(this.world.maze, cursor, this.world.exit, laterGates)
      ?? bfsPath(this.world.maze, cursor, this.world.exit);
    const fraction = kind === 'win' ? 1 : kind === 'deep' ? 0.55 : 0.52;
    let stopAt = Math.max(2, Math.floor(towardExit.length * fraction));
    // Never stage-walk through a gate whose key was not collected.
    const gateCells = new Set(this.world.gates.slice(1).map((g) => key(g.x, g.y)));
    const gateAt = towardExit.findIndex((c) => gateCells.has(key(c.x, c.y)));
    if (gateAt > 0) stopAt = Math.min(stopAt, gateAt);
    route.push(...towardExit.slice(1, stopAt));

    for (const cell of route.slice(1)) {
      this.player.x = cell.x;
      this.player.y = cell.y;
      this.player.px = cell.x;
      this.player.py = cell.y;
      this.arrive();
      if (this.mode !== 'playing') break; // reached the exit (win staging)
    }
    if (kind !== 'win') this.elapsed = kind === 'deep' ? 96.4 : 73.8;
    this.oil = kind === 'deep' ? 46 : 68;
    // Staging pickups leave floaters/particles behind; screenshots should
    // show the settled state, not a "+100" from a step taken instantly.
    this.floaters = [];
    this.particles = [];
    // Park the Warden a few corridors behind the keeper, mid-hunt.
    const dist = bfsDistances(this.world.maze, this.player);
    let wardenCell = this.world.wardenSpawn;
    for (const [k, d] of dist) {
      if (d === 6) {
        const [x, y] = k.split(',').map(Number);
        wardenCell = { x, y };
        break;
      }
    }
    this.warden.x = wardenCell.x; this.warden.y = wardenCell.y;
    this.warden.px = wardenCell.x; this.warden.py = wardenCell.y;
    this.warden.graceMs = 0;
    this.toast = null;
    if (kind === 'win' && this.mode !== 'clear') this.levelClear();
  }
}
