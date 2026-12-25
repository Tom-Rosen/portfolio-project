// Gameplay clips play by themselves while they're in view; on the project list they fade in over the picture.
// Those marked data-hover in the page wait for a hover or keyboard focus. Touch screens have no hover, so there they play in view too.
const canHover = matchMedia('(hover: hover)').matches;

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
  const button = document.querySelector('.pause'); // project list only; project pages have the video's own controls
  const clips = [];
  let paused = false;

  for (const video of document.querySelectorAll('video')) {
    let wanted = false, byHand = false; // byHand: the visitor paused it, so it stays paused until they press play
    const update = () => {
      if (wanted && !paused && !byHand) video.play().catch(() => {}); // refused (low battery) or cut short: the picture stays
      else video.pause();
    };
    const play = () => { wanted = true; update(); };
    const stop = () => { wanted = false; update(); };
    clips.push(update);
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    video.addEventListener('play', () => { byHand = false; });
    video.addEventListener('pause', () => {
      video.classList.remove('is-playing');
      if (video.controls && wanted && video.paused && !document.hidden) byHand = true; // hidden: some browsers pause clips in background tabs
    });

    if (canHover && 'hover' in video.dataset) {
      const link = video.closest('a');
      for (const on of ['pointerenter', 'focus']) link.addEventListener(on, play);
      for (const off of ['pointerleave', 'blur']) link.addEventListener(off, stop);
    } else {
      new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop()), { threshold: 0.4 }).observe(video);
    }
  }

  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => {
      paused = !paused;
      button.textContent = paused ? 'Play videos' : 'Pause videos';
      for (const update of clips) update();
    });
  }
}
