// Снимок всей страницы: те же команды, что шлёт MainForm.Grab, в настоящем Chromium.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '../MainForm.cs'), 'utf8'), js = /string js = "(\(async.*?)";\n/.exec(src)[1];
  const b = await chromium.launch({ args: ['--force-device-scale-factor=1.5'] }), p = await (await b.newContext({ viewport: null })).newPage();
  await p.setContent('<body style="margin:0;height:4000px;background:linear-gradient(red,blue)"><script>addEventListener("scroll",()=>{if(scrollY>2000)document.title="догрузилось"})</script>'); await p.evaluate(() => scrollTo(0, 700));
  const c = await p.context().newCDPSession(p), r = await c.send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); assert.deepEqual(r.result.value, [700, 1.5]); assert.equal(await p.title(), 'догрузилось');
  const s = (await c.send('Page.getLayoutMetrics')).cssContentSize, d = (await c.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: s.width, height: s.height, scale: 1 } })).data, h = Buffer.from(d, 'base64');
  assert.deepEqual([h.readUInt32BE(16), h.readUInt32BE(20)], [Math.round(s.width * 1.5), 6000]); console.log('снимок всей страницы: ok'); await b.close();
})().catch((e) => { console.log('✗', e.message); process.exit(1); });
