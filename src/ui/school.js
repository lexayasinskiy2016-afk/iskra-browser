'use strict';
// Для уроков: рисование поверх страницы, чтение вслух, выбор ученика, секундомер, единицы, справка.

// ───────── рисование: выполняется внутри открытой страницы, повторный вызов убирает
const PEN = () => `(()=>{
const old=document.getElementById('iskra-pen');if(old){old.close();return 'off'}
const h=document.createElement('div');h.id='iskra-pen';h.style.cssText='all:initial;position:fixed;inset:0;z-index:2147483647';
const r=h.attachShadow({mode:'open'}),c=document.createElement('canvas'),bar=document.createElement('div'),g=c.getContext('2d');
c.style.cssText='position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;touch-action:none';
bar.style.cssText='position:absolute;width:max-content;left:50%;top:14px;transform:translateX(-50%);display:flex;gap:6px;align-items:center;padding:8px;border-radius:16px;background:#1b1816;box-shadow:0 6px 24px #0007;font:14px Segoe UI,sans-serif';
r.append(c,bar);let L=[],now=null,col='#ff3b30',mark=false;
const draw=()=>{const k=devicePixelRatio||1;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(k,0,0,k,-scrollX*k,-scrollY*k);g.lineCap=g.lineJoin='round';for(const s of L){g.globalAlpha=s.m?.35:1;g.lineWidth=s.m?20:4;g.strokeStyle=s.c;g.beginPath();s.p.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(s.p.length<2)g.lineTo(s.p[0][0]+.1,s.p[0][1]);g.stroke()}};
const size=()=>{const k=devicePixelRatio||1;c.width=innerWidth*k;c.height=innerHeight*k;draw()};
const at=e=>[e.clientX+scrollX,e.clientY+scrollY];
c.onpointerdown=e=>{if(e.button)return;c.setPointerCapture(e.pointerId);now={c:col,m:mark,p:[at(e)]};L.push(now);draw()};
c.onpointermove=e=>{if(now){now.p.push(at(e));draw()}};c.onpointerup=c.onpointercancel=()=>{now=null};
const B=[],b=(t,title,fn,bg)=>{const x=document.createElement('button');x.textContent=t;x.title=title;x.style.cssText='all:unset;box-sizing:border-box;cursor:pointer;height:32px;min-width:32px;padding:0 '+(bg?0:11)+'px;border-radius:'+(bg?16:10)+'px;color:#fff;text-align:center;white-space:nowrap;border:3px solid transparent;line-height:26px;background:'+(bg||'#ffffff1c');x.onclick=()=>{fn();paint()};bar.append(x);B.push([x,bg]);return x};
for(const [q,n] of [['#ff3b30',${JSON.stringify(tr('Красный'))}],['#ffd60a',${JSON.stringify(tr('Жёлтый'))}],['#30d158',${JSON.stringify(tr('Зелёный'))}],['#0a84ff',${JSON.stringify(tr('Синий'))}],['#111111',${JSON.stringify(tr('Чёрный'))}]])b('',n,()=>{col=q},q);
const mk=b(${JSON.stringify(tr('Маркер'))},${JSON.stringify(tr('Широкая прозрачная линия'))},()=>{mark=!mark});
b(${JSON.stringify(tr('Отменить'))},${JSON.stringify(tr('Убрать последнюю линию (Ctrl+Z)'))},()=>{L.pop();draw()});b(${JSON.stringify(tr('Стереть всё'))},${JSON.stringify(tr('Стереть все линии'))},()=>{L=[];draw()});b(${JSON.stringify(tr('Готово'))},${JSON.stringify(tr('Закончить рисование (Esc)'))},()=>h.close());
const paint=()=>{for(const [x,q] of B)if(q)x.style.borderColor=q===col?'#fff':q==='#111111'?'#666':'transparent';mk.style.background=mark?'#ff7a3d':'#ffffff1c'};
const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();h.close()}else if(e.ctrlKey&&e.code==='KeyZ'){e.preventDefault();e.stopPropagation();L.pop();draw()}};
h.close=()=>{removeEventListener('keydown',key,true);removeEventListener('resize',size);removeEventListener('scroll',draw,true);h.remove()};
addEventListener('keydown',key,true);addEventListener('resize',size);addEventListener('scroll',draw,true);
document.documentElement.append(h);size();paint();return 'on'})()`;
async function pen() { const r = parse(await ask('script', { id: cur.id, js: PEN() })); toast(r === 'on' ? 'Рисуйте мышью, Esc закончит' : r === 'off' ? 'Рисование выключено' : 'На этой странице рисовать нельзя'); }

// ───────── чтение вслух голосами Windows
const TEXT = `(()=>{const s=String(getSelection()).trim();if(s)return s.slice(0,60000);const m=document.querySelector('article')||document.querySelector('main')||document.body;return (m?.innerText||'').trim().slice(0,60000)})()`;
let speaking = 0;
const langOf = (t) => (/[іїєґ]/i.test(t) ? 'uk' : /[а-яё]/i.test(t) ? 'ru' : /[ąęłńśźż]/i.test(t) ? 'pl' : /[äöüß]/i.test(t) ? 'de' : lang === 'pl' || lang === 'de' ? lang : 'en');
function parts(t) {
  const out = [];
  for (const s of t.split(/(?<=[.!?…])\s+|\n+/)) for (let r = s.trim(); r;) { let k = r.length <= 220 ? r.length : r.lastIndexOf(' ', 220); if (k < 1) k = 220; out.push(r.slice(0, k)); r = r.slice(k).trim(); }
  return out;
}
function hush() { speaking++; speechSynthesis.cancel(); }
async function aloud() {
  if (speechSynthesis.speaking || speechSynthesis.pending) { hush(); toast('Чтение остановлено'); return; }
  const t = parse(await ask('script', { id: cur.id, js: TEXT }));
  if (!t) { toast('Здесь нечего читать'); return; }
  const tl = langOf(t.slice(0, 3000)), voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(tl) && v.localService);
  if (!voice) { toast('В Windows нет голоса для этого языка'); return; }
  const l = parts(t), my = ++speaking;
  const next = () => { if (my !== speaking || !l.length) return; const u = new SpeechSynthesisUtterance(l.shift()); u.voice = voice; u.lang = voice.lang; u.onend = next; speechSynthesis.speak(u); };
  next(); toast('Читаю вслух. Чтобы остановить, нажмите ещё раз');
}
speechSynthesis.getVoices(); // список голосов подгружается не сразу

// ───────── секундомер
const watch = { from: 0, sum: 0, id: 0 };
const watchMs = () => watch.sum + (watch.from ? Date.now() - watch.from : 0);
const watchText = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')},${Math.floor(ms / 100) % 10}`;
function showWatch() { const e = document.querySelector('#sw'); if (e) e.textContent = watchText(watchMs()); const b = document.querySelector('#swb'); if (b) b.textContent = watch.from ? 'Стоп' : 'Старт'; }
function toggleWatch() { if (watch.from) { watch.sum = watchMs(); watch.from = 0; clearInterval(watch.id); } else { watch.from = Date.now(); watch.id = setInterval(showWatch, 100); } showWatch(); }
function resetWatch() { clearInterval(watch.id); watch.from = watch.sum = 0; showWatch(); }

// ───────── кто к доске: никто не повторится, пока не выйдут все
const namesOf = () => [...new Set((D.names || '').split('\n').map((x) => x.trim()).filter(Boolean))];
let went = [], picking = 0;
function pickName() {
  const all = namesOf(), out = document.querySelector('#who');
  if (!all.length) { out.textContent = 'Впишите имена ниже'; return; }
  let left = all.filter((x) => !went.includes(x)); if (!left.length) { went = []; left = all; }
  const win = left[Math.floor(Math.random() * left.length)]; went.push(win); clearInterval(picking); let k = 0; out.className = '';
  picking = setInterval(() => { if (++k < 14) out.textContent = all[Math.floor(Math.random() * all.length)]; else { clearInterval(picking); out.textContent = win; out.className = 'win'; } }, 70);
}

TITLES.school = 'Для урока'; TITLES.help = 'Что умеет «Искра»';
VIEWS.school = () => {
  setTimeout(showWatch); const web = isWeb(cur?.url), b = (t, fn, main) => el('button', { className: 'btn' + (main ? ' main' : ''), textContent: t, onclick: fn });
  const need = (fn) => () => (isWeb(cur?.url) ? fn() : toast('Сначала откройте сайт'));
  return [
    el('h3', { textContent: 'Доска' }), el('div', { className: 'btns' }, b('Открыть доску', newBoard, true)),
    el('h3', { textContent: 'Страница' }), el('div', { className: 'btns' }, b('Рисовать', need(pen), true), b('Читать вслух', need(aloud))), el('p', { className: 'e', textContent: 'Выделите текст, чтобы прочитать вслух только его.' }),
    el('h3', { textContent: 'Кто к доске' }), el('div', { id: 'who', textContent: '?' }), el('div', { className: 'btns' }, b('Выбрать', pickName, true)),
    el('textarea', { className: 'f', id: 'names', rows: 7, value: D.names || '', placeholder: 'Имена, каждое с новой строки', oninput: (e) => { D.names = e.target.value; save(); } }), el('p', { className: 'e', textContent: 'Список хранится только на этом компьютере.' }),
    el('h3', { textContent: 'Секундомер' }), el('div', { id: 'sw', textContent: '00:00,0' }), el('div', { className: 'btns' }, el('button', { className: 'btn main', id: 'swb', textContent: 'Старт', onclick: toggleWatch }), b('Сброс', resetWatch)),
  ];
};
VIEWS.help = () => {
  const go = (id, name, text) => el('button', { className: 'hp', onclick: () => setSide(id) }, el('span', { innerHTML: icon({ school: 'pen', tools: 'tools', notes: 'note', settings: 'gear' }[id]) }), el('span', {}, el('b', { textContent: name }), el('small', { textContent: text })));
  const k = (a, b) => el('div', { className: 'hk' }, el('kbd', { textContent: a }), el('span', { textContent: b }));
  return [
    go('school', 'Для урока', 'Доска, карточки, конспект, рисование, чтение вслух, «Кто к доске»'), go('tools', 'Инструменты', 'Слежение за страницами, вкладки другу, таймер, задачи, QR-код'), go('notes', 'Заметки', 'Текст рядом со страницей, сохраняется сам'), go('settings', 'Настройки', 'Темы, свой фон, защита от рекламы'),
    el('h3', { textContent: 'Удобные клавиши' }), k('Ctrl+K', 'найти вкладку, сайт или команду'), k('Ctrl+Shift+E', 'два сайта рядом'), k('F9', 'статья без лишнего'), k('F11', 'во весь экран'), k('Ctrl+Shift+N', 'инкогнито'),
    el('h3', { textContent: 'В адресной строке' }), k('12*12', 'калькулятор'), k('10 км в мили', 'перевод единиц'), k('yt кот', 'поиск на YouTube'), k('w Марс', 'поиск в Википедии'),
    el('p', { className: 'e', textContent: 'Эта справка есть в меню ☰.' }),
  ];
};

// ───────── «10 км в мили»
const UNITS = [
  { мм: 0.001, см: 0.01, дм: 0.1, м: 1, км: 1000, дюйм: 0.0254, фут: 0.3048, ярд: 0.9144, миля: 1609.344 },
  { мг: 1e-6, г: 0.001, кг: 1, ц: 100, т: 1000, фунт: 0.45359237, унция: 0.028349523125 },
  { мл: 0.001, л: 1, м3: 1000 }, { 'м/с': 1, 'км/ч': 1 / 3.6 }, { сек: 1, мин: 60, час: 3600, день: 86400, неделя: 604800 },
  { б: 1, кб: 1024, мб: 1024 ** 2, гб: 1024 ** 3, тб: 1024 ** 4 }, { м2: 1, сотка: 100, га: 10000, км2: 1e6 },
];
const ALIAS = { метр: 'м', сантиметр: 'см', миллиметр: 'мм', дециметр: 'дм', километр: 'км', мил: 'миля', грамм: 'г', килограмм: 'кг', миллиграмм: 'мг', центнер: 'ц', тонн: 'т', литр: 'л', миллилитр: 'мл', секунд: 'сек', с: 'сек', минут: 'мин', ч: 'час', дн: 'день', дней: 'день', недел: 'неделя', унци: 'унция', соток: 'сотка', сотк: 'сотка', гектар: 'га', байт: 'б', килобайт: 'кб', мегабайт: 'мб', гигабайт: 'гб', терабайт: 'тб', 'м²': 'м2', 'м³': 'м3', 'км²': 'км2' };
Object.assign(ALIAS, { mm: 'мм', cm: 'см', m: 'м', km: 'км', in: 'дюйм', inch: 'дюйм', ft: 'фут', feet: 'фут', yd: 'ярд', mi: 'миля', mil: 'миля', mile: 'миля', miles: 'миля', meter: 'м', meters: 'м', mg: 'мг', g: 'г', kg: 'кг', t: 'т', lb: 'фунт', lbs: 'фунт', oz: 'унция', ml: 'мл', l: 'л', s: 'сек', sec: 'сек', min: 'мин', h: 'час', std: 'час', godz: 'час', hours: 'час', hour: 'час', minutes: 'мин', days: 'день', day: 'день', b: 'б', kb: 'кб', mb: 'мб', gb: 'гб', tb: 'тб', 'km/h': 'км/ч', 'm/s': 'м/с', ha: 'га', годин: 'час', хвилин: 'мин', тижн: 'неделя', діб: 'день', дні: 'день', миль: 'миля' });
function unit(w) { const x = w.toLowerCase().replace(/ё/g, 'е').replace(/^мил[іьяиюей]+$/, 'миля'); for (const y of [x, x.replace(/(ами|ями|ах|ях|ов|ам|ь|ы|и|а|я|у|ю|е)$/, '')]) { const k = Object.hasOwn(ALIAS, y) ? ALIAS[y] : y; if (UNITS.some((u) => Object.hasOwn(u, k))) return k; } return null; }
function convert(t) {
  const m = /^(-?\d+(?:[.,]\d+)?)\s*(\S+)\s+(?:в|у|to|in|na|w|do|zu|nach)\s+(\S+)$/i.exec(t.trim()); if (!m) return null;
  const a = unit(m[2]), b = unit(m[3]), u = a && b && UNITS.find((x) => Object.hasOwn(x, a) && Object.hasOwn(x, b)); if (!u) return null;
  return `${String(+(+m[1].replace(',', '.') * u[a] / u[b]).toPrecision(7)).replace('.', ',')} ${m[3]}`;
}
