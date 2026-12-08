// Striker's Cup — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, inside the stands. */
export const PITCH = { x: 96, y: 84, width: 1088, height: 552 };
export const GOAL = { halfHeight: 62, depth: 30 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of playing time. */
export const MATCH_SECONDS = 120;

/** How long the goal celebration banner shows before the next kick-off. */
export const GOAL_BANNER_SECONDS = 2.2;
export const KICKOFF_SECONDS = 1.0;

export const PLAYER = {
  radius: 15,
  speed: 235,
  sprintSpeed: 305,
  accel: 2600,
  /** How fast a player turns toward the ball when dribbling. */
  dribbleStick: 0.9,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  /** Velocity lost per second while rolling. */
  drag: 0.9,
  maxSpeed: 980,
  /** A tap kick (no charge) and a full-power shot. */
  kickMin: 330,
  kickMax: 860,
  passSpeed: 520,
  /** Seconds of holding shoot to reach full power. */
  chargeTime: 0.9,
};

export const TEAMS = {
  home: { name: 'AZURE', full: 'Azure Strikers', colour: '#2f7de1', dark: '#1d5cb0', trim: '#bfe0ff', gkColour: '#f2c94c' },
  away: { name: 'CRIMSON', full: 'Crimson Rovers', colour: '#e14b4b', dark: '#a92e2e', trim: '#ffd2d2', gkColour: '#3ddc84' },
};

/** Formation spots, as fractions of the pitch (x from the team's own goal, y across). */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.24 },
  { role: 'DF', x: 0.26, y: 0.76 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.72, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#0d1f14',
  stand: '#12291b',
  grassA: '#2e8b47',
  grassB: '#2a7f41',
  line: 'rgba(255,255,255,0.85)',
  net: 'rgba(255,255,255,0.55)',
  post: '#f5f5f5',
  ball: '#f8f8f8',
  ballShadow: 'rgba(0,0,0,0.35)',
  panel: 'rgba(8, 20, 12, 0.82)',
  text: '#f2f7f2',
  muted: '#a8c2ae',
  gold: '#f2c94c',
  banner: 'rgba(8, 20, 12, 0.88)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'strikers-cup.best';
export const WINS_KEY = 'strikers-cup.wins';
