'use strict';
// Доска, «Фокус», игры и обновление.

// ───────── доска: рисунок хранится во вкладке, пока она открыта
function newBoard() { const t = newTab('', { title: 'Доска' }); t.board = { items: [], undone: [], paper: 'grid' }; draw(); paint(); }
function boardView(t) {
  const B = t.board, cv = el('canvas'), g = cv.getContext('2d'), v = el('div', { className: 'board' }), bar = el('div', { className: 'bbar' });
  let tool = 'pen', col = B.paper === 'dark' ? '#ffffff' : '#1c1c1e', w = 4, now = null, box = null;
  const paperC = () => (B.paper === 'dark' ? '#17352b' : '#ffffff');
  const shape = (c, s) => {
    c.strokeStyle = c.fillStyle = s.k === 'rub' ? paperC() : s.c; c.lineWidth = s.w; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = s.k === 'mark' ? 0.35 : 1;
    const [a, b] = [s.p[0], s.p.at(-1)];
    c.beginPath();
    if (s.k === 'text') { c.font = `${s.w * 5 + 8}px "Segoe UI",sans-serif`; c.textBaseline = 'top'; s.t.split('\n').forEach((x, i) => c.fillText(x, a[0], a[1] + i * (s.w * 5 + 8) * 1.25)); } else if (s.k === 'line') { c.moveTo(...a); c.lineTo(...b); } else if (s.k === 'rect') c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); else if (s.k === 'oval') c.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7); else { c.moveTo(...a); s.p.forEach((p) => c.lineTo(...p)); if (s.p.length < 2) c.lineTo(a[0] + 0.1, a[1]); }
    c.stroke(); c.globalAlpha = 1;
  };
  // Ластик стирает рисунок, но не клетку: рисунок собирается на отдельном прозрачном слое.
  const render = () => {
    const k = devicePixelRatio, W = v.clientWidth, H = v.clientHeight;
    if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = paperC(); g.fillRect(0, 0, W, H);
    if (B.paper === 'grid') { g.strokeStyle = '#d5e2ee'; g.lineWidth = 1; g.beginPath(); for (let x = 25.5; x < W; x += 25) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 25.5; y < H; y += 25) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
    const l = new OffscreenCanvas(Math.max(1, cv.width), Math.max(1, cv.height)), c = l.getContext('2d'); c.scale(k, k);
    for (const s of B.items) { c.globalCompositeOperation = s.k === 'rub' ? 'destination-out' : 'source-over'; shape(c, s); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(l, 0, 0);
  };
  const add = (s) => { B.items.push(s); B.undone = []; };
  const endText = () => { if (!box) return; const x = box; box = null; if (x.value.trim()) add({ k: 'text', c: x.style.color, w: x.dataset.w * 1, t: x.value, p: [[x.offsetLeft + 6, x.offsetTop + 6]] }); x.remove(); render(); };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = (e) => {
    if (e.button) return; if (box) { endText(); return; }
    const p = at(e);
    if (tool === 'text') { e.preventDefault(); box = el('textarea', { className: 'btext', spellcheck: false }); box.dataset.w = w; box.style.cssText = `left:${p[0] - 6}px;top:${p[1] - 6}px;color:${col};font-size:${w * 5 + 8}px`; box.onblur = endText; box.onkeydown = (k) => { if (k.key === 'Escape') endText(); k.stopPropagation(); }; v.append(box); box.focus(); return; }
    cv.setPointerCapture(e.pointerId); now = { k: tool, c: col, w: tool === 'mark' ? w * 5 : tool === 'rub' ? w * 6 : w, p: [p] }; add(now); render();
  };
  cv.onpointermove = (e) => { if (!now) return; if (['line', 'rect', 'oval'].includes(now.k)) now.p = [now.p[0], at(e)]; else for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) now.p.push(at(x)); render(); };
  cv.onpointerup = cv.onpointercancel = () => { now = null; };
  const undo = () => { const s = B.items.pop(); if (s) B.undone.push(s); render(); }, redo = () => { const s = B.undone.pop(); if (s) B.items.push(s); render(); };
  v.tabIndex = 0; v.onkeydown = (e) => { if (e.ctrlKey && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } if (e.ctrlKey && e.code === 'KeyY') { e.preventDefault(); redo(); } };
  const btn = (label, on, fn) => el('button', { className: 'btn' + (on ? ' main' : ''), textContent: label, onclick: () => { endText(); fn(); tools(); v.focus(); } });
  const tools = () => bar.replaceChildren(
    ...[['pen', 'Ручка'], ['mark', 'Маркер'], ['rub', 'Ластик'], ['line', 'Линия'], ['rect', 'Прямоугольник'], ['oval', 'Круг'], ['text', 'Текст']].map(([k, n]) => btn(n, tool === k, () => { tool = k; })), el('hr'),
    ...['#1c1c1e', '#ffffff', '#e5352b', '#f5a300', '#1f9d55', '#1f6fe5', '#8e44ad'].map((c) => { const b = el('button', { className: 'dot' + (c === col ? ' on' : ''), title: 'Цвет', onclick: () => { col = c; tools(); } }); b.style.background = c; return b; }), el('hr'),
    ...[2, 4, 8].map((x) => { const b = el('button', { className: 'wd' + (x === w ? ' on' : ''), title: 'Толщина', onclick: () => { w = x; tools(); } }, el('i')); b.firstChild.style.cssText = `width:${x * 2}px;height:${x * 2}px`; return b; }), el('hr'),
    btn('Отменить', false, undo), btn('Вернуть', false, redo), btn('Лист', false, () => { B.paper = { grid: 'white', white: 'dark', dark: 'grid' }[B.paper]; if (B.paper === 'dark' && col === '#1c1c1e') col = '#ffffff'; else if (B.paper !== 'dark' && col === '#ffffff') col = '#1c1c1e'; render(); }),
    btn('Стереть всё', false, () => { B.undone = B.items.reverse(); B.items = []; render(); }), btn('Сохранить', true, () => { render(); send('savepng', { data: cv.toDataURL('image/png').split(',')[1] }); }));
  tools(); v.append(cv, bar); new ResizeObserver(render).observe(v); return v;
}

// ───────── «Фокус»: на время закрывает отвлекающие сайты
const focusOn = () => D.focus.until > Date.now();
const focusHosts = () => (focusOn() ? D.focus.sites.split(/[\s,]+/).map((x) => x.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')).filter(Boolean) : []);
const isDistract = (u) => { const h = host(u); return !!h && focusHosts().some((s) => h === s || h.endsWith('.' + s)); };
let focusT = 0;
function focusTick() {
  clearTimeout(focusT);
  if (focusOn()) { focusT = setTimeout(focusTick, Math.min(60000, D.focus.until - Date.now() + 50)); return; }
  if (D.focus.until) { stopFocus(); beep(); toast('Фокус закончен. Можно отдохнуть!'); }
}
function startFocus(min) {
  D.focus.until = Date.now() + min * 60e3; config(); save();
  for (const t of tabs) if (isDistract(t.url)) { t.error = 'Focus'; if (t.live) send('script', { id: t.id, tag: '', js: "document.querySelectorAll('video,audio').forEach(v=>v.pause())" }); }
  const p = D.panels.find((x) => x.id === side); if (p && isDistract(p.url)) setSide(side);
  focusTick(); draw(); layout(); if (side === 'tools') fillSide(); toast(tr('Фокус включён до {}', new Date(D.focus.until).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })));
}
function stopFocus() { D.focus.until = 0; clearTimeout(focusT); config(); save(); const mine = tabs.filter((t) => t.error === 'Focus'); mine.forEach((t) => { t.error = null; if (t.live) send('nav', { id: t.id, url: t.url }); }); draw(); layout(); if (side === 'tools') fillSide(); }
const focusView = () => (focusOn()
  ? [el('p', { className: 'e', textContent: tr('Отвлекающие сайты закрыты до {}.', new Date(D.focus.until).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })) }), el('div', { className: 'btns' }, el('button', { className: 'btn', textContent: 'Закончить раньше', onclick: (e) => { if (e.target.dataset.sure) stopFocus(); else { e.target.dataset.sure = 1; e.target.textContent = 'Точно? Ещё раз'; } } }))]
  : [el('div', { className: 'btns' }, ...[25, 45, 90].map((m) => el('button', { className: 'btn', textContent: tr('{} мин', m), onclick: () => startFocus(m) }))), el('textarea', { className: 'f', id: 'fsites', rows: 5, value: D.focus.sites, spellcheck: false, oninput: (e) => { D.focus.sites = e.target.value; save(); } }), el('p', { className: 'e', textContent: 'Эти сайты не откроются, пока идёт «Фокус».' })]);

// ───────── игры
const alive = (node, fn, ms) => { let seen = false; const id = setInterval(() => { if (node.isConnected) seen = true; else if (seen) { clearInterval(id); return; } if (seen) fn(); }, ms); };
const record = (k, v) => { D.records[k] = Math.max(D.records[k] || 0, v); save(); };
const theme = (k) => getComputedStyle(document.documentElement).getPropertyValue('--' + k);
function snake() {
  const N = 17, S = 20, cv = el('canvas', { className: 'gc', tabIndex: 0 }), g = cv.getContext('2d'); cv.width = cv.height = N * S * 2; g.scale(2, 2);
  let s, d, q, f, st = 'ready';
  const food = () => { do f = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; while (s.some((p) => p[0] === f[0] && p[1] === f[1])); };
  const reset = () => { s = [[8, 8], [7, 8], [6, 8]]; d = [1, 0]; q = []; food(); };
  const paintS = () => {
    g.fillStyle = theme('field'); g.fillRect(0, 0, N * S, N * S); g.fillStyle = '#e5484d'; g.beginPath(); g.arc(f[0] * S + 10, f[1] * S + 10, 7, 0, 7); g.fill();
    g.fillStyle = theme('accent'); s.forEach((p, i) => { g.globalAlpha = Math.max(0.45, 1 - i * 0.03); g.beginPath(); g.roundRect(p[0] * S + 1, p[1] * S + 1, S - 2, S - 2, 6); g.fill(); }); g.globalAlpha = 1;
    if (st !== 'go') { g.fillStyle = theme('text'); g.textAlign = 'center'; g.font = '600 18px system-ui'; g.fillText(tr(st === 'over' ? 'Игра окончена' : 'Змейка'), N * 10, 110); g.font = '14px system-ui'; g.fillText(tr('Стрелки или WASD'), N * 10, 136); }
    info.textContent = tr('Счёт: {} · рекорд: {}', s.length - 3, D.records.snake || 0);
  };
  const info = el('p', { className: 'e' });
  const step = () => { if (st !== 'go') return; d = q.shift() || d; const h = [s[0][0] + d[0], s[0][1] + d[1]], eat = h[0] === f[0] && h[1] === f[1]; if (h.some((x) => x < 0 || x >= N) || s.slice(0, eat ? undefined : -1).some((p) => p[0] === h[0] && p[1] === h[1])) { st = 'over'; record('snake', s.length - 3); } else { s.unshift(h); if (eat) food(); else s.pop(); } paintS(); };
  const K = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  cv.onkeydown = (e) => { const k = K[e.code]; if (!k && e.code !== 'Space') return; e.preventDefault(); if (st !== 'go') { if (e.repeat) return; reset(); st = 'go'; } const l = q.at(-1) || d; if (k && q.length < 3 && k[0] !== -l[0] && k[1] !== -l[1]) q.push(k); };
  cv.onclick = () => { cv.focus(); if (st !== 'go') { reset(); st = 'go'; } };
  reset(); paintS(); alive(cv, step, 125); setTimeout(() => cv.focus()); return [cv, info];
}
function slide(row) { const a = row.filter(Boolean), out = []; let got = 0; for (let i = 0; i < a.length; i++) if (a[i] === a[i + 1]) { out.push(a[i] * 2); got += a[i] * 2; i++; } else out.push(a[i]); while (out.length < 4) out.push(0); return [out, got]; }
function g2048() {
  const box = el('div', { className: 'g48', tabIndex: 0 }), info = el('p', { className: 'e' }); let c, score, over;
  const put = () => { const e = c.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0); if (e.length) c[e[Math.floor(Math.random() * e.length)]] = Math.random() < 0.9 ? 2 : 4; };
  const line = (i, dir) => [0, 1, 2, 3].map((k) => (dir === 'l' ? i * 4 + k : dir === 'r' ? i * 4 + 3 - k : dir === 'u' ? k * 4 + i : (3 - k) * 4 + i));
  const move = (dir, dry) => { const n = [...c]; let got = 0; for (let i = 0; i < 4; i++) { const l = line(i, dir), [o, p] = slide(l.map((x) => c[x])); got += p; l.forEach((x, k) => { n[x] = o[k]; }); } const ch = n.some((x, i) => x !== c[i]); if (dry || !ch) return ch; c = n; score += got; put(); over = !['l', 'r', 'u', 'd'].some((x) => move(x, true)); record('2048', score); show(); return true; };
  const show = () => { box.replaceChildren(...c.map((x) => { const e = el('div', { textContent: x || '' }); if (x) { const k = Math.log2(x); e.style.cssText = `background:hsl(${50 - k * 6} 85% ${72 - k * 3}%);color:${k > 5 ? '#fff' : '#3a2a1a'};font-size:${x > 999 ? 20 : 26}px`; } return e; })); info.textContent = (over ? tr('Игра окончена') + ' · ' : '') + tr('Счёт: {} · рекорд: {}', score, D.records['2048'] || 0); };
  const reset = () => { c = Array(16).fill(0); score = 0; over = false; put(); put(); show(); };
  const K = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  box.onkeydown = (e) => { if (K[e.code]) { e.preventDefault(); move(K[e.code]); } };
  reset(); setTimeout(() => box.focus()); return [box, info, el('p', { className: 'e', textContent: 'Стрелки или WASD' }), el('div', { className: 'btns' }, el('button', { className: 'btn', textContent: 'Новая игра', onclick: () => { reset(); box.focus(); } }))];
}
function mines() {
  const N = 9, M = 10, box = el('div', { className: 'gm' }), info = el('p', { className: 'e' }); let m, seen, flag, st, t0;
  const near = (i) => { const x = i % N, y = Math.floor(i / N), o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < N && y + b >= 0 && y + b < N) o.push((y + b) * N + x + a); return o; };
  const count = (i) => near(i).filter((x) => m.has(x)).length;
  const reset = () => { m = null; seen = new Set(); flag = new Set(); st = 'go'; show(); };
  const openC = (i) => {
    if (st !== 'go' || flag.has(i)) return;
    if (!m) { const safe = new Set([i, ...near(i)]); m = new Set(); while (m.size < M) { const x = Math.floor(Math.random() * N * N); if (!safe.has(x)) m.add(x); } t0 = Date.now(); } // первый ход всегда безопасный
    if (m.has(i)) { st = 'lost'; show(); return; }
    const l = [i]; while (l.length) { const x = l.pop(); if (seen.has(x) || flag.has(x)) continue; seen.add(x); if (!count(x)) l.push(...near(x)); }
    if (seen.size === N * N - M) { st = 'won'; const s = Math.round((Date.now() - t0) / 1000); if (!D.records.mines || s < D.records.mines) { D.records.mines = s; save(); } }
    show();
  };
  const show = () => {
    box.replaceChildren(...Array.from({ length: N * N }, (_, i) => { const o = seen.has(i), boom = st === 'lost' && m.has(i), n = o ? count(i) : 0, b = el('button', { className: o ? 'o' : '', textContent: boom ? '💥' : o ? n || '' : flag.has(i) ? '🚩' : '' }); if (n) b.style.color = ['', '#4aa3ff', '#3fb56b', '#ff5a52', '#a07bff', '#d9822b', '#20a5a5', '#d14', '#888'][n]; b.onclick = () => openC(i); b.oncontextmenu = (e) => { e.preventDefault(); if (st === 'go' && !o) { if (!flag.delete(i)) flag.add(i); show(); } }; return b; }));
    info.textContent = st === 'won' ? tr('Победа! Лучшее время: {} с', D.records.mines) : st === 'lost' ? tr('Игра окончена') : tr('Осталось мин: {}', M - flag.size);
  };
  reset(); return [box, info, el('p', { className: 'e', textContent: 'Правая кнопка мыши ставит флажок.' }), el('div', { className: 'btns' }, el('button', { className: 'btn', textContent: 'Новая игра', onclick: reset }))];
}
const spark = VIEWS.game; let gameNow = 'spark';
TITLES.game = 'Игры';
VIEWS.game = () => [el('div', { className: 'btns' }, ...[['spark', 'Полёт искры'], ['snake', 'Змейка'], ['2048', '2048'], ['mines', 'Сапёр']].map(([k, n]) => el('button', { className: 'btn' + (k === gameNow ? ' main' : ''), textContent: n, onclick: () => { gameNow = k; fillSide(); } }))), ...({ spark, snake, 2048: g2048, mines })[gameNow]()];
const toolsBase = VIEWS.tools;
VIEWS.tools = () => { const l = toolsBase(); l.splice(2, 0, ...gameView(), el('h3', { textContent: 'Фокус' }), ...focusView()); return l; };

// ───────── обновление
let fresh = null;
function restart() { clearTimeout(saveT); D.session = tabs.map(sess); D.active = Math.max(0, tabs.indexOf(cur)); if (!secret) send('save', { json: JSON.stringify(D) }); send('restart'); }
EV.update = (d) => { if (d.state === 'ready') { fresh = d.version; $('#upd').hidden = secret; draw(); if (!secret) toast(tr('Вышла «Искра» {}. Она установится после перезапуска', d.version)); } else if (d.asked) toast(d.state === 'none' ? 'У вас самая новая версия' : d.state === 'off' ? 'Адрес обновлений ещё не настроен' : 'Не получилось проверить обновления'); };
EV.updated = (d) => toast(tr('«Искра» обновлена до версии {}', d.version));
$('#upd').onclick = restart;

// ───────── экономный режим
const ECO = 'Сейчас выключены живой фон, анимации, прозрачность, встреча с Огоньком и проверка сайтов в фоне. Вкладки и боковые сайты засыпают через 2 минуты, а минут через 10 выгружаются и загрузятся заново, когда вы их откроете. Не выгружаются закреплённые вкладки, музыка и страницы, где вы что-то написали. Ваши настройки вернутся, когда выключите режим.';
function setEco(on) {
  D.settings.eco = on; config(); if (on) send('sleepall', { quiet: true });
  document.querySelectorAll('.pane').forEach((p) => { if (/^[sr]/.test(p.dataset.k || '')) p.dataset.k = '!'; });
  if (VIEWS[side]) fillSide(); draw(); layout(); toast(on ? 'Экономия включена' : 'Экономия выключена');
}
const toolsEco = VIEWS.tools;
VIEWS.tools = () => {
  const m = el('p', { className: 'e', id: 'mem' }), look = async () => { const v = +await ask('mem'); if (v > 0) m.textContent = tr('Сейчас «Искра» и сайты занимают примерно {}.', size(v * 1048576)); };
  if (!secret) { look(); alive(m, look, 4000); }
  return [el('h3', { textContent: 'Память' }), m, el('div', { className: 'btns' }, btn2(eco() ? 'Выключить экономный режим' : 'Включить экономный режим', () => setEco(!eco()), !eco())), ...toolsEco()];
};

// ───────── надписи, которые показывает сама программа (меню правой кнопки, снимки)
const HOST_TEXT = ['Открыть в новой вкладке', 'Открыть рядом', 'Открыть в боковой панели', 'Искать «{}»', 'Скопировано', 'Не получилось скопировать', 'Перевести', 'Добавить в заметки', 'Добавить в конспект', 'Конспект сохранён в «Документы»', 'Снимок сохранён в «Изображения» и скопирован', 'Рисунок сохранён в «Изображения»', 'Файла уже нет на месте'];
const hostText = () => Object.fromEntries(HOST_TEXT.map((k) => [k, tr(k)]));

// Последняя строка последнего файла: программа отвечает только когда загружено всё.
send('ready');
