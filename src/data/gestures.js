(()=>{if(window!==top||window.__iskraG)return;Object.defineProperty(window,'__iskraG',{value:1});
let on=false,x=0,y=0,p='',tip=null,skip=false;
const NAME={L:'←',R:'→',U:'⤒',D:'⤓',UD:'⟳',DU:'⟳'};
const ACT={L:()=>history.back(),R:()=>history.forward(),U:()=>scrollTo({top:0,behavior:'smooth'}),D:()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'smooth'}),UD:()=>location.reload(),DU:()=>location.reload()};
const hide=()=>{if(tip){tip.remove();tip=null}};
const show=()=>{if(!tip){tip=document.createElement('div');tip.style.cssText='all:initial;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;width:96px;height:96px;border-radius:28px;background:#1b1816e6;color:#ff7a3d;font:56px/92px Segoe UI Symbol,Segoe UI,sans-serif;text-align:center;pointer-events:none';document.documentElement.append(tip)}tip.textContent=NAME[p]||'·'};
addEventListener('mousedown',e=>{skip=false;if(e.button!==2||!e.isTrusted){on=false;return}on=true;x=e.clientX;y=e.clientY;p=''},true);
addEventListener('mousemove',e=>{if(!on)return;if(!(e.buttons&2)){on=false;hide();return}const a=e.clientX-x,b=e.clientY-y;if(Math.hypot(a,b)<45)return;const d=Math.abs(a)>Math.abs(b)?(a<0?'L':'R'):(b<0?'U':'D');x=e.clientX;y=e.clientY;if(p.at(-1)!==d&&p.length<4)p+=d;show()},true);
addEventListener('mouseup',e=>{if(e.button!==2||!on)return;on=false;hide();if(p){skip=true;ACT[p]?.();setTimeout(()=>{skip=false},300)}},true);
addEventListener('contextmenu',e=>{if(skip){skip=false;e.preventDefault();e.stopImmediatePropagation()}},true)})()
