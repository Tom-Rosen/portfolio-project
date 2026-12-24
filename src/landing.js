import { mountWall } from './wall.js';
import { mountWake } from './wake.js';
import { mountGrooves } from './grooves.js';

document.documentElement.classList.add('js'); // lets CSS hide the rows until they animate in
const story = document.querySelector('.story');
const welcome = document.querySelector('.welcome');
const intro = document.querySelector('[data-reveal]');
const worlds = [...document.querySelectorAll('.world')];
const forte = document.querySelector('.forte');
const section = document.querySelector('.worlds');
const reach = document.querySelector('.reach');
const reachEmail = reach.querySelector('.email');
const cue = document.querySelector('.cue');
const pass = document.querySelector('.pass');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
reduceMotion.addEventListener('change', () => location.reload()); // everything below is set up for one or the other

const root = document.documentElement;
const wall = mountWall(document.querySelector('.wall canvas'), reduceMotion.matches, () => root.classList.remove('has-night'));
root.classList.toggle('has-night', !!wall);
const tranquilRow = document.querySelector('.world--tranquil'), groovyRow = document.querySelector('.world--groovy');
const effects = reduceMotion.matches ? {} : { tranquil: mountWake(tranquilRow), groovy: mountGrooves(groovyRow) }; // moving art under the rows

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);

// Wrap each word in a span (keeping spaces and line breaks intact) so words can light up one by one.
function splitWords(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.append(part); continue; }
      const span = document.createElement('span');
      span.className = 'w';
      span.textContent = part;
      frag.append(span);
    }
    node.replaceWith(frag);
  }
  return [...el.querySelectorAll('.w')];
}

const words = splitWords(intro);

// "Welcome." and the email turn toward the mouse, around their own middle.
const tilt = { x: 0, y: 0, toX: 0, toY: 0, top: 0, scale: 1, amount: 1, email: 0, frame: 0, last: 0 };
const lean = (x, y) => `translate(${x * 2}%, ${y * -6}%) perspective(125vw) rotateX(${y * 14}deg) rotateY(${x * 9}deg) rotateZ(${x * y * -1.5}deg)`;
function placeWelcome() {
  const x = tilt.x * tilt.amount, y = tilt.y * tilt.amount;
  welcome.style.transform = `translate3d(0, ${tilt.top}px, 0) scale(${tilt.scale})` + (x || y
    ? ` translate(50%, 50%) ${lean(x, y)} translate(-50%, -50%)` : '');
}
function placeEmail() {
  const x = tilt.x * tilt.email, y = tilt.y * tilt.email;
  reachEmail.style.transform = x || y ? lean(x, y) : '';
}
function stepTilt(ms) {
  const k = 1 - Math.exp(-Math.min(ms - tilt.last, 50) / 160); tilt.last = ms;
  tilt.x += (tilt.toX - tilt.x) * k; tilt.y += (tilt.toY - tilt.y) * k;
  const done = Math.abs(tilt.toX - tilt.x) + Math.abs(tilt.toY - tilt.y) < 0.001;
  if (done) { tilt.x = tilt.toX; tilt.y = tilt.toY; }
  if (tilt.amount) placeWelcome();
  if (tilt.email) placeEmail();
  tilt.frame = done ? 0 : requestAnimationFrame(stepTilt);
}
// Mouse position from the middle of the window, -1 to 1, y up
function look(x, y) {
  tilt.toX = x; tilt.toY = y;
  wall?.look(x, y);
  if (!tilt.frame) { tilt.last = performance.now(); tilt.frame = requestAnimationFrame(stepTilt); }
}
if (!reduceMotion.matches) {
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') look(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => look(0, 0));
}

// The lines between the rows lag behind the scroll like loose string, then spring back.
const bow = { at: 0, speed: 0, scroll: 0, y: 0, last: 0, frame: 0 };
function stepBow(ms) {
  const dt = clamp((ms - bow.last) / 1000, 0.001, 0.034), down = clamp(innerWidth * 0.028, 14, 38), up = clamp(innerWidth * 0.011, 9, 18); // less room upward: the heading sits right above a line
  bow.scroll += ((scrollY - bow.y) / dt - bow.scroll) * (1 - Math.exp(-dt / 0.06)); // px per second, smoothed
  bow.y = scrollY; bow.last = ms;
  bow.speed += ((clamp(bow.scroll * 0.018, -up, down) - bow.at) * 190 - bow.speed * 11) * dt;
  bow.at = clamp(bow.at + bow.speed * dt, -up, 40);
  const done = Math.abs(bow.at) + Math.abs(bow.speed) / 20 + Math.abs(bow.scroll) / 100 < 0.15;
  if (done) bow.at = bow.speed = bow.scroll = 0;
  section.style.setProperty('--bow', `${bow.at.toFixed(2)}px`);
  bow.frame = done ? 0 : requestAnimationFrame(stepBow);
}

let badge = null; // the 3D badge, once it has loaded

function render() {
  // Measure everything before changing any styles, so the browser lays out the page once per frame.
  const rect = story.getBoundingClientRect();
  const forteTop = forte.getBoundingClientRect().top;
  const toGo = section.getBoundingClientRect().top; // how far the choices still have to travel
  const last = clamp(1 - reach.getBoundingClientRect().top / innerHeight); // 0 to 1 as the last screen rises
  const enters = worlds.map((w) => innerHeight - w.offsetTop + section.offsetTop); // where toGo stands when each row enters the screen
  const p = clamp(-rect.top / (rect.height - innerHeight));
  const stageH = innerHeight;
  const sunset = clamp((last - 0.12) / 0.58);
  wall?.day(clamp(-rect.top / rect.height) + sunset); // 0 morning, 1 late afternoon at the choices, 2 moonlight
  root.classList.toggle('is-night', sunset > 0.5);

  // Phase 1 (0 to 30% of the story): "Welcome." slims down and rises to the top.
  const t = ease(clamp(p / 0.3));
  const h = welcome.offsetHeight;
  const targetH = Math.max(44, innerWidth * 0.045);
  const s = 1 - (1 - Math.min(1, targetH / h)) * t;
  const y = ((stageH - h) / 2) * (1 - t) + stageH * 0.13 * t;
  Object.assign(tilt, { top: y, scale: s, amount: 1 - t }); // the tilt fades out as the word leaves the first screen
  placeWelcome();
  const from = innerWidth <= 640 ? 110 : 150; // narrow screens start taller, less wide
  welcome.style.fontStretch = `${from - (from - 100) * t}%`;

  cue.style.opacity = 1 - clamp(p / 0.06);

  // The pass drops in once "Welcome." is out of its way.
  const drop = ease(clamp((p - 0.1) / 0.16));
  pass.style.setProperty('--in', drop);
  badge?.place(drop);

  // Phase 2 (30% to 92%): the intro lights up word by word.
  intro.style.opacity = clamp((p - 0.08) / 0.1);
  const start = 0.3, end = 0.92, span = (end - start) / words.length;
  words.forEach((w, i) => {
    const k = ease(clamp((p - (start + i * span)) / (span * 3)));
    w.style.opacity = 0.14 + 0.86 * k;
    w.style.filter = k < 1 ? `blur(${(1 - k) * 6}px)` : '';
    w.style.transform = `translateY(${(1 - k) * 0.25}em)`;
  });

  // "Choose your forte." stretches open as it rises into view.
  const f = ease(clamp((innerHeight - forteTop) / (innerHeight * 0.75)));
  forte.style.fontStretch = `${60 + 70 * f}%`;

  // The email opens up the same way.
  reachEmail.style.setProperty('--open', `${55 + 35 * ease(clamp((last - 0.35) / 0.6))}%`);

  tilt.email = clamp((last - 0.35) / 0.6); // the tilt grows as the last screen arrives
  placeEmail();

  // Rows roll in over a curve: tipped back as they enter, flat once the section fills the screen.
  worlds.forEach((w, i) => w.style.setProperty('--tip', clamp(toGo / Math.max(1, enters[i])).toFixed(4)));
  if (toGo < innerHeight && !bow.frame) { bow.y = scrollY; bow.last = performance.now(); bow.frame = requestAnimationFrame(stepBow); }
}

// Scroll bar on the right: appears while scrolling, fades once the page rests. Dragging it works like the native one it replaces.
const progress = document.querySelector('.progress');
let progressRest = 0;
addEventListener('scroll', () => {
  progress.style.setProperty('--at', clamp(scrollY / (root.scrollHeight - innerHeight)));
  progress.classList.add('is-on');
  clearTimeout(progressRest);
  progressRest = setTimeout(() => progress.classList.remove('is-on'), 700);
}, { passive: true });
const dragProgress = (e) => {
  if (!(e.buttons & 1)) return;
  const r = progress.getBoundingClientRect();
  // the thumb is 10% of the track, so its middle travels from 5% to 95%
  scrollTo({ top: clamp(((e.clientY - r.top) / r.height - 0.05) / 0.9) * (root.scrollHeight - innerHeight), behavior: 'instant' });
};
progress.addEventListener('pointerdown', (e) => { e.preventDefault(); progress.setPointerCapture(e.pointerId); dragProgress(e); });
progress.addEventListener('pointermove', dragProgress);

// 3D badge: download right away, but build it only once the browser is idle, so "Welcome." stays smooth.
// Upright phones, reduced motion, data saver and devices without WebGL keep the drawn badge.
const drawnBadge = matchMedia('(max-width: 900px) and (orientation: portrait), (prefers-reduced-motion: reduce)');
async function loadBadge() {
  if (drawnBadge.matches || navigator.connection?.saveData) return;
  drawnBadge.removeEventListener('change', loadBadge);
  try {
    const { mountBadge } = await import('./badge.js');
    await document.fonts.ready;
    await new Promise((go) => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 200)));
    badge = await mountBadge(document.querySelector('.stage'), pass);
  } catch (e) {
    console.warn('3D badge unavailable, keeping the drawn one', e);
    return;
  }
  const sync = () => badge.enable(!drawnBadge.matches);
  drawnBadge.addEventListener('change', sync);
  sync();
  if (!reduceMotion.matches) render();
}

let queued = false;
const onScroll = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
};

if (!reduceMotion.matches) {
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  document.fonts.ready.then(render);
  render();
}
drawnBadge.addEventListener('change', loadBadge);
loadBadge();

// Rows rise in as they enter the screen.
const entry = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); entry.unobserve(e.target); }
}, { threshold: 0.2 });
worlds.forEach((w) => entry.observe(w));

// Touch screens have no hover: light up the row crossing the middle of the screen instead.
if (matchMedia('(hover: none)').matches) {
  const middle = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('is-active', e.isIntersecting);
  }, { rootMargin: '-45% 0px -45% 0px' });
  worlds.forEach((w) => middle.observe(w));
}

// Email links: with a mouse, a click copies the address (and only that); on touch the mail app opens as usual.
const status = document.querySelector('[role="status"]');
const finePointer = matchMedia('(pointer: fine)');
if (finePointer.matches) document.querySelector('.bar-email').textContent = 'Copy email'; // say what the click does
for (const link of document.querySelectorAll('a[href^="mailto:"]')) {
  link.addEventListener('click', async (e) => {
    if (!finePointer.matches) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(link.href.slice(7));
    } catch {
      location.href = link.href; // clipboard blocked: fall back to the mail app
      return;
    }
    status.textContent = 'Email address copied';
    if (link.classList.contains('email')) link.classList.add('is-copied');
    else { link.dataset.label ??= link.textContent; link.textContent = 'Copied'; }
    clearTimeout(link._t);
    link._t = setTimeout(() => {
      link.classList.remove('is-copied');
      if (link.dataset.label) link.textContent = link.dataset.label;
      status.textContent = '';
    }, 1800);
  });
}

// Custom cursor for the whole page. Edit these lines freely; one is picked at random on each hover.
const quips = {
  plain: [
    'No frills. Just facts.',
    'For the recruiter in a hurry.',
    'Zero fish were harmed.',
    'All killer, no filler.',
  ],
  tranquil: [
    'Deep breaths. The fish are friendly.',
    'Mind the lily pads.',
    'Calm, but interactive.',
    'Koi to meet you.',
  ],
  groovy: [
    'Drop the needle.',
    'Warning: may contain bops.',
    'Best with headphones.',
    'Side B hits different.',
  ],
};

const cursor = document.querySelector('.cursor');
const cursorLabel = cursor.querySelector('.cursor-label');

if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const pos = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let frame = 0, lastQuip = '';
  const glide = reduceMotion.matches ? 1 : 0.22;

  const tick = () => {
    pos.x += (target.x - pos.x) * glide;
    pos.y += (target.y - pos.y) * glide;
    cursor.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translateY(-50%)`;
    effects[cursor.dataset.world]?.move(pos.x, pos.y); // the drawn cursor makes the waves, not the faster mouse behind it
    frame = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.1 ? requestAnimationFrame(tick) : 0;
  };

  let preview = null; // the hovered row's preview art, so the label can keep clear of it
  const move = (e) => {
    target.x = e.clientX; target.y = e.clientY;
    // Flip the label to the left near the right edge (so it stays on screen) or when it would cover the preview art.
    const reach = e.clientX + cursorLabel.offsetWidth + 60;
    const p = preview?.getBoundingClientRect();
    // Always pass a real true/false: toggle(name, undefined) switches the class on every move.
    const labelShown = cursor.classList.contains('has-label');
    cursor.classList.toggle('flip', labelShown && (reach > innerWidth || (!!p && reach > p.left && e.clientX < p.right)));
    if (!frame) frame = requestAnimationFrame(tick);
  };

  // Show on the first mouse movement (the page may load with the mouse already over it), hide when it leaves the window.
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!document.body.classList.contains('has-cursor')) {
      pos.x = target.x = e.clientX; pos.y = target.y = e.clientY;
      document.body.classList.add('has-cursor');
    }
    move(e);
  });
  document.documentElement.addEventListener('pointerleave', () => document.body.classList.remove('has-cursor'));

  // Links outside the choices make the diamond grow.
  addEventListener('pointerover', (e) => {
    cursor.classList.toggle('on-link', !!e.target.closest('a:not(.world)'));
  });

  for (const row of worlds) {
    const world = row.className.match(/world--(\w+)/)[1];
    row.addEventListener('pointerenter', () => {
      const options = quips[world].filter((q) => q !== lastQuip);
      lastQuip = options[Math.floor(Math.random() * options.length)];
      cursorLabel.textContent = lastQuip;
      cursor.dataset.world = world;
      cursor.classList.add('has-label');
      preview = row.querySelector('.world-preview');
    });
    row.addEventListener('pointerleave', () => {
      delete cursor.dataset.world;
      effects[world]?.lift();
      preview = null;
      cursor.classList.remove('has-label');
    });
  }
}

// Tranquil "under water": ease the ripple strength in on hover and back out on leave,
// then drop the filter entirely so the text is crisp at rest.
const tranquilName = tranquilRow.querySelector('.world-name');
const ripple = document.querySelector('#water feDisplacementMap');
const RIPPLE_MAX = 18;
let rippleNow = 0, rippleTarget = 0, rippleFrame = 0;

function stepRipple() {
  rippleNow += (rippleTarget - rippleNow) * 0.08;
  if (Math.abs(rippleTarget - rippleNow) < 0.05) rippleNow = rippleTarget;
  ripple.setAttribute('scale', rippleNow.toFixed(2));
  tranquilName.classList.toggle('is-wet', rippleNow > 0);
  rippleFrame = rippleNow === rippleTarget ? 0 : requestAnimationFrame(stepRipple);
}
function setWater(on) {
  if (reduceMotion.matches) return;
  rippleTarget = on ? RIPPLE_MAX : 0;
  if (!rippleFrame) rippleFrame = requestAnimationFrame(stepRipple);
}
// Follow a row's active state however it's triggered: mouse, or "alone" (keyboard focus, or the phone scroll highlight).
function watchRow(row, change) {
  let hover = false, focus = false, seen = false;
  const sync = () => { const alone = seen && !hover && (focus || row.classList.contains('is-active')); change(hover || alone, alone); };
  const point = (on) => (e) => { if (e.pointerType === 'mouse') { hover = on; sync(); } };
  row.addEventListener('pointerenter', point(true));
  row.addEventListener('pointerleave', point(false));
  row.addEventListener('focus', () => { focus = row.matches(':focus-visible'); sync(); });
  row.addEventListener('blur', () => { focus = false; sync(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(row); // a focused row can be scrolled away
  new MutationObserver(sync).observe(row, { attributes: true, attributeFilter: ['class'] });
}
watchRow(tranquilRow, (on, alone) => { setWater(on); effects.tranquil?.drift(alone); }); // no mouse to make waves: the water stirs itself
watchRow(groovyRow, (on, alone) => effects.groovy?.play(on, alone));
