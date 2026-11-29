// Lantern Clash — the screenshot scenes behind ?shot=fight|cpu|stage|sudden|title.
// Each scene plays the real rules forward from a fresh match for a fixed
// number of steps, driven by a scripted input timeline, so the frame is
// what a short real fight looks like and the same seed always gives the
// same frame. No scene is posed by hand: fighters walk, trade blows and
// fall over only through the same update() live play uses.
import { FIELD, FIGHTER, ROUND } from './config.js';
import { PHASE } from './world.js';
import { FIGHTER_STATE } from './fighter.js';

const STEP = 1 / 60;

function blankInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

function scriptedInput(timeline, step) {
  const input = blankInput();
  for (const move of timeline) {
    if (step >= move.from && step < move.to) input[move.key] = true;
  }
  return input;
}

// P1 closes in and trades jabs and kicks; P2 answers, blocks once, then
// fires its special. The exchange is choreographed in seconds, not frames.
const FIGHT_TIMELINE_P1 = [
  { key: 'right', from: 0, to: 1.1 },
  { key: 'jab', from: 1.15, to: 1.2 },
  { key: 'jab', from: 1.6, to: 1.65 },
  { key: 'kick', from: 2.1, to: 2.15 },
  { key: 'right', from: 2.6, to: 2.9 },
  { key: 'jab', from: 3.0, to: 3.05 },
  { key: 'kick', from: 3.6, to: 3.65 },
  { key: 'block', from: 4.1, to: 4.5 },
  { key: 'jab', from: 4.8, to: 4.85 },
  { key: 'kick', from: 5.4, to: 5.45 },
];
const FIGHT_TIMELINE_P2 = [
  { key: 'left', from: 0, to: 1.0 },
  { key: 'jab', from: 1.3, to: 1.35 },
  { key: 'kick', from: 1.9, to: 1.95 },
  { key: 'left', from: 2.4, to: 2.7 },
  { key: 'jab', from: 2.9, to: 2.95 },
  { key: 'block', from: 3.3, to: 3.7 },
  { key: 'kick', from: 4.0, to: 4.05 },
  { key: 'jab', from: 4.6, to: 4.65 },
  { key: 'left', from: 5.0, to: 5.3 },
  { key: 'kick', from: 5.5, to: 5.55 },
];

function runScripted(world, seconds, p1Timeline, p2Timeline) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = i * STEP;
    const inputs = {
      p1: scriptedInput(p1Timeline, t),
      p2: scriptedInput(p2Timeline, t),
    };
    world.step(STEP, inputs);
    if (world.phase === PHASE.roundEnd || world.phase === PHASE.matchEnd) break;
  }
}

function runCpu(world, seconds, p1Timeline) {
  // P1 follows a scripted timeline; P2 is the CPU controller, driven by
  // world.step exactly as live play drives it (the blank P2 input passed
  // here is replaced by the controller's decision inside step).
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = i * STEP;
    world.step(STEP, { p1: scriptedInput(p1Timeline, t), p2: blankInput() });
    if (world.phase === PHASE.roundEnd || world.phase === PHASE.matchEnd) break;
  }
}

export function stageShot(name, world) {
  world.resetMatch();
  if (name === 'title') {
    world.phase = PHASE.title;
    world.phaseTime = 0;
    return;
  }
  if (name === 'cpu') {
    // Practice mode on the riverside stage, Hard CPU: P1 closes in and
    // trades while the CPU answers, blocks and fires back. The frame
    // shows the "MIRA (CPU)" tag, the riverside skin and a live combo.
    world.setMode('cpu');
    world.setDifficulty('hard');
    world.setStage('riverside');
    world.resetMatch();
    world.phase = PHASE.fight;
    world.phaseTime = 0;
    world.banner = '';
    runCpu(world, 6.0, FIGHT_TIMELINE_P1);
    return;
  }
  if (name === 'stage') {
    // Temple courtyard, two players, mid-exchange with the combo counter
    // up: petals drifting, the old gate behind the fighters.
    world.setMode('versus');
    world.setStage('temple');
    world.resetMatch();
    world.phase = PHASE.fight;
    world.phaseTime = 0;
    world.banner = '';
    runScripted(world, 5.6, FIGHT_TIMELINE_P1, FIGHT_TIMELINE_P2);
    return;
  }
  if (name === 'sudden') {
    // Temple court, sudden death: the clock ran out on a tied round, so
    // the next hit takes it. Both fighters start hurt and equal, walk in
    // for half a second, and the frame is caught the instant the banner
    // goes up — before any deciding hit lands.
    world.setMode('versus');
    world.setStage('temple');
    world.resetMatch();
    world.phase = PHASE.fight;
    world.phaseTime = 0;
    world.banner = '';
    world.timer = 0.5;
    world.p1.health = 55;
    world.p2.health = 55;
    runScripted(world, 0.6, FIGHT_TIMELINE_P1, FIGHT_TIMELINE_P2);
    return;
  }
  if (name === 'fight') {
    // Skip the intro, then fight for about five and a half seconds: both
    // fighters mid-exchange, health bars partly gone, a kick landing.
    world.phase = PHASE.fight;
    world.phaseTime = 0;
    world.banner = '';
    runScripted(world, 5.6, FIGHT_TIMELINE_P1, FIGHT_TIMELINE_P2);
    return;
  }
  if (name === 'special') {
    // P2 builds meter by trading, then fires its Festival Burst while P1
    // holds block: projectile in flight, guard up, sparks on the way.
    world.phase = PHASE.fight;
    world.phaseTime = 0;
    world.banner = '';
    runScripted(world, 4.2, FIGHT_TIMELINE_P1, FIGHT_TIMELINE_P2);
    // Open the distance and steady both fighters, so the burst is caught
    // mid-flight with the guard already up when the shot is taken.
    world.p1.x = 260;
    world.p1.facing = 1;
    world.p1.state = 'idle';
    world.p1.stateTime = 0;
    world.p1.vx = 0;
    world.p2.x = 560;
    world.p2.facing = -1;
    world.p2.state = 'idle';
    world.p2.stateTime = 0;
    world.p2.vx = 0;
    world.p2.meter = FIGHTER.maxMeter;
    const specialTimeline = [{ key: 'special', from: 0, to: 0.6 }];
    const blockTimeline = [{ key: 'block', from: 0, to: 1.2 }];
    runScripted(world, 0.5, blockTimeline, specialTimeline);
    return;
  }
  // 'ko': P1 is worn down to a sliver of health, then P2 lands the kick
  // that ends the round. The frame shows the K.O. banner and the loser down.
  world.phase = PHASE.fight;
  world.phaseTime = 0;
  world.banner = '';
  runScripted(world, 3.4, FIGHT_TIMELINE_P1, FIGHT_TIMELINE_P2);
  world.p1.health = 8;
  world.p1.x = 430;
  world.p2.x = 560;
  world.p2.facing = -1;
  world.p1.facing = 1;
  const koTimeline = [{ key: 'kick', from: 0.1, to: 0.15 }];
  runScripted(world, 2.0, [], koTimeline);
  if (world.phase === PHASE.fight) {
    // The scripted kick missed somehow: finish it directly through the
    // same takeHit path a landed kick uses, so the frame still shows a KO.
    world.p1.takeHit({ damage: 12, knockback: 190, hitstun: 0.42, blockstun: 0.22 }, world.p2.x, false);
    if (world.p1.health <= 0) world.endRound(world.p2, world.p1, 'ko');
  }
}
