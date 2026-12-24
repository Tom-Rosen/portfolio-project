// Shared by the wall and the row effects: WebGL on a canvas, and shader programs that fill it.
const vertex = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

// Returns the context, ready to draw one triangle that covers the canvas, or null without WebGL.
export function context(canvas, options) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power', ...options });
  if (gl) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  return gl;
}

// A canvas to lay under a row's text
export function rowCanvas() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  return { canvas, gl: context(canvas) };
}

// Returns { program, [uniform name]: location }, or null if it doesn't compile here.
export function build(gl, fragment, names) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('Canvas effect unavailable', gl.getProgramInfoLog(program)); return null; }
  return { program, ...Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)])) };
}
