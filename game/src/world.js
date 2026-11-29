// Lantern Clash — the world: two fighters, their projectiles, hit sparks,
// and the round machine (intro -> fight -> round end -> next round or
// match end). The world owns the clock, the timer and the freeze frames
// that make a landed hit feel heavy.
import { FIELD, FIGHTER, MOVES, PROJECTILE, ROUND } from './config.js';
import { Fighter, FIGHTER_DEFS, FIGHTER_STATE } from './fighter.js';
import { boxesOverlap } from './moves.js';

export const PHASE = {
  title: 'title',
  intro: 'intro',
  fight: 'fight',
  roundEnd: 'roundEnd',
  matchEnd: 'matchEnd',
};

export class World {
  constructor(sounds) {
    this.sounds = sounds;
    this.p1 = new Fighter({ ...FIGHTER_DEFS[0], x: 220, facing: 1 });
    this.p2 = new Fighter({ ...FIGHTER_DEFS[1], x: 686, facing: -1 });
    this.projectiles = [];
    this.particles = [];
    this.phase = PHASE.title;
    this.phaseTime = 0;
    this.round = 1;
    this.timer = ROUND.timeSeconds;
    this.hitstop = 0;
    this.shake = 0;
    this.banner = '';
    this.bannerSub = '';
    this.winner = null;
    this.time = 0;
    this.paused = false;
  }

  // Pause freezes the fight mid-round (timer, fighters, projectiles all
  // hold); it only applies while a round is live, never on the title or
  // match-end screens, and a fresh round always starts unpaused.
  togglePause() {
    if (this.phase === PHASE.intro || this.phase === PHASE.fight || this.phase === PHASE.roundEnd) {
      this.paused = !this.paused;
    }
  }

  resetMatch() {
    this.p1.wins = 0;
    this.p2.wins = 0;
    this.round = 1;
    this.winner = null;
    this.startRound();
  }

  startRound() {
    this.p1.reset(220, 1);
    this.p2.reset(686, -1);
    this.projectiles = [];
    this.particles = [];
    this.phase = PHASE.intro;
    this.phaseTime = 0;
    this.timer = ROUND.timeSeconds;
    this.paused = false;
    this.banner = `ROUND ${this.round}`;
    this.bannerSub = `${this.p1.name} vs ${this.p2.name}`;
    this.sounds.roundStart();
  }

  onSwing(fighter) {
    // A whiffed swing still puffs a little air at the fist.
    const front = fighter.facing === 1 ? fighter.x + fighter.width : fighter.x;
    this.spawnParticles(front, fighter.y + 52, 3, fighter.color, 60);
  }

  onHit(attacker, defender, blocked, box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    this.spawnParticles(cx, cy, blocked ? 6 : 14, blocked ? '#9fd8ff' : '#ffe066', 260);
    this.hitstop = blocked ? 0.045 : 0.075;
    this.shake = blocked ? 3 : 6;
    if (blocked) this.sounds.block();
    else this.sounds.hit();
  }

  spawnParticles(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const magnitude = speed * (0.4 + Math.random() * 0.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * magnitude,
        vy: Math.sin(angle) * magnitude - 60,
        life: 0.35 + Math.random() * 0.25,
        age: 0,
        size: 2 + Math.random() * 4,
        color,
      });
    }
  }

  spawnProjectile(fighter) {
    const move = MOVES.special;
    const front = fighter.facing === 1 ? fighter.x + fighter.width : fighter.x;
    this.projectiles.push({
      owner: fighter,
      x: front - PROJECTILE.width / 2,
      y: fighter.y + 34,
      width: PROJECTILE.width,
      height: PROJECTILE.height,
      vx: fighter.facing * move.projectileSpeed,
      life: move.projectileLife,
      damage: move.damage,
      color: fighter.color,
      light: fighter.light,
    });
    this.sounds.special();
  }

  endRound(winner, loser, reason) {
    winner.wins += 1;
    this.phase = PHASE.roundEnd;
    this.phaseTime = 0;
    this.banner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
    this.bannerSub =
      reason === 'time'
        ? `${winner.name} takes the round on health`
        : `${winner.name} wins Round ${this.round}`;
    if (loser.state !== FIGHTER_STATE.ko && reason !== 'time') {
      loser.state = FIGHTER_STATE.ko;
      loser.stateTime = 0;
    }
    winner.state = FIGHTER_STATE.win;
    winner.stateTime = 0;
    this.sounds.ko();
    this.shake = 9;
  }

  step(dt, inputs) {
    if (this.paused) return;
    this.time += dt;
    this.phaseTime += dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);

    // Particles always drift, even between rounds.
    for (const particle of this.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);

    if (this.phase === PHASE.title || this.phase === PHASE.matchEnd) return;

    if (this.phase === PHASE.intro) {
      if (this.phaseTime >= ROUND.introSeconds) {
        this.phase = PHASE.fight;
        this.phaseTime = 0;
        this.banner = 'FIGHT!';
        this.bannerSub = '';
      }
      return;
    }

    if (this.phase === PHASE.roundEnd) {
      if (this.phaseTime >= ROUND.roundEndSeconds) {
        if (this.p1.wins >= ROUND.winsToTakeMatch || this.p2.wins >= ROUND.winsToTakeMatch) {
          this.winner = this.p1.wins > this.p2.wins ? this.p1 : this.p2;
          this.phase = PHASE.matchEnd;
          this.phaseTime = 0;
          this.banner = `${this.winner.name} WINS!`;
          this.bannerSub = 'Lantern Clash champion — press R for a rematch';
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    // PHASE.fight
    this.timer -= dt;
    this.p1.update(dt, inputs.p1, this.p2, this);
    this.p2.update(dt, inputs.p2, this.p1, this);

    for (const projectile of this.projectiles) {
      projectile.x += projectile.vx * dt;
      projectile.life -= dt;
    }
    this.projectiles = this.projectiles.filter(
      (p) => p.life > 0 && p.x > -40 && p.x < FIELD.width + 40,
    );
    for (const projectile of [...this.projectiles]) {
      const target = projectile.owner === this.p1 ? this.p2 : this.p1;
      if (target.state === FIGHTER_STATE.ko) continue;
      if (boxesOverlap(projectile, target.bodyBox())) {
        const blocked = target.blocking && target.onGround && target.facing !== projectile.owner.facing;
        target.takeHit(MOVES.special, projectile.x + projectile.width / 2, blocked);
        this.onHit(projectile.owner, target, blocked, projectile);
        this.projectiles = this.projectiles.filter((p) => p !== projectile);
      }
    }

    if (this.p1.health <= 0 && this.p2.health <= 0) {
      // Double K.O.: the winner is the one with more health left (ties go
      // to P1), and the loser is the other fighter — never the winner.
      const winner = this.p1.health >= this.p2.health ? this.p1 : this.p2;
      const loser = winner === this.p1 ? this.p2 : this.p1;
      this.endRound(winner, loser, 'ko');
    } else if (this.p1.health <= 0) {
      this.endRound(this.p2, this.p1, 'ko');
    } else if (this.p2.health <= 0) {
      this.endRound(this.p1, this.p2, 'ko');
    } else if (this.timer <= 0) {
      this.timer = 0;
      if (this.p1.health === this.p2.health) {
        this.p1.health = Math.max(0, this.p1.health - 1);
      }
      const winner = this.p1.health > this.p2.health ? this.p1 : this.p2;
      const loser = winner === this.p1 ? this.p2 : this.p1;
      this.endRound(winner, loser, 'time');
    }
  }
}
