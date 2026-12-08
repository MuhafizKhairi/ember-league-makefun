// Ember League — game state machine and main loop.
// Phases: title -> countdown -> play -> goal -> countdown ... -> fulltime.
// Owns the match clock, kickoffs, trapping and stealing, goal detection,
// possession stats, particles and the demo mode used for screenshots.
import { BALL, CROWD, FORMATIONS, MATCH, PITCH, PLAYER, TEAMS, VIEW } from "./config.js";
import { Input } from "./input.js";
import { SoundBoard } from "./audio.js";
import { Ball, Player, clamp, dist } from "./physics.js";
import { choosePassTarget, decideCarrier, decideDefender, decideKeeper, decideSupport, passBall, shootTarget } from "./ai.js";
import { drawBall, drawBanner, drawCrowd, drawFullTime, drawHUD, drawParticles, drawPitch, drawPlayers, drawTitle } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const DEMO = params.get("demo") === "1";
const MATCH_SECONDS = Math.max(10, Number(params.get("clock")) || MATCH.lengthSeconds);
const SPEED = clamp(Number(params.get("speed")) || 1, 0.25, 8);

const input = new Input(canvas);
const sounds = new SoundBoard();

function makeCrowdDots() {
  const dots = [];
  const rows = [
    { y: 58 }, { y: 68 }, { y: 620 }, { y: 630 },
  ];
  for (const row of rows) {
    for (let x = PITCH.x + 8; x < PITCH.x + PITCH.width - 8; x += CROWD.dotGap) {
      dots.push({
        x: x + (Math.random() - 0.5) * 6,
        y: row.y + (Math.random() - 0.5) * 3,
        color: CROWD.colors[Math.floor(Math.random() * CROWD.colors.length)],
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  return dots;
}

function makePlayers() {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 5; i++) {
      players.push(new Player(TEAMS[t], i, i === 0 ? 1 : i + 1, FORMATIONS[t][i]));
    }
  }
  return players;
}

const match = {
  phase: "title",
  prevPhase: "play",
  score: [0, 0],
  shots: [0, 0],
  possession: [50, 50],
  possessionTicks: [0, 0],
  timeLeft: MATCH_SECONDS,
  timer: 0,
  kickoffTeam: 0,
  goalScorer: -1,
  demo: DEMO,
  speed: SPEED,
  paused: false,
};

const ball = new Ball();
const players = makePlayers();
let controlled = null; // human-controlled player (team 0) or null in demo
let particles = [];
let crowdDots = makeCrowdDots();
let excitement = 0;
let goalCount = 0;
let lastGoalAt = 0;
let frameTime = 0;

function placeFormation(kickoffTeam) {
  for (const p of players) {
    const home = p.homePosition(PITCH, PITCH.x + PITCH.width / 2);
    p.x = home.x; p.y = home.y;
    p.vx = 0; p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.pressTime = 0;
    p.facing = p.team.attacksRight ? 0 : Math.PI;
  }
  // kickoff: ball with the kicking team's middle forward at the centre
  const kicker = players.find((p) => p.team.id === kickoffTeam && p.index === 3);
  ball.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  ball.owner = kicker;
  kicker.facing = kickoffTeam === 0 ? 0 : Math.PI;
}

function startCountdown() {
  match.phase = "countdown";
  match.timer = MATCH.kickoffCountdownSeconds;
  placeFormation(match.kickoffTeam);
  autoSwitch();
}

function startMatch() {
  match.score = [0, 0];
  match.shots = [0, 0];
  match.possession = [50, 50];
  match.possessionTicks = [0, 0];
  match.timeLeft = MATCH_SECONDS;
  match.kickoffTeam = 0;
  goalCount = 0;
  startCountdown();
  sounds.whistle(1);
}

function spawnConfetti(x, y, color) {
  for (let i = 0; i < 130; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 320 - 40,
      color: [color, "#ffd23f", "#ffffff", "#7fe7ff"][i % 4],
      life: 1.6, maxLife: 1.6,
    });
  }
}

function onGoal(scoringTeam) {
  match.score[scoringTeam]++;
  match.goalScorer = scoringTeam;
  match.phase = "goal";
  match.timer = MATCH.goalCelebrateSeconds;
  goalCount++;
  lastGoalAt = performance.now();
  excitement = 1;
  const goal = { x: scoringTeam === 0 ? PITCH.x + PITCH.width : PITCH.x, y: PITCH.y + PITCH.height / 2 };
  spawnConfetti(goal.x, goal.y, TEAMS[scoringTeam].kit);
  sounds.cheer(2.4);
  sounds.whistle(1);
  match.kickoffTeam = 1 - scoringTeam;
}

function checkGoal() {
  const cy = PITCH.y + PITCH.height / 2;
  const mouth = Math.abs(ball.y - cy) < PITCH.goalWidth / 2;
  if (ball.x < PITCH.x - 4) {
    if (mouth) { onGoal(1); return true; }
    ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.5;
  }
  if (ball.x > PITCH.x + PITCH.width + 4) {
    if (mouth) { onGoal(0); return true; }
    ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.5;
  }
  return false;
}

/** Nearest team-0 outfielder to the ball becomes the controlled player. */
function autoSwitch() {
  if (match.demo) { controlled = null; return; }
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p.team.id !== 0 || p.isKeeper) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  controlled = best;
}

function humanShoot(power) {
  const aim = shootTarget(controlled, { players });
  const dx = aim.x - controlled.x, dy = aim.y - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.kick((dx / len) * BALL.shotSpeed * power, (dy / len) * BALL.shotSpeed * power, 120 + power * 170, controlled);
  sounds.kick(1);
  match.shots[0]++;
}

function humanPass() {
  // click: pass toward the teammate nearest the click direction; X: best open teammate
  let target = null;
  if (input.passViaClick && (input.mouse.clickX || input.mouse.clickY)) {
    const cx = input.mouse.clickX, cy = input.mouse.clickY;
    let bestScore = -Infinity;
    for (const p of players) {
      if (p.team.id !== 0 || p === controlled) continue;
      const dx = p.x - controlled.x, dy = p.y - controlled.y;
      const d = Math.hypot(dx, dy);
      if (d < 40) continue;
      const cdx = cx - controlled.x, cdy = cy - controlled.y;
      const cd = Math.hypot(cdx, cdy) || 1;
      const alignment = (dx * cdx + dy * cdy) / (d * cd);
      const score = alignment * 2 - d / 400;
      if (score > bestScore) { bestScore = score; target = p; }
    }
  }
  if (!target) target = choosePassTarget(controlled, { players, ball, sounds });
  if (target) passBall(controlled, target, ball, sounds);
}

function updateHuman(dt) {
  if (!controlled) return;
  const move = input.moveVector();
  controlled.sprinting = input.sprinting();
  controlled.steer(
    controlled.x + move.x * 100,
    controlled.y + move.y * 100,
    dt, controlled.topSpeed(),
  );
  if (move.x !== 0 || move.y !== 0) controlled.facing = Math.atan2(move.y, move.x);
  // charged shot: release Space to shoot
  const { released, heldSeconds } = input.updateShootCharge(dt);
  if (released && ball.owner === controlled) {
    const power = clamp(0.3 + heldSeconds / MATCH.maxShotChargeSeconds, 0.3, 1);
    humanShoot(power);
  }
  if (input.passPressed() && ball.owner === controlled) humanPass();
  if (input.switchPressed()) {
    // switch to the team-0 outfielder nearest the ball (not the current one)
    let best = null, bestD = Infinity;
    for (const p of players) {
      if (p.team.id !== 0 || p.isKeeper || p === controlled) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) { controlled = best; sounds.click(); }
  }
}

function trapAndSteal(dt) {
  if (ball.owner) {
    // opponents pressing the carrier can win the ball
    const carrier = ball.owner;
    for (const p of players) {
      if (p.team === carrier.team) continue;
      if (dist(p.x, p.y, carrier.x, carrier.y) < BALL.stealRadius) {
        p.pressTime += dt;
        if (p.pressTime > BALL.stealSeconds) {
          ball.owner = p;
          p.pressTime = 0;
          sounds.kick(0.3);
        }
      } else {
        p.pressTime = 0;
      }
    }
    return;
  }
  // free ball: nearest player in range traps it (only when it is low);
  // keepers catch from further out; the deepest inside their reach wins
  if (ball.z > 40) return;
  let best = null, bestScore = Infinity;
  for (const p of players) {
    const reach = p.isKeeper ? BALL.keeperTrapRadius : BALL.trapRadius;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < reach && d - reach < bestScore) { bestScore = d - reach; best = p; }
  }
  if (best) {
    ball.owner = best;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    if (best.team.id === 0 && !match.demo) autoSwitch();
  }
}

function updateAI(dt) {
  // rank defenders by distance to the ball for pressing order
  const world = { ball, players, sounds, shots: match.shots };
  const pressOrder = [[], []];
  for (let t = 0; t < 2; t++) {
    const defs = players.filter((p) => p.team.id === t && !p.isKeeper);
    pressOrder[t] = [...defs].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  }
  for (const p of players) {
    if (p === controlled) continue;
    const hasBall = ball.owner && ball.owner.team === p.team;
    const carrier = ball.owner === p;
    if (p.isKeeper) { decideKeeper(p, world, dt); continue; }
    if (carrier) { decideCarrier(p, world, dt); continue; }
    if (hasBall) { decideSupport(p, world, dt); continue; }
    const rank = pressOrder[p.team.id].indexOf(p);
    decideDefender(p, world, dt, rank < 0 ? 99 : rank);
  }
}

function updatePlay(dt) {
  match.timeLeft -= dt;
  if (match.timeLeft <= 0) {
    match.timeLeft = 0;
    match.phase = "fulltime";
    sounds.whistle(3);
    return;
  }
  // possession: credit the team holding the ball
  const holder = ball.owner ? ball.owner.team.id : (ball.lastTouch ? ball.lastTouch.team.id : -1);
  if (holder >= 0) {
    match.possessionTicks[holder]++;
    const total = match.possessionTicks[0] + match.possessionTicks[1];
    match.possession = [
      Math.round((match.possessionTicks[0] / total) * 100),
      Math.round((match.possessionTicks[1] / total) * 100),
    ];
  }
  updateHuman(dt);
  updateAI(dt);
  for (const p of players) {
    p.spendStamina(dt);
    p.integrate(dt);
  }
  ball.update(dt);
  trapAndSteal(dt);
  checkGoal();
  // control follows the ball: the carrier when we have it, otherwise the
  // nearest outfielder to it (only switch when the current player is far,
  // so control never jitters between nearby players)
  if (!match.demo && controlled) {
    const carrier = ball.owner;
    if (carrier && carrier.team.id === 0 && !carrier.isKeeper) {
      controlled = carrier;
    } else if (dist(controlled.x, controlled.y, ball.x, ball.y) > 200) {
      autoSwitch();
    }
  }
}

function updateParticles(dt) {
  for (const pt of particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 500 * dt;
    pt.life -= dt;
  }
  particles = particles.filter((pt) => pt.life > 0);
  excitement = Math.max(0, excitement - dt * 0.25);
}

function update(dt) {
  frameTime += dt;
  if (input.pausePressed() && (match.phase === "play" || match.phase === "countdown")) {
    match.paused = !match.paused;
    sounds.click();
  }
  if (input.mutePressed()) { sounds.muted = !sounds.muted; }
  if (match.phase === "title") {
    if (input.startPressed() || match.demo) {
      sounds.resume();
      startMatch();
    }
    input.endFrame();
    return;
  }
  if (input.restartPressed() && match.phase === "fulltime") {
    sounds.resume();
    startMatch();
    input.endFrame();
    return;
  }
  if (match.paused) { input.endFrame(); return; }
  if (match.phase === "countdown") {
    match.timer -= dt;
    if (match.timer <= 0) { match.phase = "play"; sounds.whistle(1); }
  } else if (match.phase === "play") {
    updatePlay(dt);
  } else if (match.phase === "goal") {
    match.timer -= dt;
    ball.update(dt);
    for (const p of players) p.integrate(dt);
    if (match.timer <= 0) startCountdown();
  }
  updateParticles(dt);
  input.endFrame();
}

function draw() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "#12233d";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, crowdDots, excitement, frameTime);
  drawPitch(ctx);
  drawPlayers(ctx, players, match.demo ? null : controlled, frameTime);
  drawBall(ctx, ball);
  drawParticles(ctx, particles);
  drawHUD(ctx, match, match.demo ? null : controlled);
  if (match.phase === "title") drawTitle(ctx, frameTime);
  if (match.phase === "countdown") {
    const n = Math.ceil(match.timer);
    drawBanner(ctx, n > 0 ? String(n) : "KICK OFF", `${TEAMS[match.kickoffTeam].name} to kick off`, "#ffffff");
  }
  if (match.phase === "goal") {
    drawBanner(ctx, "GOAL!", `${TEAMS[match.goalScorer].name} score — ${match.score[0]} : ${match.score[1]}`, TEAMS[match.goalScorer].kit);
  }
  if (match.phase === "fulltime") drawFullTime(ctx, match);
  if (match.paused) drawBanner(ctx, "PAUSED", "Press P to resume", "#ffffff");
  // charged-shot power bar above the controlled player
  if (!match.demo && controlled && ball.owner === controlled && input.shootHeldSeconds > 0.05) {
    const power = clamp(input.shootHeldSeconds / MATCH.maxShotChargeSeconds, 0, 1);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(controlled.x - 30, controlled.y - 52, 60, 8);
    ctx.fillStyle = power > 0.75 ? "#ff5040" : "#ffd23f";
    ctx.fillRect(controlled.x - 29, controlled.y - 51, 58 * power, 6);
  }
}

let last = performance.now();
function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(rawDt * match.speed);
  draw();
  window.__game = {
    phase: match.phase,
    score: [...match.score],
    timeLeft: match.timeLeft,
    shots: [...match.shots],
    goalCount,
    lastGoalAt,
    demo: match.demo,
    controlled: controlled ? controlled.number : null,
  };
  requestAnimationFrame(frame);
}

// kickoff positions for the title screen backdrop
placeFormation(0);
if (match.demo) startMatch();
requestAnimationFrame(frame);
