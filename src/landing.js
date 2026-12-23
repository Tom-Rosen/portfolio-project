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
