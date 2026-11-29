// Lantern Clash — the combo system.
// Consecutive clean hits on the same opponent build a combo: the counter
// climbs while hits keep landing inside the window, each hit after the
// first deals a little less damage (so a long juggle never one-shots a
// full-health fighter), and the round's best combo is remembered for the
// "MAX COMBO" callout at the end of the round. A blocked hit never builds
// a combo, and letting the window lapse drops the count back to zero.
export const COMBO = {
  // Seconds after a hit during which the next hit still counts as combo.
  windowSeconds: 1.6,
  // Damage multiplier lost per extra hit in the combo (hit 1 is full).
  scaleStep: 0.12,
  // Damage never scales below half, however long the combo runs.
  minScale: 0.5,
  // How long the on-screen counter stays up after the last hit.
  displaySeconds: 2.0,
};

// Multiplier for the n-th hit of a combo (n is 1-based): 1.00, 0.88,
// 0.76, 0.64, 0.52, then clamped at 0.50 for every hit after that.
export function comboScaleFor(hitNumber) {
  if (hitNumber <= 1) return 1;
  const scale = 1 - (hitNumber - 1) * COMBO.scaleStep;
  return Math.max(COMBO.minScale, scale);
}

export class ComboTracker {
  constructor(ownerName) {
    this.ownerName = ownerName;
    this.count = 0;
    this.windowLeft = 0;
    this.displayLeft = 0;
    this.best = 0;
    this.lastHitDamage = 0;
  }

  reset() {
    this.count = 0;
    this.windowLeft = 0;
    this.displayLeft = 0;
    this.lastHitDamage = 0;
    // best is per-match, not per-round: a round reset keeps it so the
    // match-end screen can report the best combo of the whole match.
  }

  resetMatch() {
    this.reset();
    this.best = 0;
  }

  // Register one clean (unblocked) hit and return the damage multiplier
  // that hit should use. The first hit of a fresh combo is always full
  // damage; the counter only climbs while hits keep landing in-window.
  registerHit(baseDamage) {
    if (this.windowLeft > 0) {
      this.count += 1;
    } else {
      this.count = 1;
    }
    this.windowLeft = COMBO.windowSeconds;
    this.displayLeft = COMBO.displaySeconds;
    if (this.count > this.best) this.best = this.count;
    const scale = comboScaleFor(this.count);
    const dealt = Math.max(1, Math.round(baseDamage * scale));
    this.lastHitDamage = dealt;
    return { count: this.count, scale, dealt };
  }

  // A blocked hit breaks nothing by itself, but it does not extend the
  // window either: the combo still lapses if no clean hit follows.
  registerBlocked() {
    return this.count;
  }

  update(dt) {
    if (this.windowLeft > 0) {
      this.windowLeft -= dt;
      if (this.windowLeft <= 0) {
        this.windowLeft = 0;
        this.count = 0;
      }
    }
    if (this.displayLeft > 0) {
      this.displayLeft -= dt;
      if (this.displayLeft <= 0) this.displayLeft = 0;
    }
  }

  // The counter is shown only while it is worth bragging about: two or
  // more hits, and only while the display timer is still running.
  get visible() {
    return this.count >= 2 && this.displayLeft > 0;
  }

  get label() {
    return `${this.count} HIT COMBO`;
  }

  get bestLabel() {
    return `MAX COMBO x${this.best}`;
  }
}
