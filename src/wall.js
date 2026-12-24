// The page background: a wall lit through a window, with leaves moving outside it.
// Drawn small and stretched (everything in it is soft), so it costs next to nothing.
const vertex = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 size, look; uniform float time, day; uniform sampler2D leaves;
out vec4 color;

// Blurred lookup: r = leaves close to the wall, g = leaves further away
float leaf(vec2 at, float blur, int channel) {
  float sum = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472;
    sum += textureLod(leaves, at + vec2(cos(a), sin(a)) * exp2(blur) / 1500.0, blur)[channel];
  }
  return sum / 6.0;
}
// Soft-edged bar: 1 inside, 0 outside
float span(float v, float from, float to, float soft) { return smoothstep(from - soft, from + soft, v) * (1.0 - smoothstep(to - soft, to + soft, v)); }

float window(vec2 w, float soft) {
  float light = span(w.x, 0.0, 1.02, soft) * span(w.y, 0.0, 1.5, soft);
  light *= 1.0 - span(w.x, 0.49, 0.53, soft * 0.8);
  return light * (1.0 - span(w.y, 0.48, 0.515, soft * 0.8)) * (1.0 - span(w.y, 0.985, 1.02, soft * 0.8));
}

void main() {
  vec2 at = gl_FragCoord.xy / size.y; // height = 1, y up
  float wide = size.x / size.y;
  float sunset = clamp(day - 1.0, 0.0, 1.0), night = smoothstep(0.35, 1.0, sunset), noon = min(day, 1.0);

  // The sun sinks as you scroll: the window slides across the wall and leans over
  float lean = mix(0.30, 0.52, noon);
  vec2 w = vec2(at.x - wide * 0.5 + (at.y - 0.5) * mix(0.34, 0.20, noon), at.y + (at.x - wide * 0.5) * lean);
  // The light follows the mouse. Leaves further from the wall slide further, like real shadows when the sun moves.
  vec2 follow = look * vec2(0.30, 0.12) * mix(1.0, mix(0.4, 0.8, night), noon); // calmer once there is text to read
  float soft = mix(0.022, 0.034, noon) + 0.02 * (1.0 - at.y);
  vec2 slide = vec2(mix(0.22, 0.42, noon) + 0.09 * night, mix(0.30, 0.46, noon) - 0.21 * night) - follow; // moonlight pools in the middle
  float light = window(w + slide, soft)
              + (window(w + slide + vec2(1.2, 0.0), soft * 1.2) + window(w + slide - vec2(1.2, 0.0), soft * 1.2)) * (1.0 - 0.6 * night);

  // A breeze: slow, never repeating, stronger at the tips
  float gust = sin(time * 0.31) * 0.6 + sin(time * 0.47 + 1.7) * 0.4;
  vec2 sway = vec2(gust + 0.35 * sin(time * 0.9 + at.y * 5.0), 0.5 * sin(time * 0.62 + at.x * 4.0)) * 0.012;
  float near = leaf((w - follow * 1.25) * 0.62 + sway + vec2(0.0, noon * 0.10), 2.6, 0);
  float far = leaf((w - follow * 1.9) * 0.50 - sway * 0.7 + vec2(0.37, noon * 0.05), 4.6, 1);
  light *= (1.0 - 0.88 * near) * (1.0 - 0.62 * far);

  vec3 shade = mix(vec3(0.855, 0.878, 0.890), vec3(0.890, 0.808, 0.745), noon);
  vec3 sun = mix(vec3(0.988, 0.972, 0.918), vec3(1.0, 0.898, 0.722), noon);
  shade = mix(mix(shade, vec3(0.53, 0.36, 0.40), smoothstep(0.0, 0.5, sunset)), vec3(0.052, 0.074, 0.130), night);
  sun = mix(mix(sun, vec3(0.93, 0.56, 0.37), smoothstep(0.0, 0.5, sunset)), vec3(0.255, 0.345, 0.500), night);
  shade *= 1.0 + 0.035 * (at.y - 0.5) - 0.02 * (at.x / wide - 0.5); // the room itself is a little uneven
  vec3 c = mix(shade, sun, light);
  c += vec3(0.022, 0.004, -0.018) * light * (1.0 - light) * 2.0 * (1.0 - night);     // edges of sunlight glow warm
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; // hides banding
  color = vec4(c, 1.0);
}`;

// Two sets of leafy branches in one tiling picture
function drawLeaves() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const branch = (color, x, y, angle, length, size) => {
    const bend = (rnd() - 0.5) * 0.9, steps = 11, path = new Path2D(), shape = new Path2D();
    path.moveTo(x, y);
    for (let i = 1; i <= steps; i++) {
      angle += bend / steps;
      x += Math.cos(angle) * length / steps; y += Math.sin(angle) * length / steps;
      path.lineTo(x, y);
      const l = size * (1.15 - 0.6 * i / steps) * (0.8 + rnd() * 0.4), a = angle + (i === steps ? 0 : (i % 2 ? 1 : -1) * (0.7 + rnd() * 0.45));
      const tip = [x + Math.cos(a) * l, y + Math.sin(a) * l], side = l * (0.24 + rnd() * 0.1);
      const mid = [x + Math.cos(a) * l * 0.42, y + Math.sin(a) * l * 0.42], nx = -Math.sin(a) * side, ny = Math.cos(a) * side;
      shape.moveTo(x, y); shape.quadraticCurveTo(mid[0] + nx, mid[1] + ny, ...tip); shape.quadraticCurveTo(mid[0] - nx, mid[1] - ny, x, y);
    }
    g.fillStyle = g.strokeStyle = color; g.lineWidth = 5;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.setTransform(1, 0, 0, 1, dx, dy); g.stroke(path); g.fill(shape); }
  };
  for (let i = 0; i < 6; i++) branch('#f00', rnd() * S, rnd() * S, 0.5 + rnd() * 1.1, 430 + rnd() * 160, 150);
  for (let i = 0; i < 8; i++) branch('#0f0', rnd() * S, rnd() * S, 0.3 + rnd() * 1.6, 400 + rnd() * 200, 170);
  return c;
}

// Returns { day(v): 0 = morning, 1 = late afternoon, 2 = moonlight; look(x, y): where the mouse is, -1 to 1, y up }, or null without WebGL (the CSS gradient stays).
export function mountWall(canvas, still, onLost) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.hidden = true; console.warn('Wall unavailable', gl.getProgramInfoLog(program)); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLeaves());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const [size, time, day, look] = ['size', 'time', 'day', 'look'].map((n) => gl.getUniformLocation(program, n));

  let now = still ? 0.45 : 0, goal = now, last = -1e9, lost = false;
  const eye = { x: 0, y: 0, toX: 0, toY: 0 };
  const draw = (ms) => {
    gl.uniform2f(size, canvas.width, canvas.height); gl.uniform1f(time, ms / 1000); gl.uniform1f(day, now); gl.uniform2f(look, eye.x, eye.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  new ResizeObserver(() => {
    const k = Math.min(1, 720 / Math.max(canvas.clientWidth, canvas.clientHeight));
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * k)); canvas.height = Math.max(1, Math.round(canvas.clientHeight * k));
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw(still ? 0 : performance.now());
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.hidden = true; onLost(); });

  const loop = (ms) => {
    if (lost) return;
    requestAnimationFrame(loop);
    const moving = Math.abs(goal - now) + Math.abs(eye.toX - eye.x) + Math.abs(eye.toY - eye.y) > 0.001;
    if (!moving && ms - last < 30) return; // the breeze is slow: 30 frames a second is plenty
    const dt = Math.min(ms - last, 100), slow = 1 - Math.exp(-dt / 320); last = ms;
    now += (goal - now) * (1 - Math.exp(-dt / 120));
    eye.x += (eye.toX - eye.x) * slow; eye.y += (eye.toY - eye.y) * slow;
    draw(ms);
  };
  if (!still) requestAnimationFrame(loop);
  return still ? null : { day: (v) => { goal = v; }, look: (x, y) => { eye.toX = x; eye.toY = y; } };
}
