// Every file of our own that a page, stylesheet or script points to must exist, or it would go live broken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SITE = 'https://tom-rosen-portfolio.vercel.app';
const inside = (dir, end) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(end)).map((f) => join(dir, f));
const found = (path) => ['public', '.'].some((root) => existsSync(join(root, path.endsWith('/') ? `${path}index.html` : path)));

test('no page points to a missing file', () => {
  const pages = ['index.html', ...['plain', 'tranquil', 'groovy', 'public/games'].flatMap((dir) => inside(dir, 'index.html'))];
  const missing = [];
  let checked = 0;
  const check = (from, path) => { checked++; if (!found(path)) missing.push(`${from} -> ${path}`); };

  for (const page of pages) {
    for (const [, link] of readFileSync(page, 'utf8').matchAll(/\s(?:src|href|poster|content)="([^"]+)"/g)) {
      const path = link.replace(SITE, '').split(/[?#]/)[0];
      if (path.startsWith('/')) check(page, path);
      else if (page.startsWith('public') && /^[\w./-]+\.(js|css|png|svg)$/.test(path)) check(page, join(dirname(page).replace('public', ''), path));
    }
  }
  for (const css of inside('src', '.css')) for (const [, path] of readFileSync(css, 'utf8').matchAll(/url\("(\/[^"]+)"\)/g)) check(css, path);
  const reel = readFileSync('src/floods.js', 'utf8').match(/reel\.innerHTML = \[(.+)\]/)[1];
  for (const [, clip] of reel.matchAll(/'([^']+)'/g)) for (const end of ['.mp4', '-play.webp']) check('src/floods.js', `/work/${clip}${end}`);

  assert.ok(checked > 100, `only ${checked} links found: did the pages change shape?`);
  assert.deepEqual(missing, []);
});
