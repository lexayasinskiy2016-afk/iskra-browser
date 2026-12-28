'use strict';
// Перевод: страница целиком в той же вкладке, выделенный текст в боковой панели.
const TO = { uk: 'Українська', ru: 'Русский', en: 'English', pl: 'Polski', de: 'Deutsch', es: 'Español', fr: 'Français', it: 'Italiano', cs: 'Čeština', tr: 'Türkçe' };
const trTo = () => (TO[D.settings.trTo] ? D.settings.trTo : lang === 'ru' ? 'uk' : lang);
const isTr = (u) => /(^|\.)translate\.goog$/.test(host(u)) || /^https:\/\/translate\.google\.com\/translate\?/.test(u || '');
// Адрес оригинала: en-wikipedia-org.translate.goog → en.wikipedia.org, двойной дефис означает настоящий дефис.
function trOrig(u) {
  const x = new URL(u); if (x.hostname === 'translate.google.com') return x.searchParams.get('u');
  x.hostname = x.hostname.replace(/\.translate\.goog$/, '').replace(/--/g, '\0').replace(/-/g, '.').replace(/\0/g, '-');
  if (x.searchParams.get('_x_tr_sch') === 'http') x.protocol = 'http:'; for (const k of [...x.searchParams.keys()]) if (k.startsWith('_x_tr_')) x.searchParams.delete(k); return x.href;
}
function trPage(t, to = trTo()) {
  if (!isWeb(t.url) || t.error) return toast('Сначала откройте сайт');
  const now = isTr(t.url), u = now ? trOrig(t.url) : t.url; if (!isWeb(u)) return;
  if (now && to === trTo() && t.trTo === to) return go(u, t);
  t.trTo = to; go(`https://translate.google.com/translate?sl=auto&tl=${to}&u=${encodeURIComponent(u)}`, t);
}
function trText(text) {
  const base = `https://translate.google.com/?sl=auto&tl=${trTo()}&op=translate`, url = text ? base + '&text=' + encodeURIComponent(text.slice(0, 1500)) : base;
  let p = D.panels.find((x) => x.id === 'pTr'); if (!p) D.panels.push(p = { id: 'pTr', url: base, title: 'Переводчик' }); p.url = base;
  if (!livePanels.has(p.id)) { livePanels.add(p.id); send('create', { id: p.id, url }); } else if (text || side !== p.id) send('nav', { id: p.id, url });
  if (side !== p.id) setSide(p.id); save();
}
EV.translate = (d) => trText(d.text);
$('#trB').onclick = () => { if (isTr(cur.url)) cur.trTo = trTo(); trPage(cur); };
$('#trB').oncontextmenu = (e) => { e.preventDefault(); const t = cur; menu(Object.entries(TO).map(([k, v]) => ({ icon: 'tr', label: v, raw: true, note: k === trTo() ? '✓' : '', run: () => { D.settings.trTo = k; save(); if (isTr(t.url)) t.trTo = ''; trPage(t, k); } })), e.clientX - 260, e.clientY + 14); };
