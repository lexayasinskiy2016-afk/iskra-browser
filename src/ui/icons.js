'use strict';
const ICONS = {
  tr: 'M4 6h9M8.500 4v2M11.500 6c-1 4-4 7-7.500 8.500M6 9c1 2.500 3 4.500 5.500 5.500M12.500 20l4-9.500 4 9.500M14 16.800h5',
  plus: 'M12 5v14M5 12h14', back: 'M19 12H5M11 6l-6 6 6 6', fwd: 'M5 12h14M13 6l6 6-6 6', reload: 'M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6', x: 'M6 6l12 12M18 6L6 18',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14', shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z', split: 'M4 5h16v14H4zM12 5v14', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 13h3',
  down: 'M12 4v11M7 11l5 5 5-5M5 20h14', menu: 'M5 7h14M5 12h14M5 17h14', up: 'M6 15l6-6 6 6', dn: 'M6 9l6 6 6-6', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  open: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.800-1', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  spark: 'M12 3c.6 5 3.500 8.200 9 9-5.500.8-8.400 4-9 9-.6-5-3.500-8.200-9-9 5.500-.8 8.400-4 9-9z', sound: 'M5 10v4h3l4 4V6L8 10zM16 9c1.500 1.500 1.500 4.500 0 6', mute: 'M5 10v4h3l4 4V6L8 10zM16 10l4 4M20 10l-4 4',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', moon: 'M19 14a8 8 0 0 1-9-10 8 8 0 1 0 9 10z', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', speed: 'M5 18a9 9 0 1 1 14 0M12 14l4-5', pip: 'M4 5h16v14H4zM12 12h6v5h-6z', mask: 'M4 11h16M7 11l1.500-6h7L17 11M8 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM16 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM10.500 16h3', min: 'M6 12h12', max: 'M7 7h10v10H7z', wmax: 'M7 9h8v8H7zM10 9V6h8v8h-3', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', eye: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', zoom: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4M8 11h6M11 8v6', print: 'M7 9V4h10v5M5 9h14v8h-3v3H8v-3H5zM8 14h8', code: 'M9 7l-5 5 5 5M15 7l5 5-5 5', ext: 'M10 5H5v14h14v-5M13 4h7v7M20 4l-9 9', pen: 'M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4', tools: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM16.500 14v5M14 16.500h5', game: 'M7 8h10a4 4 0 0 1 4 5l-1 4-4-2H8l-4 2-1-4a4 4 0 0 1 4-5zM8 10v3M6.500 11.500h3M16 11.500h.01', folder: 'M4 6h6l2 2h8v11H4z',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
document.querySelectorAll('[data-i]').forEach((e) => { e.innerHTML = icon(e.dataset.i); if (e.title) e.setAttribute('aria-label', e.title); });

// Картинка сайта или цветная буква, если картинки нет.
const TINT = ['#d9583b', '#2f8f6b', '#3d6fd1', '#a8559b', '#b07a1e', '#1f8a9e', '#7a63c9', '#c2456a'];
function badge(url, title, src, big) {
  const e = document.createElement('span');
  e.className = 'fav' + (big ? ' big' : '');
  let h = ''; try { h = new URL(url).hostname.replace(/^(www|web|m)\./, ''); } catch {}
  const letter = () => { e.classList.add('letter'); e.textContent = (h || title || '•')[0].toUpperCase(); e.style.background = TINT[[...h].reduce((a, c) => a + c.charCodeAt(0), 0) % TINT.length]; };
  if (src) { const i = new Image(); i.alt = ''; i.draggable = false; i.onerror = () => { i.remove(); letter(); }; i.src = src; e.append(i); }
  else if (!h) { e.innerHTML = icon('spark'); } else letter();
  return e;
}
const THEMES = {
  ember: ['Огонёк', 1, '#150e1c', '#211829', '#31253c', '#fbf2ee', '#b8a6bd', '#ff8746', '#250d02'],
  coal: ['Уголь', 1, '#141110', '#1e1a18', '#2a2421', '#f3ece6', '#a3978e', '#ff7a3d', '#1d0d04'],
  night: ['Полночь', 1, '#0c121c', '#141d2b', '#1f2b3d', '#e8eff8', '#8b9bb1', '#56c2ff', '#04131d'],
  moss: ['Мох', 1, '#0e1510', '#161f18', '#213026', '#e9f2e8', '#8fa392', '#b5e04c', '#121a02'],
  cherry: ['Вишня', 1, '#1a0d12', '#25141b', '#351d27', '#f8eaee', '#b3929d', '#ff6d8f', '#23040c'],
  snow: ['Снег', 0, '#dfe2e7', '#fbfbfc', '#edeff2', '#1e2126', '#646b76', '#d8481c', '#ffffff'],
  ice: ['Лёд', 0, '#cfdee4', '#f6fafb', '#e2ecf0', '#132429', '#54696f', '#08708a', '#ffffff'],
};
// Своя тема: фон, панели, буквы и главный цвет; остальное смешивается из них.
function ownTheme(code) {
  const m = /^[0-9a-f]{24}$/i.test(code || '') ? code.match(/.{6}/g) : ['141a2b', '1d2540', 'f0f2ff', 'ff8ad4'], n = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), lum = (h) => { const [r, g, b] = n(h); return r * 0.299 + g * 0.587 + b * 0.114; };
  const mix = (a, b, k) => '#' + n(a).map((x, i) => Math.round(x + (n(b)[i] - x) * k).toString(16).padStart(2, '0')).join('');
  return ['Своя', lum(m[1]) < 128 ? 1 : 0, '#' + m[0], '#' + m[1], mix(m[1], m[2], 0.09), '#' + m[2], mix(m[2], m[1], 0.38), '#' + m[3], lum(m[3]) > 140 ? '#111111' : '#ffffff'];
}
function applyTheme(name, accent, own) {
  THEMES.own = ownTheme(own);
  const t = THEMES[name] || THEMES.coal, r = document.documentElement;
  ['bg', 'bar', 'field', 'text', 'dim', 'accent', 'on'].forEach((k, i) => r.style.setProperty('--' + k, t[i + 2]));
  if (/^#[0-9a-f]{6}$/i.test(accent || '')) { const [x, y, z] = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16)); r.style.setProperty('--accent', accent); r.style.setProperty('--on', x * 0.299 + y * 0.587 + z * 0.114 > 140 ? '#111111' : '#ffffff'); }
  r.style.setProperty('--hover', t[1] ? '#ffffff12' : '#0000000e'); r.style.setProperty('--line', t[1] ? '#ffffff17' : '#00000017');
  r.style.colorScheme = t[1] ? 'dark' : 'light';
  return t;
}