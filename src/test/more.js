// Проверка интерфейса с имитацией Windows-части. Запуск: node test/more.js (нужен playwright)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const S = process.env.SHOTS, dir = path.join(__dirname, '../ui');
const srv = http.createServer((q, r) => { const f = path.join(dir, path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] + '; charset=utf-8'); r.end(fs.readFileSync(f)); });
function mock(saved) { // имитация MainForm.cs
  if (window.top !== window) { const L = []; window.chrome = { webview: { postMessage: (m) => parent.__up(m), addEventListener: (_, f) => L.push(f) } }; window.__down = (d) => L.forEach((f) => f({ data: d })); return; }
  const L = [], P = {}; window.log = []; window.__P = P;
  const ev = (e, data) => setTimeout(() => L.forEach((f) => f({ data: { ev: e, data } }))); window.__ev = ev;
  const nav = (id, url) => { const p = P[id]; p.url = url; ev('loading', { id, on: true, url }); setTimeout(() => { p.el.textContent = url; ev('nav', { id, url, title: 'Сайт ' + new URL(url).hostname, back: !!p.h, forward: false }); p.h = 1; ev('loading', { id, on: false, url }); if (/bad/.test(url)) ev('failed', { id, url, code: 'HostNameNotResolved' }); }, 30); };
  let pop; window.__up = (m) => { if (m.cmd === 'relay') ev('popup', m.data); };
  const put = (e, r) => { const k = devicePixelRatio; Object.assign(e.style, { position: 'fixed', display: 'block', left: r.x / k + 'px', top: r.y / k + 'px', width: r.w / k + 'px', height: r.h / k + 'px' }); };
  const post = (m) => {
    log.push(m); JSON.stringify(m); const p = P[m.id];
    if (m.cmd === 'ready') { pop = document.createElement('iframe'); pop.src = 'popup.html'; pop.style.cssText = 'display:none;border:0;z-index:9'; document.body.append(pop); pop.onload = () => ev('init', { saved, old: null, secret: !!window.__secret, url: null, version: '2.0.0', engine: 'test' }); }
    if (m.cmd === 'create') { const el = document.createElement('div'); el.style.cssText = 'display:none;background:#fff;color:#444;padding:30px;font-size:22px;border-radius:0'; document.body.append(el); P[m.id] = { el }; if (m.url) nav(m.id, m.url); }
    if (m.cmd === 'grab') { const c = document.createElement('canvas'); c.width = 600; c.height = m.full ? 3000 : 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 3000); g.fillStyle = '#00f'; g.fillRect(300, 0, 300, 3000); ev('grabbed', { id: m.id, full: m.full, data: c.toDataURL().split(',')[1] }); }
    if (m.cmd === 'isdefault') ev('default', { on: false });
    if (m.cmd === 'nav') nav(m.id, m.url);
    if (m.cmd === 'close') { p.el.remove(); delete P[m.id]; }
    if (m.cmd === 'layout') for (const id in P) { const s = m.show.find((x) => x.id === id); if (s) put(P[id].el, s); else P[id].el.style.display = 'none'; }
    if (m.cmd === 'popup') { if (m.rect) { put(pop, m.rect); pop.contentWindow.__down(m.data); if (m.focus) pop.contentWindow.focus(); } else pop.style.display = 'none'; }
    if (m.cmd === 'reader') ev('result', { id: m.tag, value: JSON.stringify({ title: 'Про искры', by: 'Автор', length: 900, content: '<p>Текст</p><img src=x onerror="top.pwned=1"><script>top.pwned=1</script>' }) });
    if (m.cmd === 'script' && m.tag) ev('result', { id: m.tag, value: JSON.stringify(m.js.includes('role=main') ? window.__text : m.js.includes('iskra-pen') ? 'on' : m.js.includes('innerText') ? 'Первое предложение. Второе предложение!' : null) });
    if (m.cmd === 'gesture' && m.tag) ev('result', { id: m.tag, value: '{"result":{"value":1}}' });
  };
  Object.defineProperty(window, 'chrome', { value: { webview: { postMessage: post, addEventListener: (_, f) => L.push(f) } }, configurable: true });
}
let n = 0; const ok = (m) => { n++; console.log('✓', m); };
(async () => {
  await new Promise((r) => srv.listen(0, r)); const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await chromium.launch(), errs = [];
  const start = async (saved, secret) => { const p = await (await b.newContext({ locale: 'ru-RU', viewport: { width: 1320, height: 840 } })).newPage(); p.setDefaultTimeout(5000); p.on('pageerror', (e) => errs.push(e.message)); if (secret) await p.addInitScript('window.__secret=1'); await p.addInitScript(mock, saved); await p.goto(url); await p.waitForSelector('.tab.on'); return p; };
  let p = await start(null); const shot = async (k) => { if (S) { await p.waitForTimeout(250); await p.screenshot({ path: `${S}/n-${k}.png` }); } };
  const pop = p.frames().find((f) => f.url().includes('popup')) || (await p.waitForTimeout(200), p.frames().find((f) => f.url().includes('popup')));
  const go = async (u) => { await p.fill('#addr', u); await p.press('#addr', 'Enter'); await p.waitForFunction((h) => document.querySelector('.tab.on .t').textContent.includes(h), u.split('/')[0]); };
  const key = (k) => p.evaluate((k) => __ev('key', { key: k }), k), tabsN = () => p.locator('.tab').count(), pick = async (t) => { await pop.locator('.i', { hasText: t }).first().click(); await p.waitForTimeout(80); };
  try {
    // доска
    await p.evaluate(() => newBoard()); await p.waitForSelector('.board canvas'); const c = await p.locator('.board canvas').boundingBox();
    const ink = (x, y) => p.evaluate(([x, y]) => [...document.querySelector('.board canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3).join(), [x, y]);
    const line = async (x1, y1, x2, y2) => { await p.mouse.move(c.x + x1, c.y + y1); await p.mouse.down(); await p.mouse.move(c.x + x2, c.y + y2, { steps: 8 }); await p.mouse.up(); };
    await line(110, 112, 310, 112); assert.equal(await ink(210, 112), '28,28,30');
    await p.click('text="Ластик"'); await line(210, 90, 210, 140); assert.equal(await ink(210, 112), '255,255,255'); assert.equal(await ink(130, 112), '28,28,30');
    await p.click('text="Отменить"'); assert.equal(await ink(210, 112), '28,28,30');
    await p.click('text="Прямоугольник"'); await p.click('.dot >> nth=2'); await line(350, 60, 520, 180); await p.click('text="Круг"'); await line(560, 60, 720, 190); await p.click('text="Маркер"'); await line(110, 160, 310, 160);
    await p.click('text="Текст"'); await p.mouse.click(c.x + 120, c.y + 230); await p.keyboard.type('Урок 5: искры'); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => cur.board.items.at(-1).t), 'Урок 5: искры');
    await p.click('text="Сохранить"'); assert(await p.evaluate(() => log.some((m) => m.cmd === 'savepng' && m.data.length > 2000))); await shot('board');
    await key('new'); await p.waitForSelector('.start'); await key('close'); await p.waitForSelector('.board canvas'); assert.equal(await p.evaluate(() => cur.board.items.length), 5); await go('example.com'); assert.equal(await p.locator('.board').count(), 0); ok('доска');
    // фокус
    await go('www.youtube.com'); const yt = await p.evaluate(() => cur.id); await p.click('#rail [data-p=tools]'); await p.click('.btns:near(#fsites) >> text="25 мин"'); await p.waitForSelector('.err >> text=Идёт «Фокус»');
    assert.deepEqual(await p.evaluate(() => log.filter((m) => m.cmd === 'config').at(-1).focus.slice(0, 2)), ['youtube.com', 'tiktok.com']);
    assert.deepEqual(await p.evaluate(() => ['https://m.youtube.com/x', 'https://notyoutube.com', 'https://uk.wikipedia.org'].map(isDistract)), [true, false, false]); await shot('focus');
    await p.click('text="Закончить раньше"'); await p.click('text="Точно? Ещё раз"'); await p.waitForFunction((id) => !cur.error && log.some((m) => m.cmd === 'nav' && m.id === id && /youtube/.test(m.url)), yt); assert.deepEqual(await p.evaluate(() => log.filter((m) => m.cmd === 'config').at(-1).focus), []);
    await p.evaluate(() => { startFocus(25); D.focus.until = Date.now() + 300; focusTick(); }); await p.waitForFunction(() => /Фокус закончен/.test(document.querySelector('#toast').textContent)); ok('фокус');
    // игры
    await p.click('#rail [data-p=game]'); await p.click('text="Змейка"'); await p.focus('.gc'); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(500); await shot('snake'); await p.waitForFunction(() => D.records.snake >= 0, null, { timeout: 5000 });
    assert.deepEqual(await p.evaluate(() => [[2, 2, 2, 2], [2, 0, 2, 4], [4, 4, 8, 0], [0, 0, 0, 2]].map((r) => slide(r))), [[[4, 4, 0, 0], 8], [[4, 4, 0, 0], 4], [[8, 8, 0, 0], 8], [[2, 0, 0, 0], 0]]);
    await p.click('text="2048"'); await p.focus('.g48'); for (let i = 0; i < 60; i++) await p.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown'][i % 4]); assert(await p.evaluate(() => D.records['2048'] > 50)); await shot('g2048');
    await p.click('text="Сапёр"'); await p.click('.gm button >> nth=40'); assert(await p.locator('.gm .o').count() >= 9); await p.click('.gm button:not(.o) >> nth=0', { button: 'right' }); assert((await p.textContent('.gm')).includes('🚩')); await shot('mines'); ok('игры');
    // обновление
    await key('settings'); await p.click('text="Проверить обновления"'); assert(await p.evaluate(() => log.some((m) => m.cmd === 'update'))); await p.evaluate(() => __ev('update', { state: 'none', asked: true })); await p.waitForFunction(() => /самая новая/.test(document.querySelector('#toast').textContent));
    await p.evaluate(() => __ev('update', { state: 'ready', version: '9.0.0' })); await p.waitForSelector('#upd:visible'); await p.evaluate(() => { toast(''); document.querySelector('#toast').hidden = true; }); await p.click('#upd'); assert.deepEqual(await p.evaluate(() => log.slice(-2).map((m) => m.cmd)), ['save', 'restart']); ok('обновление');
    // пять новинок 2.4
    await p.setViewportSize({ width: 1000, height: 700 }); await p.waitForTimeout(200); { const a = await p.locator('#omni').boundingBox(), u = await p.locator('#upd').boundingBox(); assert(a.x + a.width <= u.x, 'кнопка обновления закрывает адрес'); } await p.setViewportSize({ width: 1320, height: 840 });
    await p.click('.themes button:has-text("Своя")'); await p.fill('#ocode', 'ISKRA-0000ff102040ffffff00ff00'); await p.click('text="Вставить код друга"'); assert.equal(await p.evaluate(() => document.documentElement.style.getPropertyValue('--accent')), '#00ff00');
    await p.fill('#ocode', '<b>плохой'); await p.click('text="Вставить код друга"'); assert.equal(await p.evaluate(() => D.settings.own), '0000ff102040ffffff00ff00'); await shot('own'); await p.click('.themes button:has-text("Уголь")'); ok('своя тема и код для друга');
    await key('new'); for (const l of ['snow', 'rain', 'stars', 'space', 'none', 'sparks']) { await p.selectOption('#live', l); await p.waitForTimeout(350); const lit = await p.evaluate(() => { const c = document.querySelector('.start canvas'); if (!c.width) return 0; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((x, i) => i % 4 === 3 && x > 20).length; }); if (l === 'none') assert.equal(lit, 0); else assert(lit > 20, l + lit); if (l === 'snow') await shot('snow'); } await key('close'); ok('живой фон');
    await p.evaluate(() => setSide('cards')); await p.click('text="Новый набор"'); await p.fill('#cedit', 'cat - кошка\nwell-known - известный\nпустая\n2+2 = 4'); assert.deepEqual(await p.evaluate(() => D.decks[0].c), [['cat', 'кошка'], ['well-known', 'известный'], ['2+2', '4']]); await p.click('text="Готово"'); await p.click('text="Учить"');
    await p.click('text="Показать ответ"'); await p.waitForFunction(() => document.activeElement.matches('.card.open')); await p.keyboard.press('1'); for (let i = 0; i < 3; i++) { await p.click('.card'); await p.waitForSelector('.card.open'); if (!i) await shot('cards'); await p.click('text="Знаю (2)"'); } await p.waitForSelector('text="Ошибок: 1"'); await p.click('text="К наборам"'); ok('карточки');
    await p.evaluate(() => { __ev('digest', { text: 'Вода кипит при 100 °C <img src=x onerror=alert(1)>', url: cur.url }); __ev('digest', { text: 'Лёд легче воды', url: 'https://uk.wikipedia.org/wiki/Лід' }); }); await p.waitForFunction(() => D.digest?.length === 2); await p.evaluate(() => setSide('digest')); await p.click('.quote >> nth=1 >> [title="Выше"]'); await p.fill('#dname', 'Физика: вода'); await shot('digest'); await p.click('text="Сохранить файл"');
    const f = await p.evaluate(() => log.filter((m) => m.cmd === 'savefile').at(-1)); assert.equal(f.name, 'Физика: вода'); assert(f.text.indexOf('Лёд') < f.text.indexOf('кипит') && !f.text.includes('<img') && f.text.includes('href="https://uk.wikipedia.org')); ok('конспект');
    await p.evaluate(() => setSide('tools')); const m0 = await p.evaluate(() => { tabs[0].muted = false; log.length = 0; return tabs.filter((t) => t.live).length; }); await p.click('text="Без таймера"'); assert.deepEqual(await p.evaluate(() => [log.filter((m) => m.cmd === 'mute' && m.on).length, log.some((m) => m.cmd === 'sleepall')]), [m0, true]); await p.click('text="Выключить"'); assert.equal(await p.evaluate(() => log.filter((m) => m.cmd === 'mute' && !m.on).length), m0); ok('игровой режим');
    // четыре новинки 2.5
    const n0 = await tabsN(), px = (x, y) => p.evaluate(([x, y]) => [...document.querySelector('.shot canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3).join(), [x, y]), pic = () => p.evaluate(() => [cur.board.pic.width, cur.board.pic.height]);
    await p.evaluate(() => menu(actions(), 900, 90)); await pop.locator('.i', { hasText: 'Снимок страницы' }).waitFor(); await pick('Снимок страницы'); await pick('Вырезать кусочек'); await p.waitForSelector('.shot canvas'); let q0 = await p.locator('.shot canvas').boundingBox();
    const pull = async (a, b, c, d) => { await p.mouse.move(q0.x + a, q0.y + b); await p.mouse.down(); await p.mouse.move(q0.x + c, q0.y + d, { steps: 6 }); await p.mouse.up(); };
    await pull(200, 50, 400, 250); assert.deepEqual(await pic(), [200, 200]); assert.equal(await px(50, 50), '255,255,255'); assert.equal(await px(150, 50), '0,0,255'); q0 = await p.locator('.shot canvas').boundingBox();
    await pull(20, 100, 180, 100); assert.equal(await px(60, 100), '229,53,43'); await p.click('text="Отменить"'); assert.equal(await px(60, 100), '255,255,255'); await p.click('.bbar >> text="Размыть"'); await pull(60, 20, 140, 90); assert.notEqual(await px(101, 50), '0,0,255'); await p.click('.bbar >> text="Стрелка"'); await pull(20, 150, 180, 120); await shot('crop');
    await p.click('.bbar >> text="Скопировать"'); await p.click('.bbar >> text="Сохранить"'); assert.deepEqual(await p.evaluate(() => log.filter((m) => m.cmd === 'savepng').slice(-2).map((m) => [!!m.copy, !!m.file, m.shot, m.data.length > 500])), [[true, false, true, true], [false, true, true, true]]);
    await p.click('text="Отменить"'); await p.click('text="Отменить"'); await p.click('text="Отменить"'); assert.deepEqual(await pic(), [600, 400]); await key('close'); await p.waitForFunction((k) => tabs.length === k, n0); await p.evaluate(() => grab('full')); await p.waitForSelector('.shot canvas'); assert.deepEqual(await pic(), [600, 3000]); await shot('full'); await key('close'); ok('снимок: кусочек, стрелка, размытие, вся страница');
    await p.evaluate(() => { settle = 20; window.__text = 'Новости школы\nПросмотров: 120\nУроки начинаются в сентябре'; addWatch('https://school.test/news', 'Школа'); }); await p.waitForFunction(() => D.watch[0]?.last && !watching);
    const again = async (t) => { await p.evaluate((t) => { window.__text = t; log.length = 0; return watchTick(true); }, t); return p.evaluate(() => [D.watch[0].news || [], log.filter((m) => m.cmd === 'notify').length, log.filter((m) => m.cmd === 'close').length, D.watch[0].bad]); };
    assert.deepEqual(await again('Новости школы\nПросмотров: 999\nУроки начинаются в сентябре'), [[], 0, 1, 0]);
    assert.deepEqual(await again('Новости школы\nПросмотров: 5\nКаникулы продлили!\nУроки начинаются в сентябре'), [['Каникулы продлили!'], 1, 1, 0]); await shot('watch'); assert.equal((await again('Вход'))[3], 1);
    assert.equal(await p.evaluate(() => tabs.length + ':' + Object.keys(quiet).length), n0 + ':0'); await p.click('.deck >> text="Прочитано"'); assert.equal(await p.locator('.wn').count(), 0); assert.equal(await p.evaluate(() => lineKey('Цена 100', true) !== lineKey('Цена 200', true) && lineKey('Цена 100') === lineKey('Цена 200')), true); ok('слежение за страницей');
    await go('uk.wikipedia.org/wiki/Марс'); await p.evaluate(() => setSide('share')); await shot('share'); const codeT = await p.evaluate(() => packTabs(inSpace().filter((t) => isWeb(t.url)))), n1 = await p.evaluate(() => inSpace().filter((t) => isWeb(t.url)).length), n2 = await tabsN();
    await p.fill('#tcode', 'iskra-tabs-чепуха'); await p.click('text="Посмотреть"'); await p.waitForFunction(() => /не код/.test(document.querySelector('#toast').textContent)); await p.fill('#tcode', 'Привет! ' + codeT); await p.click('text="Посмотреть"'); await p.waitForSelector('text="Вам прислали вкладки"'); await p.click(`text="Открыть вкладки: ${n1}"`); await p.waitForFunction((k) => document.querySelectorAll('.tab').length === k, n1 + n2);
    assert.equal(await p.evaluate(async () => { const a = new TextEncoder().encode(JSON.stringify([['javascript:alert(1)', 'x'], ['file:///C:/a', 'y'], ['https://ok.test/', 'z']])); return (await unpackTabs('iskra-tabs-' + b64.to(await squeeze(a, CompressionStream)))).map((x) => x.url).join(); }), 'https://ok.test/'); for (let i = 0; i < n1; i++) await p.evaluate(() => closeTab(tabs.at(-1))); ok('вкладки кодом');
    await key('settings'); await p.click('.set:has-text("Браузер по умолчанию") >> text="Сделать"'); assert(await p.evaluate(() => log.some((m) => m.cmd === 'makedefault'))); await p.evaluate(() => __ev('default', { on: true })); await p.waitForSelector('text="Ссылки из других программ открываются в «Искре»"'); ok('браузер по умолчанию');
    // языки: на экране не должно остаться русских надписей
    await p.evaluate(() => { D.tasks = [{ t: 'Таймер', d: false }]; D.notes = 'Заметки'; });
    const left = () => p.evaluate(() => { const o = new Set(), w = document.createTreeWalker(document.body, 5); for (let n; n = w.nextNode();) { if (n.nodeType === 3) { if (n.parentElement.closest('.task,.mine,script,style,#lang,iframe')) continue; o.add(n.data); } else for (const a of ['title', 'placeholder', 'aria-label']) o.add(n.getAttribute(a) || ''); } return [...o].filter((x) => /[А-Яа-яЁё]/.test(x) && !/^(https?:|Сайт |О$|Главное|Г$)/.test(x)); });
    for (const l of ['en', 'pl', 'de']) {
      if (await p.evaluate(() => side !== 'settings')) await key('settings'); await p.selectOption('#lang', l); await p.waitForTimeout(150); const bad = [];
      for (const s of ['tools', 'school', 'game', 'bookmarks', 'history', 'downloads', 'help', 'cards', 'digest', 'watch', 'share', 'settings', 'notes']) { await p.evaluate((s) => { if (side !== s) setSide(s); }, s); await p.waitForTimeout(70); bad.push(...await left()); if (s === 'game') for (const g of ['snake', '2048', 'mines']) { await p.evaluate((g) => { gameNow = g; fillSide(); }, g); await p.waitForTimeout(40); bad.push(...await left()); } }
      await key('new'); await p.waitForSelector('.start'); await p.waitForTimeout(80); bad.push(...await left()); if (l === 'en') await shot('en'); await key('close'); await p.evaluate(() => { newBoard(); }); await p.waitForSelector('.board'); await p.waitForTimeout(80); bad.push(...await left()); await key('close'); await p.waitForTimeout(80);
      for (const e of ['HostNameNotResolved', 'Focus', 'CertificateExpired', 'Other']) { await p.evaluate((e) => { cur.error = e; draw(); }, e); await p.waitForTimeout(60); bad.push(...await left()); } await p.evaluate(() => { cur.error = null; draw(); });
      bad.push(...await p.evaluate(() => { menu(actions(), 900, 90); const x = log.at(-1).data.items; palette('10 km to miles'); return [...x, ...log.at(-1).data.items, log.at(-1).data].flatMap((i) => [i.label, i.note, i.hint]).filter((t) => /[А-Яа-яЁё]/.test(t || '') && !/Сайт |Главное/.test(t)); })); await p.evaluate(() => closePopup());
      assert.equal([...new Set(bad)].join(' | '), '', undefined); assert.equal(await p.evaluate(() => hostText()['Открыть рядом'] !== 'Открыть рядом'), true);
    }
    await p.evaluate(() => { if (side !== 'tools') setSide('tools'); }); assert.equal(await p.textContent('#side .task span'), 'Таймер'); // задачи человека не переводятся
    await key('settings'); await p.selectOption('#lang', 'uk'); await p.waitForTimeout(200); assert.equal(await p.textContent('#side header b'), 'Налаштування'); await shot('uk'); assert(await p.evaluate(() => resolve('w Марс').startsWith('https://uk.wikipedia')));
    await p.selectOption('#lang', 'ru'); await p.waitForTimeout(150); assert.equal(await p.textContent('#side header b'), 'Настройки'); ok('пять языков без непереведённых надписей');
    // жесты на обычной странице
    const g = await b.newPage(); await g.route('http://t.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="height:4000px">' + r.request().url() })); await g.goto('http://t.test/1'); await g.goto('http://t.test/2'); const G = fs.readFileSync(path.join(__dirname, '../data/gestures.js'), 'utf8');
    const drag = async (...pts) => { await g.evaluate(G); await g.evaluate(() => { window.menus = 0; addEventListener('contextmenu', () => menus++); }); await g.mouse.move(400, 300); await g.mouse.down({ button: 'right' }); for (const q of pts) await g.mouse.move(...q, { steps: 5 }); await g.mouse.up({ button: 'right' }); await g.waitForTimeout(500); };
    await drag([400, 500]); assert(await g.evaluate(() => scrollY > 500)); await drag([400, 100]); await g.waitForFunction(() => scrollY === 0); await drag([200, 300]); await g.waitForURL('**/1'); await drag([600, 300]); await g.waitForURL('**/2'); await drag([402, 301]); assert.equal(g.url(), 'http://t.test/2'); ok('жесты мышью');
    // первый запуск на другом языке
    const q = await (await b.newContext({ locale: 'uk-UA' })).newPage(); await q.addInitScript(mock, null); await q.goto(url); await q.waitForSelector('.hp'); assert.equal(await q.textContent('#side header b'), 'Що вміє «Іскра»'); ok('язык берётся из системы');
    assert.deepEqual(errs, []); console.log('Пройдено:', n);
  } catch (e) { console.log('✗', e.message.slice(0, 900), (e.stack.match(/more\.js:\d+/) || [''])[0], errs); if (S) await p.screenshot({ path: `${S}/n-fail.png` }); process.exitCode = 1; }
  await b.close(); srv.close();
})();
