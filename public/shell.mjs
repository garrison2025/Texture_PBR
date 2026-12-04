import {material,shadeSphere} from './engine.mjs';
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
 const img=material('brick',256,256,42,0),spin=document.querySelector('#hero-spin'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const context=hero.getContext('2d'),scratch=document.createElement('canvas');
 let angle=.4,frame=0,last=0,previous=0,paused=false,active=false,interval=1000/24,scale=.75;
 const inView=()=>{const r=hero.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 function draw(full=false){
  if(full){show(hero,shadeSphere(img,hero.width,hero.height,angle,.6));return}
  const w=Math.round(hero.width*scale),h=Math.round(hero.height*scale);
  if(scratch.width!==w||scratch.height!==h){scratch.width=w;scratch.height=h}
  show(scratch,shadeSphere(img,w,h,angle,.6));
  context.imageSmoothingEnabled=true;context.drawImage(scratch,0,0,hero.width,hero.height);
 }
 function label(){
  if(!spin)return;
  spin.textContent=motion.matches?'Rotate sample':paused?'Resume rotation':'Pause rotation';
  spin.setAttribute('aria-pressed',String(!motion.matches&&!paused));
 }
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;active=false;last=0;previous=0}
 function sync(){
  label();const shouldRun=!!spin&&!paused&&!motion.matches&&!document.hidden&&inView();
  if(!shouldRun){stop();return}
  if(!active){active=true;last=0;previous=0;angle=(angle+.0125)%1;draw();frame=requestAnimationFrame(tick)}
 }
 function tick(t){
  frame=0;if(!active||paused||motion.matches||document.hidden||!inView()){stop();return}
  if(!last||t-last>=interval-2){
   const dt=previous?Math.min(120,t-previous):interval;
   angle=(angle+dt/14000)%1;
   const begin=performance.now();draw();const cost=performance.now()-begin;
   // Lower resolution and cadence instead of competing with user interaction.
   if(cost>22){scale=Math.max(.5,scale-.125);interval=Math.min(125,Math.max(interval,cost*3))}
   previous=t;last=t;
  }
  frame=requestAnimationFrame(tick);
 }
 draw(true);
 if(spin){
  spin.disabled=false;
  spin.addEventListener('click',()=>{
   if(motion.matches){angle=(angle+.125)%1;draw(true);return}
   paused=!paused;sync();if(paused)draw(true);
  });
  const observer=new IntersectionObserver(()=>sync(),{threshold:0});
  observer.observe(hero);
  motion.addEventListener('change',()=>{sync();if(motion.matches)draw(true)});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',sync);
  label();
 }
}
