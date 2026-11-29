// Lantern Clash — shared tuning numbers for the whole game.
// One place holds every value the fight is balanced on, so a tweak here
// retunes the game everywhere: movement, reach, damage and round flow.
export const FIELD = {
  width: 960,
  height: 540,
  groundY: 452,
  leftWall: 36,
  rightWall: 924,
};

export const ROUND = {
  timeSeconds: 60,
  introSeconds: 1.6,
  roundEndSeconds: 2.2,
  koSlowSeconds: 1.4,
  winsToTakeMatch: 2,
};

export const FIGHTER = {
  width: 54,
  height: 108,
  walkSpeed: 265,
  jumpSpeed: 640,
  gravity: 1900,
  maxHealth: 100,
  maxMeter: 100,
  meterPerHitDealt: 9,
  meterPerHitTaken: 6,
  specialCost: 50,
  blockDamageChip: 1,
};

// Each move: how far it reaches from the fighter's front edge, how much
// hurt it deals, and how long its wind-up, active and recovery windows are.
// Jab is quick and short; kick is longer and heavier; the special throws a
// projectile and costs meter instead of reaching with a limb.
export const MOVES = {
  jab: {
    label: 'Ember Jab',
    range: 66,
    damage: 6,
    startup: 0.07,
    active: 0.08,
    recovery: 0.14,
    hitstun: 0.28,
    blockstun: 0.16,
    knockback: 90,
    meter: 9,
  },
  kick: {
    label: 'Lantern Kick',
    range: 104,
    damage: 11,
    startup: 0.13,
    active: 0.09,
    recovery: 0.24,
    hitstun: 0.42,
    blockstun: 0.22,
    knockback: 190,
    meter: 13,
  },
  special: {
    label: 'Festival Burst',
    range: 0,
    damage: 12,
    startup: 0.16,
    active: 0.06,
    recovery: 0.34,
    hitstun: 0.38,
    blockstun: 0.2,
    knockback: 150,
    meter: 0,
    projectileSpeed: 560,
    projectileLife: 1.6,
  },
};

export const PROJECTILE = {
  radius: 15,
  width: 30,
  height: 30,
};

export const COLORS = {
  skyTop: '#1b2340',
  skyBottom: '#4a2b4d',
  moon: '#ffe9b0',
  roof: '#2c1e33',
  roofEdge: '#6b4a5e',
  floor: '#3a2a3f',
  p1: '#ff7a2f',
  p1Dark: '#c94f16',
  p1Light: '#ffc46b',
  p2: '#2fd4c4',
  p2Dark: '#0f8f84',
  p2Light: '#9ff5e4',
  healthBack: '#241a2e',
  healthP1: '#ff8c42',
  healthP2: '#2fd4c4',
  meterP1: '#ffb347',
  meterP2: '#7fe7d8',
  spark: '#ffe066',
  text: '#fff6e6',
  textDim: '#d8c8b8',
};
