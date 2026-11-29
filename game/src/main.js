// Lantern Clash — boot and the game loop.
// Live play runs on requestAnimationFrame with a fixed 1/60 s step and an
// accumulator, so the fight advances at the same speed on any display.
// A ?shot=<name> URL instead stages one deterministic screenshot scene
// and draws a single frame, so a screenshot is a real render of the game.
import { FIELD } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World, PHASE } from './world.js';
import { render, TITLE_BUTTON, REMATCH_BUTTON } from './render.js';
import { stageShot } from './shots.js';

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
  if (world.phase === PHASE.title) status.textContent = 'Lantern Clash title screen. Press Enter or click Start Fight.';
  else if (world.phase === PHASE.matchEnd) status.textContent = `${world.winner ? world.winner.name : ''} wins the match. Press R for a rematch.`;
  else status.textContent = `${world.p1.name} health ${world.p1.health}, ${world.p2.name} health ${world.p2.health}, round ${world.round}.`;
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
      if (world.phase === PHASE.title && pointInButton(click.x, click.y, TITLE_BUTTON)) {
        world.resetMatch();
      } else if (world.phase === PHASE.matchEnd && pointInButton(click.x, click.y, REMATCH_BUTTON)) {
        world.resetMatch();
      }
    }
    if (input.pressed.has('Enter') && world.phase === PHASE.title) {
      sounds.unlock();
      world.resetMatch();
    }
    if (input.pressed.has('KeyR') && world.phase === PHASE.matchEnd) {
      world.resetMatch();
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
