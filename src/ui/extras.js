'use strict';
// Инструменты: таймер, звук вкладок, память, QR-код, задачи, игра, калькулятор, быстрый поиск.

// ───────── калькулятор: понимает + - * / ^ % и скобки
function calc(t) {
  const s = t.replace(/\s/g, '').replace(/,/g, '.').replace(/[×х]/g, '*').replace(/[÷:]/g, '/').replace(/=$/, '');
  if (!/^[\d.+\-*/^()%]+$/.test(s) || !/\d/.test(s) || !/\d[%)]*[+\-*/^%]/.test(s)) return null;
  let i = 0;
  const atom = () => {
    if (s[i] === '-') { i++; return -power(); }
    let v;
    if (s[i] === '(') { i++; v = sum(); if (s[i++] !== ')') throw 0; } else { const m = /^\d*\.?\d+|^\d+\.?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; v = +m[0]; }
    while (s[i] === '%') { i++; v /= 100; }
    return v;
  };
  const power = () => { const a = atom(); if (s[i] === '^') { i++; return a ** power(); } return a; };
  const mul = () => { let a = power(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], b = power(); a = o === '*' ? a * b : a / b; } return a; };
  const sum = () => { let a = mul(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], b = mul(); a = o === '+' ? a + b : a - b; } return a; };
  try { const v = sum(); return i === s.length && Number.isFinite(v) ? +v.toPrecision(12) : null; } catch { return null; }
}

// ───────── «yt кот» ищет сразу на YouTube
const QUICK = { yt: ['YouTube', 'https://www.youtube.com/results?search_query='], w: ['Википедия', 'https://ru.wikipedia.org/w/index.php?search='], k: ['Картинки Google', 'https://www.google.com/search?tbm=isch&q='], tr: ['Google Переводчик', 'https://translate.google.com/?sl=auto&tl=ru&text='], map: ['Google Карты', 'https://www.google.com/maps/search/'], gh: ['GitHub', 'https://github.com/search?q='] };
QUICK['ют'] = QUICK.yt; QUICK['в'] = QUICK.w; QUICK['к'] = QUICK.k; QUICK['пер'] = QUICK.tr;
function quick(t) { const m = /^(\S+)\s+(\S[\s\S]*)$/.exec(t.trim()), q = m && Object.hasOwn(QUICK, m[1].toLowerCase()) && QUICK[m[1].toLowerCase()]; return q ? { name: q[0], text: m[2], url: q[1].replace('//ru.wiki', `//${lang}.wiki`).replace('tl=ru', 'tl=' + lang) + encodeURIComponent(m[2]) } : null; }

// ───────── таймер
const clockT = { end: 0, left: 0, id: 0 };
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function beep() {
  const a = new AudioContext(); if (a.state === 'suspended') a.resume();
  [0, 0.25, 0.5, 1, 1.25, 1.5].forEach((t) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.2, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 0.2); o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.21); });
  setTimeout(() => a.close(), 2500);
}
function showTime() { const e = document.querySelector('#tt'); if (e) e.textContent = mmss(clockT.end ? clockT.end - Date.now() : clockT.left); document.querySelector('#rail [data-p=tools]').classList.toggle('live', !!clockT.end); }
function startTimer(ms) { clearInterval(clockT.id); clockT.end = Date.now() + ms; clockT.id = setInterval(() => { if (Date.now() >= clockT.end) { stopTimer(0); beep(); toast('⏰ Время вышло!'); } showTime(); }, 250); showTime(); }
function stopTimer(left) { clearInterval(clockT.id); clockT.end = 0; clockT.left = left; showTime(); }

// ───────── задачи
function tasksView(onStart) {
  const box = el('div', { className: 'tasks' });
  const paintT = () => {
    const add = el('input', { className: 'f', placeholder: 'Новая задача, Enter', maxLength: 200, onkeydown: (e) => { if (e.key === 'Enter' && add.value.trim()) { D.tasks.push({ t: add.value.trim(), d: false }); save(); paintT(); box.querySelector('input.f').focus(); } } });
    box.replaceChildren(...D.tasks.map((x) => el('div', { className: 'task' + (x.d ? ' d' : '') }, el('label', {}, el('input', { type: 'checkbox', className: 'c', checked: x.d, onchange: (e) => { x.d = e.target.checked; save(); paintT(); } }), el('span', { textContent: x.t })), el('button', { className: 'k', title: 'Удалить', innerHTML: icon('x'), onclick: () => { D.tasks = D.tasks.filter((y) => y !== x); save(); paintT(); } }))), add);
  };
  paintT();
  return box;
}

// ───────── звук вкладок
function mixer() {
  const m = document.querySelector('#mix');
  if (!m) return;
  const l = [...tabs, ...D.panels].filter((t) => t.audio || t.muted);
  m.replaceChildren(...(l.length ? l.map((t) => el('div', { className: 'row' }, badge(t.url, t.title, t.icon), el('span', {}, el('span', { textContent: nameOf(t) })), el('button', { className: 'ic sm', title: t.muted ? 'Включить звук' : 'Выключить звук', innerHTML: icon(t.muted ? 'mute' : 'sound'), onclick: () => send('mute', { id: t.id, on: !t.muted }) }))) : [el('p', { className: 'e', textContent: 'Сейчас ничего не играет.' })]));
}

function qrView() {
  const box = el('div', { id: 'qr' });
  if (!isWeb(cur?.url)) { box.append(el('p', { className: 'e', textContent: 'Откройте сайт, и здесь появится код, чтобы открыть его на телефоне.' })); return box; }
  try { const q = qrcode(0, 'L'); q.addData(new URL(cur.url).href); q.make(); const i = new Image(); i.src = q.createDataURL(6, 12); i.alt = 'QR-код страницы'; box.append(i, el('p', { className: 'e', textContent: tr('Наведите камеру телефона: {}', host(cur.url)) })); } catch { box.append(el('p', { className: 'e', textContent: 'Адрес этой страницы слишком длинный для QR-кода.' })); }
  return box;
}

TITLES.tools = 'Инструменты'; TITLES.game = 'Полёт искры';
VIEWS.tools = () => {
  setTimeout(() => { showTime(); mixer(); });
  const b = (t, fn, main) => el('button', { className: 'btn' + (main ? ' main' : ''), textContent: t, onclick: fn });
  return [
    el('button', { className: 'btn main wide', textContent: 'Освободить память для игры', onclick: () => send('sleepall') }), el('p', { className: 'e', textContent: 'Усыпит все вкладки, которые сейчас не на экране и не играют.' }),
    el('h3', { textContent: 'Таймер' }), el('div', { id: 'tt', textContent: '00:00' }), el('div', { className: 'btns' }, ...[5, 15, 25, 45].map((m) => b(tr('{} мин', m), () => startTimer(m * 60e3))), b('Пауза', () => { if (clockT.end) stopTimer(clockT.end - Date.now()); else if (clockT.left > 0) startTimer(clockT.left); }), b('Сброс', () => stopTimer(0))),
    el('h3', { textContent: 'Звук вкладок' }), el('div', { id: 'mix' }), el('h3', { textContent: 'Задачи' }), tasksView(), el('h3', { textContent: 'Открыть на телефоне' }), qrView(),
  ];
};

// ───────── игра: искра летит между углями
VIEWS.game = () => {
  const cv = el('canvas', { id: 'gc', tabIndex: 0 }), g = cv.getContext('2d'), W = 340, H = 480;
  cv.width = W * 2; cv.height = H * 2; g.scale(2, 2);
  let y, v, walls, score, state = 'ready', last = 0;
  const reset = () => { y = H / 2; v = 0; walls = []; score = 0; };
  const jump = () => { if (state === 'over' && performance.now() - last < 400) return; if (state !== 'go') { reset(); state = 'go'; } v = -5.4; };
  reset();
  cv.onpointerdown = () => { cv.focus(); jump(); };
  cv.onkeydown = (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (!e.repeat) jump(); } };
  const css = (k) => getComputedStyle(document.documentElement).getPropertyValue('--' + k);
  let seen = false, prev = performance.now(), acc = 0;
  const step = () => {
    v += 0.32; y += v; if (y < 12) { y = 12; v = 0; }
    if (!walls.length || walls.at(-1).x < W - 170) walls.push({ x: W + 30, gap: 90 + Math.random() * (H - 260), ok: false });
    const sp = 2.3 + Math.min(score, 40) * 0.04, hole = Math.max(118, 160 - score);
    for (const w of walls) { w.x -= sp; if (!w.ok && w.x < 60) { w.ok = true; score++; } if (w.x < 92 && w.x + 44 > 68 && (y - 9 < w.gap || y + 9 > w.gap + hole)) die(); w.hole = hole; }
    walls = walls.filter((w) => w.x > -50);
    if (y > H - 8) die();
  };
  const die = () => { if (state !== 'go') return; state = 'over'; last = performance.now(); if (score > (D.best || 0)) { D.best = score; save(); } };
  const frame = (t) => {
    if (seen && !cv.isConnected) return; seen = seen || cv.isConnected; requestAnimationFrame(frame);
    acc += Math.min(100, t - prev); prev = t;
    while (acc >= 16.6) { acc -= 16.6; if (state === 'go') step(); }
    g.fillStyle = css('field'); g.fillRect(0, 0, W, H);
    g.fillStyle = css('dim'); for (const w of walls) { g.beginPath(); g.roundRect(w.x, -12, 44, w.gap + 12, 9); g.roundRect(w.x, w.gap + (w.hole || 160), 44, H, 9); g.fill(); }
    g.fillStyle = css('accent'); for (let i = 5; i >= 0; i--) { g.globalAlpha = i ? 0.35 - i * 0.05 : 1; g.beginPath(); g.arc(80 - i * 9, y - v * i * 0.9, i ? 7 - i : 10, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = css('text'); g.textAlign = 'center'; g.font = '700 34px system-ui'; g.fillText(score, W / 2, 50);
    if (state !== 'go') { g.font = '600 18px system-ui'; g.fillText(tr(state === 'over' ? 'Искра погасла' : 'Полёт искры'), W / 2, H / 2 - 60); g.font = '14px system-ui'; g.fillText(tr('Пробел или щелчок мышью'), W / 2, H / 2 - 34); g.fillText(tr('Рекорд: {}', D.best || 0), W / 2, H / 2 - 12); }
  };
  requestAnimationFrame(frame); setTimeout(() => cv.focus());
  return [cv];
};

// ───────── видео
const VIDEO = `const v=[...document.querySelectorAll('video')].filter(v=>v.readyState>0).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];if(!v)return 'none';`;
// Усиление возможно, только если браузеру доступен звук видео: иначе оно бы совсем замолчало.
const loud = (x) => `(async()=>{${VIDEO}if(!v.__iskraGain){let ok=/^(blob|data):/.test(v.currentSrc);try{ok=ok||!v.srcObject&&new URL(v.currentSrc).origin===location.origin}catch{}if(!ok)return 'no';const a=new AudioContext(),g=a.createGain();a.createMediaElementSource(v).connect(g).connect(a.destination);Object.defineProperty(v,'__iskraGain',{value:g});await a.resume()}v.__iskraGain.gain.value=${x};return 'ok'})()`;
const videoSay = { none: 'На странице нет видео', no: 'На этом сайте громкость усилить нельзя' };
const louder = () => menu([1, 1.5, 2, 3].map((x) => ({ icon: 'sound', label: x === 1 ? 'Обычная' : x * 100 + '%', run: async () => { const id = cur.id, r = parse(await ask('gesture', { id, js: loud(x) }))?.result?.value; toast(r === 'ok' ? tr('Громкость: {}%', x * 100) : videoSay[r] || videoSay.no); } })), innerWidth - 300, 92);
async function loopVideo() { const r = parse(await ask('script', { id: cur.id, js: `(()=>{${VIDEO}v.loop=!v.loop;return v.loop?'on':'off'})()` })); toast(r === 'on' ? 'Видео будет повторяться' : r === 'off' ? 'Повтор выключен' : videoSay.none); }

// ───────── свой фон: хранится отдельно от остальных данных, чтобы они сохранялись быстро
const wall = { get: () => { try { return localStorage.getItem('wall'); } catch { return null; } }, del: () => localStorage.removeItem('wall') };
async function pickWall(file) {
  try {
    const b = await createImageBitmap(file), k = Math.min(1, 2200 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) });
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    localStorage.setItem('wall', c.toDataURL('image/jpeg', 0.85)); return true;
  } catch { toast('Эту картинку поставить не получилось'); return false; }
}
