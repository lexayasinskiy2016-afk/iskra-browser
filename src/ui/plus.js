'use strict';
// Живой фон, своя тема, карточки, конспект и игровой режим.
const btn2 = (t, fn, main) => el('button', { className: 'btn' + (main ? ' main' : ''), textContent: t, onclick: fn });
const plural = (l) => D[l] ||= [];

// ───────── живой фон стартовой страницы
const LIVE = { none: 'Нет', sparks: 'Искры', snow: 'Снег', rain: 'Дождь', stars: 'Звёзды', space: 'Космос' };
function live(cv, kind) {
  if (kind === 'sparks') return sparks(cv);
  const g = cv.getContext('2d'), R = Math.random, N = { snow: 130, rain: 150, stars: 170, space: 260 }[kind]; if (!N) return;
  const born = (any) => ({ x: R(), y: any ? R() : -0.03, z: 0.25 + R() * 0.75, a: R() * 7 });
  const ps = Array.from({ length: N }, () => born(true)); let last = 0, shot = null;
  const frame = (t) => {
    if (!cv.isConnected) return;
    requestAnimationFrame(frame);
    if (t - last < 32 || document.hidden || gaming) return;
    const dt = Math.min(3, (t - last) / 33); last = t;
    const w = cv.clientWidth, h = cv.clientHeight, dark = document.documentElement.style.colorScheme === 'dark' || cv.parentElement.classList.contains('wall');
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.fillStyle = g.strokeStyle = dark ? '#ffffff' : '#5d86a3'; g.lineCap = 'round';
    ps.forEach((p, i) => {
      if (kind === 'snow') { p.y += 0.0022 * p.z * dt; p.a += 0.02 * dt; g.globalAlpha = 0.25 + p.z * 0.6; g.beginPath(); g.arc((p.x + Math.sin(p.a) * 0.012) * w, p.y * h, p.z * 3, 0, 7); g.fill(); if (p.y > 1.03) ps[i] = born(); }
      if (kind === 'rain') { p.y += 0.028 * p.z * dt; g.globalAlpha = p.z * 0.32; g.lineWidth = p.z * 1.6; g.beginPath(); g.moveTo(p.x * w, p.y * h); g.lineTo(p.x * w - 3, p.y * h + 22 * p.z); g.stroke(); if (p.y > 1.03) ps[i] = born(); }
      if (kind === 'stars') { p.a += 0.03 * dt; g.globalAlpha = 0.15 + p.z * 0.6 * (0.5 + 0.5 * Math.sin(p.a)); g.beginPath(); g.arc(p.x * w, p.y * h, p.z * 1.5, 0, 7); g.fill(); }
      if (kind === 'space') { p.z -= 0.006 * dt; if (p.z < 0.03) { ps[i] = { x: R(), y: R(), z: 1, a: 0 }; return; } const x = w / 2 + (p.x - 0.5) * w / p.z * 0.6, y = h / 2 + (p.y - 0.5) * h / p.z * 0.6; if (x < 0 || y < 0 || x > w || y > h) { ps[i] = { x: R(), y: R(), z: 1, a: 0 }; return; } g.globalAlpha = Math.min(0.9, 1 - p.z); g.beginPath(); g.arc(x, y, (1 - p.z) * 2.4, 0, 7); g.fill(); }
    });
    if (kind === 'stars') { if (!shot && R() < 0.004) shot = { x: R() * 0.7, y: R() * 0.35, l: 0 }; if (shot) { shot.l += 0.035 * dt; const x = (shot.x + shot.l * 0.3) * w, y = (shot.y + shot.l * 0.16) * h; g.globalAlpha = Math.max(0, 0.9 - shot.l * 0.9); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - w * 0.05, y - h * 0.027); g.stroke(); if (shot.l > 1) shot = null; } }
  };
  requestAnimationFrame(frame);
}

// ───────── своя тема: четыре цвета, остальные подбираются сами
function ownView(set) {
  const s = D.settings, c = s.own.match(/[0-9a-f]{6}/g).map((x) => '#' + x);
  const paintOwn = (code) => { s.own = code; s.accent = ''; set('theme', 'own'); };
  const pick = (i, name) => el('label', { className: 'set' }, el('span', {}, name), el('input', { type: 'color', value: c[i], onchange: (e) => { c[i] = e.target.value; paintOwn(c.map((x) => x.slice(1)).join('')); } }));
  const code = el('input', { className: 'f', id: 'ocode', value: 'iskra-' + s.own, spellcheck: false, maxLength: 60, onfocus: (e) => e.target.select() });
  return [pick(0, 'Фон'), pick(1, 'Панели'), pick(2, 'Буквы'), pick(3, 'Главный цвет'), code, el('div', { className: 'btns' },
    btn2('Скопировать код', () => copy('iskra-' + s.own)), btn2('Вставить код друга', () => { const m = /^\s*iskra-([0-9a-f]{24})\s*$/i.exec(code.value); if (m) { paintOwn(m[1].toLowerCase()); toast('Тема друга включена'); } else { code.value = ''; code.placeholder = 'iskra-…'; code.focus(); toast('Вставьте код в поле и нажмите ещё раз'); } }))];
}
const copy = (t) => navigator.clipboard.writeText(t).then(() => toast('Скопировано'), () => toast('Не получилось скопировать'));

// ───────── игровой режим
let gaming = false, restT = 0, hushed = [];
function gameMode(min) {
  gaming = true; hushed = tabs.filter((t) => t.live && !t.muted); hushed.forEach((t) => send('mute', { id: t.id, on: true })); send('sleepall');
  clearTimeout(restT); if (min) restT = setTimeout(() => { beep(); toast('Пора отдохнуть: встаньте и посмотрите вдаль'); }, min * 60e3);
  $('#rail [data-p=game]').classList.add('live'); if (side === 'tools') fillSide();
}
function gameOver() { gaming = false; clearTimeout(restT); hushed.filter((t) => tabs.includes(t)).forEach((t) => send('mute', { id: t.id, on: false })); hushed = []; $('#rail [data-p=game]').classList.remove('live'); if (side === 'tools') fillSide(); toast('Игровой режим выключен'); }
const gameView = () => [el('h3', { textContent: 'Игровой режим' }), ...(gaming
  ? [el('p', { className: 'e', textContent: 'Включён: вкладки спят, их звук выключен.' }), el('div', { className: 'btns' }, btn2('Выключить', gameOver, true))]
  : [el('div', { className: 'btns' }, ...[30, 60, 90].map((m) => btn2(tr('{} мин', m), () => gameMode(m))), btn2('Без таймера', () => gameMode(0))), el('p', { className: 'e', textContent: 'Усыпляет вкладки, выключает их звук и напомнит об отдыхе. Боковая панель не меняется: музыка и звонки продолжатся.' })])];

// ───────── карточки
TITLES.cards = 'Карточки'; TITLES.digest = 'Конспект';
let deck = null, run = null;
const cardLines = (t) => t.split('\n').map((l) => /^\s*(.+?)\s*(?:\t|\s[-–—=]\s|=)\s*(.+?)\s*$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; }
function study(d, flip) { run = { d, flip, q: shuffle([...d.c]), n: d.c.length, open: false, miss: 0 }; fillSide(); }
function answer(ok) { const c = run.q.shift(); run.open = false; if (!ok) { run.miss++; run.q.splice(Math.min(3, run.q.length), 0, c); } fillSide(); } // незнакомая карточка скоро вернётся
VIEWS.cards = () => {
  const L = plural('decks');
  if (run) {
    const c = run.q[0], back = btn2('К наборам', () => { run = null; fillSide(); });
    if (!c) return [el('div', { className: 'card' }, el('b', { textContent: 'Готово! Все карточки пройдены' })), el('p', { className: 'e', textContent: tr('Ошибок: {}', run.miss) }), el('div', { className: 'btns' }, btn2('Ещё раз', () => study(run.d, run.flip), true), back)];
    const card = el('button', { className: 'card mine' + (run.open ? ' open' : ''), onclick: () => { run.open = !run.open; fillSide(); }, onkeydown: (e) => { if (run.open && (e.key === '1' || e.key === '2')) answer(e.key === '2'); } }, el('span', { textContent: c[run.open !== run.flip ? 1 : 0] })); setTimeout(() => card.focus());
    return [el('p', { className: 'e', textContent: tr('Осталось: {} из {}', run.q.length, run.n) }), card, el('div', { className: 'btns' }, ...(run.open ? [btn2('Не знаю (1)', () => answer(false)), btn2('Знаю (2)', () => answer(true), true)] : [btn2('Показать ответ', () => { run.open = true; fillSide(); }, true)]), back)];
  }
  if (deck) {
    const d = deck, box = el('textarea', { className: 'f', id: 'cedit', rows: 14, value: d.c.map((x) => x.join(' - ')).join('\n'), placeholder: 'cat - кошка\ndog - собака', spellcheck: false, oninput: () => { d.c = cardLines(box.value); cnt.textContent = tr('Карточек: {}', d.c.length); save(); } }), cnt = el('p', { className: 'e', textContent: tr('Карточек: {}', d.c.length) });
    return [el('input', { className: 'f', value: d.n, maxLength: 60, 'ariaLabel': 'Название набора', oninput: (e) => { d.n = e.target.value; save(); } }), el('p', { className: 'e', textContent: 'Каждая карточка с новой строки: слово - перевод' }), box, cnt, el('div', { className: 'btns' }, btn2('Готово', () => { deck = null; fillSide(); }, true))];
  }
  return [...L.map((d) => el('div', { className: 'deck' }, el('b', { className: 'mine', textContent: d.n || '…' }), el('small', { textContent: tr('Карточек: {}', d.c.length) }), el('div', { className: 'btns' }, ...(d.c.length ? [btn2('Учить', () => study(d, false), true), btn2('Наоборот', () => study(d, true))] : []), btn2('Изменить', () => { deck = d; fillSide(); }), sureBtn('Удалить', () => { D.decks = L.filter((x) => x !== d); save(); fillSide(); })))),
    el('div', { className: 'btns' }, btn2('Новый набор', () => { deck = { n: tr('Набор {}', L.length + 1), c: [] }; L.push(deck); save(); fillSide(); $('#cedit').focus(); }, !L.length)), ...(L.length ? [] : [el('p', { className: 'e', textContent: 'Иностранные слова, даты, формулы: слово с одной стороны, ответ с другой.' })])];
};
function sureBtn(t, fn) { const b = btn2(t, () => { if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = 'Точно? Ещё раз'; setTimeout(() => { delete b.dataset.sure; b.textContent = t; }, 3000); }); return b; }

// ───────── конспект: цитаты с сайтов вместе со ссылками
const digestName = () => D.digestName || tr('Конспект');
const digestText = () => digestName() + '\n\n' + plural('digest').map((x) => x.t + '\n— ' + x.n + (isWeb(x.u) ? '\n' + x.u : '')).join('\n\n');
function digestHtml() {
  const e = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${e(digestName())}</title><style>body{max-width:44rem;margin:40px auto;padding:0 22px;font:18px/1.6 Georgia,serif;color:#1d1b19}h1{line-height:1.2}blockquote{margin:0 0 28px;padding-left:18px;border-left:4px solid #ff7a3d;white-space:pre-line}cite{display:block;margin-top:6px;font:14px Segoe UI,sans-serif}a{color:#b8481a}</style><h1>${e(digestName())}</h1>${plural('digest').map((x) => `<blockquote>${e(x.t)}<cite>${isWeb(x.u) ? `<a href="${e(x.u)}">${e(x.n)}</a>` : e(x.n)}</cite></blockquote>`).join('')}</html>`;
}
EV.digest = (d) => { const t = [...tabs, ...D.panels].find((x) => x.url === d.url) || cur; plural('digest').push({ t: d.text, u: d.url, n: (t?.url === d.url && t.title) || host(d.url) }); save(); if (side === 'digest') fillSide(); toast(tr('Добавлено в конспект: {}', D.digest.length)); };
VIEWS.digest = () => {
  const L = plural('digest');
  if (!L.length) return empty('Выделите текст на сайте, нажмите правую кнопку мыши и выберите «Добавить в конспект». Ссылка на сайт сохранится сама.');
  const mv = (x, k) => { const i = L.indexOf(x), j = i + k; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; save(); fillSide(); };
  return [el('input', { className: 'f', id: 'dname', value: digestName(), maxLength: 80, ariaLabel: 'Название конспекта', oninput: (e) => { D.digestName = e.target.value; save(); } }),
    el('div', { className: 'btns' }, btn2('Сохранить файл', () => send('savefile', { name: digestName(), text: digestHtml() }), true), btn2('Скопировать', () => copy(digestText())), sureBtn('Очистить', () => { D.digest = []; D.digestName = ''; save(); fillSide(); })),
    ...L.map((x) => el('div', { className: 'quote' }, el('p', { className: 'mine', textContent: x.t }), el('div', {}, el('button', { className: 'mine ql', textContent: x.n, title: x.u, onclick: () => open(x.u, true) }), el('button', { className: 'k', title: 'Выше', innerHTML: icon('up'), onclick: () => mv(x, -1) }), el('button', { className: 'k', title: 'Ниже', innerHTML: icon('dn'), onclick: () => mv(x, 1) }), kill('Удалить', () => { D.digest = L.filter((y) => y !== x); }))))];
};
const schoolBase = VIEWS.school;
VIEWS.school = () => [el('div', { className: 'btns' }, btn2('Карточки', () => setSide('cards')), btn2('Конспект', () => setSide('digest'))), ...schoolBase()];
