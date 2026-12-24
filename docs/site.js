const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }};

// ---------- finding things ----------
function toLevel(text, input) {
  const n = +String(text).replace(/\D/g, '');
  if (LEVELS.includes(n)) location.href = `level-${n}.html`;
  else { input.setCustomValidity(n ? `There is no page for level ${n} yet.` : 'Type the number of a level.'); input.reportValidity(); input.oninput = () => input.setCustomValidity(''); }
}
for (const id of ['jump', 'stuck']) $('#' + id)?.addEventListener('submit', e => { e.preventDefault(); const i = $('input', e.target); toLevel(i.value, i); });
{
  const q = $('#q'), hits = $('#hits'); let at = 0, links = [];
  const line = (href, icon, title, small) => { const a = document.createElement('a'); a.href = href; a.role = 'option'; a.append(Object.assign(document.createElement('img'), {src: icon || 'img/cat-b.svg?v=bf8a6390', alt: ''})); const s = document.createElement('span'); s.append(title, Object.assign(document.createElement('small'), {textContent: small})); a.append(s); return a; };
  const show = () => {
    const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean); hits.replaceChildren();
    const number = q.value.match(/\d+/), found = [];
    if (number && LEVELS.includes(+number[0])) found.push(line(`level-${+number[0]}.html`, 'img/cat-o.svg?v=66802439', `Level ${+number[0]}`, 'Board and solution'));
    if (words.length) INDEX.map(e => {
      const [t, , , , s, also] = e, title = t.toLowerCase(), all = `${title} ${also} ${s}`.toLowerCase();
      return [words.every(w => all.includes(w)) ? (title.startsWith(words[0]) ? 0 : words.every(w => title.includes(w)) ? 1 : words.every(w => also.toLowerCase().includes(w)) ? 2 : 3) : 9, e];
    }).filter(e => e[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).forEach(([, [t, slug, icon, kind, s]]) => found.push(line(slug + '.html', icon, t, `${kind}. ${s}`)));
    links = found; at = 0; hits.append(...found);
    if (words.length && !found.length) hits.append(Object.assign(document.createElement('p'), {textContent: 'Nothing found. Try the name of a piece, an event or a level number.'}));
    hits.classList.toggle('on', words.length > 0); q.setAttribute('aria-expanded', words.length > 0); mark();
  };
  const mark = () => links.forEach((a, i) => a.setAttribute('aria-selected', i === at));
  q.addEventListener('input', show); q.addEventListener('focus', () => q.value && show());
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % (links.length || 1); mark(); links[at]?.scrollIntoView({block: 'nearest'}); }
    else if (e.key === 'Enter') links[at]?.click(); else if (e.key === 'Escape') { hits.classList.remove('on'); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.find')) hits.classList.remove('on'); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
}
{ const menu = $('.menu'), narrow = matchMedia('(max-width:1000px)'), fit = () => { menu.open = !narrow.matches; }; fit(); narrow.addEventListener('change', fit); $('nav [aria-current]')?.scrollIntoView({block: 'nearest'}); scrollTo(0, scrollY && !location.hash ? 0 : scrollY); }

// ---------- sound ----------
{ const b = $('#sound'), show = () => { b.setAttribute('aria-pressed', sound.on); b.title = sound.on ? 'Sound is on' : 'Sound is off'; }; show(); b.addEventListener('click', () => { sound.on = !sound.on; show(); play('tap'); }); }
for (const b of $$('[data-sound]')) b.addEventListener('click', () => { if (!sound.on) $('#sound').click(); play(b.dataset.sound); });

// ---------- boards to play with ----------
for (const el of $$('.demo')) {
  const hint = $('.hint', el), text = hint.innerHTML, use = $('.use', el), tool = el.dataset.tool;
  const p = new Player($('.stage', el), JSON.parse(el.dataset.board), {done: s => {
    el.classList.toggle('won', s === 'won');
    if (s === 'won') hint.textContent = 'Great! Every cat is home.';
    if (s === 'lost') hint.textContent = 'Out of time! An angry cat waited too long. Start again and take it first.';
  }});
  const ready = () => { el.classList.remove('aim'); if (use) use.disabled = false; };
  use?.addEventListener('click', () => { p.tool = tool; el.classList.add('aim'); use.disabled = true; hint.textContent = {balloon: 'Now tap the cat you want to take away.', churu: 'Now tap the hole you want to take away.', rocket: 'Now tap the tile you want to knock off.'}[tool]; });
  p.used = () => { el.classList.remove('aim'); if (!p.over) hint.textContent = 'Good. Now clear the board.'; };
  $('.again', el).addEventListener('click', () => { p.tool = null; p.reset(); el.classList.remove('won'); hint.innerHTML = text; ready(); });
}

// ---------- all levels ----------
if ($('#grid')) {
  const all = $$('#grid a'), buttons = $$('.filter button'), count = $('#count'), first = count.textContent;
  const apply = () => {
    const on = k => buttons.filter(b => b.dataset[k] && b.getAttribute('aria-pressed') === 'true').map(b => b.dataset[k]), kinds = on('kind'), has = on('piece');
    let n = 0; for (const a of all) { const ok = (!kinds.length || kinds.includes(a.dataset.k)) && has.every(p => a.dataset.p.split(' ').includes(p)); a.hidden = !ok; n += ok; }
    count.textContent = kinds.length || has.length ? `${n} level${n === 1 ? '' : 's'}${has.length > 1 ? ' with all of these' : ''}` : first;
    history.replaceState(null, '', '#' + [...kinds, ...has].map(encodeURIComponent).join('+'));
  };
  const wanted = location.hash.slice(1).split('+').map(decodeURIComponent);
  buttons.forEach(b => { if (wanted.includes(b.dataset.piece ?? b.dataset.kind)) b.setAttribute('aria-pressed', 'true'); b.addEventListener('click', () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); apply(); }); });
  if (location.hash && !document.getElementById(location.hash.slice(1))) apply();
}

// ---------- one level ----------
function level({board, kind, solution}) {
  const p = new Player($('#solve .stage'), board, {kind, play: false, label: 'The board of this level'});
  const now = $('#now'), at = $('#at'), list = $('#list'), run = $('#run'), mine = $('#mine'); let step = 0, timer = null, own = null;
  const way = d => { const out = []; for (const [r, c] of d) { const w = r < 0 ? 'up' : r > 0 ? 'down' : c < 0 ? 'left' : 'right'; const l = out.at(-1); l?.[0] === w ? l[1]++ : out.push([w, 1]); } return out.map(([w, n]) => `${w} ${n}`).join(', '); };
  const states = [new Game(board)], says = [];
  for (const {h, d} of solution ?? []) {
    const g = new Game(states.at(-1).b);
    const before = g.left, o = g.b.holes[h], name = NAMES[o.k[0]], k = o.k, sand = o.sand; g.drag(h, d); const n = before - g.left;
    states.push(g); says.push({k, sand, text: `${sand ? 'Sand' : (o.k[1] || k[1] ? 'Starry ' + name : name[0].toUpperCase() + name.slice(1))}: ${way(d)}`, more: n ? ` (${n} cat${n > 1 ? 's' : ''}${o.gone ? ', done' : ''})` : ''});
  }
  const mini = s => s.sand ? '' : `<img src="img/cat-${s.k[0]}.svg?v=3b035239" alt="">`;
  const show = (n, forward = false) => {
    step = Math.max(0, Math.min(n, says.length)); const arrow = () => p.arrow(step < says.length ? solution[step].p : null);
    if (forward && step) { p.arrow(); p.run(states[step - 1], solution[step - 1], arrow); } else { p.show(states[step]); arrow(); }
    now.innerHTML = step < says.length ? `<small>Step ${step + 1} of ${says.length}</small><br>${mini(says[step])}${says[step].text}` : 'Great! Every cat is home.';
    at.value = step; $('#back').disabled = !step; $('#next').disabled = step === says.length;
    $$('li', list).forEach((l, i) => l.classList.toggle('on', i === step));
  };
  const stop = () => { clearInterval(timer); timer = null; run.textContent = 'Play'; };
  const steps = $('.steps');
  if (solution) {
    list.innerHTML = says.map(s => `<li>${mini(s)}${s.text}${s.more}</li>`).join(''); at.max = says.length;
    list.insertAdjacentHTML('beforebegin', '<h2 id="steps">Every step</h2><p>The number is how many cells to drag. One line is one drag, round the corners without letting go.</p>');
    list.addEventListener('click', e => { const i = $$('li', list).indexOf(e.target.closest('li')); if (i >= 0) { stop(); show(i); $('#solve').scrollIntoView({block: 'start'}); } });
    $('#back').onclick = () => { stop(); show(step - 1); }; $('#next').onclick = () => { stop(); show(step + 1, true); }; at.oninput = () => { stop(); show(+at.value); };
    run.onclick = () => { if (timer) return stop(); if (step === says.length) show(0); run.textContent = 'Pause'; timer = setInterval(() => { show(step + 1, true); if (step === says.length) stop(); }, 1100); };
    addEventListener('keydown', e => { if (own || /INPUT/.test(document.activeElement.tagName)) return; if (e.key === 'ArrowRight') $('#next').click(); if (e.key === 'ArrowLeft') $('#back').click(); });
    show(0);
  } else steps.hidden = true;
  mine.onclick = () => {
    stop(); if (p.turn) { p.stop(); show(step); } const stage = $('#solve .stage');
    if (own) { clearInterval(own.clock); own = null; stage.replaceChildren(p.svg); steps.hidden = !solution; mine.textContent = 'Try it yourself'; return; }
    own = new Player(stage, board, {kind, done: s => { mine.textContent = s === 'won' ? 'Great! Back to the solution' : s === 'lost' ? 'Out of time! Back to the solution' : solution ? 'Back to the solution' : 'Put it away'; }});
    steps.hidden = true; mine.textContent = solution ? 'Back to the solution' : 'Put it away';
  };
}
