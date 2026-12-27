// Анимации на сайтах: node test/motion.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch();
  try {
    // плавность на сайтах
    const M = fs.readFileSync(path.join(__dirname, '../data/motion.js'), 'utf8'), m1 = await (await b.newContext()).newPage(); const mErr = []; m1.on('pageerror', (e) => mErr.push(e.message)); await m1.addInitScript(M); await m1.addInitScript(() => { window.an = []; const f = Element.prototype.animate; Element.prototype.animate = function (...a) { an.push(this.tagName); return f.apply(this, a); }; });
    await m1.route('http://m.test/**', (r) => r.fulfill(/svg$/.test(r.request().url()) ? { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100"/></svg>' } : { contentType: 'text/html', body: '<style>#own{transition:color 5s}</style><body><a href="#low">вниз</a><button id="own">а</button><button id="b">б</button><img src="/a.svg"><div style="height:3000px"></div><p id="low">низ</p><div style="height:2000px"></div>' })); await m1.goto('http://m.test/'); await m1.waitForTimeout(500);
    assert.deepEqual(await m1.evaluate(() => [an.join(), getComputedStyle(own).transitionDuration, getComputedStyle(b).transitionDuration.split(',')[0], getComputedStyle(document.body).opacity]), ['BODY,IMG', '5s', '0.18s', '1']); await m1.evaluate(() => { document.images[0].src = '/b.svg'; }); await m1.waitForTimeout(200); assert.equal(await m1.evaluate(() => an.length), 2);
    await m1.click('a'); await m1.waitForTimeout(60); const mid = await m1.evaluate(() => scrollY); await m1.waitForTimeout(1500); const end = await m1.evaluate(() => scrollY); assert(mid < end && end > 2500, mid + ' ' + end); assert.equal(await m1.evaluate(() => document.documentElement.style.scrollBehavior), ''); assert.deepEqual(mErr, []); console.log('плавность на сайтах: ok');
  } catch (e) { console.log('✗', e.message); process.exitCode = 1; }
  await b.close();
})();
