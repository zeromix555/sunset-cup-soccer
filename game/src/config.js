// Sunset Cup Soccer — pitch geometry, teams, formations and tuning.
// The pitch is 960x600 in canvas pixels. Goals sit on the left and right edges;
// the Ember Foxes (player, orange) attack the right goal, the Azure Herons
// (AI, blue) attack the left goal.

export const PITCH = {
  width: 960,
  height: 600,
  left: 56,
  top: 56,
  right: 904,
  bottom: 544,
  goalTop: 232,
  goalBottom: 368,
  goalDepth: 26,
  centerX: 480,
  centerY: 300,
};

export const MATCH_SECONDS = 120;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    color: '#ff7a1a',
    dark: '#b34a12',
    trim: '#ffe08a',
    attackDir: 1, // attacks the right goal
    goalX: PITCH.left, // goal it defends
  },
  away: {
    key: 'away',
    name: 'Azure Herons',
    short: 'HER',
    color: '#2fa8ef',
    dark: '#14639e',
    trim: '#bfe9ff',
    attackDir: -1, // attacks the left goal
    goalX: PITCH.right,
  },
};

// Formation spots (fractions of the pitch), from each team's own perspective:
// [goalkeeper, left back, right back, midfield, striker]. The away team mirrors.
const SPOTS = [
  [0.06, 0.5],
  [0.24, 0.22],
  [0.24, 0.78],
  [0.45, 0.5],
  [0.62, 0.5],
];
export const NUMBERS = [1, 4, 5, 8, 10];

export function formationSpot(team, index) {
  const [fx, fy] = SPOTS[index];
  const x = team.attackDir === 1
    ? PITCH.left + fx * (PITCH.right - PITCH.left)
    : PITCH.right - fx * (PITCH.right - PITCH.left);
  const y = PITCH.top + fy * (PITCH.bottom - PITCH.top);
  return { x, y };
}

export const TUNING = {
  playerRadius: 13,
  ballRadius: 7,
  walkSpeed: 185,
  sprintSpeed: 265,
  ballFriction: 0.55, // per second, exponential damp
  ballBounce: 0.62,
  passSpeed: 420,
  shotSpeed: 640,
  shotChargeMax: 0.9,
  tackleCooldown: 0.9,
  aiReaction: 0.12,
  goalPause: 2.6,
  staminaMax: 100,
  staminaDrain: 34, // per second of sprinting
  staminaRegen: 22, // per second while not sprinting
};
