// Экономный режим на сайтах: node test/eco.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
const D = (n) => fs.readFileSync(path.join(__dirname, '../data', n + '.js'), 'utf8');
(async () => {
  const b = await chromium.launch();
  try {
    const p = await (await b.newContext()).newPage(); await p.addInitScript(D('eco'));
    let html = ''; await p.route('http://e.test/**', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    html = '<canvas id="c"></canvas><video id="v" muted autoplay playsinline></video><div style="height:4000px"></div>'; await p.goto('http://e.test/');
    await p.evaluate(() => { const g = c.getContext('2d'); setInterval(() => { g.fillStyle = '#' + (Math.random() * 1e6 | 0); g.fillRect(0, 0, 99, 99); }, 40); v.srcObject = c.captureStream(20); return v.play(); });
    const off = () => p.evaluate(() => v.paused); await p.waitForTimeout(200); assert.equal(await off(), false);
    await p.evaluate(() => scrollTo(0, 3500)); await p.waitForFunction(() => v.paused, null, { timeout: 3000 }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForFunction(() => !v.paused, null, { timeout: 3000 });
    await p.evaluate(() => { v.muted = false; scrollTo(0, 3500); }); await p.waitForTimeout(300); assert.equal(await off(), false, 'видео со звуком не трогаем'); 
    await p.evaluate(() => { scrollTo(0, 0); v.muted = true; window.k = 0; v.addEventListener('pause', () => { k++; v.play(); }); }); await p.waitForTimeout(200); await p.evaluate(() => scrollTo(0, 3500)); await p.waitForTimeout(700); assert(await p.evaluate(() => k) <= 3 && !(await off()), 'спор с сайтом');
    console.log('видео за экраном: ok');
    const draft = async (h, js) => { html = h; await p.goto('http://e.test/'); if (js) await p.evaluate(js); return p.evaluate(D('draft')); };
    assert.equal(await draft('<p>Статья</p><input type="hidden" value="1"><input name="q" value="кот"><textarea name="q">кот</textarea><input type="checkbox" value="on">'), false);
    assert.equal(await draft('<textarea></textarea>', () => { document.querySelector('textarea').value = 'ответ'; }), true);
    assert.equal(await draft('<div contenteditable></div>'), false); assert.equal(await draft('<div contenteditable>привет</div>'), true);
    assert.equal(await draft('<iframe srcdoc="<input value=имя>"></iframe>'), true);
    console.log('несохранённый текст: ok');
  } catch (e) { console.log('✗', e.message); process.exitCode = 1; }
  await b.close();
})();
