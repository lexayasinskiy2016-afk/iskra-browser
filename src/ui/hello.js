'use strict';
// Огонёк: встреча при запуске, погода и новости. Здесь же настройка часов на стартовой.

// ───────── маскот
const FLAME = `<svg class="ogon" viewBox="0 0 220 250" aria-hidden="true"><defs>
<linearGradient id="fg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3d2e"/><stop offset=".55" stop-color="#ff7a2f"/><stop offset="1" stop-color="#ffa63d"/></linearGradient>
<linearGradient id="fg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb13d"/><stop offset="1" stop-color="#ffe58a"/></linearGradient></defs>
<ellipse class="sh" cx="110" cy="240" rx="50" ry="7" fill="#000" opacity=".28"/>
<g class="hop"><path d="M90 212v18M130 212v18" stroke="#d9481f" stroke-width="12" stroke-linecap="round" fill="none"/>
<path class="al" d="M54 160q-24 6-28 30" stroke="#ff7a2f" stroke-width="13" stroke-linecap="round" fill="none"/>
<path class="ar" d="M176 164q22-8 24-36" stroke="#ff7a2f" stroke-width="13" stroke-linecap="round" fill="none"/>
<path class="body" d="M112 12c6 30 28 42 42 66 7-7 9-17 8-28 20 24 31 52 31 82 0 50-36 86-83 86s-83-36-83-86c0-31 15-54 31-72 2 13 7 21 15 26 4-30 17-54 39-74z" fill="url(#fg1)"/>
<path class="core" d="M112 84c4 22 40 36 40 76 0 30-19 48-42 48s-42-18-42-48c0-20 9-32 19-42 2 8 5 12 10 15 1-20 5-35 15-49z" fill="url(#fg2)"/>
<g class="eyes" fill="#3a1408"><ellipse cx="90" cy="150" rx="8.500" ry="11"/><ellipse cx="130" cy="150" rx="8.500" ry="11"/><circle cx="93" cy="146" r="3" fill="#fff"/><circle cx="133" cy="146" r="3" fill="#fff"/></g>
<g fill="#ff6a3d" opacity=".55"><ellipse cx="76" cy="168" rx="8" ry="5"/><ellipse cx="144" cy="168" rx="8" ry="5"/></g>
<path class="mouth" d="M98 168q12 18 24 0z" fill="#7a1d10" stroke="#3a1408" stroke-width="3" stroke-linejoin="round"/>
<g class="w-sun"><path d="M72 140h34v10q0 14-17 14t-17-14zM114 140h34v10q0 14-17 14t-17-14z" fill="#1c1c24"/><path d="M60 142h100" stroke="#1c1c24" stroke-width="6" stroke-linecap="round"/><path d="M80 146l8 10M122 146l8 10" stroke="#ffffff66" stroke-width="4" stroke-linecap="round"/></g>
<g class="w-cold"><path d="M46 184q64 30 128 0l3 17q-67 32-134 0z" fill="#3d8bff"/><path d="M140 200l24-7 7 38-22 5z" fill="#2b6fd6"/><path d="M66 193l3 17M92 201l1 17M120 202l-1 17" stroke="#ffffffb0" stroke-width="6"/></g>
<g class="w-rain"><path d="M200 132L138-40" stroke="#6b5443" stroke-width="6" stroke-linecap="round"/><g transform="translate(-14 0) rotate(-9 150 0)"><path d="M36 8C44-50 96-78 150-78s106 28 114 86q-19-17-38 0-19-17-38 0-19-17-38 0-19-17-38 0-19-17-38 0-19-17-38 0z" fill="#3d8bff"/><path d="M112 8c2-50 18-78 38-86 20 8 36 36 38 86q-19-17-38 0-19-17-38 0z" fill="#6aa8ff"/><path d="M150-78v-11" stroke="#6b5443" stroke-width="6" stroke-linecap="round"/></g></g></g></svg>`;
const flame = () => el('span', { className: 'og', innerHTML: FLAME });

// ───────── погода: Open-Meteo, без ключа. Отправляются только координаты города, который назвал человек
const SKY = { 0: 'ясно', 1: 'почти ясно', 2: 'облачно с просветами', 3: 'пасмурно', 45: 'туман', 48: 'туман', 80: 'ливень', 81: 'ливень', 82: 'ливень', 85: 'снегопад', 86: 'снегопад' };
const skyOf = (c) => SKY[c] || (c >= 95 ? 'гроза' : c >= 71 ? 'снег' : c >= 61 ? 'дождь' : c >= 51 ? 'морось' : 'облачно');
const isWet = (c) => (c >= 51 && c < 70) || (c >= 80 && c < 83) || c >= 95;
const getJson = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(7000), credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return r.json(); };
let skyWait = null;
function weather() {
  const W = D.weather; if (!W?.city || secret) return Promise.resolve(null);
  if (W.now && Date.now() - W.now.at < 20 * 60e3) return Promise.resolve(W.now);
  return skyWait ||= getJson(`https://api.open-meteo.com/v1/forecast?latitude=${W.lat}&longitude=${W.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`)
    .then((d) => { W.now = { t: Math.round(d.current.temperature_2m), c: d.current.weather_code, day: !!d.current.is_day, at: Date.now() }; save(); return W.now; }).catch(() => null).finally(() => { skyWait = null; });
}
const deg = (t) => (t < 0 ? '−' : t > 0 ? '+' : '') + Math.abs(t) + '°';
const skyText = (w) => deg(w.t) + ', ' + tr(skyOf(w.c));
function cityPick(done) {
  const out = el('div', { className: 'btns' }), inp = el('input', { className: 'f city', maxLength: 60, placeholder: 'Ваш город', autocomplete: 'off' });
  const f = el('form', { className: 'cityf', onsubmit: async (e) => {
    e.preventDefault(); const q = inp.value.trim(); if (q.length < 2) return; out.replaceChildren(el('p', { className: 'e', textContent: 'Ищу…' }));
    const known = ['ru', 'en', 'de'].includes(lang);
    try {
      const l = (await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&format=json&language=${known ? lang : 'en'}`)).results || [];
      if (!l.length) return out.replaceChildren(el('p', { className: 'e', textContent: 'Такого города не нашлось. Проверьте название.' }));
      out.replaceChildren(...l.map((r) => { const name = known ? r.name : q; return el('button', { type: 'button', className: 'btn mine', textContent: [name, r.admin1 !== r.name && r.admin1, r.country].filter(Boolean).join(', '), onclick: () => { D.weather = { city: name, lat: +r.latitude.toFixed(2), lon: +r.longitude.toFixed(2) }; save(); done(); } }); }));
    } catch { out.replaceChildren(el('p', { className: 'e', textContent: 'Погоду узнать не получилось. Проверьте интернет.' })); }
  } }, inp, el('button', { className: 'btn main', textContent: 'Найти' }));
  return el('div', {}, f, out);
}

// ───────── встреча
const calm = () => !D.settings.anim || matchMedia('(prefers-reduced-motion: reduce)').matches;
function byeHello() {
  if (!hello) return; const h = hello; hello = null; h.off = true; removeEventListener('keydown', h.key, true);
  layout(); if (cur?.url) send('focus', { id: cur.id }); else $('.start form input')?.focus();
  if (calm()) return h.v.remove(); h.v.classList.add('bye'); setTimeout(() => h.v.remove(), 260);
}
function favorites() { // что предложить: закладки и самые частые сайты
  const seen = new Set(plural('watch').map((w) => host(w.u))), l = [];
  for (const x of [...D.bookmarks.map((b) => ({ url: b.url, title: b.title, icon: b.icon })), ...[...D.history].sort((a, b) => b.n - a.n).slice(0, 80).map((h) => ({ url: new URL(h.url).origin + '/', title: host(h.url), icon: h.icon }))]) {
    const h = host(x.url); if (!isWeb(x.url) || !h || seen.has(h) || /^(accounts|login|mail)\.|^google\.|^bing\.com$|^duckduckgo\.com$/.test(h)) continue; seen.add(h); l.push(x); if (l.length === 8) break;
  }
  return l;
}
async function showHello() {
  if (hello || secret) return;
  const now = new Date(), H = now.getHours(), man = flame(), text = el('p', { className: 'say mine' }), box = el('div', { className: 'hbox' }), v = el('div', { id: 'hello', tabIndex: -1 });
  const me = hello = { v, off: false, key: (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !e.target.closest?.('input,button'))) { e.preventDefault(); byeHello(); } } };
  text.setAttribute('aria-live', 'polite');
  const never = el('button', { className: 'btn', textContent: 'Больше не встречать', onclick: () => { D.settings.hello = false; save(); byeHello(); toast('Огонька можно вернуть в настройках'); } });
  v.append(el('div', { className: 'hin' }, man, el('div', { className: 'hr' }, text, box, el('div', { className: 'btns hend' }, el('button', { className: 'btn main', id: 'hgo', textContent: 'Поехали!', onclick: byeHello }), never))));
  document.body.append(v); addEventListener('keydown', me.key, true); closePopup(); layout(); send('focus', { id: '' }); v.focus();
  const nap = (ms) => (calm() ? Promise.resolve() : later(ms));
  const speak = async (s) => { if (me.off) return; const no = me.talk = (me.talk || 0) + 1; if (calm()) { text.textContent = s; return; } man.classList.add('talk'); for (let i = 1; i <= s.length; i++) { if (me.off || me.talk !== no) return; text.textContent = s.slice(0, i); await later(17); } man.classList.remove('talk'); };
  const card = (...k) => { const c = el('div', { className: 'hcard' }, ...k); box.append(c); c.scrollIntoView({ block: 'nearest' }); return c; };
  if (H >= 23 || H < 5) man.classList.add('sleepy');
  man.classList.add('wave'); const early = weather();
  await nap(650);
  await speak(tr(H < 5 ? 'Доброй ночи!' : H < 12 ? 'Доброе утро!' : H < 18 ? 'Добрый день!' : H < 23 ? 'Добрый вечер!' : 'Доброй ночи!') + ' ' + tr('Я Огонёк. Сейчас {}.', now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })));
  if (me.off) return;
  card(el('b', { className: 'big mine', textContent: now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) }), el('span', { className: 'mine', textContent: now.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }) }));
  await nap(500); man.classList.remove('wave');

  // погода
  const wc = card(); const sky = async (first) => {
    const w = await (first || weather()); if (me.off) return;
    if (!w) { wc.replaceChildren(el('span', { textContent: 'Погоду узнать не получилось. Проверьте интернет.' })); return; }
    wc.replaceChildren(el('b', { className: 'big', textContent: deg(w.t) }), el('span', {}, el('span', { className: 'mine', textContent: D.weather.city + ': ' + tr(skyOf(w.c)) }), el('small', { textContent: 'Погода: Open-Meteo' })));
    man.classList.toggle('rain', isWet(w.c)); man.classList.toggle('cold', w.t < 5); man.classList.toggle('sun', w.day && w.c < 2 && w.t >= 15);
    await speak(tr('За окном {}.', skyText(w)) + ' ' + tr(isWet(w.c) ? 'Возьмите зонт!' : w.t < 5 ? 'Одевайтесь теплее!' : w.t > 27 ? 'Жарко, пейте воду!' : 'Хорошего дня!'));
  };
  if (D.weather?.city) await sky(early);
  else if (D.weather?.no) wc.remove();
  else { wc.classList.add('col'); wc.append(el('span', { textContent: 'В каком городе показывать погоду?' }), cityPick(() => { wc.classList.remove('col'); paintAgain(); sky(); }), el('button', { className: 'btn', textContent: 'Не нужно', onclick: () => { D.weather = { no: true }; save(); wc.remove(); } })); }
  await nap(700); if (me.off) return;

  // новое на любимых сайтах
  man.classList.add('point'); const list = el('div', { className: 'hnews' }); box.append(list);
  const news = () => {
    if (me.off) return; const L = plural('watch'), hot = L.filter((w) => w.news?.length);
    list.replaceChildren(...hot.slice(0, 6).map((w) => el('button', { className: 'hcard nw', onclick: () => { const u = w.u; w.news = []; save(); watchMark(); byeHello(); newTab(u, { after: cur }); } }, badge(w.u, w.t, w.icon, true), el('span', { className: 'mine' }, el('b', { textContent: w.t }), ...w.news.slice(0, 2).map((s) => el('small', { textContent: s }))))),
      ...(watching ? [el('p', { className: 'e', textContent: 'Смотрю, что нового на сайтах…' })] : []), ...(!watching && !hot.length ? [el('p', { className: 'e', textContent: me.born ? 'Запомнил сайты. Когда там что-то появится, расскажу!' : 'На любимых сайтах пока ничего нового.' })] : []));
    return hot.length;
  };
  const look = async () => { me.born = plural('watch').some((w) => !w.seen); const run = watchTick(true, 15); news(); await run; const k = news(); if (!me.off && k) await speak(tr('А вот что нового на ваших любимых сайтах!')); };
  if (plural('watch').length) { me.news = news; look(); return; }
  const fav = favorites(), on = new Set(); if (!fav.length) { list.append(el('p', { className: 'e', textContent: 'Добавьте любимые сайты в закладки, и я расскажу, что там нового.' })); return; }
  await speak(tr('Какие сайты ваши любимые? Буду рассказывать, что там нового.')); if (me.off) return;
  list.append(el('div', { className: 'btns' }, ...fav.map((x) => el('button', { className: 'btn chip', title: x.url, onclick: (e) => { const b = e.currentTarget; if (on.delete(x)) b.classList.remove('main'); else { on.add(x); b.classList.add('main'); } ready.disabled = !on.size; } }, badge(x.url, x.title, x.icon), el('span', { className: 'mine', textContent: (x.title || host(x.url)).slice(0, 28) })))));
  const ready = el('button', { className: 'btn main', textContent: 'Следить за ними', disabled: true, onclick: () => { for (const x of on) plural('watch').push({ u: x.url, t: x.title || host(x.url), icon: x.icon, every: 60, dig: false }); save(); me.news = news; look(); } }); list.append(el('div', { className: 'btns' }, ready));
}

// ───────── часы
const CLOCKS = { thin: 'Тонкие', bold: 'Жирные', mono: 'Цифровые', serif: 'Книжные', round: 'Со стрелками' };
const CLOCK0 = { f: 'thin', size: 100, sec: false, h12: false, color: '', date: true, sky: true, mid: false };
const clk = () => { const c = D.settings.clock ||= {}; for (const k in CLOCK0) c[k] ??= CLOCK0[k]; return c; };
const paintAgain = () => { document.querySelectorAll('.pane').forEach((p) => { if (p.dataset.k?.[0] === 's') p.dataset.k = '!'; }); draw(); };
function dialSvg(d, sec) {
  const h = d.getHours() % 12 * 30 + d.getMinutes() / 2, m = d.getMinutes() * 6, hand = (a, y, w, c) => `<path d="M50 50V${y}" transform="rotate(${a} 50 50)" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" stroke-width="2" opacity=".35"/>${Array.from({ length: 12 }, (_, i) => `<path d="M50 8v${i % 3 ? 4 : 8}" transform="rotate(${i * 30} 50 50)" stroke-width="${i % 3 ? 1.5 : 3}"/>`).join('')}${hand(h, 27, 5, 'currentColor')}${hand(m, 15, 3.5, 'currentColor')}${sec ? hand(d.getSeconds() * 6, 12, 1.5, 'var(--accent)') : ''}<circle cx="50" cy="50" r="3" fill="var(--accent)" stroke="none"/></svg>`;
}
function clockBox(v, box) { // box: колонка стартовой страницы
  const face = el('button', { className: 'clock mine', type: 'button' }), day = el('div', { className: 'day mine' }); let old = '';
  if (!secret) face.title = tr('Нажмите, чтобы настроить часы');
  const show = () => {
    const c = clk(), d = new Date(), t = d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', second: c.sec ? '2-digit' : undefined, hour12: c.h12 }), s = d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }), w = c.sky && !secret && D.weather?.city && D.weather.now;
    const line = [c.date && s[0].toUpperCase() + s.slice(1), w && Date.now() - w.at < 3 * 3600e3 && skyText(w)].filter(Boolean).join(' · '), key = t + line + JSON.stringify(c); if (key === old) return; old = key;
    face.className = 'clock mine c-' + c.f; face.style.setProperty('--cs', c.size / 100); face.style.color = c.color; if (c.f === 'round') face.innerHTML = dialSvg(d, c.sec); else face.textContent = t;
    face.setAttribute('aria-label', t); day.textContent = line; day.classList.toggle('no', !line); box.classList.toggle('mid', c.mid);
  };
  const tick = () => { if (!v.isConnected && v.dataset.up) return; v.dataset.up = 1; show(); if (!secret && clk().sky && new Date().getSeconds() === 0) weather(); setTimeout(tick, 1000 - Date.now() % 1000 + 5); };
  tick(); if (clk().sky) weather().then(() => show());
  face.onclick = () => {
    if (secret) return; const was = $('.cset', box); if (was) return was.remove();
    const c = clk(), put = (k, x) => { c[k] = x; save(); show(); fill(); }, p = el('div', { className: 'cset' });
    const row = (t, x) => el('label', { className: 'set' }, el('span', {}, t), x), sw = (k, t) => row(t, el('input', { type: 'checkbox', checked: c[k], onchange: (e) => put(k, e.target.checked) }));
    const fill = () => p.replaceChildren(el('div', { className: 'cst' }, ...Object.entries(CLOCKS).map(([k, n]) => { const b = el('button', { type: 'button', className: c.f === k ? 'on' : '', onclick: () => put('f', k) }, k === 'round' ? el('i', { className: 'c-round', innerHTML: dialSvg(new Date(2026, 0, 1, 10, 9), false) }) : el('i', { className: 'c-' + k, textContent: '10:09' }), el('small', { textContent: n })); return b; })),
      row('Размер', el('input', { type: 'range', min: 50, max: 160, step: 5, value: c.size, oninput: (e) => { c.size = +e.target.value; save(); show(); } })), sw('sec', 'Секунды'), sw('h12', '12 часов (AM/PM)'), sw('date', 'Дата'), sw('sky', 'Погода'), sw('mid', 'По центру'),
      row('Цвет', el('span', { className: 'cl' }, c.color ? el('button', { type: 'button', className: 'btn', textContent: 'Сбросить', onclick: () => put('color', '') }) : null, el('input', { type: 'color', value: c.color || '#ff7a3d', onchange: (e) => put('color', e.target.value) }))),
      el('div', { className: 'btns' }, el('button', { type: 'button', className: 'btn main', textContent: 'Готово', onclick: () => p.remove() })));
    fill(); p.onkeydown = (e) => { if (e.key === 'Escape') p.remove(); }; day.after(p);
  };
  return [face, day];
}
const cityRow = () => el('div', {}, el('div', { className: 'set' }, el('span', {}, 'Город для погоды', el('small', { className: D.weather?.city ? 'mine' : '', textContent: D.weather?.city || 'Не выбран' })), D.weather?.city ? btn2('Убрать', () => { D.weather = { no: true }; save(); paintAgain(); fillSide(); }) : null), D.weather?.city ? null : cityPick(() => { weather().then(paintAgain); fillSide(); }));

const initHello = EV.init;
EV.init = (d) => { initHello(d); if (d.saved && !secret && !d.url && D.settings.hello) showHello(); };
