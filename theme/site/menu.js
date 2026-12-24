import {$} from './dom.js';

// The menu is always open beside the page, and folded above it on narrow screens.
export function initMenu() {
  const menu = $('.menu'),
    narrow = matchMedia('(max-width:1000px)'),
    fit = () => {
      menu.open = !narrow.matches;
    };
  fit();
  narrow.addEventListener('change', fit);
  // Shows the current entry in a long menu, but keeps the page itself at the top.
  $('nav [aria-current]')?.scrollIntoView({block: 'nearest'});
  if (!location.hash) scrollTo(0, 0);
}
