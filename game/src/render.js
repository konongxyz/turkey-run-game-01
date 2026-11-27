// Gobble Dash — every pixel the game draws, one clear job.
// All art is drawn with canvas paths (original art, no image files):
// the turkey, the farmer, the oven, the carving knife, the farm and
// the kitchen, plus the HUD, the side panels and the menus.

import { VIEW_W, VIEW_H, GROUND_Y, PALETTE } from './config.js';
import { clamp } from './random.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.82)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 221, 186, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f3ddba';
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, x + 10, y + 8);
  ctx.restore();
}

// ---------- scenery ----------

export function drawBackground(ctx, zone, world, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, zone.sky[0]);
  sky.addColorStop(1, zone.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y);

  // Low autumn sun.
  ctx.fillStyle = 'rgba(255, 236, 170, 0.95)';
  ellipse(ctx, 830, 74, 34, 34);
  ctx.fillStyle = 'rgba(255, 214, 110, 0.5)';
  ellipse(ctx, 830, 74, 46, 46);

  // Clouds and birds drift with the world.
  ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
  for (const c of world.clouds) {
    ellipse(ctx, c.x, c.y, 42 * c.s, 14 * c.s);
    ellipse(ctx, c.x + 26 * c.s, c.y + 4, 30 * c.s, 11 * c.s);
    ellipse(ctx, c.x - 28 * c.s, c.y + 5, 26 * c.s, 10 * c.s);
  }
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 2;
  for (const b of world.birds) {
    const flap = Math.sin(time * 9 + b.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 10, b.y);
    ctx.quadraticCurveTo(b.x - 3, b.y - 6 - flap, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 6 - flap, b.x + 10, b.y);
    ctx.stroke();
  }

  // Distant barn and fence line, scrolling slowly.
  const off = (world.distance * 38 * 0.35) % 240;
  ctx.fillStyle = zone.id === 'kitchen' ? '#7a3a22' : '#a34a28';
  ctx.fillRect(60 - off, 330, 120, 122);
  ctx.beginPath();
  ctx.moveTo(44 - off, 332);
  ctx.lineTo(120 - off, 282);
  ctx.lineTo(196 - off, 332);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3ddba';
  ctx.fillRect(108 - off, 392, 26, 60);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const fx = 240 + i * 130 - off;
    ctx.beginPath();
    ctx.moveTo(fx, 420);
    ctx.lineTo(fx, 448);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(220, 428);
  ctx.lineTo(980, 428);
  ctx.moveTo(220, 440);
  ctx.lineTo(980, 440);
  ctx.stroke();

  // Ground and grass.
  ctx.fillStyle = zone.ground;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = zone.grass;
  ctx.fillRect(0, GROUND_Y, VIEW_W, 10);
  const goff = (world.distance * 38) % 90;
  ctx.strokeStyle = zone.grass;
  ctx.lineWidth = 2;
  for (let x = 20 - goff; x < VIEW_W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 12);
    ctx.lineTo(x + 4, GROUND_Y + 2);
    ctx.moveTo(x + 10, GROUND_Y + 12);
    ctx.lineTo(x + 14, GROUND_Y + 4);
    ctx.stroke();
  }
  if (zone.id === 'kitchen') {
    // Kitchen floor tiles creep in under the farm dirt.
    ctx.fillStyle = 'rgba(240, 220, 190, 0.35)';
    for (let x = 0; x < VIEW_W; x += 64) {
      ctx.fillRect(x, GROUND_Y + 26, 60, 60);
    }
  }
}

// ---------- characters ----------

export function drawTurkey(ctx, turkey, time) {
  const x = turkey.x;
  const groundY = GROUND_Y - turkey.y;
  const duck = turkey.ducking;
  const blink = turkey.invulnerable > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  const legSwing = turkey.onGround ? Math.sin(turkey.runPhase * 9) * 9 : 4;
  // Legs.
  ctx.strokeStyle = '#e8a33c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, groundY - 14);
  ctx.lineTo(x - 8 + legSwing, groundY);
  ctx.moveTo(x + 8, groundY - 14);
  ctx.lineTo(x + 8 - legSwing, groundY);
  ctx.stroke();
  // Tail fan.
  const tail = PALETTE.turkeyTail;
  for (let i = 0; i < 5; i++) {
    const ang = -0.9 + i * 0.45;
    ctx.save();
    ctx.translate(x - 22, groundY - 34);
    ctx.rotate(ang);
    ctx.fillStyle = tail[i];
    ellipse(ctx, -16, 0, 20, 8);
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = PALETTE.turkeyBody;
  if (duck) {
    ellipse(ctx, x, groundY - 20, 34, 20);
  } else {
    ellipse(ctx, x, groundY - 34, 28, 32);
  }
  // Wing.
  ctx.fillStyle = PALETTE.turkeyWing;
  ellipse(ctx, x - 4, groundY - (duck ? 20 : 34), 16, duck ? 10 : 18);
  // Head and neck.
  const hy = duck ? groundY - 30 : groundY - 62;
  ctx.fillStyle = PALETTE.turkeyHead;
  ellipse(ctx, x + 16, hy, 13, 12);
  // Beak.
  ctx.fillStyle = PALETTE.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(x + 26, hy - 2);
  ctx.lineTo(x + 40, hy + 3);
  ctx.lineTo(x + 26, hy + 7);
  ctx.closePath();
  ctx.fill();
  // Wattle.
  ctx.fillStyle = PALETTE.turkeyWattle;
  ellipse(ctx, x + 24, hy + 11, 4, 7);
  // Eye.
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, x + 20, hy - 4, 2.5, 2.5);
  // Little gobble puff when the turkey calls.
  if (Math.floor(time * 0.7) % 5 === 0 && turkey.onGround) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('gobble!', x + 34, hy - 14);
  }
  ctx.restore();
}

export function drawFarmer(ctx, farmer, time) {
  const x = farmer.x;
  const lunging = farmer.mood === 'LUNGING';
  const legSwing = Math.sin(farmer.runPhase * 10) * 10;
  ctx.save();
  // Legs (overalls).
  ctx.strokeStyle = PALETTE.farmerOveralls;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x - 6, GROUND_Y - 40);
  ctx.lineTo(x - 6 + legSwing, GROUND_Y);
  ctx.moveTo(x + 6, GROUND_Y - 40);
  ctx.lineTo(x + 6 - legSwing, GROUND_Y);
  ctx.stroke();
  // Body: shirt + overalls.
  ctx.fillStyle = PALETTE.farmerShirt;
  rr(ctx, x - 16, GROUND_Y - 78, 32, 40, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.fillRect(x - 16, GROUND_Y - 52, 32, 16);
  // Reaching arm + pitchfork, stretched when lunging.
  const reach = lunging ? 26 : 8;
  ctx.strokeStyle = PALETTE.farmerSkin;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 10, GROUND_Y - 66);
  ctx.lineTo(x + 26 + reach, GROUND_Y - 58);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 24 + reach, GROUND_Y - 96);
  ctx.lineTo(x + 30 + reach, GROUND_Y - 30);
  ctx.stroke();
  ctx.strokeStyle = '#c8ccd0';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 24 + reach + i * 5, GROUND_Y - 96);
    ctx.lineTo(x + 24 + reach + i * 7, GROUND_Y - 108);
    ctx.stroke();
  }
  // Head, beard and straw hat.
  ctx.fillStyle = PALETTE.farmerSkin;
  ellipse(ctx, x, GROUND_Y - 88, 13, 13);
  ctx.fillStyle = PALETTE.farmerBeard;
  ellipse(ctx, x + 3, GROUND_Y - 78, 9, 6);
  ctx.fillStyle = PALETTE.farmerHat;
  ellipse(ctx, x, GROUND_Y - 98, 20, 6);
  ctx.fillRect(x - 10, GROUND_Y - 112, 20, 14);
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, x + 8, GROUND_Y - 90, 2, 2);
  if (farmer.grabFlash > 0) {
    ctx.fillStyle = 'rgba(255, 60, 40, 0.85)';
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOTCHA!', x + 10, GROUND_Y - 122);
  }
  ctx.restore();
}

// When the turkey ducks inside a corn row, stalks in front of it sell
// the hiding fiction: the bird is tucked in the corn, not pasted on it.
export function drawHidingCorn(ctx, turkey) {
  ctx.save();
  for (const dx of [-26, -6, 14]) {
    const sx = turkey.x + dx;
    ctx.strokeStyle = '#3d6b1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, GROUND_Y);
    ctx.lineTo(sx, GROUND_Y - 96);
    ctx.stroke();
    ctx.fillStyle = '#7fae4c';
    ellipse(ctx, sx - 6, GROUND_Y - 78, 8, 16);
    ellipse(ctx, sx + 6, GROUND_Y - 66, 8, 16);
    ctx.fillStyle = '#e8b93c';
    ellipse(ctx, sx, GROUND_Y - 52, 6, 12);
  }
  ctx.restore();
}

// ---------- hazards and pickups ----------

export function drawObstacle(ctx, o, time) {
  const base = GROUND_Y;
  ctx.save();
  if (o.kind === 'fence') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(o.x, base - o.h, 8, o.h);
    ctx.fillRect(o.x + o.w - 8, base - o.h, 8, o.h);
    ctx.fillRect(o.x, base - o.h + 8, o.w, 8);
    ctx.fillRect(o.x, base - o.h + 30, o.w, 8);
    ctx.fillStyle = '#6e4520';
    ctx.fillRect(o.x, base - 10, o.w, 10);
  } else if (o.kind === 'haybale') {
    ctx.fillStyle = '#d9a53c';
    ellipse(ctx, o.x + o.w / 2, base - o.h / 2, o.w / 2, o.h / 2);
    ctx.strokeStyle = '#a87a1e';
    ctx.lineWidth = 2;
    ellipse(ctx, o.x + o.w / 2, base - o.h / 2, o.w / 2 - 8, o.h / 2 - 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x + 8, base - o.h + 10);
    ctx.lineTo(o.x + o.w - 8, base - 12);
    ctx.stroke();
  } else if (o.kind === 'cornrow') {
    for (let i = 0; i < 4; i++) {
      const sx = o.x + 6 + i * 17;
      ctx.strokeStyle = '#3d6b1e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, base);
      ctx.lineTo(sx, base - o.h);
      ctx.stroke();
      ctx.fillStyle = '#7fae4c';
      ellipse(ctx, sx - 6, base - o.h + 18, 8, 16);
      ellipse(ctx, sx + 6, base - o.h + 30, 8, 16);
      ctx.fillStyle = '#e8b93c';
      ellipse(ctx, sx, base - o.h + 44, 6, 12);
    }
  } else if (o.kind === 'oven') {
    const glow = 0.55 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = PALETTE.ovenBody;
    rr(ctx, o.x, base - o.h, o.w, o.h, 6);
    ctx.fill();
    ctx.fillStyle = '#3a2e28';
    ctx.fillRect(o.x + 8, base - o.h + 8, o.w - 16, 10);
    ctx.fillStyle = `rgba(255, 122, 42, ${glow})`;
    ctx.fillRect(o.x + 14, base - 52, o.w - 28, 38);
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(o.x + 14, base - 52, o.w - 28, 6);
    ctx.fillStyle = '#f3ddba';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOT!', o.x + o.w / 2, base - o.h - 8);
    ctx.fillStyle = '#c8ccd0';
    ctx.beginPath();
    ctx.moveTo(o.x + 10, base - o.h - 2);
    ctx.lineTo(o.x + 26, base - o.h - 2);
    ctx.stroke();
  } else if (o.kind === 'knife') {
    const sway = Math.sin(time * 3 + o.x * 0.01) * 6;
    const top = base - o.h;
    ctx.strokeStyle = '#c8b890';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(o.x + o.w / 2 + sway, 0);
    ctx.lineTo(o.x + o.w / 2 + sway, top + 16);
    ctx.stroke();
    ctx.save();
    ctx.translate(o.x + o.w / 2 + sway, top + 34);
    ctx.rotate(0.5);
    ctx.fillStyle = PALETTE.knifeBlade;
    ctx.beginPath();
    ctx.moveTo(-6, -26);
    ctx.lineTo(8, -26);
    ctx.lineTo(10, 26);
    ctx.lineTo(-2, 40);
    ctx.lineTo(-8, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-7, -44, 16, 20);
    ctx.restore();
    ctx.fillStyle = '#d93a2b';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DUCK!', o.x + o.w / 2, top - 6);
  } else if (o.kind === 'puddle') {
    ctx.fillStyle = '#7a4a1a';
    ellipse(ctx, o.x + o.w / 2, base - 4, o.w / 2, 8);
    ctx.fillStyle = 'rgba(255, 220, 150, 0.5)';
    ellipse(ctx, o.x + o.w / 2 - 10, base - 6, 16, 4);
  }
  ctx.restore();
}

export function drawPickup(ctx, p, time) {
  const bob = Math.sin(time * 5 + p.x * 0.02) * 4;
  ctx.save();
  if (p.kind === 'corn') {
    ctx.fillStyle = '#e8b93c';
    ellipse(ctx, p.x, p.y + bob, 11, 15);
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x + i * 5, p.y + bob - 12);
      ctx.lineTo(p.x + i * 5, p.y + bob + 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#7fae4c';
    ellipse(ctx, p.x, p.y + bob + 16, 8, 5);
  } else {
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + bob - 14);
    ctx.quadraticCurveTo(p.x + 14, p.y + bob, p.x, p.y + bob + 14);
    ctx.quadraticCurveTo(p.x - 14, p.y + bob, p.x, p.y + bob - 14);
    ctx.fill();
    ctx.strokeStyle = '#c89a1e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + bob - 12);
    ctx.lineTo(p.x, p.y + bob + 12);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- HUD and side panels ----------

export function drawHUD(ctx, world, zone, turkey) {
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.85)';
  rr(ctx, 150, 8, 660, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#f3ddba';
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCORE ' + Math.floor(world.score), 166, 30);
  ctx.fillStyle = '#ffd94a';
  ctx.fillText(Math.floor(world.distance) + 'm / 900m', 330, 30);
  ctx.fillStyle = '#f3ddba';
  ctx.fillText(zone.name, 500, 30);
  // Lives as little feathers.
  for (let i = 0; i < 3; i++) {
    const lx = 640 + i * 26;
    ctx.fillStyle = i < world.lives ? '#ff5a3c' : 'rgba(243, 221, 186, 0.3)';
    ctx.beginPath();
    ctx.moveTo(lx, 18);
    ctx.quadraticCurveTo(lx + 12, 30, lx, 42);
    ctx.quadraticCurveTo(lx - 12, 30, lx, 18);
    ctx.fill();
  }
  // Dash cooldown pip.
  ctx.fillStyle = '#f3ddba';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  const dashReady = turkey.dashCooldown <= 0;
  ctx.fillStyle = dashReady ? '#7fd07f' : 'rgba(243, 221, 186, 0.5)';
  ctx.fillText(dashReady ? 'DASH READY' : 'dash…', 716, 30);
  ctx.restore();
}

export function drawPanels(ctx, world, farmer, zone) {
  // Left: the escape log and the named objective.
  panel(ctx, 8, 60, 134, 220, 'ESCAPE LOG');
  ctx.save();
  ctx.fillStyle = '#f3ddba';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  world.log.forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.16;
    ctx.fillText(line.slice(0, 19), 18, 86 + i * 17);
  });
  ctx.restore();
  panel(ctx, 8, 290, 134, 96, 'OBJECTIVE');
  ctx.save();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Reach the', 18, 316);
  ctx.fillText('WOODS', 18, 332);
  ctx.fillStyle = '#f3ddba';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(Math.max(0, 900 - Math.floor(world.distance)) + 'm to go', 18, 352);
  ctx.fillText('Corn: ' + world.cornEaten, 18, 368);
  ctx.restore();

  // Right: the farmer — gap, mood and zone.
  panel(ctx, 818, 60, 134, 220, 'THE FARMER');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f3ddba';
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('GAP ' + Math.round(farmer.gap) + '%', 828, 86);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(828, 106, 114, 14);
  const gapW = clamp(farmer.gap, 0, 100) / 100 * 114;
  ctx.fillStyle = farmer.gap < 30 ? '#ff3b2a' : farmer.gap < 55 ? '#ff9a2a' : '#7fd07f';
  ctx.fillRect(828, 106, gapW, 14);
  ctx.fillStyle = '#f3ddba';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Mood: ' + farmer.mood, 828, 130);
  ctx.fillText('Dodges: ' + world.dodges, 828, 148);
  ctx.fillText('Near miss: ' + world.nearMisses, 828, 166);
  ctx.fillText('Feathers: ' + world.feathers, 828, 184);
  ctx.fillText('Speed: ' + Math.round(world.speed) + ' px/s', 828, 202);
  ctx.restore();
  panel(ctx, 818, 290, 134, 116, 'ZONE');
  ctx.save();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(zone.name, 828, 316);
  ctx.fillStyle = '#f3ddba';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  // Pack the hazard names into whole-word lines of at most 19 chars,
  // so no hazard name is ever cut in half across two lines.
  const hazardLines = [];
  let current = '';
  for (const item of zone.hazards) {
    const next = current ? current + ', ' + item : item;
    if (next.length <= 19) current = next;
    else {
      hazardLines.push(current);
      current = item;
    }
  }
  if (current) hazardLines.push(current);
  ctx.fillText('Hazards:', 828, 334);
  hazardLines.forEach((line, i) => ctx.fillText(line, 828, 350 + i * 16));
  ctx.fillText('Next: ' + (zone.to < 900 ? zone.to + 'm' : 'woods'), 828, 384);
  ctx.restore();
}

export function drawBanner(ctx, world) {
  if (!world.banner || world.bannerTime <= 0) return;
  const alpha = clamp(world.bannerTime, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(43, 26, 18, 0.8)';
  rr(ctx, 250, 120, 460, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.banner, 480, 142);
  ctx.restore();
}

// ---------- screens ----------

function bigButton(ctx, x, y, w, h, label) {
  ctx.save();
  ctx.fillStyle = '#c65a2e';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#f3ddba';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  return { x, y, w, h };
}

export function drawTitle(ctx, world, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('GOBBLE DASH', 480, 56);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('900m Turkey Escape — outrun the farmer!', 480, 132);
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#f3ddba';
  ctx.fillText('Thanksgiving is coming. You are the dinner. Run through 3 zones —', 480, 176);
  ctx.fillText('farmyard, cornfield, kitchen — dodge ovens and carving knives,', 480, 198);
  ctx.fillText('eat corn, and reach the woods before the farmer grabs you.', 480, 220);
  // A big friendly turkey on the title, left of the button so its
  // gobble puff never lands on the button.
  drawTurkey(ctx, { x: 300, y: 0, onGround: true, ducking: false, runPhase: 0.4, invulnerable: 0 }, 0);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Up / Space jump · Down duck & hide · Shift dash · P pause · M mute', 480, 330);
  ctx.fillText('Jump fences and ovens — duck under knives and through corn rows.', 480, 352);
  const btn = bigButton(ctx, 380, 386, 200, 52, '▶  START RUN');
  ctx.fillStyle = '#f3ddba';
  ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
  if (best > 0) ctx.fillText('Best escape so far: ' + Math.floor(best) + 'm', 480, 458);
  else ctx.fillText('No escape yet — the farmer is hungry.', 480, 458);
  ctx.restore();
  return { start: btn };
}

export function drawEnd(ctx, world, kind) {
  ctx.save();
  ctx.fillStyle = kind === 'escaped' ? 'rgba(30, 80, 40, 0.72)' : 'rgba(60, 16, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (kind === 'escaped') {
    ctx.fillStyle = '#b8f0a0';
    ctx.font = 'bold 58px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('ESCAPED!', 480, 64);
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('You made it to the woods. No Thanksgiving dinner today!', 480, 138);
  } else {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 58px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('CAUGHT!', 480, 64);
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(world.caughtReason || 'The farmer got you.', 480, 138);
    ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#f3ddba';
    ctx.fillText('Thanksgiving dinner is served… unless you run again.', 480, 170);
  }
  ctx.fillStyle = '#f3ddba';
  ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(
    'Distance ' + Math.floor(world.distance) + 'm   ·   Score ' + Math.floor(world.score) +
    '   ·   Corn ' + world.cornEaten + '   ·   Dodges ' + world.dodges,
    480, 216,
  );
  const btn = bigButton(ctx, 380, 268, 200, 52, '↻  RUN AGAIN');
  ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press Enter or click the button to run again.', 480, 344);
  ctx.restore();
  return { restart: btn };
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('PAUSED', 480, 200);
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press P or click to keep running.', 480, 262);
  ctx.restore();
}
