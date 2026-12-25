// Gameplay clips play by themselves while they're in view; on the project list they fade in over the picture.
// Those marked data-hover in the page wait for a hover or keyboard focus. Touch screens have no hover, so there they play in view too.
const canHover = matchMedia('(hover: hover)').matches;

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const video of document.querySelectorAll('video')) {
    const play = () => video.play().catch(() => {}); // refused (low battery) or cut short: the picture stays
    const stop = () => video.pause();
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    video.addEventListener('pause', () => video.classList.remove('is-playing'));

    if (canHover && 'hover' in video.dataset) {
      const link = video.closest('a');
      for (const on of ['pointerenter', 'focus']) link.addEventListener(on, play);
      for (const off of ['pointerleave', 'blur']) link.addEventListener(off, stop);
    } else {
      new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop()), { threshold: 0.4 }).observe(video);
    }
  }
}
