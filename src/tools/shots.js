// Картинки для сайта. Запуск: node tools/shots.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), out = path.join(R, 'site/img');
const src = fs.readFileSync(path.join(R, 'test/more.js'), 'utf8'), mock = eval('(' + src.slice(src.indexOf('function mock'), src.indexOf('let n = 0')).trim() + ')');
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(), p = await (await b.newContext({ locale: 'uk-UA', viewport: { width: 1320, height: 840 }, deviceScaleFactor: 2 })).newPage();
  await p.route('http://i.test/**', (r) => r.fulfill({ path: path.join(R, 'ui', new URL(r.request().url()).pathname) })); await p.addInitScript(mock, null); await p.goto('http://i.test/index.html'); await p.waitForSelector('.hp');
  await p.evaluate(() => { setSide('help'); D.bookmarks = [['https://uk.wikipedia.org/', 'Вікіпедія'], ['https://www.youtube.com/', 'YouTube'], ['https://github.com/', 'GitHub'], ['https://www.duolingo.com/', 'Duolingo']].map(([url, title]) => ({ url, title })); D.tasks = [{ t: 'Зробити математику', d: true }, { t: 'Прочитати розділ 4', d: false }]; closeTab(cur); });
  await p.waitForTimeout(500); await p.screenshot({ path: out + '/start.png' });
  await p.evaluate(() => { newBoard(); const s = (k, c, w, ...q) => cur.board.items.push({ k, c, w, p: q }), t = (x, y, s, w, c) => cur.board.items.push({ k: 'text', c, w, t: s, p: [[x, y]] }); t(110, 60, 'Теорема Піфагора', 6, '#1c1c1e'); s('line', '#1f6fe5', 4, [200, 460], [520, 460]); s('line', '#1f6fe5', 4, [200, 460], [200, 220]); s('line', '#e5352b', 4, [200, 220], [520, 460]); s('rect', '#1f6fe5', 2, [200, 435], [225, 460]); t(150, 320, 'a', 5, '#1f6fe5'); t(345, 472, 'b', 5, '#1f6fe5'); t(380, 290, 'c', 5, '#e5352b'); t(660, 290, 'c² = a² + b²', 8, '#1c1c1e'); s('mark', '#f5a300', 24, [655, 325], [930, 325]); draw(); });
  await p.waitForTimeout(500); await p.screenshot({ path: out + '/board.png' });
  await p.evaluate(() => { D.names = 'Аня\nБогдан\nВіра\nДенис\nСоломія'; setSide('school'); pickName(); }); await p.waitForTimeout(1400); await p.screenshot({ path: out + '/school.png' });
  await p.evaluate(() => { D.settings.theme = 'moss' in THEMES ? 'moss' : Object.keys(THEMES)[2]; config(); gameNow = 'snake'; setSide('game'); newTab(); }); await p.waitForTimeout(300); await p.focus('.gc'); for (const k of ['ArrowUp', 'ArrowLeft']) { await p.keyboard.press(k); await p.waitForTimeout(260); } await p.screenshot({ path: out + '/games.png' });
  await b.close();
})();
