// Each flavor's color and art. It wipes in behind its own row, and with a mouse or keyboard it then opens up to the whole screen.
const DWELL = 180; // ms on a row before it opens, so passing over the rows doesn't flash the whole screen
const LINGER = 300; // ms it stays open after the mouse leaves the rows, so crossing the heading doesn't flicker
const REST = 140; // ms without scrolling before the row under the mouse counts again
const COVER = 750; // ms the old flavor stays put while the next one opens over it (as long as --from/--to take in landing.css)

// Returns { layers: { world: element }, light(row, on), settle() }. onOpen gets the open flavor's name, or ''.
export function mountFloods(section, rows, onOpen) {
  const canOpen = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches;
  const layers = {}, name = (row) => row.className.match(/world--(\w+)/)[1];
  for (const row of rows) {
    const layer = layers[name(row)] = document.createElement('div');
    layer.className = `flood flood--${name(row)}`;
  }
  const stack = document.createElement('div');
  stack.className = 'floods';
  stack.setAttribute('aria-hidden', 'true');
  stack.append(...Object.values(layers));
  section.prepend(stack);

  // Where each row sits, so its color can start from there
  new ResizeObserver(() => rows.forEach((row) => {
    layers[name(row)].style.setProperty('--row-top', `${row.offsetTop}px`);
    layers[name(row)].style.setProperty('--row-end', `${row.offsetTop + row.offsetHeight}px`);
  })).observe(section);

  const lit = new Set();
  let open = null, timer = 0, under = 0, soon = 0, still = 0, order = 0, moved = false;
  const settled = () => Math.abs(section.getBoundingClientRect().top) < innerHeight * 0.35; // the open color reaches 40% past the section (landing.css)

  function show(row) {
    clearTimeout(timer); timer = 0;
    if (row === open) return;
    clearTimeout(under);
    const old = open && layers[name(open)], next = row && layers[name(row)];
    for (const layer of Object.values(layers)) layer.classList.remove('is-under');
    if (old && next) { old.classList.add('is-under'); under = setTimeout(() => old.classList.remove('is-under'), COVER); }
    old?.classList.remove('is-open');
    if (next) { next.style.zIndex = ++order; next.classList.add('is-open'); }
    open = row;
    section.classList.toggle('is-open', !!row);
    onOpen(row ? name(row) : '');
  }
  function choose() {
    const row = rows.find((r) => lit.has(r) && r.matches(':hover')) ?? rows.find((r) => lit.has(r) && r.matches(':focus-visible'));
    if (!settled()) return show(null);
    if (still) return; // scrolling: rows slide past under the mouse, so keep what's open
    clearTimeout(timer); timer = 0;
    if (!row || !(moved || row.matches(':focus-visible'))) { if (open) timer = setTimeout(show, LINGER, null); }
    else if (open) show(row); // already full screen: switch right away
    else timer = setTimeout(show, DWELL, row);
  }
  // Scrolling the choices in under a resting mouse must not fill the screen: wait until the mouse moves
  if (canOpen) section.addEventListener('pointermove', (e) => {
    if (moved || e.pointerType !== 'mouse' || !settled()) return;
    moved = true; choose();
  });

  return {
    layers,
    light(row, on) {
      if (on === lit.has(row)) return;
      lit[on ? 'add' : 'delete'](row);
      layers[name(row)].classList.toggle('is-lit', on);
      if (canOpen) { clearTimeout(soon); soon = setTimeout(choose); } // once the next row has lit up too, when the mouse goes straight from one to another
    },
    settle() { // on every scroll
      if (!canOpen) return;
      clearTimeout(still); still = setTimeout(() => { still = 0; choose(); }, REST);
      if (settled()) return;
      moved = false;
      if (open || timer) show(null);
    },
  };
}

// Plain's art: clips of the work, playing side by side
export function mountReel(layer) {
  const reel = document.createElement('div');
  reel.className = 'reel';
  reel.innerHTML = ['madison-dynasty', 'alpine-dash', 'lightkeeper', 'crabventure', 'bee-there', 'alf']
    .map((clip) => `<video src="/work/${clip}.mp4" poster="/work/${clip}-play.webp" muted loop playsinline preload="none" tabindex="-1"></video>`).join('');
  layer.append(reel);
  const clips = [...reel.children];
  return { play(on) { for (const clip of clips) on ? clip.play().catch(() => {}) : clip.pause(); } }; // refused (low battery): the picture stays
}
