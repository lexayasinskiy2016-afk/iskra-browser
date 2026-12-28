'use strict';
// Снимки с рисованием, слежение за страницами, набор вкладок кодом, браузер по умолчанию.

// ───────── снимки
const grab = (mode) => { if (!isWeb(cur.url) || cur.error || cur.reader) return toast('Сначала откройте сайт'); if (mode === 'full') toast('Снимаю страницу целиком…'); send('grab', { id: cur.id, full: mode === 'full' }); };
const shotMenu = () => menu([{ icon: 'camera', label: 'Вся страница целиком', run: () => grab('full') }, { icon: 'camera', label: 'Вырезать кусочек', run: () => grab('part') }, { icon: 'down', label: 'Сразу сохранить то, что видно', note: 'Ctrl+Shift+S', run: () => send('shot', { id: cur.id }) }], innerWidth - 300, 92);
EV.grabbed = async (d) => {
  if (!d.data) return toast('Не получилось сделать снимок');
  const i = new Image(); i.src = 'data:image/png;base64,' + d.data; try { await i.decode(); } catch { return toast('Не получилось сделать снимок'); }
  const c = el('canvas', { width: i.naturalWidth, height: i.naturalHeight }); c.getContext('2d').drawImage(i, 0, 0);
  const t = newTab('', { title: tr('Снимок'), after: byId(d.id) || cur }); t.board = { pic: c, items: [], hist: [], crop: !d.full }; draw(); paint();
  if (d.cut) toast('Страница очень длинная: в снимок попало только начало');
};
function shotView(t) {
  const B = t.board, k = devicePixelRatio, cv = el('canvas'), g = cv.getContext('2d'), sc = el('div', { className: 'shot' }), v = el('div', { className: 'board' }), bar = el('div', { className: 'bbar' });
  let tool = B.crop ? 'crop' : 'arrow', col = '#e5352b', w = 4, now = null, box = null;
  const one = (s) => {
    const [a, b] = [s.p[0], s.p.at(-1)], x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), W = Math.abs(a[0] - b[0]), H = Math.abs(a[1] - b[1]);
    g.strokeStyle = g.fillStyle = s.c; g.lineWidth = s.w * k; g.lineCap = g.lineJoin = 'round'; g.globalAlpha = s.k === 'mark' ? 0.35 : 1; g.beginPath();
    if (s.k === 'arrow') { const r = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.min(Math.hypot(W, H), (s.w * 3 + 8) * k); g.moveTo(...a); g.lineTo(...b); for (const q of [2.6, -2.6]) { g.moveTo(...b); g.lineTo(b[0] + Math.cos(r + q) * l, b[1] + Math.sin(r + q) * l); } g.stroke(); }
    else if (s.k === 'rect') { g.rect(x, y, W, H); g.stroke(); }
    else if (s.k === 'text') { const z = (s.w * 5 + 8) * k; g.font = `600 ${z}px "Segoe UI",sans-serif`; g.textBaseline = 'top'; s.t.split('\n').forEach((q, i) => g.fillText(q, a[0], a[1] + i * z * 1.25)); }
    else if (s.k === 'blur') { if (W > 1 && H > 1) { const z = 16 * k, m = el('canvas', { width: Math.max(1, Math.ceil(W / z)), height: Math.max(1, Math.ceil(H / z)) }); const q = m.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(cv, x, y, W, H, 0, 0, m.width, m.height); g.imageSmoothingEnabled = false; g.drawImage(m, x, y, W, H); g.imageSmoothingEnabled = true; } }
    else if (s.k === 'crop') { g.fillStyle = '#0009'; g.rect(0, 0, cv.width, cv.height); g.rect(x, y, W, H); g.fill('evenodd'); }
    else { g.moveTo(...a); s.p.forEach((q) => g.lineTo(...q)); if (s.p.length < 2) g.lineTo(a[0] + 0.1, a[1]); g.stroke(); }
    g.globalAlpha = 1;
  };
  const render = () => { if (cv.width !== B.pic.width || cv.height !== B.pic.height) { cv.width = B.pic.width; cv.height = B.pic.height; } cv.style.width = cv.width / k + 'px'; g.drawImage(B.pic, 0, 0); B.items.forEach(one); if (now) one(now); };
  const keep = () => { B.hist.push({ pic: B.pic, items: [...B.items] }); if (B.hist.length > 60) B.hist.shift(); };
  const undo = () => { const h = B.hist.pop(); if (h) { B.pic = h.pic; B.items = h.items; render(); } };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(cv.width, (e.clientX - r.left) * cv.width / r.width)), Math.max(0, Math.min(cv.height, (e.clientY - r.top) * cv.height / r.height))]; };
  const endText = () => { if (!box) return; const x = box; box = null; if (x.value.trim()) { keep(); B.items.push({ k: 'text', c: x.style.color, w: x.w, t: x.value, p: [x.at] }); } x.remove(); render(); };
  cv.onpointerdown = (e) => {
    if (e.button) return; if (box) { endText(); return; }
    const p = at(e);
    if (tool === 'text') { e.preventDefault(); const r = v.getBoundingClientRect(); box = el('textarea', { className: 'btext', spellcheck: false }); box.w = w; box.at = p; box.style.cssText = `left:${e.clientX - r.left - 6}px;top:${e.clientY - r.top - 6}px;color:${col};font-size:${w * 5 + 8}px`; box.onblur = endText; box.onkeydown = (q) => { if (q.key === 'Escape') endText(); q.stopPropagation(); }; v.append(box); box.focus(); return; }
    cv.setPointerCapture(e.pointerId); now = { k: tool, c: col, w: tool === 'mark' ? w * 5 : w, p: [p] }; render();
  };
  cv.onpointermove = (e) => { if (!now) return; if (now.k === 'pen' || now.k === 'mark') now.p.push(at(e)); else now.p = [now.p[0], at(e)]; render(); };
  cv.onpointercancel = () => { now = null; render(); };
  cv.onpointerup = () => {
    const s = now; now = null; if (!s) return; const [a, b] = [s.p[0], s.p.at(-1)], W = Math.round(Math.abs(a[0] - b[0])), H = Math.round(Math.abs(a[1] - b[1]));
    if (s.k === 'crop') { render(); if (W > 8 && H > 8) { keep(); const c = el('canvas', { width: W, height: H }); c.getContext('2d').drawImage(cv, Math.min(a[0], b[0]), Math.min(a[1], b[1]), W, H, 0, 0, W, H); B.pic = c; B.items = []; B.crop = false; tool = 'arrow'; tools(); render(); } return; }
    if (['pen', 'mark'].includes(s.k) || W + H > 4) { keep(); B.items.push(s); } render();
  };
  const out = (o) => { endText(); render(); send('savepng', { data: cv.toDataURL('image/png').split(',')[1], shot: true, ...o }); };
  const btn = (label, on, fn) => el('button', { className: 'btn' + (on ? ' main' : ''), textContent: label, onclick: () => { endText(); fn(); tools(); v.focus(); } });
  const tools = () => bar.replaceChildren(
    ...[['crop', 'Обрезать'], ['arrow', 'Стрелка'], ['pen', 'Ручка'], ['mark', 'Маркер'], ['rect', 'Прямоугольник'], ['text', 'Текст'], ['blur', 'Размыть']].map(([q, n]) => btn(n, tool === q, () => { tool = q; })), el('hr'),
    ...['#e5352b', '#f5a300', '#1f9d55', '#1f6fe5', '#1c1c1e', '#ffffff'].map((c) => { const b = el('button', { className: 'dot' + (c === col ? ' on' : ''), title: 'Цвет', onclick: () => { col = c; tools(); } }); b.style.background = c; return b; }), el('hr'),
    ...[2, 4, 8].map((x) => { const b = el('button', { className: 'wd' + (x === w ? ' on' : ''), title: 'Толщина', onclick: () => { w = x; tools(); } }, el('i')); b.firstChild.style.cssText = `width:${x * 2}px;height:${x * 2}px`; return b; }), el('hr'),
    btn('Отменить', false, undo), btn('Скопировать', false, () => out({ copy: true })), btn('Сохранить', true, () => out({ file: true })));
  v.tabIndex = 0; v.onkeydown = (e) => { if (!e.ctrlKey) return; if (e.code === 'KeyZ') { e.preventDefault(); undo(); } if (e.code === 'KeyC') { e.preventDefault(); out({ copy: true }); } if (e.code === 'KeyS' && !e.shiftKey) { e.preventDefault(); out({ file: true }); } };
  tools(); sc.append(cv); v.append(sc, bar); render(); return v;
}

// ───────── слежение: страница тихо открывается в фоне, новые строки сравниваются с уже виденными
TITLES.watch = 'Слежение'; TITLES.share = 'Поделиться вкладками';
const WATCH = [[30, 'Каждые 30 минут'], [60, 'Каждый час'], [360, 'Каждые 6 часов'], [1440, 'Раз в день']], quiet = {};
const lineKey = (s, dig) => { s = s.toLowerCase().replace(/\s+/g, ' ').trim(); if (!dig) s = s.replace(/\d+/g, '#'); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const linesOf = (text, dig) => String(text).split('\n').map((s) => s.trim()).filter((s) => (dig ? /[\p{L}\d]/u : /\p{L}{3}/u).test(s));
const READ = `(()=>{const m=document.querySelector('main,[role=main]'),t=m&&m.innerText.length>400?m.innerText:document.body?document.body.innerText:'';return t.slice(0,80000)})()`;
const later = (ms) => new Promise((r) => setTimeout(r, ms));
let watching = false, settle = 4000;
async function readPage(url) {
  const id = 'q' + Date.now().toString(36) + ++n; let bad = false;
  const done = new Promise((r) => { quiet[id] = (ev, d) => { if (ev === 'failed') { bad = true; r(); } if (ev === 'loading' && !d.on) r(); if (ev === 'nav' && isWeb(d.url)) quiet[id].url = d.url; }; });
  send('create', { id, url });
  try {
    await Promise.race([done, later(30000)]); if (bad) return null;
    await later(settle); // страница дорисовывается скриптами
    const t = parse(await Promise.race([ask('script', { id, js: READ }), later(8000)])), at = quiet[id].url;
    return bad || !t || t.trim().length < 20 || (at && host(at) !== host(url)) ? null : t; // чужой адрес: сайт увёл на вход или проверку
  } finally { delete quiet[id]; send('close', { id }); }
}
for (const k of ['loading', 'failed', 'nav']) { const f = EV[k]; EV[k] = (d) => (quiet[d.id] ? quiet[d.id](k, d) : f(d)); }
async function checkPage(w) {
  const text = await readPage(w.u); w.last = Date.now();
  if (!plural('watch').includes(w)) return;
  if (text === null) { w.bad = (w.bad || 0) + 1; save(); return; }
  w.bad = 0; const L = linesOf(text, w.dig), first = !w.seen, seen = new Set(w.seen), fresh = [];
  for (const s of L) { const h = lineKey(s, w.dig); if (!seen.has(h)) { seen.add(h); fresh.push(s.slice(0, 160)); } }
  w.seen = [...seen].slice(-3000);
  if (!first && fresh.length) { const good = fresh.filter((s) => s.length > 14 && /\s/.test(s)); w.news = [...(good.length ? good : fresh), ...(w.news || [])].slice(0, 6); w.when = Date.now(); if (!hello) { send('notify', { title: tr('Изменилось: {}', w.t), text: w.news[0], url: w.u }); toast(tr('Изменилось: {}', w.t)); } }
  save();
}
async function watchTick(force, age = 0) { // age: не трогать страницы, проверенные меньше стольких минут назад
  if (secret || watching) return;
  watching = true; if (side === 'watch') fillSide();
  try { for (const w of [...plural('watch')]) { if ((!force && (gaming || eco() || Date.now() - (w.last || 0) < w.every * 60e3)) || (age && Date.now() - (w.last || 0) < age * 60e3) || isDistract(w.u)) continue; await checkPage(w); watchMark(); hello?.news?.(); if (side === 'watch') fillSide(); } }
  finally { watching = false; watchMark(); if (side === 'watch') fillSide(); }
}
const watchMark = () => $('#rail [data-p=tools]').classList.toggle('live', plural('watch').some((w) => w.news?.length));
function addWatch(u, t) {
  if (!isWeb(u)) return toast('Сначала откройте сайт'); const L = plural('watch');
  if (L.some((w) => w.u === u)) { if (side !== 'watch') setSide('watch'); return; }
  if (L.length >= 15) return toast('Можно следить за 15 страницами');
  L.push({ u, t: t || host(u), every: 60, dig: false }); save(); if (side !== 'watch') setSide('watch'); else fillSide(); watchTick();
}
VIEWS.watch = () => {
  const L = plural('watch'), here = isWeb(cur.url) && !L.some((w) => w.u === cur.url);
  return [here ? el('div', { className: 'btns' }, btn2('Следить за открытой страницей', () => addWatch(cur.url, nameOf(cur)), !L.length)) : null,
    ...L.map((w) => {
      const seen = () => { w.news = []; save(); watchMark(); };
      return el('div', { className: 'deck' }, el('b', { className: 'mine', textContent: w.t }), el('small', { textContent: w.bad ? 'Страница не открылась. Возможно, нужен вход.' : w.when ? tr('Изменилось: {}', new Date(w.when).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : w.last ? 'Пока без изменений' : 'Запоминаю страницу…' }),
        ...(w.news || []).map((s) => el('p', { className: 'mine wn', textContent: s })),
        el('div', { className: 'btns' }, btn2('Открыть', () => { seen(); open(w.u, true); fillSide(); }, !!w.news?.length), w.news?.length ? btn2('Прочитано', () => { seen(); fillSide(); }) : '', sureBtn('Убрать', () => { D.watch = L.filter((x) => x !== w); save(); watchMark(); fillSide(); })),
        el('select', { ariaLabel: 'Как часто проверять', onchange: (e) => { w.every = +e.target.value; save(); } }, ...WATCH.map(([m, s]) => el('option', { value: m, textContent: s, selected: w.every === m }))),
        el('label', { className: 'set' }, el('span', {}, 'Следить и за цифрами', el('small', { textContent: 'Для цен и счёта. На других сайтах будет много лишних сообщений' })), el('input', { type: 'checkbox', checked: w.dig, onchange: (e) => { w.dig = e.target.checked; w.seen = null; w.last = 0; save(); watchTick(); } })));
    }),
    L.length ? el('div', { className: 'btns' }, btn2(watching ? 'Проверяю…' : 'Проверить сейчас', () => watchTick(true))) : null,
    el('p', { className: 'e', textContent: (eco() ? 'В экономном режиме страницы сами не проверяются. Нажмите «Проверить сейчас».' : '«Искра» сама открывает страницу в фоне и сообщает о новом тексте. Работает, пока «Искра» запущена.') })];
};

// ───────── набор вкладок кодом
const b64 = { to: (a) => btoa(Array.from(a, (x) => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), from: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) };
const squeeze = async (a, S) => new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
const packTabs = async (l) => 'iskra-tabs-' + b64.to(await squeeze(new TextEncoder().encode(JSON.stringify(l.map((t) => [t.url, nameOf(t).slice(0, 80)]))), CompressionStream));
async function unpackTabs(s) {
  const m = /iskra-tabs-([\w-]{4,30000})/.exec(s.replace(/\s+/g, '')); if (!m) return null;
  try { const l = JSON.parse(new TextDecoder().decode(await squeeze(b64.from(m[1]), DecompressionStream))).filter((x) => Array.isArray(x) && isWeb(x[0]) && host(x[0])).slice(0, 30).map(([u, t]) => ({ url: String(u), title: String(t || '').slice(0, 80) })); return l.length ? l : null; } catch { return null; }
}
let gift = null; const skip = new Set();
VIEWS.share = () => {
  const mine = inSpace().filter((t) => isWeb(t.url)).slice(0, 30), chosen = () => mine.filter((t) => !skip.has(t)), row = (t, box) => el('label', { className: 'set pickt' }, box, badge(t.url, t.title, t.icon), el('span', { className: 'mine' }, nameOf(t), el('small', { textContent: host(t.url) })));
  if (gift) return [el('h3', { textContent: 'Вам прислали вкладки' }), ...gift.map((t) => row(t, null)), el('div', { className: 'btns' }, btn2(tr('Открыть вкладки: {}', gift.length), () => { const l = gift; gift = null; const got = l.map((t) => newTab(t.url, { title: t.title, background: true, lazy: true })); setSide('share'); activate(got[0]); }, true), btn2('Отмена', () => { gift = null; fillSide(); })), el('p', { className: 'e', textContent: 'Открывайте, только если знаете, кто прислал код. Сайты загрузятся, когда вы на них нажмёте.' })];
  const code = el('textarea', { className: 'f', id: 'tcode', rows: 3, placeholder: 'iskra-tabs-…', spellcheck: false });
  return [el('h3', { textContent: 'Отправить другу' }), ...(mine.length ? [...mine.map((t) => row(t, el('input', { type: 'checkbox', checked: !skip.has(t), onchange: (e) => { if (e.target.checked) skip.delete(t); else skip.add(t); } }))), el('div', { className: 'btns' }, btn2('Скопировать код', async () => { const l = chosen(); if (!l.length) return toast('Отметьте хотя бы одну вкладку'); copy(await packTabs(l)); }, true)), el('p', { className: 'e', textContent: 'Друг увидит адреса отмеченных сайтов. Почту и личные страницы лучше снять.' })] : empty('Откройте несколько сайтов, и они появятся здесь.')),
    el('h3', { textContent: 'Код от друга' }), code, el('div', { className: 'btns' }, btn2('Посмотреть', async () => { gift = await unpackTabs(code.value); if (gift) fillSide(); else toast('Это не код вкладок «Искры»'); }))];
};

// ───────── браузер по умолчанию
let isDefault = null;
EV.default = (d) => { const was = isDefault; isDefault = d.on; if (was === false && d.on) toast('«Искра» теперь браузер по умолчанию'); if (was !== d.on && side === 'settings') fillSide(); };
const defaultRow = () => el('div', { className: 'set' }, el('span', {}, 'Браузер по умолчанию', el('small', { textContent: isDefault ? 'Ссылки из других программ открываются в «Искре»' : 'В открывшемся окне выберите «Искру» в разделе «Веб-браузер»' })), isDefault ? null : btn2('Сделать', () => send('makedefault'), true));

const toolsWeb = VIEWS.tools;
VIEWS.tools = () => [el('div', { className: 'btns' }, btn2('Слежение', () => setSide('watch')), btn2('Поделиться вкладками', () => setSide('share'))), ...toolsWeb()];
const initBase = EV.init;
EV.init = (d) => { initBase(d); if (secret) return; watchMark(); send('isdefault'); setTimeout(watchTick, 60e3); setInterval(watchTick, 60e3); };
