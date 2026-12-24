// The filters on the page with all levels. The chosen ones are kept in the address, so that a filtered list can be shared.
import {$, $$} from './dom.js';

export function initLevelList() {
  if (!$('#grid')) return;
  const levels = $$('#grid a'),
    buttons = $$('.filter button'),
    count = $('#count'),
    hint = count.textContent;
  const pressed = b => b.getAttribute('aria-pressed') === 'true';
  const chosen = key => buttons.filter(b => b.dataset[key] && pressed(b)).map(b => b.dataset[key]);

  const apply = () => {
    const kinds = chosen('kind'),
      pieces = chosen('piece');
    // Any of the kinds, but all of the pieces.
    const fits = a =>
      (!kinds.length || kinds.includes(a.dataset.kind)) && pieces.every(p => a.dataset.pieces.split(' ').includes(p));
    for (const a of levels) a.hidden = !fits(a);
    const n = levels.filter(a => !a.hidden).length;
    count.textContent =
      kinds.length || pieces.length
        ? `${n} level${n === 1 ? '' : 's'}${pieces.length > 1 ? ' with all of these' : ''}`
        : hint;
    history.replaceState(null, '', '#' + [...kinds, ...pieces].map(encodeURIComponent).join('+'));
  };

  const wanted = fromAddress();
  for (const b of buttons) {
    if (wanted.includes(b.dataset.piece ?? b.dataset.kind)) b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', !pressed(b));
      apply();
    });
  }
  if (buttons.some(pressed)) apply();
}

function fromAddress() {
  try {
    return location.hash.slice(1).split('+').map(decodeURIComponent);
  } catch {
    return [];
  } // a mangled link
}
