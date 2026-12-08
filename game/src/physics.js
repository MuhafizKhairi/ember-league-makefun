// Ember League — ball and player physics.
// The ball is either free (kicked, rolling with friction and a little hop
// height on shots) or owned by a player (dribbled just ahead of them).
// Players are circles with acceleration, a top speed and stamina.
import { BALL, PITCH, PLAYER } from "./config.js";

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export class Ball {
  constructor() { this.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2); }

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.z = 0; this.vz = 0; // height above the pitch, for rising shots
    this.owner = null; // player object dribbling, or null when free
    this.lastTouch = null;
  }

  kick(vx, vy, lift, kicker) {
    const speed = Math.hypot(vx, vy);
    const cap = BALL.maxSpeed;
    const s = speed > cap ? cap / speed : 1;
    this.vx = vx * s; this.vy = vy * s;
    this.vz = lift || 0;
    this.owner = null;
    this.lastTouch = kicker;
  }

  update(dt) {
    if (this.owner) {
      const p = this.owner;
      this.x = p.x + Math.cos(p.facing) * BALL.dribbleGap;
      this.y = p.y + Math.sin(p.facing) * BALL.dribbleGap;
      this.vx = 0; this.vy = 0; this.z = 0; this.vz = 0;
      return;
    }
    const step = dt * 60;
    const f = Math.pow(BALL.friction, step);
    this.vx *= f; this.vy *= f;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // hop height: gravity pulls the ball back to the pitch
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= 900 * dt;
      if (this.z <= 0) {
        this.z = 0;
        if (this.vz < -260) { /* hard landing, small bounce */ this.vz = -this.vz * 0.25; }
        else this.vz = 0;
      }
    }
    // side walls bounce; goal mouths are open (goals are checked by the match)
    const top = PITCH.y + BALL.radius, bottom = PITCH.y + PITCH.height - BALL.radius;
    if (this.y < top) { this.y = top; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y > bottom) { this.y = bottom; this.vy = -Math.abs(this.vy) * 0.55; }
  }
}

export class Player {
  constructor(team, index, number, home) {
    this.team = team;
    this.index = index;
    this.number = number;
    this.home = home; // formation slot, fractions of the pitch
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.facing = team.attacksRight ? 0 : Math.PI;
    this.stamina = PLAYER.staminaMax;
    this.sprinting = false;
    this.pressTime = 0; // how long this player has pressed the carrier
    this.isKeeper = index === 0;
    this.role = index === 0 ? "GK" : index <= 2 ? "DEF" : "FWD";
  }

  homePosition(pitch, ballX) {
    // formation slot, shifted toward the ball so the team shape follows play
    const shift = (ballX - (pitch.x + pitch.width / 2)) / pitch.width * 0.22;
    const hx = clamp(this.home.x + shift, 0.03, 0.97);
    return {
      x: pitch.x + hx * pitch.width,
      y: pitch.y + this.home.y * pitch.height,
    };
  }

  /** Move toward a target at up to topSpeed, with acceleration. */
  steer(tx, ty, dt, topSpeed) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { this.vx *= 0.8; this.vy *= 0.8; return; }
    const ax = (dx / d) * PLAYER.accel, ay = (dy / d) * PLAYER.accel;
    this.vx += ax * dt; this.vy += ay * dt;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > topSpeed) { this.vx *= topSpeed / sp; this.vy *= topSpeed / sp; }
    this.facing = Math.atan2(dy, dx);
  }

  topSpeed() {
    let s = PLAYER.maxSpeed;
    if (this.sprinting && this.stamina > PLAYER.staminaSprintAbove) s *= PLAYER.sprintMultiplier;
    if (this.stamina < PLAYER.staminaTiredBelow) s *= PLAYER.tiredMultiplier;
    return s;
  }

  spendStamina(dt) {
    if (this.sprinting && (this.vx !== 0 || this.vy !== 0)) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrainPerSecond * dt);
    } else {
      this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaRegenPerSecond * dt);
    }
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // stay on the pitch (keepers may step a little out for the ball)
    const pad = this.isKeeper ? 26 : 8;
    this.x = clamp(this.x, PITCH.x - pad, PITCH.x + PITCH.width + pad);
    this.y = clamp(this.y, PITCH.y - pad, PITCH.y + PITCH.height + pad);
  }
}
