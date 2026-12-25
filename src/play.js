// "Play it here" swaps the main picture for the game. On touch screens the link just opens the game full screen.
const link = document.querySelector('.play');

if (link && matchMedia('(pointer: fine)').matches) {
  const picture = document.querySelector('.project > img');
  const label = link.textContent;
  const [w, h] = link.dataset.size.split(' ').map(Number);
  let frame = null;

  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // opening in a new tab
    e.preventDefault();
    if (frame) { // removing the game also stops its sound
      frame.replaceWith(picture);
      frame = null;
      link.textContent = label;
      return;
    }
    const game = document.createElement('iframe');
    Object.assign(game, { src: link.href, title: document.querySelector('h1').textContent, width: w, height: h });
    game.addEventListener('load', () => {
      game.contentWindow.focus(); // so the keys reach the game
      // Keys a game ignores would scroll this page instead. Lightkeeper is long enough to need its own scrolling.
      const page = game.contentDocument.documentElement;
      game.contentWindow.addEventListener('keydown', (e) => {
        if (/^( |Arrow.*)$/.test(e.key) && page.scrollHeight <= page.clientHeight) e.preventDefault();
      });
    });
    game.addEventListener('pointerenter', () => document.body.classList.remove('has-cursor')); // the game has its own cursor

    frame = document.createElement('div');
    frame.className = 'frame';
    frame.style.setProperty('--ratio', w / h);
    frame.append(game);
    // Each game is drawn at the size it was made for, then scaled to fit.
    new ResizeObserver(([e]) => { game.style.transform = `scale(${e.contentRect.width / w})`; }).observe(frame);
    picture.replaceWith(frame);
    frame.scrollIntoView({ block: 'nearest' });
    link.textContent = 'Stop playing';
  });
}
