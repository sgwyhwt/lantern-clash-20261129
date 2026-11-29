// Lantern Clash — one fighter: its body, its health and meter, and the
// state machine that turns held keys into walking, jumping, blocking and
// attacking. A fighter is idle, walking, jumping, attacking, blocking,
// reeling from a hit, or knocked out; only idle, walking and jumping take
// new orders, so every move commits the fighter for its full duration.
import { FIELD, FIGHTER, MOVES } from './config.js';
import { attackBox, boxesOverlap, moveDef } from './moves.js';

export const FIGHTER_STATE = {
  idle: 'idle',
  walk: 'walk',
  jump: 'jump',
  attack: 'attack',
  block: 'block',
  hit: 'hit',
  ko: 'ko',
  win: 'win',
};

export class Fighter {
  constructor(def) {
    this.name = def.name;
    this.title = def.title;
    this.color = def.color;
    this.dark = def.dark;
    this.light = def.light;
    this.kind = def.kind;
    this.x = def.x;
    this.y = FIELD.groundY - FIGHTER.height;
    this.width = FIGHTER.width;
    this.height = FIGHTER.height;
    this.vx = 0;
    this.vy = 0;
    this.facing = def.facing;
    this.onGround = true;
    this.health = FIGHTER.maxHealth;
    this.meter = 0;
    this.wins = 0;
    this.state = FIGHTER_STATE.idle;
    this.stateTime = 0;
    this.attackKind = null;
    this.attackHasHit = false;
    this.walkPhase = 0;
    this.blocking = false;
  }

  reset(x, facing) {
    this.x = x;
    this.y = FIELD.groundY - FIGHTER.height;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.onGround = true;
    this.health = FIGHTER.maxHealth;
    this.meter = 0;
    this.state = FIGHTER_STATE.idle;
    this.stateTime = 0;
    this.attackKind = null;
    this.attackHasHit = false;
    this.blocking = false;
  }

  bodyBox() {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }

  isBusy() {
    return (
      this.state === FIGHTER_STATE.attack ||
      this.state === FIGHTER_STATE.hit ||
      this.state === FIGHTER_STATE.ko ||
      this.state === FIGHTER_STATE.win
    );
  }

  startAttack(kind) {
    this.attackKind = kind;
    this.attackHasHit = false;
    this.specialSpawned = false;
    this.state = FIGHTER_STATE.attack;
    this.stateTime = 0;
    this.vx = 0;
  }

  takeHit(move, fromX, blocked) {
    if (this.state === FIGHTER_STATE.ko) return;
    const direction = this.x + this.width / 2 >= fromX ? 1 : -1;
    if (blocked) {
      this.health = Math.max(0, this.health - FIGHTER.blockDamageChip);
      this.state = FIGHTER_STATE.hit;
      this.stateTime = 0;
      this.hitstun = move.blockstun;
      this.vx = direction * move.knockback * 0.35;
      this.meter = Math.min(FIGHTER.maxMeter, this.meter + FIGHTER.meterPerHitTaken);
      return;
    }
    this.health = Math.max(0, this.health - move.damage);
    this.state = FIGHTER_STATE.hit;
    this.stateTime = 0;
    this.hitstun = move.hitstun;
    this.vx = direction * move.knockback;
    this.meter = Math.min(FIGHTER.maxMeter, this.meter + FIGHTER.meterPerHitTaken);
    if (this.health <= 0) {
      this.state = FIGHTER_STATE.ko;
      this.stateTime = 0;
      this.vy = -260;
      this.onGround = false;
    }
  }

  update(dt, input, opponent, world) {
    this.stateTime += dt;
    if (this.state === FIGHTER_STATE.ko) {
      this.vy += FIGHTER.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= FIELD.groundY - FIGHTER.height) {
        this.y = FIELD.groundY - FIGHTER.height;
        this.vy = 0;
        this.onGround = true;
      }
      this.x += this.vx * dt;
      this.vx *= 0.86;
      return;
    }
    if (this.state === FIGHTER_STATE.win) return;

    // Face the opponent whenever free to act.
    if (!this.isBusy()) {
      this.facing = opponent.x + opponent.width / 2 >= this.x + this.width / 2 ? 1 : -1;
    }

    if (this.state === FIGHTER_STATE.hit) {
      if (this.stateTime >= (this.hitstun ?? 0.3)) {
        this.state = FIGHTER_STATE.idle;
        this.stateTime = 0;
        this.vx = 0;
      }
    } else if (this.state === FIGHTER_STATE.attack) {
      const move = moveDef(this.attackKind);
      const elapsed = this.stateTime;
      if (this.attackKind === 'special' && !this.specialSpawned && elapsed >= move.startup) {
        this.specialSpawned = true;
        world.spawnProjectile(this);
      }
      if (!this.attackHasHit && elapsed >= move.startup && elapsed <= move.startup + move.active) {
        const box = attackBox(this, this.attackKind);
        if (boxesOverlap(box, opponent.bodyBox())) {
          this.attackHasHit = true;
          const blocked = opponent.blocking && opponent.onGround && opponent.facing !== this.facing;
          // A clean hit joins the attacker's combo and deals the combo's
          // scaled damage; a blocked hit takes chip damage and builds
          // nothing. The world owns the combo, the fighter only lands it.
          opponent.takeHit(world.scaledMoveFor(this, move, blocked), this.x + this.width / 2, blocked);
          this.meter = Math.min(FIGHTER.maxMeter, this.meter + move.meter);
          world.onHit(this, opponent, blocked, box);
        }
      }
      if (elapsed >= move.startup + move.active + move.recovery) {
        this.state = FIGHTER_STATE.idle;
        this.stateTime = 0;
        this.attackKind = null;
      }
    } else {
      // Free to act: walk, jump, block, or start an attack.
      const toward = input.left ? -1 : input.right ? 1 : 0;
      this.blocking = input.block && this.onGround;
      if (this.blocking) {
        this.state = FIGHTER_STATE.block;
        this.vx = 0;
      } else if (input.jab) {
        this.startAttack('jab');
        world.onSwing(this);
      } else if (input.kick) {
        this.startAttack('kick');
        world.onSwing(this);
      } else if (input.special && this.meter >= FIGHTER.specialCost) {
        this.meter -= FIGHTER.specialCost;
        this.startAttack('special');
        world.onSwing(this);
      } else {
        this.state = toward !== 0 ? FIGHTER_STATE.walk : FIGHTER_STATE.idle;
        this.vx = toward * FIGHTER.walkSpeed;
        if (toward !== 0) this.walkPhase += dt * 11;
        if (input.jump && this.onGround) {
          this.vy = -FIGHTER.jumpSpeed;
          this.onGround = false;
          this.state = FIGHTER_STATE.jump;
        }
      }
    }

    // Gravity and floor.
    if (!this.onGround || this.vy !== 0) {
      this.vy += FIGHTER.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= FIELD.groundY - FIGHTER.height) {
        this.y = FIELD.groundY - FIGHTER.height;
        this.vy = 0;
        this.onGround = true;
        if (this.state === FIGHTER_STATE.jump) {
          this.state = FIGHTER_STATE.idle;
          this.stateTime = 0;
        }
      }
    }
    if (this.state !== FIGHTER_STATE.hit && this.state !== FIGHTER_STATE.attack) {
      this.x += this.vx * dt;
    } else if (this.state === FIGHTER_STATE.hit) {
      this.x += this.vx * dt;
      this.vx *= 0.88;
    }
    this.x = Math.max(FIELD.leftWall, Math.min(FIELD.rightWall - this.width, this.x));

    // Never overlap the opponent: push apart by the true shared width.
    // The overlap is the intersection of the two bodies, whichever side
    // this fighter is on — measuring from this fighter's front edge only
    // is wrong for the right-hand fighter and shoves both fighters ~50px
    // in one step (e.g. walking into a KO'd opponent).
    const a = this.bodyBox();
    const b = opponent.bodyBox();
    if (boxesOverlap(a, b) && this.onGround && opponent.onGround) {
      const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const push = overlap / 2;
      if (this.x < opponent.x) {
        this.x = Math.max(FIELD.leftWall, this.x - push);
        opponent.x = Math.min(FIELD.rightWall - opponent.width, opponent.x + push);
      } else {
        this.x = Math.min(FIELD.rightWall - this.width, this.x + push);
        opponent.x = Math.max(FIELD.leftWall, opponent.x - push);
      }
    }
  }
}

export const FIGHTER_DEFS = [
  {
    name: 'KIKO',
    title: 'Ember Fox of the Rooftops',
    kind: 'fox',
    color: '#ff7a2f',
    dark: '#c94f16',
    light: '#ffc46b',
  },
  {
    name: 'MIRA',
    title: 'Tide Heron of the Lanterns',
    kind: 'heron',
    color: '#2fd4c4',
    dark: '#0f8f84',
    light: '#9ff5e4',
  },
];
