// Keyboard and pointer input. Held keys give a movement direction; one-shot
// presses (start, pause, pass, shoot release) are queued as flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let shootHeld = false;
  let sprint = false;
  let actions = 0;
  let shootReleased = false;
  let passPressed = false;
  let mutePressed = false;
  let clickAim = null;
  let pointer = { x: 0, y: 0 };

  function keydown(event) {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SHOOT.has(event.code)) {
      if (!event.repeat) shootHeld = true;
    } else if (SPRINT.has(event.code)) sprint = true;
    else if (PASS.has(event.code)) {
      if (!event.repeat) passPressed = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) mutePressed = true;
    } else return;
    event.preventDefault();
  }
  function keyup(event) {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SHOOT.has(event.code)) {
      shootHeld = false;
      shootReleased = true;
    } else if (SPRINT.has(event.code)) sprint = false;
  }
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', () => {
    up = down = left = right = false;
    shootHeld = false;
    sprint = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    clickAim = { ...pointer };
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** Normalised movement vector, -1..1 on each axis. */
    move() {
      const mx = (right ? 1 : 0) - (left ? 1 : 0);
      const my = (down ? 1 : 0) - (up ? 1 : 0);
      return { mx, my };
    },
    shootHeldNow() { return shootHeld; },
    sprintNow() { return sprint; },
    pointerNow() { return pointer; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeShootReleased() {
      const v = shootReleased;
      shootReleased = false;
      return v;
    },
    takePass() {
      const v = passPressed;
      passPressed = false;
      return v;
    },
    takeMute() {
      const v = mutePressed;
      mutePressed = false;
      return v;
    },
    takeClickAim() {
      const v = clickAim;
      clickAim = null;
      return v;
    },
  };
}
