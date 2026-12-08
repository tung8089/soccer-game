// Everything the eye sees: the stands and the striped pitch, the goals with
// nets, the players and the ball, the scoreboard and clock, and the title,
// pause, goal and full-time overlays. One canvas, one logical 1280x720 area,
// scaled to the window.

import { BALL, FIELD, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lcg(seed) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let scale = 1;
  let ox = 0;
  let oy = 0;

  // The crowd never moves: fixed dots in the stands, drawn from one seeded list.
  const crowd = [];
  const rnd = lcg(20261207);
  const CROWD_COLOURS = ['#e8e8e8', '#f2c94c', '#7fb3e8', '#e88a8a', '#9be8a8', '#d8b8e8'];
  for (let i = 0; i < 900; i += 1) {
    const side = rnd();
    let x;
    let y;
    if (side < 0.45) { x = 14 + rnd() * (FIELD.width - 28); y = 8 + rnd() * 58; }
    else if (side < 0.9) { x = 14 + rnd() * (FIELD.width - 28); y = FIELD.height - 66 + rnd() * 58; }
    else if (side < 0.95) { x = 8 + rnd() * 58; y = 70 + rnd() * (FIELD.height - 140); }
    else { x = FIELD.width - 66 + rnd() * 58; y = 70 + rnd() * (FIELD.height - 140); }
    crowd.push({ x, y, r: 2.2 + rnd() * 1.8, c: CROWD_COLOURS[Math.floor(rnd() * CROWD_COLOURS.length)] });
  }

  function resize(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    viewW = w;
    viewH = h;
    scale = Math.min(w / FIELD.width, h / FIELD.height);
    ox = (w - FIELD.width * scale) / 2;
    oy = (h - FIELD.height * scale) / 2;
  }

  function mmss(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawStands() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, 76);
    ctx.fillRect(0, FIELD.height - 76, FIELD.width, 76);
    ctx.fillRect(0, 76, 76, FIELD.height - 152);
    ctx.fillRect(FIELD.width - 76, 76, 76, FIELD.height - 152);
    for (const dot of crowd) {
      ctx.fillStyle = dot.c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Hoardings around the pitch (bottom only — the top holds the scoreboard).
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2f7de1';
    ctx.fillText('AZURE STRIKERS', 200, FIELD.height - 12);
    ctx.fillStyle = '#e14b4b';
    ctx.fillText('CRIMSON ROVERS', FIELD.width - 200, FIELD.height - 12);
  }

  function drawPitch() {
    const { x, y, width: w, height: h } = PITCH;
    // Mowing stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(x + (i * w) / 12, y, w / 12 + 1, h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes.
    for (const left of [true, false]) {
      const bx = left ? x : x + w - 150;
      ctx.strokeRect(bx, y + h / 2 - 130, 150, 260);
      const sx = left ? x : x + w - 62;
      ctx.strokeRect(sx, y + h / 2 - 72, 62, 144);
      // Penalty spot and arc.
      ctx.beginPath();
      ctx.arc(left ? x + 108 : x + w - 108, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      const arcX = left ? x + 108 : x + w - 108;
      const a0 = left ? -Math.PI / 3 : Math.PI - Math.PI / 3;
      const a1 = left ? Math.PI / 3 : Math.PI + Math.PI / 3;
      ctx.arc(arcX, y + h / 2, 62, a0, a1, left);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [x, y, 0, Math.PI / 2], [x + w, y, Math.PI / 2, Math.PI],
      [x + w, y + h, Math.PI, Math.PI * 1.5], [x, y + h, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoal(left) {
    const gx = left ? PITCH.x : PITCH.x + PITCH.width;
    const cy = PITCH.y + PITCH.height / 2;
    const dir = left ? -1 : 1;
    const top = cy - GOAL.halfHeight;
    const bottom = cy + GOAL.halfHeight;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), top, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i += 1) {
      const yy = top + (i * GOAL.halfHeight * 2) / 6;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + dir * GOAL.depth, yy); ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const xx = gx + dir * (i * GOAL.depth) / 3;
      ctx.beginPath(); ctx.moveTo(xx, top); ctx.lineTo(xx, bottom); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = PALETTE.post;
    ctx.fillRect(gx - 3, top - 3, 6, 8);
    ctx.fillRect(gx - 3, bottom - 5, 6, 8);
    ctx.fillRect(Math.min(gx - 3, gx + dir * 0), top - 3, 6, GOAL.halfHeight * 2 + 6);
  }

  function drawPlayer(p, controlled, now) {
    const team = TEAMS[p.team];
    const isGk = p.role === 'GK';
    const colour = isGk ? team.gkColour : team.colour;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + PLAYER.radius * 0.7, PLAYER.radius * 0.9, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring, gently pulsing.
    if (controlled) {
      const pulse = 1 + Math.sin(now / 240) * 0.06;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (PLAYER.radius + 6) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 26);
      ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER.radius - 2), p.y + Math.sin(p.facing) * (PLAYER.radius - 2));
    ctx.stroke();
    // Number.
    ctx.fillStyle = isGk ? '#20301f' : '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  function drawBall(ball) {
    ctx.fillStyle = PALETTE.ballShadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 6, BALL.radius, BALL.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 3.5, ball.y + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.colour;
      ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const cx = FIELD.width / 2;
    const w = 420;
    const h = 64;
    const x = cx - w / 2;
    const y = 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = TEAMS.home.colour;
    ctx.fillText('AZURE', cx - 128, y + 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${state.score.home}  –  ${state.score.away}`, cx, y + 22);
    ctx.fillStyle = TEAMS.away.colour;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('CRIMSON', cx + 128, y + 22);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(mmss(state.clock), cx, y + 48);
    ctx.textBaseline = 'alphabetic';
    // Charge meter along the bottom while winding up a shot.
    if (state.charging) {
      const bw = 180;
      const by = FIELD.height - 36;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('SHOT POWER', cx, by - 8);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(cx - bw / 2, by, bw, 10, 5);
      ctx.fill();
      ctx.fillStyle = state.charge > 0.75 ? '#ff5a4e' : PALETTE.gold;
      roundRect(cx - bw / 2, by, bw * state.charge, 10, 5);
      ctx.fill();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function overlayPanel(x, y, w, h) {
    ctx.fillStyle = 'rgba(6, 16, 10, 0.82)';
    roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    roundRect(x, y, w, h, 16);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6, 16, 10, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    overlayPanel(330, 118, 620, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('MAKE.FUN  •  BEST SOCCER GAME', 640, 158);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('STRIKER’S CUP', 640, 228);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Azure Strikers vs Crimson Rovers — two minutes, one cup.', 640, 262);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('You control the Azure player nearest the ball.', 640, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move        Shift — sprint', 640, 336);
    ctx.fillText('Hold Space — charge a shot, release to shoot', 640, 362);
    ctx.fillText('X — pass        Click — shoot toward the pointer', 640, 388);
    ctx.fillText('P — pause        M — mute        R — restart', 640, 414);
    if (best.goals > 0 || best.wins > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`Best match: ${best.goals} goal${best.goals === 1 ? '' : 's'}  •  Cup wins: ${best.wins}`, 640, 448);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const pulse = 0.65 + Math.sin(Date.now() / 350) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press Enter or click to kick off', 640, 508);
    ctx.globalAlpha = 1;
  }

  function drawGoalBanner(state) {
    const team = state.goalTeam;
    const colour = team ? TEAMS[team].colour : '#ffffff';
    const name = team ? TEAMS[team].full.toUpperCase() : '';
    ctx.fillStyle = PALETTE.banner;
    ctx.fillRect(0, 288, FIELD.width, 130);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 288, FIELD.width, 4);
    ctx.fillRect(0, 414, FIELD.width, 4);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('GOAL!', 640, 362);
    ctx.fillStyle = colour;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${name}  •  ${state.score.home} – ${state.score.away}`, 640, 398);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 16, 10, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    overlayPanel(470, 280, 340, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P to resume  •  R to restart', 640, 382);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6, 16, 10, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    overlayPanel(360, 130, 560, 420);
    const home = state.score.home;
    const away = state.score.away;
    const result = home > away ? 'AZURE WIN THE CUP!' : home < away ? 'CRIMSON WIN IT — REMATCH?' : 'A DRAW — SHARE THE CUP!';
    const colour = home > away ? TEAMS.home.colour : home < away ? TEAMS.away.colour : PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('FULL TIME', 640, 172);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(`${home}  –  ${away}`, 640, 236);
    ctx.fillStyle = colour;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(result, 640, 276);
    const s = state.stats;
    const possTotal = Math.max(1, s.possHome + s.possAway);
    const possHome = Math.round((s.possHome / possTotal) * 100);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(`Shots   Azure ${s.shotsHome}  •  Crimson ${s.shotsAway}`, 640, 322);
    ctx.fillText(`Saves   Azure ${s.savesHome}  •  Crimson ${s.savesAway}`, 640, 350);
    ctx.fillText(`Possession   Azure ${possHome}%  •  Crimson ${100 - possHome}%`, 640, 378);
    if (best.goals > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`Best match: ${best.goals} goal${best.goals === 1 ? '' : 's'}  •  Cup wins: ${best.wins}`, 640, 412);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const pulse = 0.65 + Math.sin(Date.now() / 350) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press R or click to play again', 640, 492);
    ctx.globalAlpha = 1;
  }

  function drawKickoff(state) {
    const n = Math.ceil(state.phaseT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.globalAlpha = 0.9;
    ctx.fillText(n > 0 ? String(n) : 'GO!', 640, 300);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    resize(window.innerWidth, window.innerHeight);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawStands();
    drawPitch();
    drawGoal(true);
    drawGoal(false);
    const now = Date.now();
    for (const p of state.players) {
      drawPlayer(p, screen === SCREEN_PLAY && p.team === 'home' && p.index === state.controlled, now);
    }
    drawBall(state.ball);
    drawParticles(state.particles);
    if (screen !== SCREEN_TITLE) drawScoreboard(state);
    if (state.messageT > 0 && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillText(state.message, 640, 660);
      ctx.globalAlpha = 1;
    }
    if (state.phase === PHASE_KICKOFF && screen === SCREEN_PLAY) drawKickoff(state);
    if (state.phase === PHASE_GOAL) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw, resize };
}
