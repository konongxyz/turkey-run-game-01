// Gobble Dash — game entry: states, loop and wiring.
// One clear job: own the state machine (title -> playing -> caught /
// escaped, plus pause), run the frame loop, and hand every draw to
// render.js. Reads ?shot= and ?seed= so screenshots are deterministic.

import { VIEW_W, VIEW_H, GROUND_Y, zoneAt } from './config.js';
import { makeRng } from './random.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import {
  newTurkey, newFarmer, newWorld, updateWorld, tryJump, tryDash, logEvent,
} from './world.js';
import {
  drawBackground, drawTurkey, drawFarmer, drawObstacle, drawPickup,
  drawHUD, drawPanels, drawBanner, drawTitle, drawEnd, drawPaused,
  drawHidingCorn,
} from './render.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot') || '';
const seedText = params.get('seed') || String(Date.now());
const rng = makeRng('gobble-' + seedText);
const sfx = new SoundBank();

let state = 'title'; // title | playing | paused | caught | escaped
let world = newWorld(rng);
let turkey = newTurkey();
let farmer = newFarmer();
let best = 0;
let buttons = {};
let lastTime = performance.now();
let shotMode = Boolean(shotName);

if (shotName) {
  const shot = buildShot(shotName, rng);
  world = shot.world;
  turkey = shot.turkey;
  farmer = shot.farmer;
  state = shot.state;
  if (state === 'caught' || state === 'escaped') best = world.distance;
}

function startRun() {
  world = newWorld(rng);
  turkey = newTurkey();
  farmer = newFarmer();
  state = 'playing';
  logEvent(world, 'Run! Go go go!');
  sfx.gobble();
  sfx.startMusic();
}

function endRun(kind) {
  state = kind;
  best = Math.max(best, world.distance);
  sfx.stopMusic();
  if (kind === 'caught') sfx.caught();
  else sfx.escaped();
}

function inButton(b, x, y) {
  return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

const input = new Input(canvas, {
  onJump: () => {
    if (state === 'playing') tryJump(turkey, sfx);
    else if (state === 'title' || state === 'caught' || state === 'escaped') startRun();
  },
  onDash: () => {
    if (state === 'playing') tryDash(turkey, sfx);
  },
  onDuck: (held) => {
    turkey.ducking = held && state === 'playing' && turkey.onGround;
    turkey.hidden = turkey.ducking;
  },
  onPause: () => {
    if (state === 'playing') {
      state = 'paused';
      sfx.stopMusic();
    } else if (state === 'paused') {
      state = 'playing';
      sfx.startMusic();
    }
  },
  onMute: () => {
    const muted = sfx.toggleMute();
    if (!muted && state === 'playing') sfx.startMusic();
  },
  onConfirm: () => {
    if (state === 'title' || state === 'caught' || state === 'escaped') startRun();
    else if (state === 'paused') state = 'playing';
  },
  onClick: (x, y) => {
    sfx.ensure();
    if (state === 'title' && inButton(buttons.start, x, y)) {
      startRun();
      return;
    }
    if ((state === 'caught' || state === 'escaped') && inButton(buttons.restart, x, y)) {
      startRun();
      return;
    }
    if (state === 'paused') {
      state = 'playing';
      sfx.startMusic();
      return;
    }
    if (state === 'playing') tryJump(turkey, sfx);
  },
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;
  const zone = zoneAt(world.distance);

  if (state === 'playing' && !shotMode) {
    const result = updateWorld(world, turkey, farmer, dt, input, sfx);
    if (result === 'caught' || result === 'escaped') endRun(result);
  }

  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // The title screen paints its own scene; every other state shows the
  // live (or frozen, on an end screen) world behind its overlay.
  if (state !== 'title') {
    ctx.save();
    if (world.shake > 0) {
      world.shake -= dt;
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }
    drawBackground(ctx, zone, world, time);
    for (const o of world.obstacles) drawObstacle(ctx, o, time);
    for (const p of world.pickups) drawPickup(ctx, p, time);
    drawFarmer(ctx, farmer, time);
    drawTurkey(ctx, turkey, time);
    if (turkey.ducking) {
      const hiding = world.obstacles.some(
        (o) => o.kind === 'cornrow' && turkey.x > o.x - 10 && turkey.x < o.x + o.w + 10,
      );
      if (hiding) drawHidingCorn(ctx, turkey);
    }
    ctx.restore();
  }

  if (state === 'title') {
    drawBackground(ctx, zone, world, time);
    drawFarmer(ctx, farmer, time);
    drawTurkey(ctx, turkey, time);
    buttons = drawTitle(ctx, world, best);
  } else if (state === 'playing' || state === 'paused') {
    drawHUD(ctx, world, zone, turkey);
    drawPanels(ctx, world, farmer, zone);
    drawBanner(ctx, world);
    if (state === 'paused') drawPaused(ctx);
  } else if (state === 'caught' || state === 'escaped') {
    buttons = drawEnd(ctx, world, state);
  }

  // Mute tag, bottom-right, always visible.
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.6)';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(sfx.muted ? 'MUTED (M)' : 'SOUND ON (M)', VIEW_W - 10, VIEW_H - 8);
  ctx.restore();

  requestAnimationFrame(frame);
}

// A read-only handle for play-testing (headless runs and the finalist
// review can watch the state move without touching the game).
window.__gobbleDash = {
  get state() { return state; },
  get world() { return world; },
  get turkey() { return turkey; },
  get farmer() { return farmer; },
};

requestAnimationFrame(frame);
