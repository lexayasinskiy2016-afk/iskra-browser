// Рисование на настоящей странице со строгими правилами безопасности. Запуск: node test/pen.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '../ui/school.js'), 'utf8'), tr = (s) => s, PEN = eval(src.match(/const PEN = \(\) => (`[\s\S]*?`);/)[1]);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.route('http://t.test/', (r) => r.fulfill({ headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'none'; require-trusted-types-for 'script'" }, body: '<body><h1>Урок</h1>' + '<p>Текст страницы</p>'.repeat(80) }));
  await p.goto('http://t.test/'); errs.length = 0;
  const ink = (x, y) => p.evaluate(([x, y]) => document.getElementById('iskra-pen').shadowRoot.querySelector('canvas').getContext('2d').getImageData(x, y, 1, 1).data[3], [x, y]);
  assert.equal(await p.evaluate(PEN), 'on'); await p.mouse.move(200, 300); await p.mouse.down(); await p.mouse.move(500, 300, { steps: 6 }); await p.mouse.up(); assert(await ink(350, 300) > 200);
  await p.mouse.wheel(0, 100); await p.waitForTimeout(400); assert.equal(await ink(350, 300), 0); assert(await ink(350, 200) > 200); // линия держится за текст
  await p.click('text=Маркер'); await p.click('[title="Зелёный"]'); await p.mouse.move(200, 400); await p.mouse.down(); await p.mouse.move(600, 420, { steps: 6 }); await p.mouse.up(); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/n-pen.png' });
  await p.keyboard.press('Control+z'); assert.equal(await ink(400, 410), 0); await p.click('text=Стереть всё'); assert.equal(await ink(350, 200), 0);
  await p.keyboard.press('Escape'); assert.equal(await p.locator('#iskra-pen').count(), 0); await p.evaluate(PEN); assert.equal(await p.evaluate(PEN), 'off'); assert.deepEqual(errs, []); console.log('рисование: ok'); await b.close();
})().catch((e) => { console.error('✗', e.message); process.exit(1); });
