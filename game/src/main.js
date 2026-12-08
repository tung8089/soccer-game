// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, FIELD, STEP, WINS_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  let goals = 0;
  let wins = 0;
  try {
    goals = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    wins = Number.parseInt(window.localStorage.getItem(WINS_KEY) ?? '0', 10) || 0;
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
  return { goals, wins };
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best.goals));
    window.localStorage.setItem(WINS_KEY, String(best.wins));
  } catch {
    // See readBest.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let announced = '';

  function setStatus(text) {
    if (text !== announced) {
      announced = text;
      status.textContent = text;
    }
  }

  function fieldPoint(client) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    return { x: (client.x - ox) / scale, y: (client.y - oy) / scale };
  }

  function kickOff() {
    world.reset();
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(false);
    audio.click();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    const actions = input.takeActions();
    if (input.takeMute()) {
      const muted = audio.toggleMute();
      setStatus(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART) {
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER) {
        world.reset();
        screen = SCREEN_PLAY;
        audio.whistle(false);
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) kickOff();
      else if (screen === SCREEN_OVER) kickOff();
    }

    const move = input.move();
    const click = input.takeClickAim();
    const ctrl = {
      mx: move.mx, my: move.my,
      shootHeld: input.shootHeldNow(),
      shootReleased: input.takeShootReleased(),
      passPressed: input.takePass(),
      sprint: input.sprintNow(),
      aimX: null, aimY: null,
      clickAim: null,
    };
    if (click && screen === SCREEN_PLAY) {
      const pt = fieldPoint(click);
      ctrl.clickAim = pt;
      // Keyboard shots aim at the goal; a click aims at the pointer instead.
      ctrl.aimX = pt.x;
      ctrl.aimY = pt.y;
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      let guard = 0;
      while (accumulator >= STEP && guard < 20) {
        const events = world.step(STEP, ctrl);
        if (events & EVENT_KICK) audio.kick(0.4 + world.state.charge * 0.6);
        if (events & EVENT_SAVE) audio.save();
        if (events & EVENT_GOAL) audio.goalCheer();
        if (events & EVENT_WHISTLE) audio.whistle(Boolean(events & EVENT_OVER));
        accumulator -= STEP;
        guard += 1;
        // A click is a one-shot: only the first step of this frame may use it.
        ctrl.clickAim = null;
        ctrl.shootReleased = false;
        ctrl.passPressed = false;
      }
      if (world.state.phase === 'fulltime' && screen !== SCREEN_OVER) {
        screen = SCREEN_OVER;
        const s = world.state.score;
        if (s.home > best.goals) best.goals = s.home;
        if (s.home > s.away) best.wins += 1;
        saveBest(best);
      }
      const s = world.state.score;
      setStatus(`Striker's Cup. Azure ${s.home}, Crimson ${s.away}. ${Math.ceil(world.state.clock)} seconds left.`);
    } else if (screen === SCREEN_TITLE) {
      setStatus("Striker's Cup. Press Enter or click to kick off.");
    } else if (screen === SCREEN_OVER) {
      const s = world.state.score;
      setStatus(`Full time. Azure ${s.home}, Crimson ${s.away}. Press R to play again.`);
    }

    renderer.draw(world.state, screen, best);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
