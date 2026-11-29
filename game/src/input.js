// Lantern Clash — keyboard and mouse input.
// Player 1 fights on the left hand (A/D move, W jump, S block, F jab,
// G kick, H special); Player 2 on the arrows plus comma, period and slash.
// Attacks fire on the press edge, not while the key is held, so a tap is
// one move. Mouse clicks land on the on-screen Start and Rematch buttons.
export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  jab: 'KeyF',
  kick: 'KeyG',
  special: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  jab: 'Comma',
  kick: 'Period',
  special: 'Slash',
};

function blankInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.click = null;
    this.onKeyDown = (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.held.add(event.code);
    };
    this.onKeyUp = (event) => {
      this.held.delete(event.code);
    };
    this.onBlur = () => {
      this.held.clear();
      this.pressed.clear();
    };
    this.onClick = (event) => {
      this.click = { x: event.clientX, y: event.clientY };
    };
  }

  attach(target) {
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
    target.addEventListener('click', this.onClick);
  }

  readPlayer(keys) {
    const input = blankInput();
    input.left = this.held.has(keys.left);
    input.right = this.held.has(keys.right);
    input.jump = this.pressed.has(keys.jump);
    input.block = this.held.has(keys.block);
    input.jab = this.pressed.has(keys.jab);
    input.kick = this.pressed.has(keys.kick);
    input.special = this.pressed.has(keys.special);
    return input;
  }

  read() {
    return { p1: this.readPlayer(P1_KEYS), p2: this.readPlayer(P2_KEYS) };
  }

  takeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  endFrame() {
    this.pressed.clear();
  }
}
