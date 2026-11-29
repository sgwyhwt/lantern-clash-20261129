// Lantern Clash — the CPU opponent for single-player practice mode.
// The CPU is a plan-based controller, not a frame-perfect bot: it only
// re-decides every reaction interval (slower on Easy, faster on Hard),
// and every plan has a mistake chance, so it feels like a sparring
// partner rather than a script. It approaches when out of range, retreats
// when hurt, blocks when the opponent winds up or a projectile is coming,
// punishes whiffed attacks, and fires its special once the meter is full.
//
// The controller only ever returns the same input shape a human keyboard
// produces ({ left, right, jump, block, jab, kick, special }), so the CPU
// plays by exactly the same rules, speeds and recovery windows as P1.
import { FIELD, FIGHTER, MOVES } from './config.js';

// One tuning row per difficulty. Reaction is how often the CPU is allowed
// to change its mind; aggression is the chance it presses an attack when
// in range instead of holding position; block and punish are the chances
// it answers a threat the right way; mistake is the chance a plan comes
// out wrong (wrong direction, or a frozen beat).
export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'EASY',
    blurb: 'Slow to react, gentle punishes',
    reactionSeconds: 0.5,
    aggression: 0.45,
    blockChance: 0.25,
    punishChance: 0.3,
    mistakeChance: 0.28,
    jumpChance: 0.05,
    specialMinDistance: 260,
    retreatHealth: 20,
  },
  normal: {
    id: 'normal',
    label: 'NORMAL',
    blurb: 'A fair sparring partner',
    reactionSeconds: 0.3,
    aggression: 0.65,
    blockChance: 0.45,
    punishChance: 0.55,
    mistakeChance: 0.14,
    jumpChance: 0.1,
    specialMinDistance: 200,
    retreatHealth: 28,
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    blurb: 'Fast reactions, sharp punishes',
    reactionSeconds: 0.17,
    aggression: 0.85,
    blockChance: 0.65,
    punishChance: 0.8,
    mistakeChance: 0.05,
    jumpChance: 0.18,
    specialMinDistance: 140,
    retreatHealth: 35,
  },
};

export const DIFFICULTY_IDS = ['easy', 'normal', 'hard'];
export const DEFAULT_DIFFICULTY = 'normal';

export function difficultyById(id) {
  return DIFFICULTIES[id] ?? DIFFICULTIES[DEFAULT_DIFFICULTY];
}

function blankInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

// Is the opponent's attack past its active window and still recovering?
// That is the whiff to punish: they cannot block or move until it ends.
function opponentIsWhiffing(opponent) {
  if (opponent.state !== 'attack' || !opponent.attackKind) return false;
  const move = MOVES[opponent.attackKind];
  return opponent.stateTime > move.startup + move.active;
}

function projectileIsComing(self, world) {
  for (const p of world.projectiles) {
    if (p.owner === self) continue;
    const closing = p.vx > 0 ? p.x < self.x : p.x > self.x;
    const near = Math.abs(p.x + p.width / 2 - (self.x + self.width / 2)) < 260;
    if (closing && near) return true;
  }
  return false;
}

export class CpuController {
  constructor(difficultyId) {
    this.setDifficulty(difficultyId);
    this.reset();
  }

  setDifficulty(difficultyId) {
    this.difficultyId = DIFFICULTIES[difficultyId] ? difficultyId : DEFAULT_DIFFICULTY;
    this.tuning = DIFFICULTIES[this.difficultyId];
  }

  reset() {
    this.thinkTimer = 0;
    this.plan = 'approach';
    this.planTime = 0;
    this.attackPulse = null;
    this.jumpPulse = false;
    this.blockHeld = false;
    this.rngState = 0x9e3779b9;
  }

  // A small deterministic generator (mulberry32) so a practice match
  // plays the same way from the same start when the harness asks for it.
  // Live play seeds it from the clock instead.
  seed(value) {
    this.rngState = (value >>> 0) || 0x9e3779b9;
  }

  random() {
    let t = (this.rngState = (this.rngState + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Decide this step's input for `self` against `opponent`.
  // Called once per fixed step, exactly where a keyboard read would be.
  decide(self, opponent, world, dt) {
    const input = blankInput();
    const tuning = this.tuning;
    this.thinkTimer -= dt;
    this.planTime += dt;

    // Re-plan only when the reaction interval has elapsed. Between plans
    // the CPU holds its previous decision, which is what makes Easy feel
    // slow and Hard feel sharp instead of frame-perfect.
    if (this.thinkTimer <= 0) {
      this.thinkTimer = tuning.reactionSeconds * (0.8 + this.random() * 0.4);
      this.plan = this.choosePlan(self, opponent, world, tuning);
      this.planTime = 0;
      this.attackPulse = null;
      this.jumpPulse = false;
      // Mistakes: sometimes the plan comes out wrong on purpose.
      if (this.random() < tuning.mistakeChance) {
        this.plan = this.random() < 0.5 ? 'idle' : 'retreat';
      }
    }

    const gap = opponent.x + opponent.width / 2 - (self.x + self.width / 2);
    const distance = Math.abs(gap);
    const toward = gap > 0 ? 1 : -1;
    const inJabRange = distance < MOVES.jab.range + FIGHTER.width;
    const inKickRange = distance < MOVES.kick.range + FIGHTER.width;

    if (this.plan === 'block') {
      input.block = true;
      this.blockHeld = true;
    } else if (this.plan === 'retreat') {
      if (toward > 0) input.left = true;
      else input.right = true;
      this.blockHeld = false;
    } else if (this.plan === 'approach') {
      if (!inKickRange) {
        if (toward > 0) input.right = true;
        else input.left = true;
      }
      if (this.planTime < 0.1 && this.random() < tuning.jumpChance && distance > 320 && self.onGround) {
        input.jump = true;
      }
      this.blockHeld = false;
    }

    // Attacks fire as single-step pulses: the plan picks one attack and
    // the pulse is spent the first step it is offered, so the CPU cannot
    // mash a button down and attack through its own recovery.
    if (!this.attackPulse && (inJabRange || inKickRange) && (this.plan === 'approach' || this.plan === 'punish')) {
      if (this.random() < tuning.aggression) {
        this.attackPulse = inJabRange && this.random() < 0.55 ? 'jab' : 'kick';
      }
    }
    if (this.attackPulse === 'jab') {
      input.jab = true;
      this.attackPulse = null;
    } else if (this.attackPulse === 'kick') {
      input.kick = true;
      this.attackPulse = null;
    }

    // Special: only with a full-cost meter, at mid range, and only when
    // the plan is not already a block — never point-blank, where a jab
    // would do, and never while backing away.
    if (
      self.meter >= FIGHTER.specialCost &&
      distance > tuning.specialMinDistance &&
      distance < 620 &&
      this.plan !== 'block' &&
      this.plan !== 'retreat' &&
      this.random() < tuning.aggression
    ) {
      input.special = true;
    }

    return input;
  }

  choosePlan(self, opponent, world, tuning) {
    const gap = opponent.x + opponent.width / 2 - (self.x + self.width / 2);
    const distance = Math.abs(gap);
    const inKickRange = distance < MOVES.kick.range + FIGHTER.width;

    // A projectile on its way in, or the opponent winding up an attack
    // in range: guard, unless the roll says to gamble.
    const opponentWindingUp =
      opponent.state === 'attack' && opponent.stateTime < MOVES[opponent.attackKind].startup + MOVES[opponent.attackKind].active;
    if ((opponentWindingUp && inKickRange) || projectileIsComing(self, world)) {
      if (this.random() < tuning.blockChance) return 'block';
    }

    // A whiffed attack is the best opening in the game: step in and hit.
    if (opponentIsWhiffing(opponent) && distance < MOVES.kick.range + FIGHTER.width + 60) {
      if (this.random() < tuning.punishChance) return 'punish';
    }

    // Hurt and cornered: give ground and let the meter breathe.
    if (self.health <= tuning.retreatHealth && distance < 200) return 'retreat';
    if (self.state === 'hit' && distance < 160) return 'retreat';

    // Otherwise close the distance and fight.
    return 'approach';
  }
}
