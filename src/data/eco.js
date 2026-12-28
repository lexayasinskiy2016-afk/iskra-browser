(()=>{if(window.__iskraE)return;Object.defineProperty(window,'__iskraE',{value:1});
// Экономный режим: беззвучное видео за краем экрана останавливается и продолжается, когда до него долистают.
const mine=new WeakMap();let io;
document.addEventListener('play',e=>{const v=e.target;if(!(v instanceof HTMLVideoElement)||!v.muted)return;
io=io||new IntersectionObserver(l=>{for(const {target:v,isIntersecting:on} of l){const s=mine.get(v)||{n:0};mine.set(v,s);
// Если сайт упрямо включает видео снова, после трёх раз оставляем его в покое.
if(!on&&v.muted&&!v.paused&&s.n<3&&document.pictureInPictureElement!==v){s.n++;s.off=true;v.pause()}else if(on&&s.off){s.off=false;if(v.paused)v.play().catch(()=>{})}}},{rootMargin:'150px'});
io.unobserve(v);io.observe(v)},true)})()
