'use strict';
const relay = (data) => chrome.webview.postMessage({ cmd: 'relay', data });
const inp = document.querySelector('input'), list = document.querySelector('#l');
let d = { items: [] }, sel = -1;
function mark(i) { sel = i; [...list.children].forEach((e, k) => e.classList.toggle('on', k === i)); list.children[i]?.scrollIntoView({ block: 'nearest' }); }
chrome.webview.addEventListener('message', (e) => {
  d = e.data;
  applyTheme(d.theme, d.accent, d.own);
  if (d.first && d.anim && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.body.animate([{ opacity: 0, translate: '0 -8px' }, {}], { duration: 150, easing: 'ease-out' });
  inp.hidden = d.kind !== 'palette';
  if (d.kind === 'palette' && d.first) { inp.placeholder = d.hint || ''; inp.value = d.value || ''; setTimeout(() => { inp.focus(); inp.select(); }, 30); }
  list.replaceChildren(...d.items.map((it, i) => {
    if (it.sep) return document.createElement('hr');
    const x = document.createElement('div'); x.className = 'i'; x.setAttribute('role', 'menuitem'); x.innerHTML = icon(it.icon);
    const t = document.createElement('span'); t.textContent = it.label; const n = document.createElement('small'); n.textContent = it.note || '';
    x.append(t, n); x.onmousemove = () => { if (sel !== i) mark(i); }; x.onclick = () => relay({ pick: i });
    return x;
  }));
  mark(d.kind === 'suggest' ? d.sel : d.kind === 'palette' && d.items.length ? 0 : -1);
});
inp.oninput = () => { if (d.mode !== 'rename') relay({ q: inp.value }); };
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') relay({ close: 1 });
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const s = e.key === 'ArrowDown' ? 1 : -1; let i = sel; for (let k = 0; k < d.items.length; k++) { i = (i + s + d.items.length) % d.items.length; if (!d.items[i].sep) break; } mark(i); }
  else if (e.key === 'Enter') relay(d.mode === 'rename' ? { done: inp.value } : { pick: sel });
});
