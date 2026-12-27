(()=>{if(window!==top||window.__iskraM)return;Object.defineProperty(window,'__iskraM',{value:1});
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
const D=document,ease='cubic-bezier(.2,.7,.2,1)';
// Страница мягко проявляется. Меняется только прозрачность: сдвиг сломал бы закреплённые шапки сайтов.
const show=()=>{if(!D.body)return false;D.body.animate([{opacity:0},{}],{duration:280,easing:'ease-out'});return true};
if(!show()){const o=new MutationObserver(()=>{if(show())o.disconnect()});o.observe(D,{childList:true,subtree:true})}
// :where() ничего не весит, поэтому собственные стили сайта всегда главнее.
const css=()=>{const s=new CSSStyleSheet();s.replaceSync(':where(a,button,[role=button],input,select,textarea,summary){transition:color .18s,background-color .18s,border-color .18s,box-shadow .18s,opacity .18s,scale .18s}:where(button,[role=button],summary):where(:active){scale:.96}');D.adoptedStyleSheets=[...D.adoptedStyleSheets,s]};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',css);else css();
// Картинка проявляется один раз: превью видео меняются постоянно и не должны мигать.
const seen=new WeakSet();
D.addEventListener('load',e=>{const i=e.target;if(!(i instanceof HTMLImageElement)||seen.has(i))return;seen.add(i);if(i.width>70&&i.height>50)i.animate([{opacity:0},{}],{duration:320,easing:'ease-out'})},true);
// Плавный переход по ссылкам внутри страницы.
addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented||a.hash.length<2)return;const h=D.documentElement,o=h.style.scrollBehavior;h.style.scrollBehavior='smooth';setTimeout(()=>{h.style.scrollBehavior=o},900)});
// Открывающиеся окна и списки самого браузера: dialog и details.
addEventListener('toggle',e=>{const d=e.target;if(d.open&&(d.tagName==='DETAILS'||d.tagName==='DIALOG'))for(const c of d.children)if(c.tagName!=='SUMMARY')c.animate([{opacity:0,translate:'0 -6px'},{}],{duration:200,easing:ease})},true)})()
