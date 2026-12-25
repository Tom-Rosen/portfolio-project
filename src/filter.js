const buttons = [...document.querySelectorAll('.filters button')];
const work = [...document.querySelectorAll('.work > li')];
const about = document.querySelector('.about'); // not a filter: it takes the place of the projects
const also = document.querySelector('.also');
const extras = [...also.querySelectorAll('li')];
const items = [...work, ...extras];
const status = document.querySelector('[role="status"]');

// A name lets the browser follow each project from its old place to its new one.
items.forEach((item, i) => { item.style.viewTransitionName = `project-${i}`; });

function show(filter) {
  for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.filter === filter);
  for (const item of items) item.hidden = !!filter && !item.dataset.tags.split(' ').includes(filter);
  const shown = work.filter((item) => !item.hidden);
  for (const item of work) item.classList.toggle('wide', shown.length % 2 === 1 && item === shown[0]); // an odd count would leave a gap
  about.hidden = filter !== 'about';
  also.hidden = extras.every((item) => item.hidden);
  // Picked from further down: start the new list from its top, right under the filters.
  const above = work[0].parentElement.getBoundingClientRect().top - buttons[0].parentElement.offsetHeight;
  if (above < 0) scrollBy(0, above);
  status.textContent = about.hidden ? `${items.filter((item) => !item.hidden).length} projects shown` : 'About me shown';
  history.replaceState(null, '', about.hidden ? location.pathname : '#about'); // so About can be linked to, and Back from the resume returns to it
}

if (location.hash === '#about') show('about');

for (const b of buttons) {
  b.addEventListener('click', () => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !document.startViewTransition) show(b.dataset.filter);
    else document.startViewTransition(() => show(b.dataset.filter)).ready.catch(() => {}); // a quick second click cuts the first animation short
  });
}
