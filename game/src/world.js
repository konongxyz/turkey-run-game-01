// Gobble Dash — the running world: spawning, collisions, the farmer.
// One clear job: everything that moves, hits or chases, and the numbers
// (score, distance, lives, farmer gap) the HUD reads.

import { GAME, HAZARDS, PICKUPS, ZONES, zoneAt, speedAt } from './config.js';
import { clamp } from './random.js';

export const TURKEY_X = 250;

export function newTurkey() {
  return {
    x: TURKEY_X,
    y: 0, // height above the ground, 0 = feet on it
    vy: 0,
    onGround: true,
    ducking: false,
    dashing: 0,
    dashCooldown: 0,
    width: 58,
    height: 62,
    runPhase: 0,
    invulnerable: 0,
    hidden: false, // tucked inside a corn row
  };
}

export function newFarmer() {
  return {
    x: 96,
    gap: GAME.farmerStartGap, // percent of the chase window
    mood: 'SEARCHING', // SEARCHING -> CHASING -> LUNGING
    lungeTimer: 4.5,
    lunging: 0,
    runPhase: 0,
    grabFlash: 0,
  };
}

export function newWorld(rng) {
  return {
    rng,
    time: 0,
    distance: 0,
    score: 0,
    lives: GAME.startLives,
    speed: GAME.baseSpeed,
    obstacles: [], // {kind, x, w, h, passed, hit}
    pickups: [], // {kind, x, y, taken}
    clouds: [],
    birds: [],
    spawnIn: 420,
    log: [],
    events: 0,
    dodges: 0,
    cornEaten: 0,
    feathers: 0,
    nearMisses: 0,
    caughtReason: '',
    banner: null,
    bannerTime: 0,
    zoneId: 'farmyard',
    shake: 0,
  };
}

export function logEvent(world, text) {
  world.log.unshift(text);
  if (world.log.length > 5) world.log.length = 5;
  world.events++;
}

function turkeyBox(t) {
  const h = t.ducking ? 34 : t.height;
  return { x: t.x - 22, y: 452 - t.y - h, w: 52, h };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnObstacle(world, zone) {
  const kind = world.rng.pick(zone.hazards);
  const def = HAZARDS[kind];
  const x = 1000 + world.rng.range(0, 60);
  world.obstacles.push({ kind, x, w: def.w, h: def.h, passed: false, hit: false });
  if (kind === 'knife') {
    // A falling knife telegraphs with a whistle as it drops in.
    world.pendingKnifeSound = true;
  }
  // Corn sometimes trails an obstacle, so a dodge can pay for itself.
  if (world.rng.chance(0.55)) {
    world.pickups.push({
      kind: 'corn',
      x: x + def.w + 90,
      y: 452 - 96 - world.rng.range(0, 60),
      taken: false,
    });
  }
  if (world.rng.chance(0.08)) {
    world.pickups.push({
      kind: 'feather',
      x: x + def.w + 190,
      y: 452 - 150,
      taken: false,
    });
  }
}

function spawnAmbient(world) {
  if (world.clouds.length < 5 && world.rng.chance(0.02)) {
    world.clouds.push({ x: 980, y: world.rng.range(30, 130), s: world.rng.range(0.6, 1.4) });
  }
  if (world.birds.length < 3 && world.rng.chance(0.006)) {
    world.birds.push({ x: 980, y: world.rng.range(50, 160), phase: world.rng.range(0, 6) });
  }
}

export function updateWorld(world, turkey, farmer, dt, input, sfx) {
  world.time += dt;
  const zone = zoneAt(world.distance);
  if (zone.id !== world.zoneId) {
    world.zoneId = zone.id;
    world.banner = zone.banner;
    world.bannerTime = 3.2;
    logEvent(world, 'Entered ' + zone.name + '!');
    sfx.gobble();
  }
  if (world.bannerTime > 0) world.bannerTime -= dt;

  // --- turkey vertical motion ---
  const g = 2300;
  if (!turkey.onGround) {
    turkey.vy += g * dt;
    turkey.y -= turkey.vy * dt;
    if (turkey.y <= 0) {
      turkey.y = 0;
      turkey.vy = 0;
      turkey.onGround = true;
    }
  }
  if (turkey.dashCooldown > 0) turkey.dashCooldown -= dt;
  if (turkey.dashing > 0) turkey.dashing -= dt;
  if (turkey.invulnerable > 0) turkey.invulnerable -= dt;

  // --- forward speed, dash and the farmer's pressure ---
  let speed = speedAt(world.distance);
  if (turkey.dashing > 0) speed = GAME.dashSpeed;
  if (input.leftHeld) speed *= 0.82;
  if (input.rightHeld) speed *= 1.12;
  world.speed = speed;
  world.distance += (speed * dt) / 38; // ~38 px per metre
  world.score += speed * dt * 0.045;
  turkey.runPhase += dt * (speed / 38);

  // --- the farmer: gap, moods and the lunge ---
  farmer.lungeTimer -= dt;
  if (farmer.lungeTimer <= 0 && farmer.mood !== 'LUNGING') {
    farmer.mood = 'LUNGING';
    farmer.lunging = 0.7;
    farmer.lungeTimer = world.rng.range(5, 8);
    logEvent(world, 'The farmer LUNGES!');
    sfx.lunge();
  }
  if (farmer.mood === 'LUNGING') {
    farmer.lunging -= dt;
    farmer.gap -= 26 * dt;
    if (farmer.lunging <= 0) {
      farmer.mood = farmer.gap < 45 ? 'CHASING' : 'SEARCHING';
    }
  } else if (farmer.gap < 55) {
    farmer.mood = 'CHASING';
    farmer.gap -= 1.6 * dt;
  } else {
    farmer.mood = 'SEARCHING';
    farmer.gap = Math.min(100, farmer.gap + 1.2 * dt);
  }
  // The farmer's feet: he runs just behind the turkey on screen.
  farmer.x = TURKEY_X - 60 - farmer.gap * 0.9;
  farmer.runPhase += dt * (speed / 34);
  if (farmer.grabFlash > 0) farmer.grabFlash -= dt;

  // --- spawning ---
  world.spawnIn -= speed * dt;
  if (world.spawnIn <= 0) {
    spawnObstacle(world, zone);
    const gap = world.rng.range(zone.spawnGap[0], zone.spawnGap[1]);
    world.spawnIn = gap * (world.speed / 320);
  }
  spawnAmbient(world);

  // --- move everything left ---
  for (const o of world.obstacles) o.x -= speed * dt;
  for (const p of world.pickups) p.x -= speed * dt;
  for (const c of world.clouds) c.x -= speed * dt * 0.18;
  for (const b of world.birds) b.x -= speed * dt * 0.5 + 40 * dt;
  world.clouds = world.clouds.filter((c) => c.x > -160);
  world.birds = world.birds.filter((b) => b.x > -60);
  world.obstacles = world.obstacles.filter((o) => o.x + o.w > -40);
  world.pickups = world.pickups.filter((p) => p.x > -40 && !p.taken);

  // --- turkey vs obstacles ---
  const tb = turkeyBox(turkey);
  for (const o of world.obstacles) {
    const def = HAZARDS[o.kind];
    const ob = { x: o.x, y: 452 - o.h, w: o.w, h: o.h };
    if (o.kind === 'knife') {
      // A knife hangs from above: ducking under it is the only safe line.
      // The blade's bite stops 16 px above a ducking turkey's back, so a
      // clean duck reads as a near miss instead of a graze.
      ob.y = 452 - o.h - 6;
      ob.h = o.h - 44;
    }
    if (o.kind === 'puddle') {
      ob.h = 26;
      ob.y = 452 - 14;
    }
    const hit = !o.hit && !o.passed && turkey.invulnerable <= 0 && boxesOverlap(tb, ob);
    if (hit) {
      const beat = def.beat;
      // A jump only beats an obstacle when the turkey's feet clear its
      // top (8 px of forgiveness at the edge); a duck only beats a knife
      // or a corn row while the turkey is actually tucked down.
      const beaten = (beat === 'jump' && !turkey.onGround && turkey.y > o.h - 8) ||
        (beat === 'duck' && turkey.ducking);
      if (beaten) {
        o.passed = true;
        world.dodges++;
        world.score += GAME.nearMissScore;
        world.nearMisses++;
        farmer.gap = clamp(farmer.gap + GAME.dodgeGapGain, 0, 100);
        logEvent(world, 'Dodged ' + def.short + '! +' + GAME.nearMissScore);
      } else {
        o.hit = true;
        world.lives -= 1;
        turkey.invulnerable = 1.4;
        farmer.gap = clamp(farmer.gap - GAME.hitGapLoss, 0, 100);
        farmer.grabFlash = 0.5;
        world.shake = 0.35;
        logEvent(world, 'Hit: ' + def.short + '! -1 life');
        sfx.hit();
        if (o.kind === 'knife') sfx.knife();
      }
    }
    if (!o.passed && !o.hit && o.x + o.w < tb.x) {
      o.passed = true;
      world.dodges++;
      farmer.gap = clamp(farmer.gap + GAME.dodgeGapGain, 0, 100);
    }
  }

  // --- turkey vs pickups ---
  for (const p of world.pickups) {
    const def = PICKUPS[p.kind];
    const pb = { x: p.x - def.w / 2, y: p.y - def.h / 2, w: def.w, h: def.h };
    if (!p.taken && boxesOverlap(tb, pb)) {
      p.taken = true;
      world.score += def.score;
      if (p.kind === 'corn') {
        world.cornEaten++;
        farmer.gap = clamp(farmer.gap + GAME.cornGapGain, 0, 100);
        logEvent(world, 'Corn! +' + def.score);
        sfx.pickup();
      } else {
        world.feathers++;
        if (world.lives < GAME.startLives) {
          world.lives += 1;
          logEvent(world, 'Feather! +1 life');
        } else {
          logEvent(world, 'Feather! +' + def.score);
        }
        sfx.feather();
      }
    }
  }

  // --- caught? escaped? ---
  if (world.lives <= 0) {
    world.caughtReason = 'The farmer caught you at ' + Math.floor(world.distance) + 'm.';
    return 'caught';
  }
  if (farmer.gap <= GAME.farmerCatchGap) {
    world.caughtReason = 'The farmer grabbed you from behind!';
    return 'caught';
  }
  if (world.distance >= GAME.escapeDistance) {
    return 'escaped';
  }
  return 'playing';
}

export function tryJump(turkey, sfx) {
  if (turkey.onGround) {
    turkey.vy = GAME.jumpVelocity;
    turkey.onGround = false;
    turkey.ducking = false;
    sfx.jump();
    return true;
  }
  return false;
}

export function tryDash(turkey, sfx) {
  if (turkey.dashCooldown <= 0 && turkey.dashing <= 0) {
    turkey.dashing = GAME.dashTime;
    turkey.dashCooldown = GAME.dashCooldown;
    sfx.dash();
    return true;
  }
  return false;
}
