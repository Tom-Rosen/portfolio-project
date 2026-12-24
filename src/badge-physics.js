// Lanyard simulation, no graphics. Same units as badge.js: the badge is 2 wide and 3 tall, y is up, z is toward the viewer.
// Points joined by links, moved in many tiny fixed steps (XPBD), so it behaves the same at any frame rate.
const STEP = 1 / 1200, GRAVITY = 45, ARM = 16, SPREAD = 0.42;
const JOIN = 0.69, RING = 0.495, SLOT = -0.135, LOW = -2.85, HALF = 0.9; // heights of the joints when hanging still
const WALL = -0.36;

export function createLanyard() {
  // 0..ARM-1 left strap (0 is its anchor), then the right strap, then the joints
  const J = ARM * 2, R = J + 1, S = J + 2, B1 = J + 3, B2 = J + 4, COUNT = J + 5;
  const p = Array.from({ length: COUNT }, () => [0, 0, 0]), old = p.map(() => [0, 0, 0]), home = p.map(() => [0, 0, 0]);
  const inv = p.map((_, i) => (i === 0 || i === ARM ? 0 : i < J ? 6 : i === J ? 4 : i === R ? 3 : 1)); // 1 / mass
  inv[B2] = 1 / 1.14; // a touch heavier on the right, so it hangs slightly crooked like a real one
  let links = [], top = 0, lift = 0, liftSpeed = 0, up = true, left = 0, time = 0, gust = 0, hold = null;
  const lean = { x: 0, y: 0 };

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const raised = () => top + 4.6; // high enough that the badge and its shadow clear the screen

  function reset() {
    lift = up ? raised() : 0; liftSpeed = 0; hold = null; left = 0;
    p.forEach((q, i) => { for (let k = 0; k < 3; k++) q[k] = old[i][k] = home[i][k] + (k === 1 ? lift : 0); });
  }
  // `screenTop` is the height of the top of the screen; the straps are pinned out of sight above it
  function layout(screenTop) {
    if (Math.abs(screenTop - top) < 1e-3) return;
    top = screenTop;
    const pin = top + 1.2;
    for (let i = 0; i < ARM; i++) for (const [side, base] of [[-1, 0], [1, ARM]]) {
      const y = pin + (JOIN - pin) * (i / ARM);
      home[base + i] = [side * SPREAD * (y - JOIN), y, side * 0.012];
    }
    home[J] = [0, JOIN, 0]; home[R] = [0, RING, 0]; home[S] = [0, SLOT, 0]; home[B1] = [-HALF, LOW, 0]; home[B2] = [HALF, LOW, 0];
    links = [];
    const link = (a, b, soft = 0) => links.push([a, b, dist(home[a], home[b]), soft]);
    for (const base of [0, ARM]) for (let i = 0; i < ARM; i++) link(base + i, i === ARM - 1 ? J : base + i + 1, 2e-5); // webbing gives a little
    link(J, R); link(R, S); link(S, B1); link(S, B2); link(B1, B2);
    reset();
  }

  function solve(a, b, len, soft, onlyPush = false) {
    const A = p[a], B = p[b], d = dist(A, B) || 1e-9;
    if (onlyPush && d >= len) return;
    const w = inv[a] + inv[b], f = (d - len) / d / (w + soft / (STEP * STEP));
    for (let k = 0; k < 3; k++) { const c = (B[k] - A[k]) * f; A[k] += c * inv[a]; B[k] -= c * inv[b]; }
  }

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function frame() {
    const upward = unit([0, 1, 2].map((k) => p[S][k] - (p[B1][k] + p[B2][k]) / 2)), right = unit([0, 1, 2].map((k) => p[B2][k] - p[B1][k]));
    return { up: upward, right, front: unit(cross(right, upward)) };
  }

  function substep() {
    time += STEP;
    // The pins glide between "in" and "out of sight"; the badge has to catch up through the straps
    const goal = up ? raised() : 0, rate = up ? 8 : 7.5;
    liftSpeed += (rate * rate * (goal - lift) - 2 * rate * liftSpeed) * STEP;
    lift += liftSpeed * STEP;
    for (const i of [0, ARM]) { p[i][0] = home[i][0]; p[i][1] = home[i][1] + lift; p[i][2] = home[i][2]; }

    // The strap resists twisting: turn the face back to the viewer, plus a slight lean toward the mouse
    const { up: u, right: r, front: f } = frame(), yaw = -0.12 + lean.x * 0.5 + Math.sin(time * 0.7) * 0.05;
    const want = [Math.sin(yaw), 0, Math.cos(yaw)], side = cross(u, r);
    const spin = dot([0, 1, 2].map((k) => p[B2][k] - old[B2][k] - p[B1][k] + old[B1][k]), side) / STEP;
    const twist = Math.atan2(dot(cross(f, want), u), dot(f, want)) * 14 - spin * 1.3;
    gust *= 1 - 3 * STEP;
    const push = -lean.y * 0.16 * GRAVITY + Math.sin(time * 1.1) * 0.5 + gust, sway = Math.sin(time * 0.9) * 0.45;

    const limit = 45 * STEP;
    for (let i = 0; i < COUNT; i++) {
      if (!inv[i]) continue;
      const drag = 1 - (i < J ? 3 : hold ? 5 : 1.1) * STEP, tag = i >= B1, turn = i === B2 ? twist : i === B1 ? -twist : 0;
      const pull = [turn * side[0] + (tag ? sway : 0), turn * side[1] - GRAVITY, turn * side[2] + (tag ? push : 0)];
      const v = [0, 1, 2].map((k) => (p[i][k] - old[i][k]) * drag), fast = Math.max(1, Math.hypot(...v) / limit);
      for (let k = 0; k < 3; k++) { old[i][k] = p[i][k]; p[i][k] += v[k] / fast + pull[k] * STEP * STEP; }
    }

    if (hold) {
      const w = hold.weights, ids = [S, B1, B2];
      hold.at = hold.at.map((c, k) => c + (hold.goal[k] - c) * 40 * STEP); // glide between mouse events
      const gap = [0, 1, 2].map((k) => hold.at[k] - ids.reduce((sum, id, n) => sum + p[id][k] * w[n], 0));
      const cap = Math.min(1, 0.8 / (Math.hypot(...gap) || 1)); // a hand only pulls so hard: past the strap's reach it slips
      const share = ids.reduce((sum, id, n) => sum + w[n] * w[n] * inv[id], 0) + 1 / 1400 / (STEP * STEP);
      ids.forEach((id, n) => { for (let k = 0; k < 3; k++) p[id][k] += gap[k] * cap * w[n] * inv[id] / share; });
    }
    for (const [a, b, len, soft] of links) solve(a, b, len, soft);
    for (const base of [0, ARM]) for (let i = 0; i < ARM - 2; i++) solve(base + i, base + i + 2, links[0][2] * 1.75, 4e-5, true); // webbing does not fold sharply
    for (let n = links.length - 5; n < links.length; n++) solve(...links[n]); // keep metal and card rigid
    for (let i = 0; i < COUNT; i++) if (p[i][2] < WALL) { const hit = p[i][2] - old[i][2]; p[i][2] = WALL; old[i][2] = WALL + hit * 0.35; } // knock against the wall
  }

  return {
    points: p, ARM, J, R, S, B1, B2, lean, layout, reset, frame,
    step(dt) { left += Math.min(dt, 0.05); while (left >= STEP) { substep(); left -= STEP; } },
    /** Drop in (true) or get pulled up and out (false). Safe to call at any moment. */
    show(on) { if (on === !up) return; up = !on; if (up) hold = null; },
    get shown() { return !up; },
    /** Fully off screen, shadow included */
    get gone() { return up && Math.min(p[S][1], p[B1][1], p[B2][1]) > top + 1.25; },
    /** Take hold of the card at (x, y), given in the card's own coordinates */
    grab(x, y, goal) { const s = (y - LOW) / (SLOT - LOW), c = (1 - s + x / HALF) / 2; hold = { weights: [s, 1 - s - c, c], at: goal.slice(), goal }; },
    drag(goal) { if (hold) hold.goal = goal; },
    release() { hold = null; },
    get held() { return !!hold; },
    nudge(amount) { gust = Math.max(-14, Math.min(14, gust + amount)); },
  };
}
