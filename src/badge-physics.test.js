// Run with: node --test src/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLanyard } from './badge-physics.js';

const make = () => { const l = createLanyard(); l.layout(1.3); return l; };
const run = (l, seconds, each) => { for (let t = 0; t < seconds; t += 1 / 60) { l.step(1 / 60); each?.(t); } };
const slot = (l) => l.points[l.S];
const sane = (l) => l.points.every((q) => q.every((c) => Number.isFinite(c) && Math.abs(c) < 30));
const atRest = (l) => { const [x, y, z] = slot(l); assert.ok(Math.abs(x) < 0.12 && Math.abs(y + 0.135) < 0.12 && Math.abs(z) < 0.12, `slot at ${slot(l)}`); assert.ok(l.frame().front[2] > 0.9 && l.frame().up[1] > 0.98, 'faces the viewer, upright'); };

test('starts out of sight, drops in, bounces, settles', () => {
  const l = make(); assert.ok(l.gone);
  l.show(true); let lowest = 9; run(l, 6, () => { lowest = Math.min(lowest, slot(l)[1]); });
  assert.ok(lowest < slot(l)[1] - 0.02, `no bounce: lowest ${lowest}, rest ${slot(l)[1]}`); atRest(l);
});
test('gets pulled up and out within a second and a bit', () => {
  const l = make(); l.show(true); run(l, 4); l.show(false); let t = 0; while (!l.gone && t < 3) { l.step(1 / 60); t += 1 / 60; }
  assert.ok(t < 1.2, `took ${t}`);
});
test('changing direction midway never jumps', () => {
  const l = make(); let last = null, jump = 0;
  for (let n = 0; n < 14; n++) { l.show(n % 2 === 0); run(l, 0.13 + n * 0.03, () => { const y = slot(l)[1]; if (last !== null) jump = Math.max(jump, Math.abs(y - last)); last = y; }); }
  assert.ok(jump < 0.9 && sane(l), `jump ${jump}`); l.show(true); run(l, 7); atRest(l);
});
test('can be dragged, thrown, and comes back', () => {
  const l = make(); l.show(true); run(l, 4);
  l.grab(0.3, -2, [0.3, -2, 0.4]); run(l, 0.4, (t) => l.drag([0.3 - t * 4, -2 + t * 3, 0.4]));
  const { p = l.points } = {}; assert.ok(p[l.B1][0] < -1.3, 'follows the hand');
  l.release(); run(l, 0.2); assert.ok(sane(l)); run(l, 9); atRest(l);
});
test('pulling far past its reach holds together', () => {
  const l = make(); l.show(true); run(l, 3); l.grab(0, -2.8, [0, -2.8, 0.4]);
  for (const goal of [[12, -12, 0.4], [-12, 10, 0.4], [0, -20, 0.4], [9, 9, 0.4]]) { l.drag(goal); run(l, 0.8); assert.ok(sane(l)); }
  const size = Math.hypot(...[0, 1, 2].map((k) => l.points[l.B2][k] - l.points[l.B1][k])); assert.ok(Math.abs(size - 1.8) < 0.05, `card width ${size}`);
  l.release(); run(l, 10); atRest(l);
});
test('leaving while held lets go', () => { const l = make(); l.show(true); run(l, 3); l.grab(0, -2, [2, -2, 0.4]); run(l, 0.5); l.show(false); assert.ok(!l.held); run(l, 2); assert.ok(l.gone); });
test('same result at 30 and 120 frames a second', () => {
  const end = [30, 120].map((fps) => { const l = make(); l.show(true); for (let i = 0; i < fps; i++) l.step(1 / fps); return slot(l)[1]; });
  assert.ok(Math.abs(end[0] - end[1]) < 0.02, `${end}`);
});
