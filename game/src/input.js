// Ember League — keyboard and mouse input.
// Reads WASD/arrows for movement, Space to shoot, X or click to pass,
// Shift to sprint, Tab/Q to switch player, P pause, M mute, R restart.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.shootHeldSeconds = 0;
    this.shootReleased = false;

    addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
      if (e.key === " ") this.shootReleased = true;
    });
    canvas.addEventListener("pointerdown", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    });
    canvas.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
  }

  /** Movement vector from WASD/arrows, normalised. */
  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) x -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) x += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) y -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  sprinting() { return this.keys.has("shift"); }
  shooting() { return this.keys.has(" "); }
  passPressed() {
    if (this.consume("x")) { this.passViaClick = false; return true; }
    if (this.consumeClick()) { this.passViaClick = true; return true; }
    return false;
  }
  switchPressed() { return this.consume("tab") || this.consume("q"); }
  pausePressed() { return this.consume("p"); }
  mutePressed() { return this.consume("m"); }
  restartPressed() { return this.consume("r") || this.consume("enter"); }
  startPressed() { return this.consume("enter") || this.consume(" "); }

  consumeClick() {
    if (!this.mouse.clicked) return false;
    this.mouse.clicked = false;
    return true;
  }

  consume(key) {
    if (!this.pressed.has(key)) return false;
    this.pressed.delete(key);
    return true;
  }

  /** Call once per frame: tracks how long Space has been held for a shot.
   *  Returns whether Space was released this frame and how long it was held
   *  (the hold time is captured before the reset, so a release still charges). */
  updateShootCharge(dt) {
    if (this.shooting()) this.shootHeldSeconds += dt;
    const released = this.shootReleased;
    this.shootReleased = false;
    const heldSeconds = this.shootHeldSeconds;
    if (!this.shooting()) this.shootHeldSeconds = 0;
    return { released, heldSeconds };
  }

  endFrame() { this.pressed.clear(); }
}
