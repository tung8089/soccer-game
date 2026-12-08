// The match: ten players, one ball, two goals, a two-minute clock. Top-down,
// fixed-step physics, no build step. The home team (Azure) attacks the right
// goal; the player controls the Azure outfield player nearest the ball, and the
// game switches control automatically when the ball moves on.

import { BALL, FORMATION, GOAL, MATCH_SECONDS, GOAL_BANNER_SECONDS, KICKOFF_SECONDS, PITCH, PLAYER } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_WHISTLE = 16;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const HOME = 'home';
const AWAY = 'away';

function formationSpot(team, index) {
  const f = FORMATION[index];
  const x = PITCH.x + f.x * PITCH.width;
  const y = PITCH.y + f.y * PITCH.height;
  return team === HOME ? { x, y } : { x: PITCH.x + PITCH.width - (x - PITCH.x), y };
}

function makePlayer(team, index) {
  const spot = formationSpot(team, index);
  return {
    team, index, role: FORMATION[index].role, num: index + 1,
    x: spot.x, y: spot.y, vx: 0, vy: 0,
    homeX: spot.x, homeY: spot.y,
    facing: team === HOME ? 0 : Math.PI,
    kickCooldown: 0, shootCooldown: 0, stealCooldown: 0,
    diveT: 0, diveX: 0, diveY: 0,
    hasBall: false,
  };
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, lastTouch: HOME },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseT: KICKOFF_SECONDS,
    goalTeam: null,
    controlled: 4,
    switchT: 0,
    charge: 0,
    charging: false,
    stats: { shotsHome: 0, shotsAway: 0, savesHome: 0, savesAway: 0, possHome: 0, possAway: 0 },
    particles: [],
    shake: 0,
    kickoffTeam: HOME,
    message: '',
    messageT: 0,
    /** Team-wide gap between AI shots, so one team cannot machine-gun the goal. */
    shotClock: { home: 0, away: 0 },
  };

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (let i = 0; i < 5; i += 1) state.players.push(makePlayer(HOME, i));
    for (let i = 0; i < 5; i += 1) state.players.push(makePlayer(AWAY, i));
    state.ball.x = PITCH.x + PITCH.width / 2;
    state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastTouch = kickoffTeam;
    // The kick-off taker stands over the ball; the other forward waits beside it.
    const taker = state.players[kickoffTeam === HOME ? 4 : 9];
    taker.x = state.ball.x - (kickoffTeam === HOME ? 22 : -22);
    taker.y = state.ball.y;
    const mate = state.players[kickoffTeam === HOME ? 3 : 8];
    mate.x = state.ball.x - (kickoffTeam === HOME ? 40 : -40);
    mate.y = state.ball.y + 46;
    state.controlled = kickoffTeam === HOME ? 4 : 4;
    state.charge = 0;
    state.charging = false;
  }

  function reset() {
    state.score.home = 0;
    state.score.away = 0;
    state.clock = MATCH_SECONDS;
    state.phase = PHASE_KICKOFF;
    state.phaseT = KICKOFF_SECONDS;
    state.goalTeam = null;
    state.kickoffTeam = HOME;
    state.stats = { shotsHome: 0, shotsAway: 0, savesHome: 0, savesAway: 0, possHome: 0, possAway: 0 };
    state.particles = [];
    state.shake = 0;
    state.message = '';
    state.messageT = 0;
    state.shotClock.home = 0;
    state.shotClock.away = 0;
    resetPositions(HOME);
  }

  function spawnConfetti(x, y, colour) {
    for (let i = 0; i < 130; i += 1) {
      state.particles.push({
        x, y,
        vx: random.range(-260, 260), vy: random.range(-420, -40),
        life: random.range(0.9, 1.9), maxLife: 1.9,
        size: random.range(3, 7),
        colour: random.pick(['#f2c94c', '#ffffff', '#2f7de1', '#e14b4b', '#3ddc84']),
        spin: random.range(-6, 6), angle: random.range(0, Math.PI * 2),
      });
    }
    void colour;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.phase = PHASE_GOAL;
    state.phaseT = GOAL_BANNER_SECONDS;
    state.shake = 12;
    const gx = team === HOME ? PITCH.x + PITCH.width : PITCH.x;
    spawnConfetti(gx, PITCH.y + PITCH.height / 2, team);
    state.kickoffTeam = team === HOME ? AWAY : HOME;
  }

  function ballSpeed() {
    return Math.hypot(state.ball.vx, state.ball.vy);
  }

  function kickBall(player, tx, ty, power, isShot) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = power;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.lastTouch = player.team;
    player.kickCooldown = 0.35;
    player.hasBall = false;
    if (isShot) {
      if (player.team === HOME) state.stats.shotsHome += 1;
      else state.stats.shotsAway += 1;
    }
    return EVENT_KICK;
  }

  function nearestHomeToBall() {
    let best = 4;
    let bestD = Infinity;
    for (let i = 1; i < 5; i += 1) {
      const p = state.players[i];
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 4) {
      p.vx *= 0.8; p.vy *= 0.8;
      return;
    }
    const want = Math.min(speed, (len / dt) * 0.6 + 40);
    const ax = (dx / len) * PLAYER.accel;
    const ay = (dy / len) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > want) { p.vx = (p.vx / sp) * want; p.vy = (p.vy / sp) * want; }
    if (sp > 20) p.facing = Math.atan2(p.vy, p.vx);
  }

  function gkTarget(gk) {
    const ownGoalX = gk.team === HOME ? PITCH.x : PITCH.x + PITCH.width;
    const dir = gk.team === HOME ? 1 : -1;
    const ballY = state.ball.y;
    const cy = PITCH.y + PITCH.height / 2;
    const t = Math.max(-1, Math.min(1, (ballY - cy) / GOAL.halfHeight));
    return { x: ownGoalX + dir * 26, y: cy + t * GOAL.halfHeight * 0.62 };
  }

  function aiThink(p, dt) {
    const ball = state.ball;
    const attackingRight = p.team === HOME;
    const goalX = attackingRight ? PITCH.x + PITCH.width : PITCH.x;
    const goalY = PITCH.y + PITCH.height / 2;
    const distBall = Math.hypot(p.x - ball.x, p.y - ball.y);

    if (p.role === 'GK') {
      const t = gkTarget(p);
      // Dive at a fast ball heading for the goal.
      const ballComing = (p.team === HOME ? ball.vx < -160 : ball.vx > 160)
        && Math.abs(ball.y - goalY) < GOAL.halfHeight + 40
        && Math.abs(ball.x - (p.team === HOME ? PITCH.x : PITCH.x + PITCH.width)) < 220;
      if (ballComing && p.diveT <= 0) {
        p.diveT = 0.45;
        p.diveX = ball.x - p.x;
        p.diveY = ball.y - p.y;
      }
      if (p.diveT > 0) {
        p.diveT -= dt;
        const len = Math.hypot(p.diveX, p.diveY) || 1;
        p.vx = (p.diveX / len) * 430;
        p.vy = (p.diveY / len) * 430;
      } else {
        movePlayer(p, t.x, t.y, PLAYER.speed * 0.85, dt);
      }
      return;
    }

    // Nearest outfield player of each team chases the ball; the rest hold a
    // formation spot that slides toward the ball.
    let nearest = true;
    for (const other of state.players) {
      if (other.team !== p.team || other.role === 'GK' || other === p) continue;
      if (Math.hypot(other.x - ball.x, other.y - ball.y) < distBall) { nearest = false; break; }
    }
    if (nearest) {
      // Intercept point: where the ball will be shortly.
      const lead = 0.25;
      movePlayer(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, PLAYER.speed * (p.team === AWAY ? 0.93 : 0.9), dt);
    } else {
      const shift = (ball.x - (PITCH.x + PITCH.width / 2)) / (PITCH.width / 2);
      const baseX = p.homeX + shift * PITCH.width * 0.22;
      const baseY = p.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18;
      movePlayer(p, baseX, baseY, PLAYER.speed * 0.72, dt);
    }

    // Shoot when close to the ball, in range of the goal, and the team's
    // nearest chaser — so shots stay deliberate, not a barrage.
    if (nearest && distBall < 34 && p.shootCooldown <= 0 && state.shotClock[p.team] <= 0) {
      const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
      const inRange = p.team === HOME
        ? ball.x > PITCH.x + PITCH.width * 0.58
        : ball.x < PITCH.x + PITCH.width * 0.42;
      if (inRange && distGoal < 520) {
        const aimErr = random.range(-26, 26);
        const power = BALL.kickMin + random.range(0.55, 0.95) * (BALL.kickMax - BALL.kickMin);
        p.shootCooldown = random.range(2.8, 4.2);
        state.shotClock[p.team] = 5;
        kickBall(p, goalX, goalY + aimErr, power, true);
      }
    }
  }

  function stepPlay(dt, ctrl) {
    const ball = state.ball;
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = PHASE_FULLTIME;
      state.phaseT = 0;
      return EVENT_OVER | EVENT_WHISTLE;
    }

    // Possession clock follows the last touch.
    if (ball.lastTouch === HOME) state.stats.possHome += dt;
    else state.stats.possAway += dt;
    state.shotClock.home -= dt;
    state.shotClock.away -= dt;

    // Auto-switch control to the Azure player nearest the ball.
    state.switchT -= dt;
    if (state.switchT <= 0) {
      const best = nearestHomeToBall();
      if (best !== state.controlled) {
        const dBest = Math.hypot(state.players[best].x - ball.x, state.players[best].y - ball.y);
        const dCur = Math.hypot(state.players[state.controlled].x - ball.x, state.players[state.controlled].y - ball.y);
        if (dBest + 26 < dCur) {
          state.controlled = best;
          state.switchT = 0.4;
          state.charge = 0;
          state.charging = false;
        }
      }
    }

    const me = state.players[state.controlled];
    let events = 0;

    // ---- controlled player ----
    const mag = Math.hypot(ctrl.mx, ctrl.my);
    if (mag > 0.01) {
      const nx = ctrl.mx / Math.max(1, mag);
      const ny = ctrl.my / Math.max(1, mag);
      const speed = ctrl.sprint ? PLAYER.sprintSpeed : PLAYER.speed;
      me.vx += nx * PLAYER.accel * dt;
      me.vy += ny * PLAYER.accel * dt;
      const sp = Math.hypot(me.vx, me.vy);
      if (sp > speed) { me.vx = (me.vx / sp) * speed; me.vy = (me.vy / sp) * speed; }
      me.facing = Math.atan2(me.vy, me.vx);
    } else {
      me.vx *= Math.pow(0.0015, dt);
      me.vy *= Math.pow(0.0015, dt);
    }

    const distMe = Math.hypot(me.x - ball.x, me.y - ball.y);
    const nearBall = distMe < 40 && me.kickCooldown <= 0;

    // Charging a shot, then releasing it.
    if (ctrl.shootHeld && nearBall) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt / 0.9);
    } else if (state.charging && ctrl.shootReleased && nearBall) {
      state.charging = false;
      const power = BALL.kickMin + state.charge * (BALL.kickMax - BALL.kickMin);
      const aim = ctrl.aimX !== null && ctrl.aimX !== undefined
        ? { x: ctrl.aimX, y: ctrl.aimY }
        : { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 + (me.y - (PITCH.y + PITCH.height / 2)) * 0.12 };
      events |= kickBall(me, aim.x, aim.y, power, true);
      state.charge = 0;
    } else if (!ctrl.shootHeld || !nearBall) {
      state.charging = false;
      state.charge = 0;
    }
    // Click (or tap) shoots toward the pointer at medium power.
    if (ctrl.clickAim && nearBall) {
      events |= kickBall(me, ctrl.clickAim.x, ctrl.clickAim.y, BALL.kickMin + 0.55 * (BALL.kickMax - BALL.kickMin), true);
      state.charge = 0;
      state.charging = false;
    }
    // Pass to the best team-mate ahead.
    if (ctrl.passPressed && nearBall) {
      let bestMate = null;
      let bestScore = -Infinity;
      for (let i = 1; i < 5; i += 1) {
        if (i === state.controlled) continue;
        const mate = state.players[i];
        const dx = mate.x - me.x;
        const dy = mate.y - me.y;
        const d = Math.hypot(dx, dy);
        if (d < 30 || d > 520) continue;
        const forward = (dx * Math.cos(me.facing) + dy * Math.sin(me.facing)) / d;
        const score = forward * 2 - d / 520;
        if (score > bestScore) { bestScore = score; bestMate = mate; }
      }
      if (bestMate) {
        events |= kickBall(me, bestMate.x + bestMate.vx * 0.2, bestMate.y + bestMate.vy * 0.2, BALL.passSpeed, false);
      }
    }

    // ---- AI ----
    for (const p of state.players) {
      if (p.team === HOME && p.index === state.controlled) continue;
      if (p.diveT > 0 && p.role === 'GK') {
        // A diving keeper keeps its lunge until the dive ends, then stops.
        p.diveT -= dt;
        if (p.diveT <= 0) { p.vx = 0; p.vy = 0; }
      } else aiThink(p, dt);
      p.shootCooldown -= dt;
      p.kickCooldown -= dt;
      p.stealCooldown -= dt;
    }
    me.kickCooldown -= dt;
    me.shootCooldown -= dt;

    // ---- integrate players ----
    for (const p of state.players) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = Math.max(PITCH.x - 6, Math.min(PITCH.x + PITCH.width + 6, p.x));
      p.y = Math.max(PITCH.y - 6, Math.min(PITCH.y + PITCH.height + 6, p.y));
    }
    // Soft separation between players.
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }

    // ---- ball ----
    const prevVx = ball.vx;
    const prevVy = ball.vy;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-BALL.drag * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ballSpeed() > BALL.maxSpeed) {
      ball.vx = (ball.vx / ballSpeed()) * BALL.maxSpeed;
      ball.vy = (ball.vy / ballSpeed()) * BALL.maxSpeed;
    }

    // Player contact: push the ball, and let a gentle touch dribble it.
    for (const p of state.players) {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius + BALL.radius;
      if (d < min && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = p.x + nx * min;
        ball.y = p.y + ny * min;
        const relVx = ball.vx - p.vx;
        const relVy = ball.vy - p.vy;
        const into = relVx * nx + relVy * ny;
        if (into < 0) {
          ball.vx -= into * nx * 1.6;
          ball.vy -= into * ny * 1.6;
          ball.vx += p.vx * 0.25;
          ball.vy += p.vy * 0.25;
        }
        // A keeper smothering a fast shot counts as a save.
        const incoming = Math.hypot(prevVx, prevVy);
        if (p.role === 'GK' && incoming > 420) {
          if (p.team === HOME) state.stats.savesHome += 1;
          else state.stats.savesAway += 1;
          events |= EVENT_SAVE;
          ball.vx *= 0.25;
          ball.vy *= 0.25;
        }
        if (p.team === HOME && p.index === state.controlled) p.hasBall = true;
        ball.lastTouch = p.team;
      } else if (p.hasBall) {
        p.hasBall = false;
      }
    }

    // Walls, except the goal mouths.
    const cy = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(ball.y - cy) < GOAL.halfHeight;
    if (ball.y - BALL.radius < PITCH.y) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.82; }
    if (ball.y + BALL.radius > PITCH.y + PITCH.height) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.82; }
    // Goal!
    if (ball.x - BALL.radius < PITCH.x && inMouth) {
      goalScored(AWAY);
      return events | EVENT_GOAL | EVENT_WHISTLE;
    }
    if (ball.x + BALL.radius > PITCH.x + PITCH.width && inMouth) {
      goalScored(HOME);
      return events | EVENT_GOAL | EVENT_WHISTLE;
    }
    if (ball.x - BALL.radius < PITCH.x) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.82; }
    if (ball.x + BALL.radius > PITCH.x + PITCH.width) { ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.82; }

    return events;
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.vy += 520 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.angle += pt.spin * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.messageT > 0) state.messageT -= dt;
  }

  function step(dt, ctrl) {
    stepParticles(dt);
    if (state.phase === PHASE_KICKOFF) {
      state.phaseT -= dt;
      if (state.phaseT <= 0) {
        state.phase = PHASE_PLAY;
        state.message = state.kickoffTeam === HOME ? 'Azure kick off!' : 'Crimson kick off!';
        state.messageT = 1.4;
      }
      return 0;
    }
    if (state.phase === PHASE_GOAL) {
      // Players jog back; the ball rests in the net.
      state.phaseT -= dt;
      for (const p of state.players) {
        movePlayer(p, p.homeX, p.homeY, PLAYER.speed * 0.6, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (state.phaseT <= 0) {
        resetPositions(state.kickoffTeam);
        state.phase = PHASE_KICKOFF;
        state.phaseT = KICKOFF_SECONDS;
      }
      return 0;
    }
    if (state.phase === PHASE_FULLTIME) return 0;
    return stepPlay(dt, ctrl);
  }

  reset();
  return { state, reset, step };
}
