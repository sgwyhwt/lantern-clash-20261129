// Lantern Clash — the move list, one entry per attack.
// A move is a small state machine: startup (the fighter winds up and can
// still be hit), active (the hitbox is live), recovery (the fighter is
// open again). Reach, damage and stun are what make a jab different from
// a kick and a kick different from a projectile.
import { MOVES } from './config.js';

export function moveDef(kind) {
  return MOVES[kind];
}

export function moveDuration(kind) {
  const move = MOVES[kind];
  return move.startup + move.active + move.recovery;
}

// The attack's reach box in world space, from the fighter's front edge.
export function attackBox(fighter, kind) {
  const move = MOVES[kind];
  const front = fighter.facing === 1 ? fighter.x + fighter.width : fighter.x;
  const x = fighter.facing === 1 ? front : front - move.range;
  return {
    x,
    y: fighter.y + 18,
    width: move.range,
    height: 62,
  };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
