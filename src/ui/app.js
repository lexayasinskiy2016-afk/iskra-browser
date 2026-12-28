'use strict';
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const send = (cmd, data = {}) => chrome.webview.postMessage({ cmd, ...data });
const waits = new Map();
let n = 0;
const ask = (cmd, data) => new Promise((ok) => { const tag = 'r' + ++n; waits.set(tag, ok); send(cmd, { ...data, tag }); });
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

const ENGINES = { google: ['Google', 'https://www.google.com/search?q='], yandex: ['Яндекс', 'https://yandex.ru/search/?text='], duck: ['DuckDuckGo', 'https://duckduckgo.com/?q='], bing: ['Bing', 'https://www.bing.com/search?q='] };
const D = {
  settings: { theme: 'ember', look: 'neo', accent: '', search: 'google', ads: true, restore: true, autopip: true, live: '', own: '141a2b1d2540f0f2ffff8ad4', tasks: true, gestures: true, updates: true, hints: true, trTo: '', anim: true, eco: false, hello: true, lang: '' },
  bookmarks: [], history: [], downloads: [], allow: [], dark: [], notes: '', blocked: 0, session: [], active: 0, sideW: 400, tasks: [], names: '', best: 0, records: {}, focus: { until: 0, sites: 'youtube.com, tiktok.com, instagram.com, twitch.tv, roblox.com, netflix.com' },
  spaces: [{ id: 's1', name: 'Главное' }], space: 's1',
  panels: [{ id: 'pTg', url: 'https://web.telegram.org/a/', title: 'Telegram' }, { id: 'pWa', url: 'https://web.whatsapp.com/', title: 'WhatsApp' }, { id: 'pMu', url: 'https://music.youtube.com/', title: 'YouTube Music' }],
};
let hello = null; // открытая встреча с Огоньком
let tabs = [], cur = null, split = null, closed = [], side = null, secret = false, zen = false, full = false, about = {};
const livePanels = new Set();
const lastIn = {}; // последняя вкладка каждого пространства

// ───────── адреса
const isWeb = (u) => /^https?:\/\//i.test(u || '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const isSearch = (u) => /^https?:\/\/(www\.)?(google\.[a-z.]+\/(search|url)|bing\.com\/search|duckduckgo\.com\/(html\/)?\?|(yandex|ya)\.[a-z.]+\/search)/i.test(u) || /^https?:\/\/accounts\./i.test(u); // страницам поиска и входа не место среди любимых сайтов
const searchUrl = (q) => (ENGINES[D.settings.search] || ENGINES.google)[1] + encodeURIComponent(q.trim());
function asUrl(t) {
  const s = t.trim();
  if (/^(https?|file):\/\/\S/i.test(s)) return s;
  if (!s || /\s/.test(s)) return null;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#]|$)/i.test(s)) return 'http://' + s;
  return /^[\p{L}\p{N}_-]+(\.[\p{L}\p{N}_-]+)*\.(\p{L}{2,}|xn--[a-z0-9-]+)(:\d+)?([/?#]|$)/iu.test(s) ? 'https://' + s : null;
}
const resolve = (t) => quick(t)?.url || asUrl(t) || searchUrl(t);
const nameOf = (x) => x.title || host(x.url) || 'Новая вкладка';

// ───────── сохранение
const sess = ({ url, title, icon, pin, space, board }) => ({ url, title: board ? '' : title, icon, pin, space });
let saveT;
function save() {
  if (secret) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    D.session = tabs.map(sess);
    D.active = Math.max(0, tabs.indexOf(cur));
    send('save', { json: JSON.stringify(D) });
  }, 700);
}
// Экономный режим не меняет ваши настройки, а только перекрывает их, пока включён.
const eco = () => !!D.settings.eco, moves = () => D.settings.anim && !eco();
function config() {
  const t = applyTheme(D.settings.theme, D.settings.accent, D.settings.own);
  document.body.classList.toggle('anim', moves()); document.body.classList.toggle('eco', eco()); document.body.classList.toggle('neo', D.settings.look !== 'old'); wallBody();
  send('config', { ads: D.settings.ads, allow: D.allow, dark: D.dark, bg: t[2], night: !!t[1], gestures: D.settings.gestures, updates: D.settings.updates, motion: moves(), eco: eco(), focus: focusHosts(), text: hostText() });
}

// ───────── вкладки
const byId = (id) => tabs.find((t) => t.id === id);
const inSpace = () => tabs.filter((t) => t.space === D.space);
function newTab(url = '', o = {}) {
  const t = { id: o.id || 't' + Date.now().toString(36) + ++n, url, title: o.title || '', icon: o.icon || '', pin: !!o.pin, space: o.space || D.space, live: !!o.live };
  let at = o.after ? tabs.indexOf(o.after) + 1 : tabs.length;
  if (o.at !== undefined) at = Math.min(o.at, tabs.length);
  tabs.splice(at, 0, t);
  sortPins();
  if (o.background) { if (!o.lazy) wake(t); draw(); } else activate(t);
  return t;
}
const sortPins = () => { tabs = [...tabs.filter((t) => t.pin), ...tabs.filter((t) => !t.pin)]; };
function wake(t) { if (!t.live && isDistract(t.url)) { t.error = 'Focus'; return; } if (!t.live && t.url) { t.live = true; send('create', { id: t.id, url: t.url }); } }
const PIP = `(async()=>{const v=[...document.querySelectorAll('video')].filter(v=>v.readyState>1).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];`;
async function activate(t) {
  if (!t || t === cur) return;
  byeHello();
  const old = cur;
  cur = t; typing = false;
  if (t.space !== D.space) D.space = t.space;
  lastIn[t.space] = t.id;
  closePopup();
  wake(t);
  // Уходите с видео — оно продолжится в маленьком окне.
  if (old?.audio && D.settings.autopip && !split?.includes(old) && byId(old.id)) { old.pip = true; send('gesture', { id: old.id, tag: '', js: PIP + `if(v&&!v.paused&&!v.muted&&!document.pictureInPictureElement)await v.requestPictureInPicture()})().catch(()=>{})` }); await new Promise((r) => setTimeout(r, 250)); }
  if (t.pip) { t.pip = false; send('script', { id: t.id, tag: '', js: 'document.pictureInPictureElement&&document.exitPictureInPicture()' }); }
  if (cur !== t) return;
  if (side === 'tools') $('#qr')?.replaceWith(qrView());
  draw(); layout();
  if (t.url) send('focus', { id: t.id }); else { send('focus', { id: '' }); if (!t.board) $('.start input')?.focus(); }
}
function closeTab(t) {
  const i = tabs.indexOf(t);
  if (i < 0) return;
  if (t.url && !secret) { closed.push({ url: t.url, title: t.title, icon: t.icon, pin: t.pin, space: t.space, at: i }); if (closed.length > 30) closed.shift(); }
  const mates = inSpace(), k = mates.indexOf(t), partner = split?.includes(t) && split.find((x) => x !== t);
  if (split?.includes(t)) split = null;
  tabs.splice(i, 1);
  if (t.live) send('close', { id: t.id });
  if (t === cur) {
    cur = null;
    const next = partner || mates[k + 1] || mates[k - 1];
    if (next) activate(next); else if (secret && !tabs.length) return send('exit'); else newTab();
  } else { draw(); layout(); }
}
const reopen = () => { const c = closed.pop(); if (c) { if (!D.spaces.some((s) => s.id === c.space)) c.space = D.space; newTab(c.url, c); } };
function go(url, t = cur) {
  byeHello();
  t.board = null; t.url = url; t.error = null; t.reader = null; t.title = ''; t.icon = '';
  if (t.live) send('nav', { id: t.id, url }); else wake(t);
  draw(); layout(); send('focus', { id: t.id });
}
const open = (url, bg) => { if (bg) newTab(url, { background: true, after: cur }); else go(url); };
function toggleSplit(other) {
  if (split?.includes(cur) && !other) { split = null; draw(); layout(); return; }
  const a = cur;
  const b = other || newTab('', { background: true, after: a });
  if (a === b) return;
  split = [a, b]; wake(b);
  if (!other) activate(b); else { draw(); layout(); }
}
function setSpace(id) {
  if (id === D.space) return;
  D.space = id;
  activate(byId(lastIn[id]) || inSpace()[0] || newTab());
  draw(); layout();
}

// ───────── расположение страниц
const px = (r) => { const k = devicePixelRatio; return { x: r.left * k, y: r.top * k, w: r.width * k, h: r.height * k }; };
const paneTabs = () => (cur && split?.includes(cur) ? split : [cur]);
let layT;
function layout() {
  cancelAnimationFrame(layT);
  layT = requestAnimationFrame(() => {
    const show = [];
    const [a, b] = document.querySelectorAll('.pane');
    if (!hello) paneTabs().forEach((t, i) => { if (t?.url && !t.error && !t.reader) show.push({ id: t.id, ...px((i ? b : a).getBoundingClientRect()) }); });
    if (side?.startsWith('p') && !zen && D.panels.some((p) => p.id === side)) { const r = $('#sBody').getBoundingClientRect(); show.push({ id: side, ...px({ left: r.left, top: r.top, width: r.width - 5, height: r.height }) }); }
    send('layout', { show });
  });
}

// ───────── отрисовка
let drawT;
function draw() { if (!drawT) drawT = requestAnimationFrame(() => { drawT = null; paint(); }); save(); }
const els = new Map();
let drag = null, typing = false;
function tabEl(t) {
  const e = el('div', { className: 'tab', draggable: true, tabIndex: 0 });
  e.setAttribute('role', 'tab');
  e.innerHTML = `<span class="fav"></span><span class="t"></span><span class="m" hidden></span><span class="x" title="Закрыть">${icon('x')}</span>`;
  e.onmousedown = (v) => { if (v.button === 1) v.preventDefault(); if (v.button === 0 && !v.target.closest('.x,.m')) activate(t); };
  e.onauxclick = (v) => { if (v.button === 1) closeTab(t); };
  e.onkeydown = (v) => { if (v.key === 'Enter') activate(t); };
  $('.x', e).onclick = () => closeTab(t);
  $('.m', e).onclick = () => send('mute', { id: t.id, on: !t.muted });
  e.oncontextmenu = (v) => { v.preventDefault(); tabMenu(t, v); };
  e.ondragstart = () => { drag = t; }; e.ondragend = () => { drag = null; };
  e.ondragover = (v) => { if (drag && drag !== t) { v.preventDefault(); e.classList.add('drop'); } };
  e.ondragleave = () => e.classList.remove('drop');
  e.ondrop = () => { e.classList.remove('drop'); if (!drag) return; const to = tabs.indexOf(t); tabs.splice(tabs.indexOf(drag), 1); tabs.splice(to, 0, drag); sortPins(); draw(); };
  return e;
}
function paint() {
  if (!cur) return;
  const mine = inSpace(), box = $('#tabs'), ids = mine.map((t) => t.id).join(), slide = moves() && box.dataset.ids !== undefined && box.dataset.ids !== ids && new Map(mine.filter((t) => els.has(t)).map((t) => [t, els.get(t).getBoundingClientRect().left])); box.dataset.ids = ids;
  for (const [t, e] of els) if (!mine.includes(t)) { e.remove(); els.delete(t); }
  mine.forEach((t, i) => {
    let e = els.get(t);
    if (!e) els.set(t, e = tabEl(t));
    if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
    e.className = 'tab' + (t === cur ? ' on' : '') + (t.pin ? ' pin' : '') + (t.url && (!t.live || t.asleep) ? ' asleep' : '') + (split?.includes(t) ? ' split' : '') + (t.loading ? ' load' : '') + (e.offsetWidth < 84 ? ' narrow' : '');
    e.setAttribute('aria-selected', t === cur);
    $('.t', e).textContent = e.title = nameOf(t);
    const key = t.icon + '|' + host(t.url);
    if (e.dataset.k !== key) { e.dataset.k = key; $('.fav', e).replaceWith(badge(t.url, t.title, t.icon)); }
    const m = $('.m', e); m.hidden = !(t.audio || t.muted); m.innerHTML = icon(t.muted ? 'mute' : 'sound'); m.title = t.muted ? 'Включить звук' : 'Выключить звук';
  });
  if (slide) for (const t of mine) { const e = els.get(t), a = slide.get(t), b = e.getBoundingClientRect().left; if (a === undefined) e.animate([{ opacity: 0, translate: '-14px 0' }, {}], { duration: 200, easing: 'ease-out' }); else if (Math.abs(a - b) > 2) e.animate([{ translate: a - b + 'px 0' }, {}], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); } // соседние вкладки съезжаются
  const c = cur, web = isWeb(c.url), safe = /^https:/.test(c.url) && !c.error;
  const a = $('#addr');
  if (!typing) { let u = c.url; try { u = decodeURI(u); } catch {} a.value = u; }
  $('#lock').innerHTML = icon(!web ? 'search' : safe ? 'lock' : 'open'); $('#lock').className = web && !safe ? 'bad' : ''; $('#lock').title = !web ? '' : safe ? 'Соединение зашифровано' : 'Соединение не зашифровано: не вводите здесь пароли';
  $('#back').disabled = !c.back && !c.reader; $('#fwd').disabled = !c.forward; $('#reload').disabled = !c.url;
  $('#reload').innerHTML = icon(c.loading ? 'x' : 'reload');
  const h = host(c.url), on = D.settings.ads && !D.allow.includes(h), sh = $('#shield');
  sh.hidden = $('#star').hidden = !web; sh.classList.toggle('off', !on); $('b', sh).textContent = on && c.blocked ? Math.min(c.blocked, 999) : '';
  sh.title = !D.settings.ads ? 'Блокировка рекламы выключена в настройках' : on ? tr('Заблокировано: {}. Нажмите, чтобы разрешить рекламу на этом сайте', c.blocked || 0) : 'Реклама на этом сайте разрешена. Нажмите, чтобы блокировать';
  $('#trB').hidden = !web || !!c.error; $('#trB').classList.toggle('act', isTr(c.url)); $('#trB').title = tr(isTr(c.url) ? 'Показать оригинал' : 'Перевести страницу') + ': ' + TO[trTo()];
  $('#star').classList.toggle('act', D.bookmarks.some((b) => b.url === c.url));
  $('#readB').disabled = !web; $('#readB').classList.toggle('act', !!c.reader); $('#splitB').classList.toggle('act', !!split?.includes(c));
  $('#priv').hidden = !secret; if (fresh) $('#upd').title = tr('Готова версия {}. Нажмите, чтобы перезапустить', fresh);
  document.body.classList.toggle('zen', zen); document.body.classList.toggle('busy', !!c.loading && !hello);
  paintRail(); paintPanes();
}
function paintRail() {
  $('#spaces').replaceChildren(...D.spaces.map((s) => { const b = el('button', { className: 'sp' + (s.id === D.space ? ' on' : ''), textContent: s.name[0].toUpperCase(), title: s.name, onclick: () => setSpace(s.id) }); b.oncontextmenu = (e) => { e.preventDefault(); spaceMenu(s, e); }; return b; }),
    ...(secret || D.spaces.length > 5 ? [] : [el('button', { className: 'rb', title: 'Новое пространство: отдельный набор вкладок', innerHTML: icon('folder'), onclick: () => { const s = { id: 's' + Date.now(), name: tr('Пространство {}', D.spaces.length + 1) }; D.spaces.push(s); setSpace(s.id); rename(s); } })]));
  $('#webs').replaceChildren(...(secret ? [] : D.panels.map((p) => { const b = el('button', { className: 'rb' + (side === p.id ? ' on' : '') + (p.audio ? ' live' : ''), title: p.title, onclick: () => setSide(p.id) }, badge(p.url, p.title, p.icon)); b.oncontextmenu = (e) => { e.preventDefault(); webMenu(p, e); }; return b; })));
  $('#addWeb').hidden = secret;
  document.querySelectorAll('#rail [data-p]').forEach((b) => { b.classList.toggle('on', side === b.dataset.p); b.hidden = secret && b.dataset.p !== 'downloads'; });
  $('#rail [data-p=downloads]').classList.toggle('live', D.downloads.some((d) => d.state === 'go'));
}

// ───────── содержимое, которое рисует сам браузер
function paintPanes() {
  const list = paneTabs(), ps = [...document.querySelectorAll('.pane')];
  ps[1].hidden = list.length < 2;
  ps.forEach((p, i) => {
    const t = list[i];
    const key = !t ? '' : t.board && !t.url ? 'b' + t.id : t.error ? 'e' + t.id + t.error : t.reader ? 'r' + t.id + t.reader.at : !t.url ? 's' + t.id : 'web';
    if (p.dataset.k === key) return;
    p.dataset.k = key;
    p.replaceChildren(...(key[0] === 'b' ? [(t.board.pic ? shotView : boardView)(t)] : key[0] === 'e' ? [errorView(t)] : key[0] === 'r' ? [readerView(t)] : key[0] === 's' ? [startView(t)] : []));
    p.onmousedown = () => { if (t && t !== cur) activate(t); };
  });
}
function startView(t) {
  const input = el('input', { placeholder: tr('Искать в {} или ввести адрес', ENGINES[D.settings.search][0]), autocomplete: 'off' });
  const f = el('form');
  f.innerHTML = icon('search'); f.append(input); hintField(input, (v) => go(resolve(v), t));
  const seen = new Set();
  const list = [...D.bookmarks, ...(secret ? [] : D.history.filter((x) => !isSearch(x.url)).sort((a, b) => b.n - a.n))].filter((x) => { const h = host(x.url); return h && !seen.has(h) && seen.add(h); }).slice(0, 12);
  const dial = el('div', { className: 'dial' }, ...list.map((x) => { const b = el('button', { title: x.url, onclick: (e) => (e.ctrlKey ? open(x.url, true) : go(x.url, t)) }, badge(x.url, x.title, x.icon, true), el('span', { textContent: nameOf(x) })); b.onauxclick = (e) => { if (e.button === 1) open(x.url, true); }; return b; }));
  const note = el('p', { className: 'n', textContent: secret ? 'Инкогнито: история и куки исчезнут, когда вы закроете окно. Скачанные файлы останутся, а провайдер и сами сайты по-прежнему видят ваши посещения.' : D.blocked ? tr('Заблокировано рекламы и слежки: {}', D.blocked.toLocaleString(lang)) : 'Нажмите Ctrl+K: быстрые команды найдут вкладку, сайт или нужное действие.' });
  const cv = el('canvas'), v = el('div', { className: 'start' }, cv, el('div', { className: 'col' }, el('div', { className: 'find' }, f, secret ? null : el('button', { className: 'sit', type: 'button', title: 'Огонёк: погода и новое на сайтах', onclick: showHello }, flame())), dial, note));
  dial.after(widgets(v));
  const w = !secret && wall.get(); if (w) { v.classList.add('wall'); v.style.backgroundImage = `linear-gradient(#0006,#000a),url(${w})`; }
  v.children[1].prepend(...clockBox(v, v.children[1]));
  if (D.settings.live !== 'none' && !eco() && !secret && !matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(() => live(cv, D.settings.live));
  return v;
}
function sparks(cv) {
  const g = cv.getContext('2d'), born = (any) => ({ x: Math.random(), y: any ? Math.random() : 1.02, v: 0.0006 + Math.random() * 0.0016, r: 0.6 + Math.random() * 1.8, a: Math.random() * 6 });
  const ps = Array.from({ length: 42 }, () => born(true));
  let last = 0;
  const frame = (t) => {
    if (!cv.isConnected) return;
    requestAnimationFrame(frame);
    if (t - last < 32 || document.hidden || gaming) return;
    last = t;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.clearRect(0, 0, w, h); g.fillStyle = getComputedStyle(cv).getPropertyValue('--accent');
    ps.forEach((p, i) => { p.y -= p.v; p.a += 0.02; if (p.y < 0) ps[i] = born(); g.globalAlpha = Math.max(0, Math.min(1, p.y)) * (0.5 + 0.35 * Math.sin(p.a * 3)); g.beginPath(); g.arc((p.x + Math.sin(p.a) * 0.008) * w, p.y * h, p.r, 0, 7); g.fill(); });
  };
  requestAnimationFrame(frame);
}
function errorView(t) {
  const m = { Focus: ['Идёт «Фокус»', 'Этот сайт закрыт до конца таймера. Закончить раньше можно в инструментах.'], HostNameNotResolved: ['Сайт не найден', 'Проверьте адрес и подключение к интернету.'], Disconnected: ['Нет подключения к интернету', 'Проверьте сеть и попробуйте снова.'], Timeout: ['Сайт не отвечает', 'Попробуйте чуть позже.'], Crashed: ['Страница перестала работать', 'Обычно помогает перезагрузка.'], InvalidUrl: ['Неверный адрес', 'Проверьте, нет ли опечатки.'] };
  const [h, p] = /^Certificate|^ClientCertificate/.test(t.error) ? ['Соединение небезопасно', 'Сертификат сайта не прошёл проверку, поэтому страница не открыта. Проверьте дату на компьютере.'] : m[t.error] || ['Не удалось открыть сайт', 'Сайт недоступен или отклонил соединение.'];
  return el('div', { className: 'err' }, el('div', {}, flame(t.error === 'Focus' ? 'nap' : 'sad'), el('h1', { textContent: h }), el('p', { textContent: p }), el('p', { textContent: t.url }), el('button', { className: 'btn main', textContent: 'Попробовать снова', onclick: () => go(t.url, t) })));
}
async function toggleReader() {
  const t = cur;
  if (t.reader) { t.reader = null; draw(); layout(); return; }
  if (!isWeb(t.url) || t.error) return;
  const a = parse(await ask('reader', { id: t.id }));
  if (!a || a.length < 300) return toast('Здесь не нашлось статьи для чтения');
  t.reader = { ...a, at: Date.now() }; draw(); layout();
}
function readerView(t) {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), v = (k) => getComputedStyle(document.documentElement).getPropertyValue('--' + k);
  // Текст пришёл с чужого сайта, поэтому показывается в песочнице без скриптов.
  const f = el('iframe', { className: 'fill' });
  f.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
  f.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src https: http: data:;style-src 'unsafe-inline'"><base href="${esc(t.url)}" target="_blank"><style>:root{color-scheme:${document.documentElement.style.colorScheme}}body{max-width:42rem;margin:0 auto;padding:48px 24px 90px;background:${v('bar')};color:${v('text')};font:19px/1.65 Georgia,serif;overflow-wrap:break-word}h1{font-size:2em;line-height:1.15}h2,h3{line-height:1.25}a{color:${v('accent')}}img,video{max-width:100%;height:auto;border-radius:10px}.m,figcaption{color:${v('dim')};font-size:.78em}figure{margin:1.5em 0}pre,table{overflow:auto;display:block;font-size:.8em}blockquote{margin:1.3em 0;padding-left:1em;border-left:3px solid ${v('accent')}}</style><p class="m">${esc(host(t.url))} · ${tr('{} мин чтения', Math.max(1, Math.round(t.reader.length / 1100)))}</p><h1>${esc(t.reader.title)}</h1>${t.reader.by ? `<p class="m">${esc(t.reader.by)}</p>` : ''}${t.reader.content}`;
  return f;
}

// ───────── боковая панель
const TITLES = { bookmarks: 'Закладки', history: 'История', downloads: 'Загрузки', notes: 'Заметки', settings: 'Настройки' };
let query = '', freshT;
function setSide(id) {
  side = side === id ? null : id; query = '';
  const p = D.panels.find((x) => x.id === side), s = $('#side');
  s.hidden = !side; s.style.width = D.sideW + 'px';
  if (p && !livePanels.has(p.id)) { livePanels.add(p.id); send('create', { id: p.id, url: p.url }); }
  $('#sBody').classList.remove('fresh');
  if (side) { $('header b', s).textContent = p ? p.title : TITLES[side]; for (const i of ['sBack', 'sRel', 'sOpen']) $('#' + i).hidden = !p; $('#sBody').className = p ? 'web' : ''; $('#sBody').replaceChildren(); fillSide(); $('#sBody').classList.add('fresh'); clearTimeout(freshT); freshT = setTimeout(() => $('#sBody').classList.remove('fresh'), 600); }
  draw(); layout();
  if (p) send('focus', { id: p.id });
}
const kill = (label, fn) => el('button', { className: 'k', title: label, innerHTML: icon('x'), onclick: (e) => { e.stopPropagation(); fn(); save(); fillSide(); } });
function rowOf(x, sub, del) { const r = el('div', { className: 'row', tabIndex: 0, title: x.url, onclick: (e) => open(x.url, e.ctrlKey) }, badge(x.url, x.title, x.icon), el('span', {}, el('span', { textContent: nameOf(x) }), el('small', { textContent: sub })), del); r.onauxclick = (e) => { if (e.button === 1) open(x.url, true); }; r.onkeydown = (e) => { if (e.key === 'Enter' && e.target === r) open(x.url); }; return r; }
function fillSide() {
  const b = $('#sBody'), make = VIEWS[side];
  if (!make) return;
  let list = $('#list', b);
  if (!list) {
    list = el('div', { id: 'list' });
    if (side === 'notes') { b.replaceChildren(el('textarea', { id: 'notes', value: D.notes, placeholder: 'Пишите сюда. Сохраняется само. Выделенный на сайте текст можно добавить правой кнопкой мыши.', oninput: (e) => { D.notes = e.target.value; save(); } })); $('#notes').focus(); return; }
    b.replaceChildren(...(side === 'bookmarks' || side === 'history' ? [el('input', { className: 'f', placeholder: 'Найти', oninput: (e) => { query = e.target.value.trim().toLowerCase(); fillSide(); } })] : []), list);
  }
  list.replaceChildren(...make().filter(Boolean));
}
const match = (x) => (x.title + ' ' + x.url).toLowerCase().includes(query);
const size = (v) => { const u = ['Б', 'КБ', 'МБ', 'ГБ'], i = v ? Math.min(3, Math.floor(Math.log2(v) / 10)) : 0; return (v / 1024 ** i).toLocaleString(lang, { maximumFractionDigits: i > 1 ? 1 : 0 }) + ' ' + tr(u[i]); };
const empty = (t) => [el('p', { className: 'e', textContent: t })];
const VIEWS = {
  notes: () => [],
  bookmarks: () => { const l = D.bookmarks.filter(match); return l.length ? l.map((x) => { const r = rowOf(x, host(x.url), kill('Удалить', () => { D.bookmarks = D.bookmarks.filter((y) => y !== x); draw(); })); r.oncontextmenu = (e) => { e.preventDefault(); menu([{ icon: 'plus', label: 'Открыть в новой вкладке', run: () => open(x.url, true) }, { icon: 'pin', label: 'Закрепить в боковой панели', run: () => addPanel(x.url, x.title, x.icon) }, { icon: 'x', label: 'Удалить', run: () => { D.bookmarks = D.bookmarks.filter((y) => y !== x); draw(); fillSide(); } }], e.clientX, e.clientY); }; return r; }) : empty(query ? 'Ничего не найдено.' : 'Нажмите звёздочку в адресной строке, и страница появится здесь.'); },
  history: () => { const out = []; let day; for (const x of D.history.filter(match).slice(0, 300)) { const d = new Date(x.t), s = d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }); if (s !== day) out.push(el('h3', { textContent: day = s })); out.push(rowOf(x, d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) + ' · ' + host(x.url), kill('Удалить', () => { D.history = D.history.filter((y) => y !== x); }))); } return out.length ? out : empty(query ? 'Ничего не найдено.' : 'История пуста.'); },
  downloads: () => D.downloads.length ? D.downloads.map((d) => {
    const live = d.state === 'go' || d.state === 'pause', op = (o) => send('download', { key: d.key, op: o, path: d.path });
    const s = el('span', {}, el('span', { textContent: d.name }), el('small', { textContent: tr(({ go: 'Скачивается', pause: 'Пауза', done: 'Готово', cancel: 'Отменено', fail: 'Не удалось скачать' })[d.state]) + (live && d.size ? ` · ${size(d.got)} / ${size(d.size)}` : d.state === 'done' ? ' · ' + size(d.got) : '') }));
    if (live) { const i = el('i'); i.style.width = (d.size ? d.got / d.size * 100 : 30) + '%'; s.append(el('div', { className: 'pb' }, i)); }
    const b = (t, i, o) => el('button', { className: 'k', title: t, innerHTML: icon(i), onclick: (e) => { e.stopPropagation(); op(o); } });
    const f = el('span', { className: 'fav', innerHTML: icon('down') });
    return el('div', { className: 'row', title: d.state === 'done' ? 'Открыть' : '', onclick: () => { if (d.state === 'done') op('open'); } }, f, s, ...(live ? [d.state === 'go' ? b('Пауза', 'min', 'pause') : b('Продолжить', 'fwd', 'resume'), b('Отменить', 'x', 'cancel')] : [d.state === 'done' ? b('Показать в папке', 'folder', 'folder') : null, kill('Убрать из списка', () => { D.downloads = D.downloads.filter((x) => x !== d); })]));
  }) : empty('Здесь появятся скачанные файлы.'),
  settings: () => {
    const s = D.settings, set = (k, v) => { s[k] = v; config(); draw(); document.querySelectorAll('.pane').forEach((p) => { if (p.dataset.k?.[0] === 's' || p.dataset.k?.[0] === 'r') p.dataset.k = '!'; }); fillSide(); };
    const row = (t, note, c) => el('label', { className: 'set' }, el('span', {}, t, note ? el('small', { textContent: note }) : null), c);
    const check = (k, t, note) => row(t, note, el('input', { type: 'checkbox', checked: s[k], onchange: (e) => set(k, e.target.checked) }));
    const wipe = (t, what) => { const b = el('button', { className: 'btn', textContent: t }); b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно? Ещё раз'; setTimeout(() => { delete b.dataset.sure; b.textContent = t; }, 3000); return; } if (what === 'history') { D.history = []; closed = []; draw(); toast('История очищена'); } else send('clear', { what }); fillSide(); }; return b; };
    const drop = (title, key) => (D[key].length ? [el('h3', { textContent: title }), ...D[key].map((h) => el('div', { className: 'row' }, el('span', {}, el('span', { textContent: h })), kill('Убрать', () => { D[key] = D[key].filter((x) => x !== h); config(); send('restyle', { host: h }); })))] : []);
    return [row('Язык', '', el('select', { id: 'lang', onchange: (e) => { setLang(e.target.value); set('lang', e.target.value); els.forEach((e) => { e.dataset.k = ''; }); } }, ...Object.entries(LANGS).map(([k, v]) => el('option', { value: k, textContent: v, selected: lang === k })))), row('Внешний вид', '', el('select', { id: 'look', onchange: (e) => { set('look', e.target.value); layout(); } }, ...[['neo', 'Новый'], ['old', 'Классический']].map(([k, n]) => el('option', { value: k, textContent: n, selected: s.look === k })))), row('Экономный режим', 'Меньше памяти и нагрузки на компьютер', el('input', { type: 'checkbox', id: 'eco', checked: s.eco, onchange: (e) => setEco(e.target.checked) })), s.eco ? el('p', { className: 'e', textContent: ECO }) : null, el('h3', { textContent: 'Тема' }), el('div', { className: 'themes' }, ...Object.entries(THEMES).map(([k, t]) => { const b = el('button', { className: s.theme === k ? 'on' : '', onclick: () => set('theme', k) }, el('span', { textContent: t[0] }), el('i')); b.style.background = t[3]; b.style.color = t[5]; b.lastChild.style.background = t[7]; return b; })),
      ...(s.theme === 'own' ? ownView(set) : []), s.theme === 'own' ? null : row('Свой цвет', '', el('span', { className: 'cl' }, s.accent ? el('button', { className: 'btn', textContent: 'Сбросить', onclick: () => set('accent', '') }) : null, el('input', { type: 'color', value: s.accent || THEMES[s.theme]?.[7] || '#ff7a3d', onchange: (e) => set('accent', e.target.value) }))),
      el('div', { className: 'set' }, el('span', {}, 'Свой фон', el('small', { textContent: 'Картинка на стартовой странице' })), el('span', { className: 'cl' }, wall.get() ? el('button', { className: 'btn', textContent: 'Убрать', onclick: () => { wall.del(); set('theme', s.theme); } }) : null, el('button', { className: 'btn', textContent: 'Выбрать', onclick: () => { const i = el('input', { type: 'file', accept: 'image/*' }); i.onchange = async () => { if (i.files[0] && await pickWall(i.files[0])) set('theme', s.theme); }; i.click(); } }))),
      el('h3', { textContent: 'Работа' }), row('Поиск', '', el('select', { onchange: (e) => set('search', e.target.value) }, ...Object.entries(ENGINES).map(([k, v]) => el('option', { value: k, textContent: v[0], selected: s.search === k })))), row('Переводить сайты на', '', el('select', { id: 'trto', className: 'mine', onchange: (e) => set('trTo', e.target.value) }, ...Object.entries(TO).map(([k, v]) => el('option', { value: k, textContent: v, selected: trTo() === k })))), check('hints', 'Подсказки при поиске', 'То, что вы печатаете, видит выбранный поисковик. В инкогнито выключено'),
      defaultRow(), check('restore', 'Открывать прошлые вкладки'), check('autopip', 'Видео в мини-окне', 'Когда уходите с вкладки, где играет видео'), row('Живой фон', 'На стартовой странице', el('select', { id: 'live', onchange: (e) => set('live', e.target.value) }, ...Object.entries(LIVE).map(([k, v]) => el('option', { value: k, textContent: v, selected: s.live === k })))), check('anim', 'Плавные анимации', 'В «Искре» и на сайтах, которые откроете потом'), check('hello', 'Огонёк встречает при запуске', 'Время, погода и новое на любимых сайтах'), cityRow(), check('tasks', 'Задачи на стартовой'), check('gestures', 'Жесты мышью', 'Правая кнопка и движение: ← назад, → вперёд, ↑ вверх, ↓ вниз'),
      check('updates', 'Обновлять «Искру» автоматически', 'Новая версия устанавливается после перезапуска'), el('div', { className: 'btns' }, el('button', { className: 'btn', textContent: 'Проверить обновления', onclick: () => { if (fresh) return restart(); toast('Проверяю обновления…'); send('update'); } })),
      el('h3', { textContent: 'Защита' }), check('ads', 'Блокировать рекламу и слежку', 'Для одного сайта: щит в адресной строке'), ...drop('Реклама разрешена', 'allow'), ...drop('Затемнённые сайты', 'dark'),
      el('h3', { textContent: 'Очистить' }), el('div', { className: 'btns' }, wipe('Историю', 'history'), wipe('Куки и входы', 'cookies'), wipe('Кэш', 'cache'), wipe('Сохранённые пароли', 'passwords')),
      el('p', { className: 'e', textContent: tr('Искра {}, движок Edge WebView2 {}. Движок обновляется вместе с Windows.', about.version || '', about.engine || '') })];
  },
};
function addPanel(url, title, ic) {
  if (!isWeb(url)) return toast('Сначала откройте сайт, который хотите добавить');
  const old = D.panels.find((p) => p.url === url);
  if (old) return setSide(old.id);
  const p = { id: 'p' + Date.now().toString(36), url, title: title || host(url), icon: ic || '' };
  D.panels.push(p); side = null; setSide(p.id);
}
$('#grip').onpointerdown = (e) => { const g = $('#grip'); g.setPointerCapture(e.pointerId); const x0 = e.clientX, w0 = D.sideW; g.onpointermove = (v) => { D.sideW = Math.max(280, Math.min(innerWidth * 0.6, w0 + v.clientX - x0)); $('#side').style.width = D.sideW + 'px'; layout(); }; g.onpointerup = () => { g.onpointermove = null; save(); }; };

// ───────── меню, подсказки и быстрые команды (рисуются в отдельном слое поверх страниц)
let pop = null;
function showPopup(kind, items, x, y, w, extra = {}) {
  const h = Math.min(innerHeight - 16, items.reduce((a, i) => a + (i.sep ? 9 : 36), kind === 'palette' ? 64 : 12));
  if (kind === 'menu') { x = Math.max(4, Math.min(x, innerWidth - w - 6)); y = Math.max(4, Math.min(y, innerHeight - h - 6)); }
  const first = pop?.kind !== kind;
  pop = { kind, items, x, y, w };
  send('popup', { rect: px({ left: x, top: y, width: w, height: h }), focus: first && kind !== 'suggest', data: { kind, theme: D.settings.theme, accent: D.settings.accent, own: D.settings.own, anim: moves(), first, items: items.map(({ run, ...i }) => ({ ...i, label: i.label && (i.raw ? i.label : tr(i.label)), note: i.note && tr(i.note) })), ...extra, hint: extra.hint && tr(extra.hint) } });
}
function closePopup() { if (pop) { pop = null; send('popup', { rect: null }); } }
const menu = (items, x, y) => showPopup('menu', items, x, y, 290);
document.addEventListener('mousedown', (e) => { if (pop && !(pop.kind === 'suggest' && e.target === field)) closePopup(); }, true);

function actions() {
  const c = cur, web = isWeb(c.url), h = host(c.url);
  return [
    { icon: 'plus', label: 'Новая вкладка', note: 'Ctrl+T', run: () => newTab() },
    secret ? null : { icon: 'mask', label: 'Окно инкогнито', note: 'Ctrl+Shift+N', run: () => send('secret') },
    closed.length ? { icon: 'back', label: 'Вернуть закрытую вкладку', note: 'Ctrl+Shift+T', run: reopen } : null, { sep: true },
    web ? { g: 'page', icon: 'book', label: c.reader ? 'Выйти из режима чтения' : 'Режим чтения', note: 'F9', run: toggleReader } : null,
    { g: 'study', icon: 'pen', label: 'Доска для рисования', run: newBoard },
    { g: 'view', icon: 'split', label: split?.includes(c) ? 'Убрать второй экран' : 'Разделить экран', note: 'Ctrl+Shift+E', run: () => toggleSplit() },
    web && !secret ? { g: 'page', icon: 'moon', label: D.dark.includes(h) ? 'Не затемнять этот сайт' : 'Затемнить этот сайт', run: () => { D.dark = D.dark.includes(h) ? D.dark.filter((x) => x !== h) : [...D.dark, h]; config(); send('restyle', { host: h }); save(); } } : null,
    web ? { g: 'media', icon: 'pip', label: 'Видео в мини-окне', run: async () => { const r = parse(await ask('gesture', { id: c.id, js: PIP + `if(!v)return 0;if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture();return 1})()` })); if (!r?.result?.value) toast('Нет видео, которое можно вынести'); } } : null,
    web ? { g: 'media', icon: 'speed', label: 'Скорость видео', keep: true, run: () => menu([0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((x) => ({ icon: 'speed', label: String(x).replace('.', ',') + '×', run: async () => { if (!+(await ask('script', { id: c.id, js: `(()=>{const v=document.querySelectorAll('video');v.forEach(e=>e.playbackRate=${x});return v.length})()` }))) toast('На странице нет видео'); } })), innerWidth - 300, 92) } : null,
    web ? { g: 'media', icon: 'sound', label: 'Громкость видео до 300%', keep: true, run: louder } : null,
    web ? { g: 'media', icon: 'reload', label: 'Повторять видео', run: loopVideo } : null,
    web ? { g: 'page', icon: 'tr', label: isTr(c.url) ? 'Показать оригинал' : 'Перевести страницу', run: () => trPage(c) } : null,
    secret ? null : { g: 'more', icon: 'tr', label: 'Переводчик', run: () => trText('') },
    web ? { g: 'page', icon: 'pen', label: 'Рисовать на странице', run: pen } : null,
    web ? { g: 'page', icon: 'sound', label: 'Читать вслух / остановить', run: aloud } : null,
    web ? { icon: 'camera', label: 'Снимок страницы', note: '›', keep: true, run: shotMenu } : null,
    web && !secret ? { g: 'page', icon: 'eye', label: 'Следить за страницей', run: () => addWatch(c.url, nameOf(c)) } : null,
    !secret ? { g: 'more', icon: 'folder', label: 'Поделиться вкладками', run: () => { if (side !== 'share') setSide('share'); } } : null,
    web && !secret ? { g: 'page', icon: 'pin', label: 'Закрепить сайт в боковой панели', run: () => addPanel(c.url, c.title, c.icon) } : null, { sep: true },
    web ? { g: 'page', icon: 'search', label: 'Найти на странице', note: 'Ctrl+F', run: () => send('find', { id: c.id }) } : null,
    web ? { g: 'view', icon: 'zoom', label: tr('Масштаб: {}%', c.zoom || 100), keep: true, run: () => menu([['Крупнее', 0.1], ['Мельче', -0.1], ['Обычный', 0]].map(([l, by]) => ({ icon: 'zoom', label: l, run: () => send('zoom', { id: c.id, by }) })), innerWidth - 300, 92) } : null,
    web ? { g: 'page', icon: 'print', label: 'Печать', note: 'Ctrl+P', run: () => send('print', { id: c.id }) } : null,
    web ? { g: 'page', icon: 'ext', label: 'Открыть в обычном браузере', run: () => send('external', { url: c.url }) } : null,
    web ? { g: 'page', icon: 'code', label: 'Инструменты разработчика', note: 'F12', run: () => send('devtools', { id: c.id }) } : null, { sep: true },
    { g: 'view', icon: 'speed', label: 'Экономный режим', note: eco() ? '✓' : '', run: () => setEco(!eco()) },
    { g: 'view', icon: 'eye', label: 'Только страница', note: 'F8', run: toggleZen },
    secret ? null : { g: 'study', icon: 'pen', label: 'Для урока: кто к доске, секундомер', run: () => { if (side !== 'school') setSide('school'); } },
    secret ? null : { g: 'more', icon: 'tools', label: 'Инструменты: таймер, задачи, QR-код', run: () => { if (side !== 'tools') setSide('tools'); } },
    secret ? null : { g: 'more', icon: 'game', label: 'Игры', run: () => { if (side !== 'game') setSide('game'); } },
    secret ? null : { g: 'study', icon: 'book', label: 'Карточки', run: () => { if (side !== 'cards') setSide('cards'); } },
    secret ? null : { g: 'study', icon: 'note', label: 'Конспект', run: () => { if (side !== 'digest') setSide('digest'); } },
    secret ? null : { g: 'more', icon: 'bolt', label: gaming ? 'Выключить игровой режим' : 'Игровой режим на час', run: () => (gaming ? gameOver() : (gameMode(60), toast('Игровой режим включён'))) },
    { end: 1, icon: 'eye', label: 'Что умеет «Искра»', run: () => { if (side !== 'help') setSide('help'); } },
    secret ? null : { end: 1, icon: 'gear', label: 'Настройки', run: () => { if (side !== 'settings') setSide('settings'); } },
  ].filter(Boolean).filter((x, i, l) => !(x.sep && (!l[i + 1] || l[i + 1].sep)));
}
const toggleZen = () => { zen = !zen; paint(); layout(); };
function tabMenu(t, e) {
  const rest = inSpace().filter((x) => x !== t && !x.pin);
  menu([
    { icon: 'pin', label: t.pin ? 'Открепить' : 'Закрепить', run: () => { t.pin = !t.pin; sortPins(); draw(); } },
    { icon: 'plus', label: 'Дублировать', run: () => newTab(t.url, { after: t }) },
    t !== cur ? { icon: 'split', label: 'Показать рядом с текущей', run: () => toggleSplit(t) } : null,
    t.live ? { icon: t.muted ? 'sound' : 'mute', label: t.muted ? 'Включить звук' : 'Выключить звук', run: () => send('mute', { id: t.id, on: !t.muted }) } : null,
    ...D.spaces.filter((s) => s.id !== t.space).map((s) => ({ icon: 'folder', label: tr('Перенести: {}', s.name), run: () => { const c = t === cur; t.space = s.id; if (c) setSpace(s.id); draw(); } })), { sep: true },
    { icon: 'x', label: 'Закрыть', note: 'Ctrl+W', run: () => closeTab(t) },
    rest.length ? { icon: 'x', label: 'Закрыть остальные', run: () => { activate(t); rest.forEach(closeTab); } } : null,
  ].filter(Boolean), e.clientX, e.clientY);
}
function rename(s) { showPopup('palette', [], 72, 8, 360, { mode: 'rename', value: s.name, hint: 'Название пространства' }); pop.rename = s; }
function spaceMenu(s, e) {
  menu([{ icon: 'note', label: 'Переименовать', run: () => rename(s) }, D.spaces.length > 1 ? { icon: 'x', label: 'Удалить, вкладки перенести в соседнее', run: () => { const to = D.spaces.find((x) => x !== s).id; tabs.forEach((t) => { if (t.space === s.id) t.space = to; }); D.spaces = D.spaces.filter((x) => x !== s); if (D.space === s.id) D.space = to; draw(); } } : null].filter(Boolean), e.clientX, e.clientY);
}
function webMenu(p, e) {
  menu([{ icon: 'ext', label: 'Открыть вкладкой', run: () => newTab(p.url) }, { icon: 'reload', label: 'Обновить', run: () => send('reload', { id: p.id }) }, { icon: 'up', label: 'Выше', run: () => { const i = D.panels.indexOf(p); if (i > 0) { D.panels.splice(i, 1); D.panels.splice(i - 1, 0, p); draw(); } } },
    { icon: 'x', label: 'Убрать из панели', run: () => { if (side === p.id) setSide(p.id); D.panels = D.panels.filter((x) => x !== p); if (livePanels.delete(p.id)) send('close', { id: p.id }); draw(); } }], e.clientX, e.clientY);
}
function found(q, pal) {
  const s = q.trim().toLowerCase(), words = s.split(/\s+/), ok = (x) => { const h = `${x.title || ''} ${x.label ? x.label + ' ' + tr(x.label) : ''} ${x.url || ''}`.toLowerCase(); return words.every((w) => h.includes(w)); };
  const out = [], seen = new Set();
  const add = (list, max, ic, note, run) => { for (const x of list) { if (max <= 0) break; if (x.url && !seen.has(x.url) && ok(x)) { seen.add(x.url); max--; out.push({ icon: ic, label: nameOf(x), note: note || host(x.url), run: () => run(x) }); } } };
  if (s) {
    const v = calc(q), k = quick(q);
    if (v !== null) { const t = String(v).replace('.', ','); out.push({ icon: 'bolt', label: '= ' + t, note: 'Скопировать', run: () => { navigator.clipboard.writeText(t).then(() => toast(tr('Скопировано: {}', t)), () => toast('= ' + t)); } }); }
    const cv = convert(q); if (cv) out.push({ icon: 'bolt', label: '= ' + cv, note: 'Скопировать', run: () => navigator.clipboard.writeText(cv).then(() => toast(tr('Скопировано: {}', cv)), () => toast('= ' + cv)) });
    if (k) out.push({ icon: 'search', label: k.text, note: tr('Искать: {}', tr(k.name)), run: () => (pal ? newTab(k.url) : go(k.url)) });
  }
  if (s && !pal) { const u = asUrl(q); if (u) out.push({ icon: 'globe', label: q.trim(), note: 'Перейти', run: () => go(u) }); out.push({ icon: 'search', label: q.trim(), raw: true, first: true, note: tr('Искать: {}', ENGINES[D.settings.search][0]), run: () => go(searchUrl(q)) }); }
  add(tabs.filter((t) => t !== cur), pal ? 5 : 2, 'folder', 'Открытая вкладка', activate);
  if (pal) out.push(...actions().filter((a) => !a.sep && (!s || ok(a))).slice(0, s ? 6 : 5));
  if (s) { add(D.bookmarks, 3, 'star', '', (x) => go(x.url)); if (!secret) add([...D.history].sort((a, b) => host(b.url).startsWith(s) - host(a.url).startsWith(s) || b.n - a.n), 4, 'clock', '', (x) => go(x.url)); }
  if (s && pal) out.push({ icon: 'search', label: q.trim(), note: asUrl(q) ? 'Перейти' : tr('Искать: {}', ENGINES[D.settings.search][0]), run: () => newTab(resolve(q)) });
  return out.slice(0, 9);
}
const palette = (q = '') => { const w = Math.min(620, innerWidth - 80); showPopup('palette', found(q, true), (innerWidth - w) / 2, 96, w, { hint: 'Вкладка, сайт или действие' }); };
function runItem(i) { const it = pop?.items[i]; if (!it) return; typing = false; if (it.keep) pop = { kind: 'none', items: [] }; else closePopup(); it.run(); }

// ───────── подсказки: одинаковые в адресной строке и в поиске новой вкладки
const addr = $('#addr'), hintsOf = new Map();
let sel = -1, field = addr, hints = [], hintT;
const hintsOk = (q) => D.settings.hints && !secret && q.length > 0 && q.length <= 100 && !asUrl(q) && !/:\/\/|@/.test(q); // адреса, почта и инкогнито поисковику не отправляются
async function fetchHints(q, inp) {
  const key = D.settings.search + lang + q; let l = hintsOf.get(key);
  if (!l) { const r = parse(await ask('hints', { engine: D.settings.search, lang, q })); l = Array.isArray(r?.[1]) ? r[1].filter((x) => typeof x === 'string' && x.length < 200).slice(0, 8) : []; if (l.length) { hintsOf.set(key, l); if (hintsOf.size > 300) hintsOf.delete(hintsOf.keys().next().value); } }
  if (field !== inp || inp.value.trim() !== q || sel >= 0 || !typing) return;
  hints = l; suggest(true);
}
function suggest(ready) {
  const q = field.value.trim(), low = q.toLowerCase(); if (!q) return closePopup();
  if (ready !== true) { clearTimeout(hintT); if (hintsOk(q)) { const inp = field, now = hintsOf.has(D.settings.search + lang + q); hintT = setTimeout(() => fetchHints(q, inp), now ? 0 : 130); hints = hints.filter((x) => x.toLowerCase().startsWith(low)); } else hints = []; }
  const l = found(q), at = l.findIndex((x) => x.first) + 1, more = hints.filter((x) => x.toLowerCase() !== low).slice(0, 6).map((x) => ({ icon: 'search', label: x, raw: true, run: () => go(searchUrl(x)) }));
  l.splice(at, 0, ...more); if (!l.length) return closePopup();
  const r = (field === addr ? $('#omni') : field.form).getBoundingClientRect(); showPopup('suggest', l.slice(0, 10), r.left, r.bottom + 5, r.width, { sel });
}
function hintField(inp, submit) { // submit: что сделать по Enter без выбранной подсказки
  inp.addEventListener('input', () => { field = inp; typing = true; sel = -1; suggest(); });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) { if (inp === addr || field === inp) typing = false; if (pop?.kind === 'suggest' && field === inp) closePopup(); if (inp === addr) paint(); } }, 180));
  inp.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && pop?.kind === 'suggest' && field === inp) { e.preventDefault(); const n = pop.items.length; sel = e.key === 'ArrowDown' ? (sel + 1) % n : (sel <= 0 ? n : sel) - 1; showPopup('suggest', pop.items, pop.x, pop.y, pop.w, { sel }); }
    if (e.key === 'Escape') { typing = false; closePopup(); if (inp === addr) { paint(); addr.select(); } }
  });
  inp.form.onsubmit = (e) => { e.preventDefault(); clearTimeout(hintT); if (pop?.kind === 'suggest' && field === inp && sel >= 0) return runItem(sel); const v = inp.value; typing = false; closePopup(); if (v.trim()) { inp.blur(); submit(v); } };
}
hintField(addr, (v) => go(resolve(v)));
addr.onfocus = () => setTimeout(() => { if (!typing) addr.select(); });

let toastT;
function toast(text, path) { const t = $('#toast'); t.textContent = text; t.title = path ? 'Показать в папке' : ''; t.hidden = false; t.className = path ? 'link' : ''; t.onclick = () => { if (path) send('download', { key: '', op: 'folder', path }); t.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 5000); }
function star() { if (!isWeb(cur.url) || secret) return; const i = D.bookmarks.findIndex((b) => b.url === cur.url); if (i >= 0) D.bookmarks.splice(i, 1); else D.bookmarks.push({ url: cur.url, title: nameOf(cur), icon: cur.icon }); if (side === 'bookmarks') fillSide(); draw(); }

// ───────── кнопки и клавиши
$('#new').onclick = () => newTab();
$('#back').onclick = () => (cur.reader ? toggleReader() : send('back', { id: cur.id })); $('#fwd').onclick = () => send('forward', { id: cur.id });
$('#reload').onclick = () => (cur.error ? go(cur.url) : send(cur.loading ? 'stop' : 'reload', { id: cur.id }));
$('#star').onclick = star; $('#readB').onclick = toggleReader; $('#splitB').onclick = () => toggleSplit(); $('#cmd').onclick = () => palette();
$('#shield').onclick = () => { if (secret) return; if (!D.settings.ads) return side !== 'settings' && setSide('settings'); const h = host(cur.url); D.allow = D.allow.includes(h) ? D.allow.filter((x) => x !== h) : [...D.allow, h]; config(); cur.blocked = 0; send('reload', { id: cur.id }); draw(); };
$('#menu').onclick = () => mainMenu();
$('#addWeb').onclick = () => addPanel(cur.url, cur.title, cur.icon);
document.querySelectorAll('#rail [data-p]').forEach((b) => { b.onclick = () => setSide(b.dataset.p); });
$('#sX').onclick = () => setSide(side); $('#sBack').onclick = () => send('back', { id: side }); $('#sRel').onclick = () => send('reload', { id: side });
$('#sOpen').onclick = () => { const p = D.panels.find((x) => x.id === side); if (p) newTab(p.now || p.url); };
$('#wmin').onclick = () => send('min'); $('#wmax').onclick = () => send('max'); $('#wx').onclick = () => send('exit');
let lastSide = 'bookmarks';
const step = (d) => { const l = inSpace(); activate(l[(l.indexOf(cur) + d + l.length) % l.length]); };
const KEYS = { new: () => newTab(), secret: () => send('secret'), close: () => closeTab(cur), reopen, address: () => { if (zen) toggleZen(); addr.focus(); addr.select(); }, palette: () => palette(), star, history: () => !secret && setSide('history'), downloads: () => setSide('downloads'), notes: () => !secret && setSide('notes'), settings: () => !secret && setSide('settings'),
  side: () => { if (side) { lastSide = side; setSide(side); } else if (!secret) setSide(TITLES[lastSide] || D.panels.some((p) => p.id === lastSide) ? lastSide : 'bookmarks'); }, split: () => toggleSplit(), shot: () => isWeb(cur.url) && send('shot', { id: cur.id }), next: () => step(1), prev: () => step(-1), zen: toggleZen, reader: toggleReader, reload: () => cur.url && send('reload', { id: cur.id }), escape: closePopup };

// ───────── события страниц
const target = (id) => byId(id) || D.panels.find((p) => p.id === id);
function visit(t) { if (secret || !isWeb(t.url)) return; const i = D.history.findIndex((h) => h.url === t.url), o = i >= 0 ? D.history.splice(i, 1)[0] : { n: 0 }; D.history.unshift({ url: t.url, title: t.title || o.title || '', icon: t.icon || o.icon || '', n: o.n + 1, t: Date.now() }); if (D.history.length > 2500) D.history.length = 2500; }
const EV = {
  result: ({ id, value }) => { waits.get(id)?.(value); waits.delete(id); },
  nav: (d) => {
    const p = D.panels.find((x) => x.id === d.id); if (p) { if (isWeb(d.url)) p.now = d.url; return; }
    const t = byId(d.id); if (!t) return;
    t.back = d.back; t.forward = d.forward;
    if (!isWeb(d.url) && !/^file:/.test(d.url)) { draw(); return; }
    const moved = t.url !== d.url || !t.seen; t.seen = true; t.url = d.url; if (!t.error) t.title = d.title || t.title;
    if (moved) visit(t); else { const h = D.history[0]; if (h?.url === t.url && d.title) h.title = d.title; }
    draw();
  },
  loading: (d) => { const t = byId(d.id); if (!t) return; t.loading = d.on; if (d.on) { t.error = null; t.blocked = 0; if (t.reader) t.reader = null; if (host(d.url) !== host(t.url)) t.icon = ''; layout(); } draw(); },
  failed: (d) => { const t = byId(d.id); if (!t) return; if (isWeb(d.url)) t.url = d.url; t.error = d.code; t.loading = false; t.title = host(t.url); draw(); layout(); },
  icon: (d) => { const t = target(d.id); if (!t) return; t.icon = d.icon; if (byId(d.id)) for (const x of [D.history.find((h) => h.url === t.url), ...D.bookmarks.filter((b) => host(b.url) === host(t.url))]) if (x) x.icon = d.icon; draw(); },
  audio: (d) => { const t = target(d.id); if (t) { t.audio = d.on; t.muted = d.muted; draw(); mixer(); } },
  blocked: (d) => { D.blocked++; const t = byId(d.id); if (t) { t.blocked = d.n; draw(); } },
  sleep: (d) => { const t = byId(d.id); if (t && !!t.asleep !== d.on) { t.asleep = d.on; draw(); } },
  unload: (d) => { // экономный режим: давно забытая страница закрывается, вкладка остаётся
    if (!eco() || D.downloads.some((x) => x.state === 'go')) return;
    if (livePanels.has(d.id)) { const p = D.panels.find((x) => x.id === d.id); if (side !== d.id) { livePanels.delete(d.id); if (p) p.audio = false; send('close', { id: d.id }); } return; }
    const t = byId(d.id); if (!t || !t.live || t === cur || t.pin || t.audio || split?.includes(t) || !isWeb(t.url)) return;
    t.live = t.asleep = t.loading = false; send('close', { id: t.id }); draw();
  },
  zoom: (d) => { const t = byId(d.id); if (t) t.zoom = d.value; },
  focused: (d) => { if (pop && pop.kind !== 'palette') closePopup(); const t = byId(d.id); if (t && t !== cur && split?.includes(t)) activate(t); },
  blur: () => closePopup(),
  newtab: (d) => { const o = byId(d.opener); newTab(isWeb(d.url) ? d.url : 'about:blank', { id: d.id, live: true, after: o || cur, background: d.background, lazy: true }); },
  closeme: (d) => { const t = byId(d.id); if (t) closeTab(t); },
  open: (d) => { if (!isWeb(d.url)) return; const t = newTab(d.url, { after: byId(d.opener) || cur, background: d.background || d.split }); if (d.split) toggleSplit(t); },
  search: (d) => newTab(searchUrl(d.text), { after: byId(d.opener) || cur }),
  panel: (d) => addPanel(d.url),
  note: (d) => { D.notes += (D.notes ? '\n\n' : '') + d.text + (isWeb(d.url) ? '\n' + d.url : ''); if ($('#notes')) $('#notes').value = D.notes; save(); toast('Добавлено в заметки'); },
  download: (d) => { const i = D.downloads.findIndex((x) => x.key === d.key), old = D.downloads[i]; if (i >= 0) D.downloads[i] = d; else { D.downloads.unshift(d); D.downloads.length = Math.min(D.downloads.length, 200); toast(tr('Скачивается: {}', d.name)); } if (d.state === 'done' && old?.state !== 'done') toast(tr('Скачано: {}', d.name), d.path); if (side === 'downloads') fillSide(); draw(); },
  toast: (d) => toast(d.text, d.path), cleared: () => toast('Очищено'), slept: (d) => toast(d.n ? tr('Уснуло вкладок: {}', d.n) : 'Лишних вкладок нет, усыплять нечего'),
  key: ({ key }) => { if (/^tab\d$/.test(key)) { const l = inSpace(), k = +key[3]; activate(k === 9 ? l.at(-1) : l[k - 1]); } else KEYS[key]?.(); },
  window: (d) => { $('#wmax').innerHTML = icon(d.maximized ? 'wmax' : 'max'); layout(); },
  full: (d) => { full = d.on; layout(); },
  popup: (d) => { if (d.pick !== undefined) runItem(d.pick); else if (d.close) closePopup(); else if (d.q !== undefined && pop?.kind === 'palette' && !pop.rename) palette(d.q); else if (d.done !== undefined && pop?.rename) { if (d.done.trim()) pop.rename.name = d.done.trim().slice(0, 40); closePopup(); draw(); } },
  init: (d) => {
    clearTimeout(noInit);
    secret = d.secret; about = d;
    const s = parse(d.saved);
    if (s) { Object.assign(D, s, { settings: { ...D.settings, ...s.settings } }); D.downloads.forEach((x) => { if (x.state === 'go' || x.state === 'pause') x.state = 'fail'; }); }
    else { const o = parse(d.old); if (o) { const web = (l) => (l || []).filter((x) => isWeb(x.url)); D.bookmarks = web(o.bookmarks); D.history = web(o.history).slice(0, 2500); D.notes = o.notes || ''; D.allow = o.adAllow || []; } } // переезд со старой «Искры»
    D.panels = D.panels.filter((p) => p.id !== 'pVk'); // стандартный ВКонтакте из прошлых версий
    if (s && !s.settings?.look && D.settings.theme === 'coal' && !D.settings.accent) D.settings.theme = 'ember'; // новый вид приходит со своей темой, свою выбранную не трогаем
    D.settings.live ||= s?.settings?.sparks === false ? 'none' : 'sparks';
    setLang(D.settings.lang ||= s ? 'ru' : systemLang());
    if (!s && lang !== 'ru') { D.panels = D.panels.filter((p) => p.id !== 'pVk'); D.spaces[0].name = tr('Главное'); }
    if (secret) { D.spaces = [{ id: 's1', name: tr('Инкогнито') }]; D.space = 's1'; }
    config();
    if (!secret && D.settings.restore) for (const t of D.session) if (D.spaces.some((x) => x.id === t.space)) newTab(t.url, { ...t, id: undefined, background: true, lazy: true });
    const back = tabs[D.active];
    if (d.url) newTab(d.url); else if (back) activate(back); else newTab();
    EV.window(d);
    if (!secret) focusTick();
    if (!secret && !s) setSide('help'); // первое знакомство
  },
};
chrome.webview.addEventListener('message', (e) => EV[e.data.ev]?.(e.data.data || {}));
new ResizeObserver(layout).observe($('#page'));
addEventListener('contextmenu', (e) => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
const noInit = setTimeout(() => { $('.pane').replaceChildren(el('div', { className: 'err', style: 'color:#eee' }, el('div', {}, el('h1', { textContent: 'Программа не ответила' }), el('p', { textContent: 'Закройте «Искру» и откройте снова. Если не поможет, пришлите файл errors.txt из папки %LOCALAPPDATA%\\Iskra2.' })))); }, 10000);
