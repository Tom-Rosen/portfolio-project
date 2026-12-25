// Gameplay clips play by themselves while they're in view; on the project list they fade in over the picture.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const video of document.querySelectorAll('video')) {
    const play = () => video.play().catch(() => {}); // refused (low battery) or cut short: the picture stays
    const stop = () => video.pause();
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    video.addEventListener('pause', () => video.classList.remove('is-playing'));
    new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop()), { threshold: 0.4 }).observe(video);
  }
}
