import { mountCursor } from './cursor.js';
import './clips.js';
import './play.js';

mountCursor();

// The first time someone lands on the project list, the side panel shows itself for a moment, so they know it's there.
const side = document.querySelector('.home .side');
if (side && !sessionStorage.peeked && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  sessionStorage.peeked = 1;
  const tuck = () => side.classList.remove('is-peeking');
  side.classList.add('is-peeking');
  setTimeout(tuck, 2200);
  for (const type of ['wheel', 'keydown', 'pointerdown']) addEventListener(type, tuck, { once: true, passive: true }); // never in the way
}
