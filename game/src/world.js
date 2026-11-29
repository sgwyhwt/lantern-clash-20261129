// Lantern Clash — the world: two fighters, their projectiles, hit sparks,
// and the round machine (intro -> fight -> round end -> next round or
// match end). The world owns the clock, the timer and the freeze frames
// that make a landed hit feel heavy.
import { FIELD, FIGHTER, MOVES, PROJECTILE, ROUND } from './config.js';
import { Fighter, FIGHTER_DEFS, FIGHTER_STATE } from './fighter.js';
import { boxesOverlap } from './moves.js';
import { CpuController, DEFAULT_DIFFICULTY } from './ai.js';
import { ComboTracker } from './combo.js';
import { ambientIntervalSeconds, ambientParticle, DEFAULT_STAGE, stageById } from './stages.js';

export const MODES = {
  versus: 'versus',
  cpu: 'cpu',
};
export const MODE_LABELS = {
  versus: '2P VERSUS',
  cpu: 'VS CPU',
};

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
    // Sudden death: when the clock runs out on a tied round, the round
    // does not end on time — the next damaging hit takes it. The health
    // snapshot below is what "next hit" is measured against.
    this.suddenDeath = false;
    this.suddenDeathHealth = null;
    // Match history: the last three match results, kept across rematches
    // in this session so the title screen can show them. A rematch never
    // clears it — only a page reload does.
    this.matchHistory = [];
    // Single-player practice and stage select. Versus is the default and
    // is unchanged; CPU mode hands P2 to the controller, and the stage
    // only re-skins the arena (same floor, same walls, same rules).
    this.mode = MODES.versus;
    this.difficultyId = DEFAULT_DIFFICULTY;
    this.cpu = new CpuController(DEFAULT_DIFFICULTY);
    this.stageId = DEFAULT_STAGE;
    this.stage = stageById(DEFAULT_STAGE);
    this.comboP1 = new ComboTracker('KIKO');
    this.comboP2 = new ComboTracker('MIRA');
    this.matchMaxCombo = 0;
    this.matchMaxComboBy = null;
    this.ambientTimer = 0;
    this.ambientCounter = 0;
  }

  // Title-screen choices. Each is a plain setter so the renderer's
  // buttons and the keyboard shortcuts share one path, and changing one
  // never touches the fight in progress: it applies at the next reset.
  setMode(mode) {
    if (mode === MODES.cpu || mode === MODES.versus) this.mode = mode;
  }

  setDifficulty(difficultyId) {
    this.difficultyId = difficultyId;
    this.cpu.setDifficulty(difficultyId);
  }

  setStage(stageId) {
    this.stageId = stageId;
    this.stage = stageById(stageId);
  }

  get modeLabel() {
    if (this.mode === MODES.cpu) return `VS CPU · ${this.cpu.tuning.label}`;
    return MODE_LABELS.versus;
  }

  // Pause freezes the fight mid-round (timer, fighters, projectiles all
  // hold); it only applies while a round is live, never on the title or
  // match-end screens, and a fresh round always starts unpaused.
  togglePause() {
    if (this.phase === PHASE.intro || this.phase === PHASE.fight || this.phase === PHASE.roundEnd) {
      this.paused = !this.paused;
    }
  }

  // Sudden death starts the moment the clock runs out on a tied round:
  // the timer stays at zero, a banner goes up, and the round is decided
  // by the next damaging hit. The health snapshot is the baseline — any
  // fighter whose health drops below it has been hit, blocked or not,
  // since even a blocked hit deals chip damage.
  enterSuddenDeath() {
    this.suddenDeath = true;
    this.suddenDeathHealth = { p1: this.p1.health, p2: this.p2.health };
    this.phaseTime = 0;
    this.banner = 'SUDDEN DEATH';
    this.bannerSub = 'next hit wins the round';
    this.sounds.sudden();
  }

  // The match just ended: remember who won it, the score, and the setup
  // it was played under, for the title screen's history line. Only the
  // last three are kept, newest first.
  recordMatchResult() {
    this.matchHistory.unshift({
      winner: this.winner ? this.winner.name : '',
      score: `${this.p1.wins}–${this.p2.wins}`,
      mode: this.modeLabel,
      stage: this.stage.name,
    });
    if (this.matchHistory.length > 3) this.matchHistory.length = 3;
  }

  resetMatch() {
    this.p1.wins = 0;
    this.p2.wins = 0;
    this.round = 1;
    this.winner = null;
    // Match history survives a rematch on purpose: the title screen
    // shows the last three results of the session, rematches included.
    this.comboP1.resetMatch();
    this.comboP2.resetMatch();
    this.matchMaxCombo = 0;
    this.matchMaxComboBy = null;
    this.cpu.reset();
    this.ambientCounter = 0;
    this.ambientTimer = 0;
    this.startRound();
  }

  startRound() {
    this.p1.reset(220, 1);
    this.p2.reset(686, -1);
    this.projectiles = [];
    this.particles = [];
    this.comboP1.reset();
    this.comboP2.reset();
    this.phase = PHASE.intro;
    this.phaseTime = 0;
    this.timer = ROUND.timeSeconds;
    this.paused = false;
    this.suddenDeath = false;
    this.suddenDeathHealth = null;
    this.banner = `ROUND ${this.round}`;
    this.bannerSub = `${this.p1.name} vs ${this.p2.name}`;
    this.sounds.roundStart();
  }

  onSwing(fighter) {
    // A whiffed swing still puffs a little air at the fist.
    const front = fighter.facing === 1 ? fighter.x + fighter.width : fighter.x;
    this.spawnParticles(front, fighter.y + 52, 3, fighter.color, 60);
  }

  // Damage scaling for a clean hit: register the hit on the attacker's
  // combo tracker and return a copy of the move with the combo's damage.
  // Blocked hits never reach here — they take chip damage instead and
  // build no combo — and a KO blow is never scaled below 1 damage.
  scaledMoveFor(attacker, move, blocked) {
    if (blocked) return move;
    const tracker = attacker === this.p1 ? this.comboP1 : this.comboP2;
    const { dealt } = tracker.registerHit(move.damage);
    return { ...move, damage: dealt };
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
    // The round's best combo is the match's best if it beats it; the
    // match-end screen calls it out, and the HUD shows it live.
    const roundBest = Math.max(this.comboP1.best, this.comboP2.best);
    if (roundBest > this.matchMaxCombo) {
      this.matchMaxCombo = roundBest;
      this.matchMaxComboBy = this.comboP1.best >= this.comboP2.best ? this.p1 : this.p2;
    }
    this.phase = PHASE.roundEnd;
    this.phaseTime = 0;
    this.suddenDeath = false;
    this.suddenDeathHealth = null;
    this.banner =
      reason === 'time' ? 'TIME UP!' : reason === 'sudden' ? 'SUDDEN DEATH!' : 'K.O.!';
    this.bannerSub =
      reason === 'time'
        ? `${winner.name} takes the round on health`
        : reason === 'sudden'
          ? `${winner.name} lands the deciding blow`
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

    // Particles always drift, even between rounds. Ambient stage
    // particles (embers, fireflies, petals) float on their own drift
    // instead of falling: they wrap around the sides and never obey the
    // hit-spark gravity below.
    for (const particle of this.particles) {
      particle.age += dt;
      if (particle.ambient) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt + Math.sin(this.time * 2 + particle.seed) * 12 * dt;
        if (particle.x < -10) particle.x = FIELD.width + 10;
        if (particle.x > FIELD.width + 10) particle.x = -10;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);

    // Ambient stage life: one new ember, firefly or petal every interval,
    // placed deterministically from the spawn counter.
    if (this.phase === PHASE.intro || this.phase === PHASE.fight) {
      this.ambientTimer += dt;
      const interval = ambientIntervalSeconds(this.stage);
      while (this.ambientTimer >= interval) {
        this.ambientTimer -= interval;
        this.particles.push(ambientParticle(this.stage, this.ambientCounter));
        this.ambientCounter += 1;
      }
    }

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
          this.recordMatchResult();
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    // PHASE.fight
    // The clock does not run during sudden death: the timer is already
    // at zero and only a hit can end the round now.
    if (!this.suddenDeath) this.timer -= dt;
    this.comboP1.update(dt);
    this.comboP2.update(dt);
    // In CPU mode P2 is not a keyboard: the controller decides P2's
    // input from the same world state, one fixed step at a time.
    const p2Input = this.mode === MODES.cpu ? this.cpu.decide(this.p2, this.p1, this, dt) : inputs.p2;
    this.p1.update(dt, inputs.p1, this.p2, this);
    this.p2.update(dt, p2Input, this.p1, this);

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
        target.takeHit(this.scaledMoveFor(projectile.owner, MOVES.special, blocked), projectile.x + projectile.width / 2, blocked);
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
    } else if (this.suddenDeath) {
      // Sudden death is live: whoever took damage since it started has
      // been hit, so the other fighter takes the round. A K.O. blow
      // above already ended it through the 'ko' path instead.
      if (
        this.p1.health < this.suddenDeathHealth.p1 ||
        this.p2.health < this.suddenDeathHealth.p2
      ) {
        const winner = this.p1.health > this.p2.health ? this.p1 : this.p2;
        const loser = winner === this.p1 ? this.p2 : this.p1;
        this.endRound(winner, loser, 'sudden');
      }
    } else if (this.timer <= 0) {
      this.timer = 0;
      if (this.p1.health === this.p2.health) {
        // Tied on the clock: no coin flip, no health shave — the round
        // goes to sudden death and the next hit decides it.
        this.enterSuddenDeath();
      } else {
        const winner = this.p1.health > this.p2.health ? this.p1 : this.p2;
        const loser = winner === this.p1 ? this.p2 : this.p1;
        this.endRound(winner, loser, 'time');
      }
    }
  }
}
