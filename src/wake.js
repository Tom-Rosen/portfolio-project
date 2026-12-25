// Water behind the Tranquil row: whatever moves across it leaves a wake.
// A small grid of water heights is simulated on the GPU, then drawn as light and shade over the row's own color.
import { rowCanvas, build } from './gl.js';

const CELL = 4; // CSS pixels per grid cell
const STEP = 1000 / 120; // ms per simulation step; waves travel half a cell per step, 240 px a second
const REST = 4500; // ms until the water is flat again after the last push

// One step of the wave equation. r = height now, g = height one step ago
const simulate = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D water; uniform vec2 from, to; uniform float push;
out vec4 next;
float h(ivec2 at) { return texelFetch(water, clamp(at, ivec2(0), textureSize(water, 0) - 1), 0).r; }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); vec2 now = texelFetch(water, at, 0).rg;
  float sides = h(at + ivec2(1, 0)) + h(at - ivec2(1, 0)) + h(at + ivec2(0, 1)) + h(at - ivec2(0, 1));
  float corners = h(at + ivec2(1, 1)) + h(at - ivec2(1, 1)) + h(at + ivec2(1, -1)) + h(at - ivec2(1, -1));
  float pull = (4.0 * sides + corners - 20.0 * now.r) / 6.0;
  vec2 size = vec2(textureSize(water, 0)), edge = min(gl_FragCoord.xy, size - gl_FragCoord.xy);
  float calm = mix(0.90, 0.992, smoothstep(0.0, 10.0, min(edge.x, edge.y))); // waves die at the edges instead of bouncing back
  float height = (now.r + (now.r - now.g) * calm + 0.25 * pull) * 0.998;

  // The hull: pushes water down along its path and up beside it, so the total stays level
  vec2 path = to - from, here = gl_FragCoord.xy - from;
  float d = length(here - path * clamp(dot(here, path) / max(dot(path, path), 1e-4), 0.0, 1.0)) / 2.4;
  height -= push * (1.0 - d * d) * exp(-d * d);
  next = vec4(height, now.r, 0.0, 1.0);
}`;

const shade = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D water; uniform vec2 size;
out vec4 color;
void main() {
  vec2 at = gl_FragCoord.xy / size, cell = 1.0 / vec2(textureSize(water, 0));
  float x = texture(water, at + vec2(cell.x, 0)).r - texture(water, at - vec2(cell.x, 0)).r;
  float y = texture(water, at + vec2(0, cell.y)).r - texture(water, at - vec2(0, cell.y)).r;
  float slope = dot(vec2(x, y), vec2(0.5, -0.86)); // light from the upper left
  float up = max(slope, 0.0), down = max(-slope, 0.0);
  float light = 0.26 * (1.0 - exp(-up * 7.0)) + 0.34 * smoothstep(0.12, 0.6, up); // soft face, then a glint
  float dark = 0.40 * (1.0 - exp(-down * 5.0));
  color = vec4(vec3(0.80, 1.0, 0.94) * light, light + dark); // premultiplied: the dark side adds only opacity
}`;

// Returns { move(x, y): something is at this point of the window; lift(): it left the water; drift(on): stir the water by itself }, or null without WebGL.
export function mountWake(row, layer) {
  const { canvas, gl } = rowCanvas();
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

  const sim = build(gl, simulate, ['from', 'to', 'push']), view = build(gl, shade, ['size']);
  if (!sim || !view) return null;

  const grids = [0, 1].map(() => {
    const texture = gl.createTexture(), buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    return { texture, buffer };
  });
  let cols = 1, rows = 1, frame = 0, last = 0, owed = 0, until = 0, lost = false;
  let at = null, to = null; // where the hull is and where it is heading, in grid cells, y up
  let drifting = false, driftTime = 0;

  function flatten() {
    for (const { buffer } of grids) { gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function resize() {
    canvas.width = Math.max(1, canvas.clientWidth); canvas.height = Math.max(1, canvas.clientHeight);
    cols = Math.ceil(canvas.width / CELL); rows = Math.ceil(canvas.height / CELL);
    for (const { texture, buffer } of grids) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, cols, rows, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    }
    at = to = null;
    flatten();
  }

  let bob = 0;
  function step(from, target) {
    bob += STEP / 1000 * 5.5 * 2 * Math.PI; // the hull bobs 5.5 times a second, which leaves ripples between the arms of the V
    const length = Math.hypot(target.x - from.x, target.y - from.y);
    gl.uniform2f(sim.from, from.x, from.y); gl.uniform2f(sim.to, target.x, target.y);
    gl.uniform1f(sim.push, 0.17 * Math.min(1, length / 2) * (0.55 + 0.75 * Math.sin(bob))); // a resting hull makes no waves
    gl.bindTexture(gl.TEXTURE_2D, grids[0].texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, grids[1].buffer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    grids.reverse();
  }
  function loop(ms) {
    if (lost) return;
    owed += Math.min(ms - last, 50); last = ms;
    const steps = Math.floor(owed / STEP); owed -= steps * STEP;
    if (drifting) {
      driftTime += steps * STEP / 1000; until = ms + REST;
      const box = row.getBoundingClientRect(), below = (box.bottom - canvas.getBoundingClientRect().top) / CELL, tall = box.height / CELL; // stay behind the row's own words
      to = { x: cols * (0.5 + 0.42 * Math.sin(driftTime * 0.9)), y: rows - below + tall * (0.5 + 0.28 * Math.sin(driftTime * 2.3)) };
      at ??= to;
    }
    gl.useProgram(sim.program); gl.viewport(0, 0, cols, rows);
    const start = at, move = steps && at ? { x: (to.x - at.x) / steps, y: (to.y - at.y) / steps } : { x: 0, y: 0 };
    const point = (i) => (start ? { x: start.x + move.x * i, y: start.y + move.y * i } : { x: 0, y: 0 });
    for (let i = 0; i < steps; i++) step(point(i), point(i + 1));
    if (steps && at) at = to;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(view.program); gl.uniform2f(view.size, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, grids[0].texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (ms < until) frame = requestAnimationFrame(loop);
    else { frame = 0; flatten(); }
  }
  function wake() {
    if (lost) return;
    until = performance.now() + REST;
    if (!frame) { last = performance.now(); owed = 0; frame = requestAnimationFrame(loop); }
  }

  layer.prepend(canvas);
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.hidden = true; });

  return {
    move(x, y) {
      const box = canvas.getBoundingClientRect();
      to = { x: (x - box.left) / CELL, y: (box.bottom - y) / CELL };
      at ??= to;
      wake();
    },
    lift() { at = to = null; },
    drift(on) {
      if (on === drifting) return;
      drifting = on; at = to = null;
      if (on) wake();
    },
  };
}
