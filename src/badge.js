// The 3D event pass. Loaded on its own after the landing page, so it never delays the first screen.
// Units: the badge is 2 wide and 3 tall, its top edge is y = 0, the wall is behind it.
import * as THREE from 'three';
import { createLanyard } from './badge-physics.js';

export async function mountBadge(stage, pass) {
  const canvas = document.createElement('canvas');
  canvas.className = 'badge-3d';
  canvas.setAttribute('aria-hidden', 'true'); // the same facts are real text in .pass
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // No tone mapping: the wall seen through the plastic must match the page color exactly
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  // The canvas floats over the page. The scene is lit as if it hung on a wall in the page color; this turns "looks like the wall"
  // into real transparency, so the page color matches exactly and page text shows behind the badge and through its plastic.
  const PAGE = '#ededea';
  const seeThrough = (sh) => {
    const c = [1, 3, 5].map((i) => (parseInt(PAGE.slice(i, i + 2), 16) / 255).toFixed(5));
    sh.fragmentShader = sh.fragmentShader.replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
      if (linearToOutputTexel(vec4(0.5)).r > 0.6) { // only when drawing to the screen, not into the buffer the plastic looks through
        vec3 page = vec3(${c}), seen = clamp(gl_FragColor.rgb, 0.0, 1.0), part = seen / page;
        float a = max(gl_FragColor.a, 1.0 - min(part.r, min(part.g, part.b)));
        gl_FragColor = vec4(max(seen - page * (1.0 - a), 0.0), a);
      }`);
  };
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

  /* ---------- Studio: what the plastic and metal reflect ---------- */
  function studio() {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(0.34), side: THREE.BackSide })));
    const panel = (w, h, pos, power) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(power), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m);
    };
    // A window up and to the left, split into panes, so its reflection reads as a window
    for (const x of [-1, 1]) for (const y of [-1, 1]) panel(1.35, 2.2, [-3.6 + x * 0.75, 3 + y * 1.2, 9], 7);
    panel(1.1, 9, [9, 1, 3], 10);     // tall strip light, right
    panel(8, 2.5, [0, 10, 1], 7);     // overhead
    panel(1.5, 8, [-10, 0, -1], 5);   // rim light, left
    panel(0.9, 9, [6.7, 1, 6], 5);     // slim strip, catches the film when it turns
    // Dark flags: without something black to reflect, metal just looks gray
    panel(3, 9, [5.5, 0, 8], 0.02);
    panel(12, 3, [0, -8, 5], 0.05);
    panel(2.5, 9, [-9, 1, 5], 0.03);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(room, 0.015).texture;
    pmrem.dispose();
    return tex;
  }
  scene.environment = studio();

  // One softbox, sampled as several lights: shadows are crisp near contact and melt away with distance, like real ones
  const KEY = new THREE.Vector3(-3.4, 5.2, 7.5), lights = [];
  const spots = [[0, 0], [1, 0.35], [-0.35, 1], [-1, -0.35], [0.35, -1]];
  for (const [a, b] of spots) {
    const l = new THREE.DirectionalLight(0xffffff, 1.65 / spots.length);
    l.position.set(KEY.x + a * 1.5, KEY.y + b * 1.5, KEY.z);
    l.target.position.set(0, -1, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(768, 768);
    Object.assign(l.shadow.camera, { left: -5, right: 5, top: 4.4, bottom: -4.4, near: 1, far: 18 });
    l.shadow.radius = 6; l.shadow.blurSamples = 10; l.shadow.bias = -0.004; // enough that the wall never shadows itself
    scene.add(l, l.target); lights.push(l);
  }
  // Wall painted the exact page color, darkened only by missing light. Opaque, so the plastic can see (and bend) the shadows on it.
  const full = lights.reduce((sum, l) => sum + l.intensity * l.position.clone().sub(l.target.position).normalize().z, 0) / Math.PI;
  const shade = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const ground = new THREE.Color(PAGE);
  shade.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `float lost = clamp(1.0 - reflectedLight.directDiffuse.r / ${full.toFixed(5)}, 0.0, 1.0);
      gl_FragColor = vec4(vec3(${ground.toArray().map((c) => c.toFixed(5))}) * (1.0 - vec3(0.45) * lost), 0.0);`);
    seeThrough(sh);
  };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), shade);
  wall.position.z = -0.5;
  wall.receiveShadow = true;
  scene.add(wall);

  /* ---------- Procedural surface detail ---------- */
  // Smooth tiling noise, 0 to 1
  function noise(cells, seed) {
    const r = (x, y) => { const n = Math.sin((x % cells) * 127.1 + (y % cells) * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
    const s = (t) => t * t * (3 - 2 * t);
    return (u, v) => {
      const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j);
      return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b;
    };
  }
  const repeating = (t, x = 1, y = 1) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  function dataTexture(size, fn) {
    const d = new Uint16Array(size * size * 4), half = THREE.DataUtils.toHalfFloat; // 8 bits would show as steps in the glare
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const c = fn(i / size, j / size, 1 / size);
      d.set([half(c[0]), half(c[1]), half(c[2]), half(1)], (j * size + i) * 4);
    }
    const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }
  const normalMap = (size, h, strength) => dataTexture(size, (u, v, e) => {
    const dx = (h((u + 1 - e) % 1, v) - h((u + e) % 1, v)) * strength, dy = (h(u, (v + 1 - e) % 1) - h(u, (v + e) % 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [dx / l / 2 + 0.5, dy / l / 2 + 0.5, 1 / l / 2 + 0.5];
  });

  const n3 = noise(3, 1), n7 = noise(7, 2), n90 = noise(90, 3);
  const waves = repeating(normalMap(256, (u, v) => n3(u, v) + n7(u, v) * 0.3, 5));   // soft vinyl never lies flat

  // Handling marks: smudges plus hairline scratches (read from the green channel as roughness)
  function wear() {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(0,60,0)'; g.fillRect(0, 0, 1024, 1024);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 22; i++) {
      const x = rnd() * 1024, y = rnd() * 1024, r = 40 + rnd() * 130, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,190,0,${0.12 + rnd() * 0.25})`); gr.addColorStop(1, 'rgba(0,190,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 150; i++) {
      const x = rnd() * 1024, y = rnd() * 1024, a = rnd() * 6.3, l = 15 + rnd() * 130;
      g.strokeStyle = `rgba(0,255,0,${0.15 + rnd() * 0.4})`; g.lineWidth = 0.5 + rnd();
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + 6, y + Math.sin(a) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    return repeating(new THREE.CanvasTexture(c));
  }

  /* ---------- Materials ---------- */
  // Thin film: the base lets the paper through untouched (so text stays sharp), the clear coat carries the reflections
  const film = new THREE.MeshPhysicalMaterial({
    color: 0xfcfcfc, roughness: 0, transmission: 1, ior: 1.04, thickness: 0,
    clearcoat: 1, clearcoatRoughness: 0.35, clearcoatRoughnessMap: wear(),
    clearcoatNormalMap: waves, clearcoatNormalScale: new THREE.Vector2(0.9, 0.9),
  });
  // Thick molded vinyl: bends what is behind it
  const vinyl = new THREE.MeshPhysicalMaterial({
    color: 0xfafcfd, roughness: 0.03, transmission: 1, ior: 1.42, thickness: 0.07,
    attenuationColor: new THREE.Color(0xc4d3da), attenuationDistance: 1.6,
    clearcoat: 1, clearcoatRoughness: 0.05, clearcoatNormalMap: waves, clearcoatNormalScale: new THREE.Vector2(0.6, 0.6),
  });
  film.onBeforeCompile = vinyl.onBeforeCompile = seeThrough;
  const steel = new THREE.MeshStandardMaterial({
    color: 0xc9cacd, metalness: 1, roughness: 0.2,
    normalMap: repeating(normalMap(256, (u, v) => n7(u, v) + n90(u, v) * 0.05, 1.2)), normalScale: new THREE.Vector2(0.25, 0.25),
  });
  const TAU = Math.PI * 2;
  const weave = (u, v) => { // ribbed lanyard webbing: fat cross ribs, each crossed by fine threads
    const rib = Math.abs(Math.sin(v * 8 * Math.PI)), th = Math.abs(Math.sin((u * 14 + Math.floor(v * 8) * 0.5) * Math.PI));
    return rib ** 0.6 * (0.75 + 0.25 * th);
  };
  const cloth = new THREE.MeshPhysicalMaterial({
    color: 0x141416, roughness: 0.6, sheen: 0.9, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x6d6d78),
    normalMap: repeating(normalMap(256, weave, 3), 1, 1), normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const thread = new THREE.MeshStandardMaterial({ color: 0x4a4a50, roughness: 0.7 });

  /* ---------- Printed card ---------- */
  async function print() {
    const url = '/fonts/anybody-var-latin.woff2';
    // One face per width: a single stretch value pins the variable font's width axis, in every browser
    await Promise.all([['Pass Wide', '900', '110%'], ['Pass', '100 900', '100%']].map(async ([name, weight, stretch]) =>
      document.fonts.add(await new FontFace(name, `url(${url})`, { weight, stretch }).load())));
    await document.fonts.load('500 74px "DM Mono"');
    const W = 1620, H = 2160, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), pad = 108;
    g.fillStyle = '#fcfcf9'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#121212'; g.textBaseline = 'alphabetic';
    g.font = '900 366px "Pass Wide"'; g.letterSpacing = '-16px';
    g.fillText('Tom', pad - 8, 390); g.fillText('Rosen', pad - 8, 692);
    g.letterSpacing = '-0.5px';
    let y = 1385;
    for (const fact of pass.querySelectorAll('.pass-facts div')) {
      const [label, value] = [...fact.children].map((el) => el.textContent);
      g.font = '500 74px "DM Mono"'; g.fillStyle = '#4a4a46'; g.fillText(label, pad, y);
      g.font = '700 80px Pass'; g.fillStyle = '#121212';
      let line = '';
      for (const word of value.split(' ')) {
        const longer = line ? `${line} ${word}` : word;
        if (line && g.measureText(longer).width > W - pad * 2 - 385) { g.fillText(line, pad + 385, y); y += 92; line = word; } else line = longer;
      }
      g.fillText(line, pad + 385, y); y += 92;
      y += 42;
    }
    let x = pad; g.font = '700 70px Pass';
    const tags = [...pass.querySelectorAll('.pass-tags li')].map((li) => li.textContent), colors = ['#121212', '#0d6b60', '#d6246e'];
    for (const [i, t] of tags.entries()) {
      const w = g.measureText(t).width + 80;
      g.fillStyle = colors[i % 3]; g.beginPath(); g.roundRect(x, 1918, w, 122, 61); g.fill();
      g.fillStyle = '#fff'; g.fillText(t, x + 40, 2004); x += w + 18;
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  /* ---------- Geometry helpers ---------- */
  // The whole badge has a slight curl, growing toward the bottom, plus a faint twist
  const curl = (x, y) => (0.05 * x * x + 0.018 * x) * Math.min(1, Math.max(0, -y / 3)) * 1.2;
  function warp(geo, extra = () => 0) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + curl(p.getX(i), p.getY(i)) + extra(p.getX(i), p.getY(i)));
    geo.computeVertexNormals();
    return geo;
  }
  // Tube whose radius changes along its length
  function taperedTube(points, radius, closed = false, seg = 90) {
    const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, seg, 1, 18, closed);
    const p = geo.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      for (let j = 0; j <= 18; j++) {
        const k = i * 19 + j, r = radius(i / seg);
        p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }
  // Flat woven strap with rounded edges, following `points`; `side(i, T)` gives its width direction.
  // Pass the geometry back in to bend an existing strap instead of building a new one.
  const edge = [-1, -0.97, -0.5, 0, 0.5, 0.97, 1];
  const section = [...edge.map((x) => [x, Math.abs(x) === 1 ? 0.35 : 1]), ...edge.slice().reverse().map((x) => [x, Math.abs(x) === 1 ? -0.35 : -1])];
  section.push(section[0]);
  function ribbon(points, side, geo = null, w = 0.155, t = 0.02) {
    const last = points.length - 1, R = section.length;
    if (!geo) {
      const uv = [], idx = [];
      let len = 0;
      points.forEach((c, i) => {
        if (i) len += c.distanceTo(points[i - 1]);
        for (const [a] of section) uv.push(a / 2 + 0.5, len / w);
        if (i) for (let j = 0; j < R - 1; j++) { const a = (i - 1) * R + j, b = i * R + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      });
      for (const base of [0, last * R]) for (let j = 1; j < R - 2; j++) idx.push(base, base + j, base + j + 1);
      geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(points.length * R * 3), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
    }
    const pos = geo.attributes.position, T = V(0, 0), S = V(0, 0), N = V(0, 0);
    points.forEach((c, i) => {
      T.copy(points[Math.min(i + 1, last)]).sub(points[Math.max(i - 1, 0)]).normalize();
      S.copy(side(i / last, T)); S.addScaledVector(T, -S.dot(T)).normalize();
      N.crossVectors(S, T);
      section.forEach(([a, b], j) => pos.setXYZ(i * R + j,
        c.x + S.x * a * w / 2 + N.x * b * t / 2, c.y + S.y * a * w / 2 + N.y * b * t / 2, c.z + S.z * a * w / 2 + N.z * b * t / 2));
    });
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }
  const mesh = (geo, mat, parent, cast = true, receive = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
  };

  /* ---------- Badge ---------- */
  const rig = new THREE.Group(), badge = new THREE.Group(), clasp = new THREE.Group(), loop = new THREE.Group();
  scene.add(rig);
  const SLOT_TOP = -0.135;
  // Three hinged pieces: the sewn loop (turns on the ring), the metal (turns in the slot) and the badge. Each group's origin is its hinge.
  rig.add(badge, clasp, loop);
  const card = new THREE.Group(); card.position.y = -SLOT_TOP; badge.add(card);

  const outline = (hw, top, bottom, r) => {
    const s = new THREE.Shape();
    s.moveTo(-hw + r, top); s.lineTo(hw - r, top); s.absarc(hw - r, top - r, r, Math.PI / 2, 0, true);
    s.lineTo(hw, bottom + r); s.absarc(hw - r, bottom + r, r, 0, -Math.PI / 2, true);
    s.lineTo(-hw + r, bottom); s.absarc(-hw + r, bottom + r, r, -Math.PI / 2, -Math.PI, true);
    s.lineTo(-hw, top - r); s.absarc(-hw + r, top - r, r, Math.PI, Math.PI / 2, true);
    return s;
  };

  // Header: one solid welded sheet with two holes and the slot
  const HEAD = -0.43;
  {
    const s = new THREE.Shape(), r = 0.13;
    s.moveTo(-1, HEAD); s.lineTo(1, HEAD); s.lineTo(1, -r); s.absarc(1 - r, -r, r, 0, Math.PI / 2, false);
    s.lineTo(-1 + r, 0); s.absarc(-1 + r, -r, r, Math.PI / 2, Math.PI, false); s.closePath();
    for (const x of [-0.71, 0.71]) s.holes.push(new THREE.Path().absarc(x, -0.2, 0.072, 0, TAU, true));
    const slot = new THREE.Path(), h = 0.055;
    slot.absarc(-0.2, SLOT_TOP - h, h, Math.PI / 2, Math.PI * 1.5, false); slot.absarc(0.2, SLOT_TOP - h, h, -Math.PI / 2, Math.PI / 2, false); slot.closePath();
    s.holes.push(slot);
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 4, curveSegments: 28 }).translate(0, 0, -0.01), vinyl, card, false);
  }
  // Molded lip all the way round
  {
    const pts = outline(0.985, -0.015, -2.985, 0.12).getSpacedPoints(260).slice(0, -1).map((p) => V(p.x, p.y));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 420, 0.027, 12, true);
    mesh(warp(g), vinyl, card);
    // Inner weld line, just inside the lip
    const inner = outline(0.925, HEAD - 0.035, -2.925, 0.07).getSpacedPoints(220).slice(0, -1).map((p) => V(p.x, p.y, 0.036));
    mesh(warp(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inner, true), 360, 0.009, 8, true)), vinyl, card, false);
  }
  // Zip seam under the header
  for (const [y, r] of [[HEAD + 0.03, 0.014], [HEAD, 0.02], [HEAD - 0.035, 0.012]]) {
    mesh(warp(new THREE.TubeGeometry(new THREE.LineCurve3(V(-0.97, y, 0.012), V(0.97, y, 0.012)), 60, r, 10)), vinyl, card);
  }
  // Front and back film of the pocket. The front bulges over the card.
  const pocket = (z, bulge) => {
    const g = new THREE.PlaneGeometry(2, 2.55, 56, 72).translate(0, -1.71, z), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // follow the rounded bottom corners
      const k = Math.max(0, -2.865 - p.getY(i)) / 0.12;
      p.setX(i, p.getX(i) * (0.985 - 0.12 * (1 - Math.sqrt(Math.max(0, 1 - k * k)))));
    }
    return warp(g, (x, y) => {
      const edge = (1 - x * x) * Math.min(1, (HEAD - y) * 2.2) * Math.min(1, (y + 2.99) * 2.2);
      return bulge * Math.max(0, edge) * (0.75 + 0.5 * n3((x + 1) / 2, -y / 3));
    });
  };
  mesh(pocket(0.02, 0.05), film, card, false, false);

  const paper = new THREE.MeshPhysicalMaterial({
    color: 0xf8f5f4, roughness: 0.85, specularIntensity: 0.35,
    normalMap: repeating(normalMap(256, (u, v) => n90(u, v), 0.35), 5, 7), normalScale: new THREE.Vector2(0.25, 0.25),
  });
  const stock = new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 0.9 });
  mesh(warp(new THREE.BoxGeometry(1.8, 2.4, 0.014, 30, 40, 1).translate(0.006, -1.705, -0.006), (x, y) => 0.012 * n3((x + 1) / 2, -y / 3)),
    [stock, stock, stock, stock, paper, stock], card);

  /* ---------- Clasp, ring and strap ---------- */
  // A snap hook through the slot. It must sit across the sheet, so it is turned side-on like a real one.
  const RING = 0.495, metal = new THREE.Group(), sewn = new THREE.Group();
  metal.position.y = -SLOT_TOP; clasp.add(metal);
  sewn.position.y = -RING; loop.add(sewn);
  const hook = new THREE.Group(); hook.rotation.y = 0.95; metal.add(hook);
  mesh(taperedTube([V(0, 0.2), V(-0.025, 0.165), V(-0.078, 0.09), V(-0.1, 0), V(-0.083, -0.09), V(-0.03, -0.155), V(0.035, -0.155), V(0.083, -0.1), V(0.097, -0.035)],
    (t) => 0.04 - 0.016 * Math.min(1, t * 2.2) + 0.003 * Math.max(0, t - 0.6)), steel, hook);
  mesh(new THREE.SphereGeometry(0.026, 20, 14).translate(0.097, -0.03, 0), steel, hook);
  mesh(taperedTube([V(0.012, 0.165), V(0.062, 0.1), V(0.094, 0.03), V(0.098, -0.03)], (t) => 0.021 - 0.004 * t, false, 30), steel, hook); // spring gate
  mesh(taperedTube([V(0.07, 0.085), V(0.105, 0.1), V(0.128, 0.128)], (t) => 0.013 + 0.007 * t, false, 16), steel, hook);              // thumb lever
  mesh(new THREE.SphereGeometry(0.02, 16, 12).translate(0.128, 0.128, 0), steel, hook);
  // Swivel barrel
  mesh(new THREE.LatheGeometry([[0.001, 0.15], [0.04, 0.155], [0.052, 0.175], [0.052, 0.205], [0.04, 0.22], [0.028, 0.228], [0.028, 0.248], [0.05, 0.256], [0.058, 0.272], [0.058, 0.298], [0.046, 0.314], [0.001, 0.322]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 40), steel, metal);
  // D-ring
  mesh(taperedTube([V(-0.085, 0.495), V(0.085, 0.495), V(0.118, 0.47), V(0.122, 0.41), V(0.09, 0.335), V(0, 0.3), V(-0.09, 0.335), V(-0.122, 0.41), V(-0.118, 0.47)], () => 0.023, true, 140), steel, metal);

  const straight = () => V(1, 0, 0);
  // The strap folds around the ring's bar and is sewn back on itself
  const fold = [];
  for (let i = 0; i <= 14; i++) fold.push(V(0, 0.84 - i / 14 * 0.345, 0.037 + 0.004 * Math.sin(i / 14 * Math.PI)));
  for (let i = 1; i < 14; i++) { const a = i / 14 * Math.PI; fold.push(V(0, 0.495 - Math.sin(a) * 0.037, Math.cos(a) * 0.037)); }
  for (let i = 0; i <= 14; i++) fold.push(V(0, 0.495 + i / 14 * 0.33, -0.037));
  mesh(ribbon(fold, straight), cloth, sewn);
  const stitches = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0042, 0.011, 3, 8).rotateZ(Math.PI / 2 + 0.12), thread, 28);
  [0.63, 0.655, 0.785, 0.81].forEach((y, row) => { for (let i = 0; i < 7; i++) stitches.setMatrixAt(row * 7 + i, new THREE.Matrix4().setPosition((i - 3) * 0.02, y, 0.0495)); });
  sewn.add(stitches);
  // The two arms are re-laid along the simulated strap every frame
  const lanyard = createLanyard();
  const FRONT = V(0, 0, 1), across = V(0, 0);
  const arms = [-1, 1].map((s, n) => {
    const knots = Array.from({ length: lanyard.ARM + 1 }, () => V(0, 0));
    const curve = new THREE.CatmullRomCurve3(knots, false, 'centripetal');
    const arm = { mesh: null, lay() {
      knots.forEach((k, i) => k.fromArray(lanyard.points[i === lanyard.ARM ? lanyard.J : n * lanyard.ARM + i]));
      knots[lanyard.ARM].x -= s * 0.014; knots[lanyard.ARM].z += s * 0.012; // side by side inside the sewn loop
      const pts = Array.from({ length: 49 }, (_, i) => curve.getPoint(i / 48));
      // Flat to the viewer at the loop, with a lazy twist higher up
      return ribbon(pts, (t, T) => across.crossVectors(FRONT, T).negate().applyAxisAngle(T, s * 0.5 * Math.sin((1 - t) * 2.4)), arm.mesh?.geometry);
    } };
    return arm;
  });

  /* ---------- Framing: line the 3D badge up with the .pass box, so CSS still decides its size and place ---------- */
  const box = pass.querySelector('.pass-card');
  let sharpness = Math.min(devicePixelRatio, 2);
  function resize() {
    const spill = Math.round(box.offsetWidth * 0.6); // room below the intro for the shadow
    const w = stage.clientWidth, h = stage.clientHeight + spill, unit = 2 / box.offsetWidth, focus = box.offsetTop + 0.85 / unit;
    if (!w || !box.offsetWidth) return;
    canvas.style.height = `${h}px`;
    renderer.setPixelRatio(sharpness);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, -0.85, h * unit / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    // Slide the picture instead of the camera, so the badge is seen straight on wherever it hangs
    camera.setViewOffset(w, h, w / 2 - pass.offsetLeft, h / 2 - focus, w, h);
    lanyard.layout(box.offsetTop * unit);
  }

  /* ---------- Motion ---------- */
  const timer = new THREE.Timer(); timer.connect(document);
  let onScreen = true, enabled = true, lost = false, running = false, frames = 0, spent = 0;

  // Stand a piece on its hinge: `top` is where its other end points, `front` where its face looks
  const basis = new THREE.Matrix4(), X = V(0, 0), Y = V(0, 0), Z = V(0, 0);
  function stand(group, at, top, front) {
    group.position.fromArray(at);
    Y.fromArray(top).sub(group.position).normalize();
    X.crossVectors(Y, front).normalize(); Z.crossVectors(X, Y);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
  }
  const face = V(0, 0), half = V(0, 0);
  function draw(dt = 0) {
    lanyard.step(dt);
    const { points, J, R, S } = lanyard, f = lanyard.frame();
    rig.visible = !lanyard.gone;
    badge.position.fromArray(points[S]);
    face.fromArray(f.front);
    badge.quaternion.setFromRotationMatrix(basis.makeBasis(X.fromArray(f.right), Y.fromArray(f.up), face));
    stand(clasp, points[S], points[R], half.copy(FRONT).multiplyScalar(0.55).addScaledVector(face, 0.45)); // the swivel takes up part of the turn
    stand(loop, points[R], points[J], FRONT);
    arms.forEach((arm) => { const geo = arm.lay(); if (!arm.mesh) { arm.mesh = mesh(geo, cloth, rig); arm.mesh.frustumCulled = false; } });
    renderer.render(scene, camera);
  }
  function frame() {
    timer.update();
    draw(timer.getDelta());
    // Slow device: trade sharpness for smooth motion, one step at a time
    const d = timer.getDelta();
    if (d < 0.1) { frames++; spent += d; }
    if (frames === 45) {
      if (spent / frames > 0.021 && sharpness > 1) { sharpness = Math.max(1, sharpness - 0.5); resize(); draw(); }
      frames = spent = 0;
    }
    if (lanyard.gone) sync(); // this frame drew the empty wall, so it is safe to stop
  }
  // Only draw while there is something to see
  function sync() {
    const want = enabled && onScreen && (lanyard.shown || !lanyard.gone);
    if (want === running) return;
    running = want; frames = spent = 0;
    if (want) timer.update(); // forget the time spent stopped
    renderer.setAnimationLoop(want ? frame : null);
  }

  /* ---------- Grab and throw ---------- */
  const grip = new THREE.Mesh(new THREE.PlaneGeometry(2, 3).translate(0, -1.5, 0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  grip.visible = false; card.add(grip); // never drawn; raycasts still hit it
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), hand = new THREE.Plane(FRONT, -0.4), spot = V(0, 0);
  const aim = (e) => {
    const b = canvas.getBoundingClientRect();
    pointer.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(pointer, camera);
  };
  const inHand = () => ray.ray.intersectPlane(hand, spot).toArray(); // held a little off the wall
  const over = () => (enabled && lanyard.shown ? ray.intersectObject(grip, false)[0] : undefined);
  const mood = (name) => { if (document.body.dataset.badge !== name) document.body.dataset.badge = name; }; // the cursor styles read this
  let finger = null;
  function letGo() { finger = null; lanyard.release(); mood(''); }

  stage.addEventListener('pointerdown', (e) => {
    if (e.button || finger !== null || e.target.closest('a')) return;
    aim(e);
    const hit = over();
    if (!hit) return;
    e.preventDefault(); // no text selection while dragging
    finger = e.pointerId;
    stage.setPointerCapture(finger);
    const { x, y } = card.worldToLocal(hit.point);
    lanyard.grab(x, y, inHand());
    mood('held');
  });
  addEventListener('pointermove', (e) => {
    lanyard.lean.x = e.clientX / innerWidth * 2 - 1; lanyard.lean.y = e.clientY / innerHeight * 2 - 1;
    if (!running) return;
    if (finger === null) { if (e.pointerType === 'mouse') { aim(e); mood(over() ? 'near' : ''); } return; }
    if (e.pointerId !== finger) return;
    aim(e); lanyard.drag(inHand());
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, (e) => { if (e.pointerId === finger) letGo(); });
  addEventListener('blur', letGo);
  let scrolled = scrollY;
  addEventListener('scroll', () => { lanyard.nudge((scrollY - scrolled) * 0.03); scrolled = scrollY; }, { passive: true }); // scrolling stirs the air

  paper.map = await print();
  resize();
  await renderer.compileAsync(scene, camera);
  // Draw it once in view, so shaders, textures and shadow maps are on the graphics card before anyone scrolls to it
  lanyard.show(true); lanyard.reset(); draw();
  lanyard.show(false); lanyard.reset(); draw();
  stage.append(canvas);
  stage.classList.add('has-3d');

  new ResizeObserver(() => { if (enabled) { resize(); draw(); } }).observe(stage);
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (!onScreen) { letGo(); lanyard.reset(); } // nobody is looking: jump to the final pose
    sync();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => { lost = true; api.enable(false); }); // the drawn badge takes over for good

  const api = {
    /** v: 0 to 1, how far the intro has scrolled in. The gap between the two limits stops flicker at the edge. */
    place(v) {
      if (lanyard.shown ? v < 0.3 : v > 0.5) {
        lanyard.show(!lanyard.shown);
        if (!lanyard.shown) letGo();
        if (!onScreen) { lanyard.reset(); if (enabled) draw(); }
      }
      sync();
    },
    enable(on) { on &&= !lost; enabled = on; stage.classList.toggle('has-3d', on); if (on) { resize(); draw(); } else letGo(); sync(); },
  };
  return api;
}
