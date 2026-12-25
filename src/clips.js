// Gameplay clips. On the project list they play over the picture on hover or focus; without a mouse, and on project pages, when in view.
const canHover = matchMedia('(hover: hover)').matches;

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const video of document.querySelectorAll('video')) {
    const play = () => video.play().catch(() => {}); // refused (low battery) or cut short: the picture stays
    const stop = () => video.pause();
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    video.addEventListener('pause', () => video.classList.remove('is-playing'));

    const link = video.closest('a');
    if (link && canHover) {
      link.addEventListener('pointerenter', play);
      link.addEventListener('pointerleave', stop);
      link.addEventListener('focus', play);
      link.addEventListener('blur', stop);
    } else {
      new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop()), { threshold: 0.6 }).observe(video);
    }
  }
}
