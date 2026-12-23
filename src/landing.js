const story = document.querySelector('.story');
const welcome = document.querySelector('.welcome');
const intro = document.querySelector('[data-reveal]');
const worlds = [...document.querySelectorAll('.world')];
const forte = document.querySelector('.forte');
const cue = document.querySelector('.cue');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);

// Wrap each word in a span (keeping <em> and spaces intact) so words can light up one by one.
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

function render() {
  const rect = story.getBoundingClientRect();
  const p = clamp(-rect.top / (rect.height - innerHeight));
  const stageH = innerHeight;

  // Phase 1 (0 to 30% of the story): "Welcome." slims down and rises to the top.
  const t = ease(clamp(p / 0.3));
  const h = welcome.offsetHeight;
  const targetH = Math.max(44, innerWidth * 0.045);
  const s = 1 - (1 - Math.min(1, targetH / h)) * t;
  const y = ((stageH - h) / 2) * (1 - t) + stageH * 0.13 * t;
  welcome.style.transform = `translate3d(0, ${y}px, 0) scale(${s})`;
  const from = innerWidth <= 640 ? 110 : 150; // narrow screens start taller, less wide
  welcome.style.fontStretch = `${from - (from - 100) * t}%`;

  cue.style.opacity = 1 - clamp(p / 0.06);

  // Phase 2 (30% to 92%): the intro lights up word by word.
  intro.style.opacity = clamp((p - 0.16) / 0.1);
  const start = 0.3, end = 0.92, span = (end - start) / words.length;
  words.forEach((w, i) => {
    const k = ease(clamp((p - (start + i * span)) / (span * 3)));
    w.style.opacity = 0.14 + 0.86 * k;
    w.style.filter = k < 1 ? `blur(${(1 - k) * 6}px)` : '';
    w.style.transform = `translateY(${(1 - k) * 0.25}em)`;
  });

  // "Choose your forte." stretches open as it rises into view.
  const f = ease(clamp((innerHeight - forte.getBoundingClientRect().top) / (innerHeight * 0.75)));
  forte.style.fontStretch = `${60 + 70 * f}%`;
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

// Email: copy the address on click (the mailto link still opens a mail app if there is one).
const email = document.querySelector('.email');
const status = document.querySelector('[role="status"]');
email.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(email.textContent.trim());
  } catch {
    return; // clipboard blocked: the mailto link still works
  }
  email.classList.add('is-copied');
  status.textContent = 'Email address copied';
  clearTimeout(email._t);
  email._t = setTimeout(() => { email.classList.remove('is-copied'); status.textContent = ''; }, 1800);
});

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
    frame = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.1 ? requestAnimationFrame(tick) : 0;
  };

  const move = (e) => {
    target.x = e.clientX; target.y = e.clientY;
    // Flip the label to the left side near the right edge so it never runs off screen.
    cursor.classList.toggle('flip', e.clientX > innerWidth - cursorLabel.offsetWidth - 60);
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
    });
    row.addEventListener('pointerleave', () => {
      delete cursor.dataset.world;
      cursor.classList.remove('has-label');
    });
  }
}

// Tranquil "under water": ease the ripple strength in on hover and back out on leave,
// then drop the filter entirely so the text is crisp at rest.
const tranquilRow = document.querySelector('.world--tranquil');
const tranquilName = tranquilRow.querySelector('.world-name');
const ripple = document.querySelector('#water feDisplacementMap');
const RIPPLE_MAX = 12;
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
// Follow the row's active state however it's triggered (mouse, keyboard focus, or the phone scroll highlight).
const wet = { hover: false, focus: false };
const syncWater = () => setWater(wet.hover || wet.focus || tranquilRow.classList.contains('is-active'));
tranquilRow.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { wet.hover = true; syncWater(); } });
tranquilRow.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { wet.hover = false; syncWater(); } });
tranquilRow.addEventListener('focus', () => { wet.focus = tranquilRow.matches(':focus-visible'); syncWater(); });
tranquilRow.addEventListener('blur', () => { wet.focus = false; syncWater(); });
new MutationObserver(syncWater).observe(tranquilRow, { attributes: true, attributeFilter: ['class'] });
