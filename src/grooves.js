// Seventies bands behind the Groovy row: they flow slowly, and swell like a lava lamp around whatever moves through them.
import { rowCanvas, build } from './gl.js';

const fragment = `#version 300 es
precision highp float;
uniform vec2 size, blob, speed; uniform float ratio, time, swell, text;
out vec4 color;
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio; // CSS pixels, y down
  // The blob magnifies the bands around it and drags them along
  vec2 off = at - blob; float near = exp(-dot(off, off) / 14000.0) * swell;
  vec2 p = at - off * 0.68 * near - speed * 0.07 * near;

  float wave = 30.0 * sin(p.x * 0.0052 - time * 0.55) + 15.0 * sin(p.x * 0.0117 + time * 0.38 + 1.7);
  float v = (p.y + wave) / 168.0 - time * 0.035; // one ribbon every 168px, drifting down
  float in_ribbon = fract(v) - 0.5, soft = max(fwidth(v), 1e-4);

  // Bright ribbons start as points just past the text and flare out, so nothing bright sits behind white words
  float flare = smoothstep(text + 12.0, text + 12.0 + max(120.0, (size.x - text) * 0.75), at.x);
  float half_width = 0.36 * flare, x = in_ribbon + half_width; // x = distance into the ribbon
  float ribbon = smoothstep(-soft, soft, half_width - abs(in_ribbon)) * smoothstep(0.0, 0.03, flare);
  float band = half_width * 0.5;
  vec3 paint = vec3(0.165, 0.102, 0.369); // the purple, orange and yellow of the word's own shadow
  paint = mix(paint, vec3(0.93, 0.29, 0.16), smoothstep(-soft, soft, x - band));
  paint = mix(paint, vec3(1.0, 0.541, 0.122), smoothstep(-soft, soft, x - band * 2.0));
  paint = mix(paint, vec3(1.0, 0.824, 0.247), smoothstep(-soft, soft, x - band * 3.0));

  float tone = 0.17 * smoothstep(-soft, soft, 0.25 - abs(in_ribbon)); // darker pink stripes across the whole row
  float alpha = mix(tone, 1.0, ribbon);
  color = vec4(mix(vec3(0.16, 0.0, 0.12) * tone, paint, ribbon), alpha); // premultiplied
}`;

// Returns { play(on, alone): start or stop, alone = no mouse, so the blob wanders by itself; move(x, y): the blob is at this point of the window; lift(): it left }, or null without WebGL.
export function mountGrooves(row, layer, words) { // words = everything the bright ribbons must stay clear of
  const { canvas, gl } = rowCanvas();
  if (!gl) return null;
  const view = build(gl, fragment, ['size', 'blob', 'speed', 'ratio', 'time', 'swell', 'text']);
  if (!view) return null;
  gl.useProgram(view.program);

  const blob = { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0, swell: 0, toSwell: 0 };
  let ratio = 1, text = 0, time = 0, last = 0, frame = 0, playing = false, wander = false, stopAt = 0, lost = false;

  function measure() {
    const range = document.createRange(), left = canvas.getBoundingClientRect().left;
    text = Math.max(...words.map((el) => { range.selectNodeContents(el); return range.getBoundingClientRect().right - left; }));
  }
  const rowMiddle = () => { const r = row.getBoundingClientRect(); return r.top + r.height / 2 - canvas.getBoundingClientRect().top; };
  function draw() {
    gl.uniform2f(view.size, canvas.width / ratio, canvas.height / ratio); gl.uniform1f(view.ratio, ratio);
    gl.uniform2f(view.blob, blob.x, blob.y); gl.uniform2f(view.speed, blob.vx, blob.vy); gl.uniform1f(view.swell, blob.swell);
    gl.uniform1f(view.time, time); gl.uniform1f(view.text, text);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(ms) {
    if (lost) return;
    const dt = Math.min(ms - last, 34) / 1000; last = ms; time += dt;
    if (wander) aim(canvas.clientWidth * (0.6 + 0.3 * Math.sin(time * 0.7)), rowMiddle() + row.offsetHeight * 0.3 * Math.sin(time * 1.1));
    // A loose spring: the blob overshoots and wobbles into place
    blob.vx += ((blob.toX - blob.x) * 130 - blob.vx * 11) * dt; blob.vy += ((blob.toY - blob.y) * 130 - blob.vy * 11) * dt;
    blob.x += blob.vx * dt; blob.y += blob.vy * dt;
    blob.swell += (blob.toSwell - blob.swell) * (1 - Math.exp(-dt / 0.18));
    draw();
    frame = playing || ms < stopAt ? requestAnimationFrame(loop) : 0;
  }
  function aim(x, y) {
    blob.toX = x; blob.toY = y;
    if (!blob.toSwell && blob.swell < 0.05) { blob.x = x; blob.y = y; blob.vx = blob.vy = 0; } // a new blob rises where it is, not from the old spot
    blob.toSwell = 1;
  }

  layer.prepend(canvas);
  new ResizeObserver(() => {
    ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio)); canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    measure(); draw();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.hidden = true; });

  return {
    play(on, alone) {
      if (lost) return;
      wander = on && alone;
      if (on === playing) return;
      playing = on;
      if (!on) { stopAt = performance.now() + 1100; blob.toSwell = 0; return; } // keep flowing while the color wipes away
      measure();
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
    },
    move(x, y) { const box = canvas.getBoundingClientRect(); aim(x - box.left, y - box.top); },
    lift() { blob.toSwell = 0; },
  };
}
