// Ember League — configuration: pitch, teams, timing and tuning.
// One place for every number the rest of the game reads.
export const VIEW = { width: 1024, height: 640 };
export const HUD = { height: 52 };
export const PITCH = {
  x: 28, y: 76, width: 968, height: 536,
  goalWidth: 110, // mouth of each goal, in px
  goalDepth: 30,
  lineWidth: 3,
};

export const TEAMS = [
  {
    id: 0, name: "EMBER FOXES", short: "EMB",
    kit: "#ff5a3c", kitDark: "#c22e12", trim: "#ffd23f", keeperKit: "#ffb020",
    attacksRight: true,
  },
  {
    id: 1, name: "AZURE SHARKS", short: "AZU",
    kit: "#2f7fe0", kitDark: "#174a94", trim: "#7fe7ff", keeperKit: "#37d67a",
    attacksRight: false,
  },
];

export const MATCH = {
  lengthSeconds: 120, // 2:00 on the clock
  goalCelebrateSeconds: 2.6,
  kickoffCountdownSeconds: 1.8,
  switchCooldownSeconds: 0.25,
};

export const BALL = {
  radius: 8,
  friction: 0.985, // velocity kept per 60fps step
  maxSpeed: 780,
  trapRadius: 20, // a player this close to a free ball traps it
  stealRadius: 19, // an opponent this close can press the carrier
  stealSeconds: 0.6, // of continuous pressing to win the ball
  dribbleGap: 19, // ball sits this far ahead of the carrier
  passSpeed: 520,
  shotSpeed: 760,
  maxShotChargeSeconds: 0.6,
};

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 205,
  sprintMultiplier: 1.38,
  tiredMultiplier: 0.82,
  staminaMax: 100,
  staminaDrainPerSecond: 24,
  staminaRegenPerSecond: 13,
  staminaTiredBelow: 15,
  staminaSprintAbove: 8,
};

// 5-a-side formations, as fractions of the pitch (x from own goal, y from top).
// Index 0 is the goalkeeper, the rest are outfielders.
export const FORMATIONS = [
  // attacks right (forwards sit deeper so the kickoff is not an instant press)
  [
    { x: 0.04, y: 0.50 },
    { x: 0.24, y: 0.26 }, { x: 0.24, y: 0.74 },
    { x: 0.40, y: 0.34 }, { x: 0.40, y: 0.66 },
  ],
  // attacks left (mirrored)
  [
    { x: 0.96, y: 0.50 },
    { x: 0.76, y: 0.26 }, { x: 0.76, y: 0.74 },
    { x: 0.60, y: 0.34 }, { x: 0.60, y: 0.66 },
  ],
];

export const CROWD = {
  rowsTop: 2, rowsBottom: 2, dotGap: 16, colors: ["#ffd23f", "#ff5a3c", "#2f7fe0", "#ffffff", "#37d67a", "#ff8fb0"],
};
