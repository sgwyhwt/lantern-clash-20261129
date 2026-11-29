// Lantern Clash — everything drawn: the lantern-festival rooftop, the two
// fighters in their own silhouettes, the health and meter bars, and the
// banners. All art is canvas shapes, so the game needs no image files.
import { COLORS, FIELD, FIGHTER, ROUND } from './config.js';
import { PHASE } from './world.js';
import { FIGHTER_STATE } from './fighter.js';

export const TITLE_BUTTON = { x: 380, y: 398, width: 200, height: 56 };
export const REMATCH_BUTTON = { x: 380, y: 398, width: 200, height: 56 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLantern(ctx, x, y, sway, color) {
  ctx.save();
  ctx.translate(x + Math.sin(sway) * 6, y);
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, -14);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,40,20,0.7)';
  ctx.lineWidth = 1.5;
  for (const offset of [-7, 0, 7]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(offset) + 4, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.62, COLORS.skyBottom);
  sky.addColorStop(1, '#2c1e33');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const stars = [
    [80, 60], [180, 36], [320, 78], [470, 44], [620, 70], [760, 40], [880, 84], [120, 130], [540, 110], [700, 130],
  ];
  for (const [x, y] of stars) {
    ctx.fillRect(x, y, 2, 2);
  }

  // Moon.
  ctx.fillStyle = COLORS.moon;
  ctx.beginPath();
  ctx.arc(820, 92, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,233,176,0.25)';
  ctx.beginPath();
  ctx.arc(820, 92, 54, 0, Math.PI * 2);
  ctx.fill();

  // Distant pagoda silhouettes.
  ctx.fillStyle = '#241a30';
  const pagoda = (x, base, scale) => {
    ctx.fillRect(x - 26 * scale, base - 90 * scale, 52 * scale, 90 * scale);
    for (let i = 0; i < 3; i += 1) {
      const y = base - 96 * scale - i * 26 * scale;
      ctx.beginPath();
      ctx.moveTo(x - 44 * scale, y);
      ctx.lineTo(x + 44 * scale, y);
      ctx.lineTo(x + 30 * scale, y - 12 * scale);
      ctx.lineTo(x - 30 * scale, y - 12 * scale);
      ctx.closePath();
      ctx.fill();
    }
  };
  pagoda(150, 452, 0.9);
  pagoda(880, 452, 0.7);
  ctx.fillRect(0, 430, FIELD.width, 22);

  // Rooftop floor with tiles.
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= FIELD.width; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY);
    ctx.lineTo(x - 24, FIELD.height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY + 30);
  ctx.lineTo(FIELD.width, FIELD.groundY + 30);
  ctx.stroke();
  ctx.fillStyle = COLORS.roofEdge;
  ctx.fillRect(0, FIELD.groundY - 6, FIELD.width, 6);

  // Lantern strings swaying over the roof.
  ctx.strokeStyle = '#1c1420';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 120);
  ctx.quadraticCurveTo(480, 190, 900, 120);
  ctx.stroke();
  const lanternColors = ['#ff5a3c', '#ffb347', '#ff5a3c', '#ffb347'];
  for (let i = 0; i < 4; i += 1) {
    const t = 0.15 + i * 0.23;
    const x = 60 + t * 840;
    const y = 120 + Math.sin(t * Math.PI) * 42;
    drawLantern(ctx, x, y + 14, time * 0.9 + i * 1.7, lanternColors[i]);
  }
}

function drawHealthBar(ctx, x, y, width, health, max, color, flip) {
  ctx.fillStyle = COLORS.healthBack;
  roundRect(ctx, x, y, width, 22, 6);
  ctx.fill();
  const ratio = Math.max(0, health / max);
  const fillWidth = (width - 6) * ratio;
  ctx.fillStyle = color;
  if (flip) {
    roundRect(ctx, x + width - 3 - fillWidth, y + 3, fillWidth, 16, 4);
  } else {
    roundRect(ctx, x + 3, y + 3, fillWidth, 16, 4);
  }
  ctx.fill();
}

function drawMeterBar(ctx, x, y, width, meter, max, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x, y, width, 8, 4);
  ctx.fill();
  const ratio = Math.max(0, meter / max);
  ctx.fillStyle = meter >= 50 ? '#ffe066' : color;
  const fillWidth = width * ratio;
  if (flip) roundRect(ctx, x + width - fillWidth, y, fillWidth, 8, 4);
  else roundRect(ctx, x, y, fillWidth, 8, 4);
  ctx.fill();
}

function drawHud(ctx, world) {
  const { p1, p2 } = world;
  ctx.textBaseline = 'alphabetic';
  // Player 1 (left).
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(p1.name, 28, 34);
  drawHealthBar(ctx, 28, 42, 340, p1.health, FIGHTER.maxHealth, COLORS.healthP1, false);
  drawMeterBar(ctx, 28, 70, 200, p1.meter, FIGHTER.maxMeter, COLORS.meterP1, false);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(p1.meter >= 50 ? 'SPECIAL READY  [H]' : 'meter', 28, 94);
  // Round pips.
  for (let i = 0; i < ROUND.winsToTakeMatch; i += 1) {
    ctx.fillStyle = i < p1.wins ? COLORS.healthP1 : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(36 + i * 22, 112, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Player 2 (right).
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(p2.name, 932, 34);
  drawHealthBar(ctx, 592, 42, 340, p2.health, FIGHTER.maxHealth, COLORS.healthP2, true);
  drawMeterBar(ctx, 732, 70, 200, p2.meter, FIGHTER.maxMeter, COLORS.meterP2, true);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(p2.meter >= 50 ? '[ / ]  SPECIAL READY' : 'meter', 932, 94);
  for (let i = 0; i < ROUND.winsToTakeMatch; i += 1) {
    ctx.fillStyle = i < p2.wins ? COLORS.healthP2 : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(924 - i * 22, 112, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = '#241a2e';
  ctx.beginPath();
  ctx.arc(480, 56, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.text;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), 480, 65);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`ROUND ${world.round}`, 480, 104);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const show = world.phase === PHASE.intro || world.phase === PHASE.roundEnd || world.phase === PHASE.matchEnd
    || (world.phase === PHASE.fight && world.phaseTime < 0.7);
  if (!show) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,12,28,0.55)';
  ctx.fillRect(0, 218, FIELD.width, 96);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 52px sans-serif';
  ctx.shadowColor = 'rgba(255,150,50,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(world.banner, 480, 272);
  ctx.shadowBlur = 0;
  if (world.bannerSub) {
    ctx.font = '18px sans-serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(world.bannerSub, 480, 300);
  }
  ctx.restore();
}

function drawFighter(ctx, fighter, time) {
  const f = fighter;
  const cx = f.x + f.width / 2;
  const feetY = f.y + f.height;
  const dir = f.facing;
  ctx.save();
  if (f.state === FIGHTER_STATE.ko) {
    // Flat on the roof, stars circling the head.
    ctx.translate(cx, FIELD.groundY - 14);
    ctx.rotate(dir * 0.06);
    ctx.fillStyle = f.dark;
    roundRect(ctx, -52, -16, 104, 28, 12);
    ctx.fill();
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(38 * dir, -18, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(38 * dir + Math.cos(a) * 26, -18 + Math.sin(a) * 10, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, FIELD.groundY + 8, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = f.state === FIGHTER_STATE.idle ? Math.sin(time * 3 + (f === null ? 0 : cx)) * 2 : 0;
  const lean = f.state === FIGHTER_STATE.hit ? -dir * 10 : f.state === FIGHTER_STATE.block ? -dir * 4 : 0;
  const crouch = f.state === FIGHTER_STATE.block ? 10 : 0;
  ctx.translate(cx + lean, feetY - crouch + bob * 0.4);

  // Attack extension: 0 at wind-up, 1 through the active window.
  let extension = 0;
  if (f.state === FIGHTER_STATE.attack && f.attackKind) {
    const elapsed = f.stateTime;
    const startup = { jab: 0.07, kick: 0.13, special: 0.16 }[f.attackKind];
    const active = { jab: 0.08, kick: 0.09, special: 0.06 }[f.attackKind];
    if (elapsed >= startup && elapsed <= startup + active) extension = 1;
    else if (elapsed > startup + active) extension = Math.max(0, 1 - (elapsed - startup - active) / 0.12);
    else extension = elapsed / startup;
  }

  // Tail (fox) or wing (heron) behind the body.
  ctx.fillStyle = f.dark;
  if (f.kind === 'fox') {
    ctx.beginPath();
    ctx.moveTo(-dir * 14, -58);
    ctx.quadraticCurveTo(-dir * 52, -66 + Math.sin(time * 2.4) * 5, -dir * 58, -34);
    ctx.quadraticCurveTo(-dir * 40, -30, -dir * 14, -38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = f.light;
    ctx.beginPath();
    ctx.arc(-dir * 52, -40, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-dir * 12, -64);
    ctx.quadraticCurveTo(-dir * 46, -78, -dir * 50, -44);
    ctx.quadraticCurveTo(-dir * 30, -48, -dir * 12, -40);
    ctx.closePath();
    ctx.fill();
  }

  // Legs.
  const walkSwing = f.state === FIGHTER_STATE.walk ? Math.sin(f.walkPhase) * 10 : 0;
  const airTuck = f.state === FIGHTER_STATE.jump ? 12 : 0;
  ctx.strokeStyle = f.dark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  const hipY = -46;
  if (f.state === FIGHTER_STATE.attack && f.attackKind === 'kick') {
    // Kicking leg stretched forward, standing leg planted.
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(-dir * 8, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(dir * (26 + extension * 44), -18);
    ctx.stroke();
    ctx.fillStyle = f.light;
    ctx.beginPath();
    ctx.arc(dir * (26 + extension * 44), -18, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(-8 + walkSwing, -airTuck);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(10 - walkSwing, -airTuck);
    ctx.stroke();
  }

  // Torso.
  ctx.fillStyle = f.color;
  roundRect(ctx, -19, -92, 38, 52, 12);
  ctx.fill();
  ctx.fillStyle = f.light;
  roundRect(ctx, dir * 4 - 9, -88, 18, 44, 8);
  ctx.fill();

  // Arms.
  ctx.strokeStyle = f.color;
  ctx.lineWidth = 8;
  if (f.state === FIGHTER_STATE.block) {
    ctx.beginPath();
    ctx.moveTo(dir * 6, -80);
    ctx.lineTo(dir * 26, -66);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dir * 6, -70);
    ctx.lineTo(dir * 24, -52);
    ctx.stroke();
  } else if (f.state === FIGHTER_STATE.attack && (f.attackKind === 'jab' || f.attackKind === 'special')) {
    ctx.beginPath();
    ctx.moveTo(dir * 8, -78);
    ctx.lineTo(dir * (18 + extension * 40), -72);
    ctx.stroke();
    ctx.fillStyle = f.light;
    ctx.beginPath();
    ctx.arc(dir * (18 + extension * 40), -72, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-dir * 4, -78);
    ctx.lineTo(-dir * 16, -60);
    ctx.stroke();
  } else if (f.state === FIGHTER_STATE.win) {
    ctx.beginPath();
    ctx.moveTo(dir * 8, -80);
    ctx.lineTo(dir * 26, -112);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-dir * 6, -78);
    ctx.lineTo(-dir * 20, -58);
    ctx.stroke();
  } else {
    const guardSwing = Math.sin(time * 3) * 3;
    ctx.beginPath();
    ctx.moveTo(dir * 8, -80);
    ctx.lineTo(dir * 20, -62 + guardSwing);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-dir * 4, -78);
    ctx.lineTo(-dir * 14, -62 - guardSwing);
    ctx.stroke();
  }

  // Head: fox ears or heron beak and crest.
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.arc(0, -104, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'fox') {
    ctx.beginPath();
    ctx.moveTo(-13, -114);
    ctx.lineTo(-18, -134);
    ctx.lineTo(-4, -120);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -114);
    ctx.lineTo(18, -134);
    ctx.lineTo(4, -120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = f.light;
    ctx.beginPath();
    ctx.moveTo(-12, -116);
    ctx.lineTo(-15, -128);
    ctx.lineTo(-6, -119);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -116);
    ctx.lineTo(15, -128);
    ctx.lineTo(6, -119);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = f.light;
    ctx.beginPath();
    ctx.moveTo(dir * 10, -108);
    ctx.lineTo(dir * 34, -100);
    ctx.lineTo(dir * 10, -98);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = f.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -118);
    ctx.quadraticCurveTo(-16, -134, -26, -130);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -120);
    ctx.quadraticCurveTo(-8, -138, -18, -136);
    ctx.stroke();
  }
  // Eye.
  ctx.fillStyle = '#1c1420';
  ctx.beginPath();
  ctx.arc(dir * 7, -106, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    ctx.save();
    ctx.fillStyle = p.light;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(16,10,24,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = 'rgba(255,150,50,0.9)';
  ctx.shadowBlur = 24;
  ctx.fillText('LANTERN CLASH', 480, 168);
  ctx.shadowBlur = 0;
  ctx.font = '20px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('A two-player fighting game under the festival lanterns — best of 3 rounds', 480, 202);
  // The two fighters posed on the title screen.
  drawFighter(ctx, { ...world.p1, state: FIGHTER_STATE.idle, x: 300, y: FIELD.groundY - FIGHTER.height, facing: 1 }, time);
  drawFighter(ctx, { ...world.p2, state: FIGHTER_STATE.idle, x: 606, y: FIELD.groundY - FIGHTER.height, facing: -1 }, time);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('KIKO  ·  Ember Fox', 327, 476);
  ctx.fillText('MIRA  ·  Tide Heron', 633, 476);
  // Start button.
  ctx.fillStyle = '#ff7a2f';
  roundRect(ctx, TITLE_BUTTON.x, TITLE_BUTTON.y, TITLE_BUTTON.width, TITLE_BUTTON.height, 10);
  ctx.fill();
  ctx.fillStyle = '#fff6e6';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('START FIGHT', 480, TITLE_BUTTON.y + 36);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', 480, 502);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special   ·   P pause', 480, 524);
}

function drawMatchEnd(ctx, world) {
  ctx.fillStyle = 'rgba(16,10,24,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 56px sans-serif';
  ctx.shadowColor = 'rgba(255,150,50,0.9)';
  ctx.shadowBlur = 22;
  ctx.fillText(world.banner, 480, 220);
  ctx.shadowBlur = 0;
  ctx.font = '20px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(world.bannerSub, 480, 256);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`${world.p1.name} ${world.p1.wins}  —  ${world.p2.wins} ${world.p2.name}`, 480, 300);
  ctx.fillStyle = '#ff7a2f';
  roundRect(ctx, REMATCH_BUTTON.x, REMATCH_BUTTON.y, REMATCH_BUTTON.width, REMATCH_BUTTON.height, 10);
  ctx.fill();
  ctx.fillStyle = '#fff6e6';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('REMATCH', 480, REMATCH_BUTTON.y + 36);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('or press R', 480, 480);
}

function drawPaused(ctx, world) {
  if (!world.paused) return;
  ctx.fillStyle = 'rgba(16,10,24,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 52px sans-serif';
  ctx.shadowColor = 'rgba(255,150,50,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText('PAUSED', 480, 272);
  ctx.shadowBlur = 0;
  ctx.font = '18px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('Press P to resume the fight', 480, 306);
}

export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world.time);
  if (world.phase === PHASE.title) {
    drawTitle(ctx, world, world.time);
    ctx.restore();
    return;
  }
  drawProjectiles(ctx, world);
  drawFighter(ctx, world.p1, world.time);
  drawFighter(ctx, world.p2, world.time);
  drawParticles(ctx, world);
  drawHud(ctx, world);
  drawBanner(ctx, world);
  drawPaused(ctx, world);
  if (world.phase === PHASE.matchEnd) drawMatchEnd(ctx, world);
  ctx.restore();
}
