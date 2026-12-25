// The diamond cursor, shared by the landing page and Plain. It glides after the mouse and grows over links.
export const cursor = document.createElement('div');
cursor.className = 'cursor';
cursor.setAttribute('aria-hidden', 'true');
cursor.innerHTML = '<span class="cursor-shape"><i></i></span><span class="cursor-label"></span>';

// onMove gets each mouse event; onGlide gets the drawn position, which trails behind the mouse.
export function mountCursor({ onMove, onGlide } = {}) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.body.append(cursor);
  const pos = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let frame = 0;
  const glide = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.22;

  const tick = () => {
    pos.x += (target.x - pos.x) * glide;
    pos.y += (target.y - pos.y) * glide;
    cursor.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translateY(-50%)`;
    onGlide?.(pos.x, pos.y);
    frame = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.1 ? requestAnimationFrame(tick) : 0;
  };

  // Show on the first mouse movement (the page may load with the mouse already over it), hide when it leaves the window.
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    target.x = e.clientX; target.y = e.clientY;
    if (!document.body.classList.contains('has-cursor')) {
      pos.x = target.x; pos.y = target.y;
      document.body.classList.add('has-cursor');
    }
    onMove?.(e);
    if (!frame) frame = requestAnimationFrame(tick);
  });
  document.documentElement.addEventListener('pointerleave', () => document.body.classList.remove('has-cursor'));

  // Links outside the landing page's choices make the diamond grow.
  addEventListener('pointerover', (e) => {
    cursor.classList.toggle('on-link', !!e.target.closest('a:not(.world), button'));
  });
}
