// The search box, and the two fields that take a level number.
// index.js, written by the build, defines INDEX ([title, slug, icon, kind, summary, other words]) and LEVELS (all numbers).
/* global INDEX, LEVELS */
import {$} from './dom.js';
import uFuzzy from './ufuzzy.js';

const MOST = 8;
// A word may have one letter wrong, missing, extra or swapped; the words may run together, as in "bountyhunt".
const fuzzy = new uFuzzy({intraMode: 1});
const finds = (text, query) => fuzzy.search([text, text.replace(/ /g, '')], query, true)[0]?.length > 0;

export function initSearch() {
  for (const id of ['jump', 'stuck'])
    $('#' + id)?.addEventListener('submit', e => {
      e.preventDefault();
      openLevel($('input', e.target));
    });
  const input = $('#q'),
    hits = $('#hits');
  let links = [],
    chosen = 0;

  const mark = () => links.forEach((a, i) => a.setAttribute('aria-selected', i === chosen));
  const show = () => {
    const query = q => q.toLowerCase().trim().split(/\s+/).filter(Boolean),
      words = query(input.value);
    links = words.length ? find(input.value, words) : [];
    const near = words.length && !links.length ? closest(input.value) : [];
    if (near.length) links = near;
    chosen = 0;
    hits.replaceChildren(...(near.length ? [para('Did you mean...')] : []), ...links);
    if (words.length && !links.length)
      hits.append(para('Nothing found. Try the name of a piece, an event or a level number.'));
    hits.classList.toggle('on', words.length > 0);
    input.setAttribute('aria-expanded', words.length > 0);
    mark();
  };
  const move = by => {
    chosen = (chosen + by + links.length) % (links.length || 1);
    mark();
    links[chosen]?.scrollIntoView({block: 'nearest'});
  };

  input.addEventListener('input', show);
  input.addEventListener('focus', () => input.value && show());
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'Enter') links[chosen]?.click();
    else if (e.key === 'Escape') hits.classList.remove('on');
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.find')) hits.classList.remove('on');
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      input.focus();
    }
  });
}

function openLevel(input) {
  const n = +input.value.replace(/\D/g, '');
  if (LEVELS.includes(n)) {
    location.href = `level-${n}.html`;
    return;
  }
  input.setCustomValidity(n ? `There is no page for level ${n} yet.` : 'Type the number of a level.');
  input.reportValidity();
  input.oninput = () => input.setCustomValidity('');
}

// Best matches first: the title starts with the first word, the title has all words, the other words do, any text does.
function find(text, words) {
  const rank = ([title, , , , summary, also]) => {
    if (!finds(`${title} ${also} ${summary}`, text)) return Infinity;
    return title.toLowerCase().startsWith(words[0]) ? 0 : finds(title, text) ? 1 : finds(also, text) ? 2 : 3;
  };
  const level = +(text.match(/\d+/)?.[0] ?? NaN);
  const entries = INDEX.map(e => [rank(e), e])
    .filter(([r]) => r < Infinity)
    .sort((a, b) => a[0] - b[0])
    .slice(0, MOST);
  return [
    ...(LEVELS.includes(level)
      ? [hit(`level-${level}.html`, 'img/cat-o.svg', `Level ${level}`, 'Board and solution')]
      : []),
    ...entries.map(([, [title, slug, icon, kind, summary]]) =>
      hit(`${slug}.html`, icon || 'img/cat-b.svg', title, `${kind}. ${summary}`),
    ),
  ];
}

// For "Did you mean...": the titles a few letters off what was typed, when nothing matched.
function closest(text) {
  const typed = text.toLowerCase().replace(/\s+/g, ''),
    near = INDEX.map(e => [typos(typed, e[0].toLowerCase().replace(/\s+/g, '')), e])
      .filter(([d]) => d <= Math.max(1, Math.floor(typed.length / 3)))
      .sort((a, b) => a[0] - b[0])
      .slice(0, 3);
  return near.map(([, [title, slug, icon, kind, summary]]) =>
    hit(`${slug}.html`, icon || 'img/cat-b.svg', title, `${kind}. ${summary}`),
  );
}

// The number of single-letter changes, missing, extra or swapped letters between two words.
function typos(a, b) {
  const d = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

const para = textContent => Object.assign(document.createElement('p'), {textContent});

function hit(href, icon, title, detail) {
  const a = Object.assign(document.createElement('a'), {href, role: 'option'}),
    text = document.createElement('span');
  text.append(title, Object.assign(document.createElement('small'), {textContent: detail}));
  a.append(Object.assign(document.createElement('img'), {src: icon, alt: ''}), text);
  return a;
}
