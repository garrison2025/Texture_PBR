import {material,shadeSphere,maps,scalar,shadePBRSphere} from './engine.mjs';
const root=document.documentElement,theme=document.querySelector('#theme');
function applyTheme(value){root.dataset.theme=value==='light'?'light':'dark';theme?.setAttribute('aria-pressed',String(root.dataset.theme==='light'));theme?.setAttribute('title',root.dataset.theme==='dark'?'Switch to light theme':'Switch to dark theme')}
try{applyTheme(localStorage.getItem('theme'))}catch{applyTheme('dark')}
theme?.addEventListener('click',()=>{applyTheme(root.dataset.theme==='dark'?'light':'dark');try{localStorage.setItem('theme',root.dataset.theme)}catch{}});
const toolSearch=document.querySelector('#search');
if(toolSearch){
 const groups=[...document.querySelectorAll('[data-tool-group]')].map(section=>({
  section,
  count:section.querySelector('[data-tool-count]'),
  cards:[...section.querySelectorAll('.toolcard')].map(card=>({card,searchText:card.textContent.toLowerCase()}))
 }));
 const status=document.querySelector('#tool-search-status');
 function filterTools(){
  const terms=toolSearch.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let total=0;
  for(const {section,count,cards} of groups){
   let matches=0;
   for(const {card,searchText} of cards){
    card.hidden=!terms.every(term=>searchText.includes(term));
    if(!card.hidden)matches++;
   }
   section.hidden=matches===0;
   count.textContent=matches===1?'1 tool':matches+' tools';
   total+=matches;
  }
  status.textContent=!terms.length?'':total===0?'No tools found. Try a shorter search.':total===1?'1 tool found':total+' tools found';
 }
 toolSearch.addEventListener('input',filterTools);
 filterTools();
}
function show(canvas,data){canvas.getContext('2d').putImageData(new ImageData(data.data,data.width,data.height),0,0)}
for(const canvas of document.querySelectorAll('[data-material]'))show(canvas,material(canvas.dataset.material,canvas.width,canvas.height,42,0));
const hero=document.querySelector('#hero-surface');
if(hero){
 const spin=document.querySelector('#hero-spin'),motion=matchMedia('(prefers-reduced-motion: reduce)'),selector=document.querySelector('#hero-material'),lighting=document.querySelector('#hero-light');
 const samples=new Map();let sample='brick',light=.4,img;
 function pick(key){if(!samples.has(key)){const base=material(key,192,192,42,0),m=maps(base,2);if(key==='metal')m.metallic=scalar(new Float32Array(192*192).fill(.9),192,192);samples.set(key,m)}sample=key;img=samples.get(key)}pick(sample);
 const context=hero.getContext('2d'),scratch=document.createElement('canvas');
 let angle=.4,timer=null,previous=0,paused=false,interval=1000/16,scale=.5,drag=null;
 const inView=()=>{const r=hero.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 const eligible=()=>!!spin&&!paused&&!motion.matches&&!document.hidden&&!drag&&inView();
 function draw(full=false){
  const resolution=full?.65:scale;
  const w=Math.round(hero.width*resolution),h=Math.round(hero.height*resolution);
  if(scratch.width!==w||scratch.height!==h){scratch.width=w;scratch.height=h}
  show(scratch,shadePBRSphere(img,w,h,{rotation:light+angle,repeat:1,roughness:sample==='metal'?.35:.68}));
  context.imageSmoothingEnabled=true;context.drawImage(scratch,0,0,hero.width,hero.height);
 }
 function label(){
  if(!spin)return;
  spin.textContent=motion.matches?'Rotate sample':paused?'Resume rotation':'Pause rotation';
  spin.setAttribute('aria-pressed',String(!motion.matches&&!paused));
 }
 function stop(){if(timer!==null)clearTimeout(timer);timer=null;previous=0}
 function schedule(delay){if(timer===null)timer=setTimeout(tick,delay)}
 function tick(){
  timer=null;if(!eligible()){stop();return}
  const now=performance.now(),dt=previous?Math.min(150,now-previous):interval;
  previous=now;angle=(angle+dt/14000)%1;
  const begin=performance.now();draw();const cost=performance.now()-begin;
  // Bound CPU work; yield between draws. Do not rely on the browser's rAF
  // clock resuming after page focus or a static orientation change.
  if(cost>22){scale=Math.max(.35,scale-.05);interval=Math.min(200,Math.max(interval,cost*3))}
  schedule(Math.max(16,interval-cost));
 }
 function sync(){
  label();if(!eligible()){stop();return}
  if(timer===null){previous=0;schedule(0)}
 }
 draw(true);
 if(selector){selector.disabled=false;selector.onchange=()=>{pick(selector.value);hero.setAttribute('aria-label','Procedural '+sample+' PBR diagnostic sphere');draw(true)}}
 if(lighting){lighting.disabled=false;lighting.onchange=()=>{light=Number(lighting.value);draw(true)}}
 hero.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,angle};stop();hero.setPointerCapture(e.pointerId)});
 hero.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;angle=((drag.angle+(e.clientX-drag.x)/hero.clientWidth)%1+1)%1;draw()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])hero.addEventListener(type,()=>{if(drag){drag=null;sync()}});
 if(spin){
  spin.disabled=false;
  spin.addEventListener('click',()=>{
   if(motion.matches){angle=(angle+.125)%1;draw(true);return}
   paused=!paused;stop();label();
   if(paused)draw(true);else if(eligible()){angle=(angle+.0125)%1;draw();schedule(interval)}
  });
  const observer=new IntersectionObserver(sync,{threshold:0});
  observer.observe(hero);
  motion.addEventListener('change',()=>{sync();if(motion.matches)draw(true)});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',sync);
  sync();
 }
}

for(const gallery of document.querySelectorAll('[data-material-search]')){
 const input=gallery.querySelector('input[type=search]'),status=gallery.querySelector('[data-material-count]'),scope=gallery.closest('.recipe-gallery')||gallery.parentElement;
 const cards=[...scope.querySelectorAll('.materialcard')];if(!input||!status||!cards.length)continue;
 const filter=()=>{const terms=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;for(const card of cards){card.hidden=!terms.every(t=>card.textContent.toLowerCase().includes(t));if(!card.hidden)count++}status.textContent=count+' of '+cards.length+' results'};
 input.addEventListener('input',filter);filter();
}
