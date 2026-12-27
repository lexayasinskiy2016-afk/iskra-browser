'use strict';
// Часы новой вкладки: пять видов, все рисуются здесь.
const CLOCKS = { tiles: 'Плитки', ring: 'Кольцо', stack: 'Столбик', neon: 'Неон', dots: 'Точки' };
const CLOCK0 = { f: 'tiles', size: 100, sec: false, h12: false, color: '', date: true, sky: true };
const clk = () => { const c = D.settings.clock ||= {}; for (const k in CLOCK0) c[k] ??= CLOCK0[k]; if (!CLOCKS[c.f]) c.f = 'tiles'; return c; }; // виды часов из 2.6 больше не существуют
const GLYPH = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '001', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], ':': ['0', '1', '0', '1', '0'] };
const two = (x) => String(x).padStart(2, '0');
function timeOf(d, c) { const h = d.getHours(), H = c.h12 ? String(h % 12 || 12) : two(h); return { h: H, m: two(d.getMinutes()), s: two(d.getSeconds()), sec: c.sec, ap: c.h12 ? (h < 12 ? 'AM' : 'PM') : '', text: H + ':' + two(d.getMinutes()) + (c.sec ? ':' + two(d.getSeconds()) : '') }; }
// Обновляет часы внутри box. Плитки меняют только ту цифру, которая изменилась, и она прокатывается.
function drawClock(box, t, kind) {
  let k = box.firstElementChild; if (!k || !k.classList.contains('k-' + kind)) { k = el('i', { className: 'ck k-' + kind }); box.replaceChildren(k); }
  const ap = t.ap ? [el('small', { textContent: t.ap })] : [];
  if (kind === 'tiles') {
    if (k.dataset.n !== t.text.length + t.ap) { k.dataset.n = t.text.length + t.ap; k.replaceChildren(...[...t.text].map((c) => (c === ':' ? el('u') : el('span', {}, el('i', { textContent: c })))), ...ap); return; }
    [...t.text].forEach((c, i) => { const s = k.children[i], o = s.firstElementChild; if (!o || o.textContent === c) return; o.textContent = c; if (!calm()) o.animate([{ translate: '0 -75%', opacity: 0 }, {}], { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' }); });
  } else if (kind === 'ring') {
    if (!k.firstChild) { k.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" stroke="currentColor" stroke-width="3" opacity=".14"/><circle class="arc" cx="50" cy="50" r="46" pathLength="60" stroke="var(--cc,var(--accent))" stroke-width="4" stroke-linecap="round" stroke-dasharray="60" transform="rotate(-90 50 50)"/><g class="dotr" style="transform-origin:50px 50px"><circle cx="50" cy="4" r="4.500" fill="var(--cc,var(--accent))" stroke="#fff" stroke-width="1.500"/></g></svg>'; k.append(el('b')); }
    const s = +t.s, last = +(k.dataset.s ?? s), turn = +(k.dataset.t || 0) + (s < last ? 1 : 0); k.dataset.s = s; k.dataset.t = turn; // не отматывать точку назад на границе минуты
    k.querySelector('.arc').style.strokeDashoffset = 60 - s; k.querySelector('.dotr').style.transform = `rotate(${(turn * 60 + s) * 6}deg)`; k.lastChild.textContent = t.h + ':' + t.m;
  } else if (kind === 'stack') k.replaceChildren(el('b', { textContent: two(t.h) }), el('b', { textContent: t.m }), ...(t.sec || t.ap ? [el('small', { textContent: [t.sec && t.s, t.ap].filter(Boolean).join(' ') })] : []));
  else if (kind === 'neon') k.replaceChildren(t.text, ...ap);
  else { let x = 0, o = ''; for (const c of t.text) { const g = GLYPH[c], w = g[0].length; g.forEach((r, y) => [...r].forEach((b, i) => { if (b === '1' || c !== ':') o += `<circle cx="${x + i * 2 + 1}" cy="${y * 2 + 1}" r=".82"${b === '1' ? '' : ' class="of"'}/>`; })); x += w * 2 + 1.4; } k.innerHTML = `<svg viewBox="0 0 ${x - 1.4} 10">${o}</svg>`; k.append(...ap); }
}
function clockBox(v, box) {
  const face = el('button', { className: 'clock mine', type: 'button' }), day = el('div', { className: 'day mine' });
  if (!secret) face.title = tr('Нажмите, чтобы настроить часы');
  const show = () => {
    const c = clk(), d = new Date(), t = timeOf(d, c); drawClock(face, t, c.f); face.style.setProperty('--cs', c.size / 100); if (c.color) face.style.setProperty('--cc', c.color); else face.style.removeProperty('--cc');
    if (face.ariaLabel !== t.text) face.ariaLabel = t.text; const s = d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }), line = c.date ? s[0].toUpperCase() + s.slice(1) : ''; if (day.textContent !== line) day.textContent = line; day.classList.toggle('no', !line);
  };
  const tick = () => { if (!v.isConnected && v.dataset.up) return; v.dataset.up = 1; show(); if (!secret && new Date().getSeconds() === 0) v.sky?.(); setTimeout(tick, 1000 - Date.now() % 1000 + 5); };
  tick();
  face.onclick = () => {
    if (secret) return; const was = $('.cset', box); if (was) return was.remove();
    const c = clk(), put = (k, x) => { c[k] = x; save(); show(); if (k === 'sky') v.sky?.(); fill(); }, p = el('div', { className: 'cset' });
    const row = (t, x) => el('label', { className: 'set' }, el('span', {}, t), x), sw = (k, t) => row(t, el('input', { type: 'checkbox', checked: c[k], onchange: (e) => put(k, e.target.checked) }));
    const place = () => p.style.setProperty('--ct', day.offsetTop + day.offsetHeight + 10 + 'px');
    const fill = () => { p.replaceChildren(el('div', { className: 'cst' }, ...Object.entries(CLOCKS).map(([k, n]) => { const pv = el('span', { className: 'pv mine' }); drawClock(pv, { h: '10', m: '09', s: '40', text: '10:09', ap: '' }, k); return el('button', { type: 'button', className: c.f === k ? 'on' : '', onclick: () => put('f', k) }, pv, el('small', { textContent: n })); })),
      row('Размер', el('input', { type: 'range', min: 60, max: 160, step: 5, value: c.size, oninput: (e) => { c.size = +e.target.value; save(); show(); place(); } })), sw('sec', 'Секунды'), sw('h12', '12 часов (AM/PM)'), sw('date', 'Дата'), sw('sky', 'Погода'),
      row('Цвет', el('span', { className: 'cl' }, c.color ? el('button', { type: 'button', className: 'btn', textContent: 'Сбросить', onclick: () => put('color', '') }) : null, el('input', { type: 'color', value: c.color || '#ff8746', onchange: (e) => put('color', e.target.value) }))),
      el('div', { className: 'btns' }, el('button', { type: 'button', className: 'btn main', textContent: 'Готово', onclick: () => p.remove() }))); place(); };
    p.onkeydown = (e) => { if (e.key === 'Escape') p.remove(); }; day.after(p); fill();
  };
  return [face, day];
}

// ───────── карточки под поиском: погода, новое на сайтах, задачи
function widgets(v) {
  const box = el('div', { className: 'wid' }); if (secret) return box;
  const sky = el('button', { className: 'wsky', type: 'button', onclick: () => showHello() });
  v.sky = async () => { sky.hidden = !clk().sky; if (sky.hidden) return; const none = !D.weather?.city; if (none) { sky.hidden = !!D.weather?.no; sky.replaceChildren(el('b', { textContent: 'Погода' }), el('small', { textContent: 'Назовите город Огоньку' })); return; } const w = await weather() || (D.weather.now && Date.now() - D.weather.now.at < 3 * 3600e3 ? D.weather.now : null); if (!D.weather?.city) return; sky.replaceChildren(el('b', { textContent: w ? deg(w.t) : '—' }), el('small', { className: 'mine', textContent: D.weather.city + (w ? ': ' + tr(skyOf(w.c)) : '') })); };
  v.sky(); const hot = plural('watch').filter((w) => w.news?.length).slice(0, 2);
  box.append(sky, ...hot.map((w) => el('button', { type: 'button', className: 'mine', onclick: () => { w.news = []; save(); watchMark(); go(w.u); } }, el('b', { textContent: w.t }), el('small', { textContent: w.news[0] }))), ...(D.settings.tasks && D.tasks.length ? [tasksView()] : []));
  return box;
}

// ───────── меню по группам; в поиске Ctrl+K список остаётся полным
const GROUPS = [['page', 'globe', 'Эта страница'], ['media', 'sound', 'Видео и звук'], ['view', 'split', 'Вид'], ['study', 'book', 'Учёба'], ['more', 'tools', 'Инструменты и игры']];
function mainMenu() {
  const r = $('#menu').getBoundingClientRect(), x = r.right - 290, y = r.bottom + 4, all = actions().filter((a) => !a.sep), top = all.filter((a) => !a.g), last = top.filter((a) => a.end);
  const show = () => menu([...top.filter((a) => !a.end), { sep: true }, ...GROUPS.map(([g, ic, name]) => { const l = all.filter((a) => a.g === g); return l.length ? { icon: ic, label: name, note: '›', keep: true, run: () => menu([{ icon: 'back', label: 'Назад', keep: true, run: show }, { sep: true }, ...l], x, y) } : null; }).filter(Boolean), { sep: true }, ...last], x, y);
  show();
}
const wallBody = () => { const w = !secret && D.settings.look !== 'old' && wall.get(); document.body.classList.toggle('wallon', !!w); if (w) document.body.style.setProperty('--wall', `url(${w})`); else document.body.style.removeProperty('--wall'); };
$('#run').append(flame());
