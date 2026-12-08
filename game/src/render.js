// Ember League — all drawing: pitch, crowd, players, ball, HUD and screens.
// One canvas, no images: every visual is drawn from the game state.
import { CROWD, HUD, PITCH, TEAMS, VIEW } from "./config.js";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCrowd(ctx, dots, excitement, time) {
  for (const d of dots) {
    const bounce = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + d.phase)) * excitement * 7 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  // striped grass
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#3da33d" : "#379537";
    ctx.fillRect(x + (w / 12) * i, y, w / 12 + 1, h);
  }
  // surround
  ctx.strokeStyle = "#2c7a2c";
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);
  // markings
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // penalty boxes and six-yard boxes, both ends
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 130), y + h / 2 - 110, 130, 220);
    ctx.strokeRect(Math.min(bx, bx + dir * 52), y + h / 2 - 62, 52, 124);
    ctx.beginPath();
    ctx.arc(bx + dir * 92, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // goals: white posts and a net box outside the pitch
  for (const side of [0, 1]) {
    const gy = y + h / 2 - PITCH.goalWidth / 2;
    const gx = side === 0 ? x - PITCH.goalDepth : x + w;
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(gx, gy, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy, PITCH.goalDepth, PITCH.goalWidth);
    // net mesh
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (PITCH.goalDepth / 4) * i, gy);
      ctx.lineTo(gx + (PITCH.goalDepth / 4) * i, gy + PITCH.goalWidth);
      ctx.stroke();
    }
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (PITCH.goalWidth / 5) * i);
      ctx.lineTo(gx + PITCH.goalDepth, gy + (PITCH.goalWidth / 5) * i);
      ctx.stroke();
    }
  }
}

export function drawPlayers(ctx, players, controlled, time) {
  for (const p of players) {
    const team = p.team;
    const kit = p.isKeeper ? team.keeperKit : team.kit;
    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 10, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // body
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.kitDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // facing tick
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * 13, p.y + Math.sin(p.facing) * 13);
    ctx.stroke();
    // number
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // controlled player: gold ring, arrow and stamina arc
    if (p === controlled) {
      const pulse = 3 + Math.sin(time * 5) * 1.2;
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#ffd23f";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26);
      ctx.lineTo(p.x - 6, p.y - 35);
      ctx.lineTo(p.x + 6, p.y - 35);
      ctx.closePath();
      ctx.fill();
      // stamina arc under the player
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p.stamina < 20 ? "#ff5040" : "#7dff5e";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawBall(ctx, ball) {
  const lift = ball.z * 0.12; // the higher the ball, the smaller its shadow gap
  const scale = 1 + ball.z / 260;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 7, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ball.x, by, 8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // pentagon patches so the ball reads at speed
  ctx.fillStyle = "#222222";
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 5 * scale, by - 3 * scale, 1.6 * scale, 0, Math.PI * 2);
  ctx.arc(ball.x + 5 * scale, by + 2 * scale, 1.6 * scale, 0, Math.PI * 2);
  ctx.fill();
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 3, pt.y - 2, 6, 4);
  }
  ctx.globalAlpha = 1;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function drawHUD(ctx, match, controlled) {
  const { width } = VIEW;
  ctx.fillStyle = "#12233d";
  ctx.fillRect(0, 0, width, HUD.height);
  ctx.fillStyle = "#0b1830";
  ctx.fillRect(0, HUD.height - 4, width, 4);
  // team names and score
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].name, width / 2 - 205, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px Arial, sans-serif";
  ctx.fillText(`${match.score[0]}  -  ${match.score[1]}`, width / 2, 21);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillText(TEAMS[1].name, width / 2 + 205, 20);
  // clock
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(formatClock(match.timeLeft), width / 2, 44);
  // controlled player's stamina bar (human team only)
  if (controlled) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#9fb6d8";
    ctx.font = "12px Arial, sans-serif";
    ctx.fillText("SPRINT", 24, 18);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    roundRect(ctx, 24, 26, 110, 10, 5);
    ctx.fill();
    ctx.fillStyle = controlled.stamina < 20 ? "#ff5040" : "#7dff5e";
    roundRect(ctx, 24, 26, 110 * (controlled.stamina / 100), 10, 5);
    ctx.fill();
  }
  // demo tag
  if (match.demo) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#7fe7ff";
    ctx.font = "bold 12px Arial, sans-serif";
    ctx.fillText("DEMO — AI vs AI", width - 24, 18);
  }
  ctx.textAlign = "right";
  ctx.fillStyle = "#9fb6d8";
  ctx.font = "12px Arial, sans-serif";
  const hint = match.phase === "play" ? "SPACE shoot · X pass · SHIFT sprint · P pause" : "";
  ctx.fillText(hint, width - 24, 44);
}

export function drawBanner(ctx, text, sub, color) {
  const { width, height } = VIEW;
  ctx.fillStyle = "rgba(8,18,36,0.82)";
  ctx.fillRect(0, height / 2 - 64, width, 128);
  ctx.strokeStyle = color || "#ffd23f";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, height / 2 - 64);
  ctx.lineTo(width, height / 2 - 64);
  ctx.moveTo(0, height / 2 + 64);
  ctx.lineTo(width, height / 2 + 64);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color || "#ffd23f";
  ctx.font = "bold 54px Arial, sans-serif";
  ctx.fillText(text, width / 2, height / 2 - 14);
  if (sub) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "20px Arial, sans-serif";
    ctx.fillText(sub, width / 2, height / 2 + 34);
  }
}

export function drawTitle(ctx, time) {
  const { width, height } = VIEW;
  ctx.fillStyle = "rgba(8,18,36,0.72)";
  ctx.fillRect(0, 0, width, height);
  const bob = Math.sin(time * 2) * 6;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 64px Arial, sans-serif";
  ctx.fillText("EMBER LEAGUE", width / 2, 200 + bob);
  ctx.fillStyle = "#ffffff";
  ctx.font = "24px Arial, sans-serif";
  ctx.fillText("5-a-side street soccer  ·  first to the final whistle wins", width / 2, 248 + bob);
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText("EMBER FOXES", width / 2 - 130, 300);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("vs", width / 2, 300);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText("AZURE SHARKS", width / 2 + 130, 300);
  ctx.fillStyle = "#cfe0f5";
  ctx.font = "17px Arial, sans-serif";
  ctx.fillText("WASD / arrows — move      SPACE — shoot (hold to charge)", width / 2, 370);
  ctx.fillText("X or click — pass      SHIFT — sprint (uses stamina)      TAB — switch player", width / 2, 398);
  ctx.fillText("P — pause      M — mute      R — restart", width / 2, 426);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 24px Arial, sans-serif";
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) ctx.fillText("Press ENTER to kick off", width / 2, 500);
}

export function drawFullTime(ctx, match) {
  const { width, height } = VIEW;
  ctx.fillStyle = "rgba(8,18,36,0.78)";
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  const [a, b] = match.score;
  const result = a === b ? "DRAW" : a > b ? "EMBER FOXES WIN" : "AZURE SHARKS WIN";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 52px Arial, sans-serif";
  ctx.fillText("FULL TIME", width / 2, 190);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px Arial, sans-serif";
  ctx.fillText(`${TEAMS[0].short}  ${a}  —  ${b}  ${TEAMS[1].short}`, width / 2, 258);
  ctx.fillStyle = a === b ? "#ffffff" : (a > b ? TEAMS[0].kit : TEAMS[1].kit);
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText(result, width / 2, 312);
  ctx.fillStyle = "#cfe0f5";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText(`Shots   ${match.shots[0]}  —  ${match.shots[1]}      Possession   ${match.possession[0]}%  —  ${match.possession[1]}%`, width / 2, 368);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText("Press R to play again", width / 2, 440);
}
