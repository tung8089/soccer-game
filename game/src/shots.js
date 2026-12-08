// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (chase
// the ball, charge a shot near the goal, pass out of defence), so the frame is
// what a short game really looks like and the same seed always gives the same
// frame.

import { PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 18;
const LIMIT_SECONDS = 900;

function autopilot(state) {
  const me = state.players[state.controlled];
  const ball = state.ball;
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ctrl = {
    mx: dx / dist, my: dy / dist,
    shootHeld: false, shootReleased: false, passPressed: false,
    sprint: dist > 220,
    aimX: null, aimY: null, clickAim: null,
  };
  if (dist < 200) ctrl.sprint = false;
  if (dist < 34 && me.kickCooldown <= 0) {
    const attacking = ball.x > PITCH.x + PITCH.width * 0.5;
    if (attacking) {
      if (state.charging && state.charge > 0.65) {
        ctrl.shootHeld = false;
        ctrl.shootReleased = true;
      } else {
        ctrl.shootHeld = true;
      }
      // Aim at the far corner from the keeper.
      const gy = PITCH.y + PITCH.height / 2;
      ctrl.aimX = PITCH.x + PITCH.width;
      ctrl.aimY = gy + (ball.y < gy ? -38 : 38);
    } else if (state.charge <= 0) {
      ctrl.passPressed = true;
    }
  }
  return ctrl;
}

function simulate(world, seconds, stopOn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state));
    if (stopOn !== undefined && (events & stopOn)) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best record to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    simulate(world, START_SECONDS);
    return { screen: SCREEN_TITLE, best: { goals: 3, wins: 1 } };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: { goals: 0, wins: 0 } };
  }
  if (name === 'goal') {
    simulate(world, LIMIT_SECONDS, EVENT_GOAL);
    return { screen: SCREEN_PLAY, best: { goals: 0, wins: 0 } };
  }
  simulate(world, LIMIT_SECONDS, EVENT_OVER);
  return { screen: SCREEN_OVER, best: { goals: 3, wins: 1 } };
}
