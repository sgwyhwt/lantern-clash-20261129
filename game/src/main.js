// Lantern Clash — boot and the game loop.
// Live play runs on requestAnimationFrame with a fixed 1/60 s step and an
// accumulator, so the fight advances at the same speed on any display.
// A ?shot=<name> URL instead stages one deterministic screenshot scene
// and draws a single frame, so a screenshot is a real render of the game.
import { FIELD } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World, PHASE } from './world.js';
import {
  render, TITLE_BUTTON, REMATCH_BUTTON, TITLE_RETURN_BUTTON, SOUND_BUTTON,
  MODE_VERSUS_BUTTON, MODE_CPU_BUTTON, DIFF_BUTTONS, STAGE_BUTTONS,
} from './render.js';
import { stageShot } from './shots.js';
import { DIFFICULTY_IDS } from './ai.js';
import { nextStageId } from './stages.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sounds = new SoundBank();
const world = new World(sounds);
const input = new Input();
input.attach(window);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const width = Math.floor(FIELD.width * scale);
  const height = Math.floor(FIELD.height * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function pointInButton(clientX, clientY, button) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * FIELD.width;
  const y = ((clientY - rect.top) / rect.height) * FIELD.height;
  return x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height;
}

function announce() {
  if (!status) return;
  if (world.phase === PHASE.title) {
    status.textContent = `Lantern Clash title screen. ${world.modeLabel} on ${world.stage.name}. Press Enter or click Start Fight. Keys: 1 versus, 2 versus CPU, C difficulty, V stage, M sound ${sounds.enabled ? 'on' : 'off'}.`;
  } else if (world.phase === PHASE.matchEnd) {
    status.textContent = `${world.winner ? world.winner.name : ''} wins the match. Press R for a rematch with the same setup, or T to change setup on the title screen.`;
  } else status.textContent = `${world.p1.name} health ${world.p1.health}, ${world.p2.name} health ${world.p2.health}, round ${world.round}.`;
}

// Title-screen picks: clicking a selector changes the mode, difficulty
// or stage for the next match; the Start button still starts the fight.
// The sound toggle is a pick too — it flips the session's sound on or
// off and stays that way until the page reloads.
function handleTitleClick(click) {
  if (pointInButton(click.x, click.y, SOUND_BUTTON)) {
    sounds.toggleEnabled();
    return true;
  }
  if (pointInButton(click.x, click.y, MODE_VERSUS_BUTTON)) {
    world.setMode('versus');
    return true;
  }
  if (pointInButton(click.x, click.y, MODE_CPU_BUTTON)) {
    world.setMode('cpu');
    return true;
  }
  for (const button of DIFF_BUTTONS) {
    if (pointInButton(click.x, click.y, button)) {
      world.setDifficulty(button.id);
      return true;
    }
  }
  for (const button of STAGE_BUTTONS) {
    if (pointInButton(click.x, click.y, button)) {
      world.setStage(button.id);
      return true;
    }
  }
  return false;
}

function cycleDifficulty() {
  const index = DIFFICULTY_IDS.indexOf(world.difficultyId);
  world.setDifficulty(DIFFICULTY_IDS[(index + 1) % DIFFICULTY_IDS.length]);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Screenshot mode: stage the scene, draw once, and stop. The title
  // shot keeps the title screen; every other shot is a live fight frame.
  stageShot(shot, world);
  render(ctx, world);
  document.title = `Lantern Clash — ${shot}`;
} else {
  let last = performance.now();
  let accumulator = 0;
  let announcedPhase = null;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;

    const click = input.takeClick();
    if (click) {
      sounds.unlock();
      if (world.phase === PHASE.title && handleTitleClick(click)) {
        // A selector click only changes the pick; the fight starts from
        // the Start button or Enter, never by accident from a pick.
      } else if (world.phase === PHASE.title && pointInButton(click.x, click.y, TITLE_BUTTON)) {
        world.resetMatch();
      } else if (world.phase === PHASE.matchEnd && pointInButton(click.x, click.y, REMATCH_BUTTON)) {
        world.resetMatch();
      } else if (world.phase === PHASE.matchEnd && pointInButton(click.x, click.y, TITLE_RETURN_BUTTON)) {
        // Back to the title screen with the same session: the match
        // history stays, the setup can change, nothing is reset yet.
        world.phase = PHASE.title;
        world.phaseTime = 0;
        world.banner = '';
        world.bannerSub = '';
      }
    }
    if (world.phase === PHASE.title) {
      // Title shortcuts: 1 for two players, 2 for practice vs the CPU,
      // C cycles the CPU difficulty, V cycles the stage, M toggles sound.
      if (input.pressed.has('Digit1')) world.setMode('versus');
      if (input.pressed.has('Digit2')) world.setMode('cpu');
      if (input.pressed.has('KeyC')) cycleDifficulty();
      if (input.pressed.has('KeyV')) world.setStage(nextStageId(world.stageId));
      if (input.pressed.has('KeyM')) sounds.toggleEnabled();
    }
    if (input.pressed.has('Enter') && world.phase === PHASE.title) {
      sounds.unlock();
      world.resetMatch();
    }
    if (input.pressed.has('KeyR') && world.phase === PHASE.matchEnd) {
      world.resetMatch();
    }
    if (input.pressed.has('KeyT') && world.phase === PHASE.matchEnd) {
      world.phase = PHASE.title;
      world.phaseTime = 0;
      world.banner = '';
      world.bannerSub = '';
    }
    // M toggles sound anywhere, not just on the title screen: a player
    // mid-fight can silence the game without pausing it.
    if (input.pressed.has('KeyM') && world.phase !== PHASE.title) {
      sounds.toggleEnabled();
    }
    if (input.pressed.has('KeyP')) {
      world.togglePause();
    }
    if (input.pressed.size > 0) sounds.unlock();

    while (accumulator >= STEP) {
      world.step(STEP, input.read());
      accumulator -= STEP;
    }
    input.endFrame();
    render(ctx, world);
    if (world.phase !== announcedPhase) {
      announcedPhase = world.phase;
      announce();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
