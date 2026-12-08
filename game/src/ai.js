// Ember League — team AI: dribbling, passing, shooting, pressing and
// goalkeeping. Every outfield decision is one of these small functions;
// the human-controlled player skips them and uses keyboard input instead.
import { BALL, PITCH, PLAYER } from "./config.js";
import { clamp, dist } from "./physics.js";

function goalTarget(team) {
  const gx = team.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  return { x: gx, y: PITCH.y + PITCH.height / 2 };
}

function ownGoal(team) {
  const gx = team.attacksRight ? PITCH.x : PITCH.x + PITCH.width;
  return { x: gx, y: PITCH.y + PITCH.height / 2 };
}

function nearestOpponent(player, world) {
  let best = null, bestD = Infinity;
  for (const p of world.players) {
    if (p.team === player.team) continue;
    const d = dist(player.x, player.y, p.x, p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { player: best, distance: bestD };
}

function openness(player, world) {
  return nearestOpponent(player, world).distance;
}

/** Best pass target for the carrier: open, forward, and not too far. */
export function choosePassTarget(carrier, world) {
  const goal = goalTarget(carrier.team);
  const carrierToGoal = dist(carrier.x, carrier.y, goal.x, goal.y);
  let best = null, bestScore = -Infinity;
  for (const p of world.players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const d = dist(carrier.x, carrier.y, p.x, p.y);
    if (d < 50 || d > 430) continue;
    const forward = carrierToGoal - dist(p.x, p.y, goal.x, goal.y);
    const score = openness(p, world) * 1.2 + forward * 0.9 - d * 0.35;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return bestScore > 20 ? best : null;
}

/** Where to aim a shot: the far corner, with a little spread. */
export function shootTarget(shooter, world) {
  const goal = goalTarget(shooter.team);
  const top = goal.y - PITCH.goalWidth / 2 + 14;
  const bottom = goal.y + PITCH.goalWidth / 2 - 14;
  // aim at the corner farthest from the keeper
  const keeper = world.players.find((p) => p.team !== shooter.team && p.isKeeper);
  const aimY = keeper && keeper.y < goal.y ? bottom : top;
  return { x: goal.x, y: aimY + (Math.random() - 0.5) * 30 };
}

export function passBall(carrier, target, ball, sounds) {
  const d = dist(carrier.x, carrier.y, target.x, target.y);
  const lead = 0.22; // lead the receiver slightly
  const tx = target.x + target.vx * lead, ty = target.y + target.vy * lead;
  const dx = tx - carrier.x, dy = ty - carrier.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeed, 380 + d * 0.55);
  ball.kick((dx / len) * speed, (dy / len) * speed, 0, carrier);
  sounds.kick(0.4);
}

/** The ball carrier: dribble at goal, pass when pressed, shoot in range. */
export function decideCarrier(player, world, dt) {
  const { ball, sounds } = world;
  const goal = goalTarget(player.team);
  const toGoal = dist(player.x, player.y, goal.x, goal.y);
  const opp = nearestOpponent(player, world);

  // shoot when close enough and roughly facing the goal
  if (toGoal < 280 && Math.random() < dt * 1.1) {
    const aim = shootTarget(player, world);
    const dx = aim.x - player.x, dy = aim.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const power = clamp(1 - toGoal / 420, 0.45, 1);
    ball.kick((dx / len) * BALL.shotSpeed * power, (dy / len) * BALL.shotSpeed * power, 130 + power * 160, player);
    sounds.kick(1);
    world.shots[player.team.id]++;
    return;
  }
  // pass when an opponent is breathing down the carrier's neck
  if (opp.distance < 40) {
    const target = choosePassTarget(player, world);
    if (target) { passBall(player, target, ball, sounds); return; }
  }
  // dribble: toward goal, curving away from the nearest opponent
  let tx = goal.x, ty = goal.y;
  if (opp.player && opp.distance < 90) {
    const away = Math.atan2(player.y - opp.player.y, player.x - opp.player.x);
    tx = player.x + Math.cos(away) * 70 + (goal.x - player.x) * 0.4;
    ty = player.y + Math.sin(away) * 70 + (goal.y - player.y) * 0.4;
  }
  player.sprinting = toGoal < 380 && player.stamina > 30;
  player.steer(tx, ty, dt, player.topSpeed());
}

/** A teammate without the ball: hold the team shape, push up when we attack. */
export function decideSupport(player, world, dt) {
  const { ball } = world;
  const home = player.homePosition(PITCH, ball.x);
  // when our team has the ball, push the shape up the pitch
  const weHaveIt = ball.owner && ball.owner.team === player.team;
  const push = weHaveIt ? 60 : 0;
  const dir = player.team.attacksRight ? 1 : -1;
  let tx = home.x + dir * push, ty = home.y;
  // one forward makes a run behind the defence when the carrier is pressed
  if (weHaveIt && player.role === "FWD" && ball.owner) {
    const opp = nearestOpponent(ball.owner, world);
    if (opp.distance < 50) {
      tx = home.x + dir * 190;
      ty = clamp(ball.y + (player.index % 2 === 0 ? -90 : 90), PITCH.y + 30, PITCH.y + PITCH.height - 30);
    }
  }
  player.sprinting = false;
  player.steer(tx, ty, dt, player.topSpeed() * 0.92);
}

/** A defender when the other team has the ball: press or hold goalside. */
export function decideDefender(player, world, dt, pressRank) {
  const { ball } = world;
  const carrier = ball.owner;
  if (carrier && pressRank < 2) {
    // press the carrier, aiming a step ahead of them
    const tx = carrier.x + carrier.vx * 0.18;
    const ty = carrier.y + carrier.vy * 0.18;
    player.sprinting = dist(player.x, player.y, carrier.x, carrier.y) > 120 && player.stamina > 25;
    player.steer(tx, ty, dt, player.topSpeed());
    return;
  }
  if (!carrier && ball.z === 0) {
    // loose ball: nearest defender goes for it
    if (pressRank === 0) { player.steer(ball.x, ball.y, dt, player.topSpeed()); return; }
  }
  // otherwise hold a goalside spot between the ball and our goal
  const goal = ownGoal(player.team);
  const home = player.homePosition(PITCH, ball.x);
  const tx = home.x * 0.55 + (goal.x + (ball.x - goal.x) * 0.28) * 0.45;
  const ty = home.y * 0.6 + ball.y * 0.4;
  player.sprinting = false;
  player.steer(tx, ty, dt, player.topSpeed() * 0.9);
}

/** The goalkeeper: hold the line, track the ball, rush a close shot. */
export function decideKeeper(player, world, dt) {
  const { ball } = world;
  const goal = ownGoal(player.team);
  const dir = player.team.attacksRight ? -1 : 1; // keeper faces upfield
  const lineX = goal.x - dir * 15; // a step in front of the goal line
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ballComing = ball.owner === null && ballSpeed > 240 &&
    ((dir === -1 && ball.vx < 0) || (dir === 1 && ball.vx > 0));
  const ballDist = dist(player.x, player.y, ball.x, ball.y);
  if (ballComing && ballDist < 320) {
    player.sprinting = true;
    player.steer(ball.x, ball.y, dt, player.topSpeed());
    return;
  }
  // if the keeper has the ball, play it out to a defender
  if (ball.owner === player) {
    const target = choosePassTarget(player, world);
    if (target) { passBall(player, target, ball, world.sounds); return; }
  }
  // a carrier dribbling into the box: come off the line and close them down
  if (ball.owner && ball.owner.team !== player.team) {
    const carrier = ball.owner;
    const carrierDist = dist(carrier.x, carrier.y, goal.x, goal.y);
    if (carrierDist < 250) {
      const cutX = goal.x + (carrier.x - goal.x) * 0.45;
      const cutY = goal.y + (carrier.y - goal.y) * 0.45;
      player.sprinting = true;
      player.steer(cutX, cutY, dt, player.topSpeed());
      return;
    }
  }
  // hold the line, shuffling with the ball's height
  const ty = clamp(ball.y, goal.y - PITCH.goalWidth / 2 + 8, goal.y + PITCH.goalWidth / 2 - 8);
  player.sprinting = false;
  player.steer(lineX, ty, dt, player.topSpeed());
}
