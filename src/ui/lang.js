'use strict';
// Перевод интерфейса. Исходные надписи русские, остальные языки лежат в langs.js.
const LANGS = { ru: 'Русский', uk: 'Українська', en: 'English', pl: 'Polski', de: 'Deutsch' };
let lang = 'ru';
const COL = ['uk', 'en', 'pl', 'de'];
function tr(s, ...a) { const r = lang === 'ru' ? null : WORDS[s]?.[COL.indexOf(lang)]; let i = 0; return a.length ? (r || s).replace(/\{\}/g, () => a[i++]) : r || s; }
const systemLang = () => { const l = (navigator.language || '').slice(0, 2).toLowerCase(); return LANGS[l] ? l : l === 'be' || l === 'kk' ? 'ru' : 'en'; };
// Надписи переводятся в момент появления; исходный текст запоминается, чтобы язык менялся без перезапуска.
const memo = new WeakMap(), ATTR = ['title', 'placeholder', 'aria-label'];
function say(node, key, now, put) {
  let m = memo.get(node); if (!m) memo.set(node, m = {});
  if (!m[key] || m[key].out !== now) m[key] = { ru: now };
  const k = m[key].ru.trim(), out = k && Object.hasOwn(WORDS, k) ? m[key].ru.replace(k, () => tr(k)) : m[key].ru;
  m[key].out = out; if (out !== now) put(out);
}
function speakText(n) { if (!n.parentElement?.closest('.task span, .mine, script, style')) say(n, '#', n.data, (v) => { n.data = v; }); }
function translate(root) {
  if (root.nodeType === 3) return speakText(root);
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, 5);
  for (let n = root; n; n = w.nextNode()) if (n.nodeType === 3) speakText(n); else for (const a of ATTR) if (n.hasAttribute(a)) say(n, a, n.getAttribute(a), (v) => n.setAttribute(a, v));
}
function setLang(l) { lang = LANGS[l] ? l : 'ru'; document.documentElement.lang = lang; translate(document.documentElement); }
new MutationObserver((l) => { for (const m of l) { if (m.type === 'childList') m.addedNodes.forEach(translate); else if (m.type === 'characterData') speakText(m.target); else if (m.target.hasAttribute(m.attributeName)) say(m.target, m.attributeName, m.target.getAttribute(m.attributeName), (v) => m.target.setAttribute(m.attributeName, v)); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
