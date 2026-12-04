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
 let angle=.4,frame=0,running=false,start=0,last=0,base=angle,draws=0;
 const draw=()=>show(hero,shadeSphere(img,hero.width,hero.height,angle,.6));
 draw();
 const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;running=false;spin?.setAttribute('aria-pressed','false')};
 const visible=()=>{const r=hero.getBoundingClientRect();return !document.hidden&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 function tick(t){
  frame=0;if(!running||motion.matches||!visible()){stop();return}
  if(!start)start=t-100;
  // At most 12 draws per activation; skip intermediate frames on a slow CPU.
  const elapsed=t-start,finished=elapsed>=1100||draws>=11;
  if(finished||t-last>=100){
   const p=finished?1:Math.min(1,elapsed/1100);
   angle=base+.17*(1-Math.pow(1-p,2));
   const begin=performance.now();draw();draws++;last=t;
   if(finished||performance.now()-begin>48){stop();return}
  }
  frame=requestAnimationFrame(tick);
 }
 if(spin){
  spin.disabled=false;
  spin.addEventListener('click',()=>{
   if(running){stop();return}
   // Reduced-motion users can explicitly advance a single static orientation.
   if(motion.matches){angle+=.125;draw();return}
   const begin=performance.now();angle+=.06;draw();
   if(!visible()||performance.now()-begin>48)return;
   base=angle;start=0;last=0;draws=1;running=true;
   spin.setAttribute('aria-pressed','true');frame=requestAnimationFrame(tick);
  });
  motion.addEventListener('change',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
 }
}
