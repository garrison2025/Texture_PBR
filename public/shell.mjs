import {material} from './engine.mjs';
import {renderMaterial,activeSurface} from './preview.mjs';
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
 const spin=document.querySelector('#hero-spin'),motion=matchMedia('(prefers-reduced-motion: reduce)'),selector=document.querySelector('#hero-material'),lighting=document.querySelector('#hero-light'),quality=document.querySelector('#hero-quality'),status=document.querySelector('#hero-render-status');
 let sample='brick',img=null,sampleKey='',angle=.12,timer=null,previous=0,paused=false,drag=null,lastCost=0,renderer='webgl2',pending=null,request=0,slowFrames=0,fastFrames=0,adaptive=1;
 const inView=()=>{const r=activeSurface(hero).getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 const eligible=()=>!!spin&&!paused&&!motion.matches&&!document.hidden&&!drag&&!pending&&!!img&&inView();
 function pick(key){
  const rect=activeSurface(hero).getBoundingClientRect(),mode=quality?.value||'auto',limit=mode==='ultra'?1024:mode==='standard'||innerWidth<=800&&mode==='auto'?512:768;
  if(sampleKey===key+':'+limit&&img){draw();sync();return}
  pending?.terminate();const own=++request;stop();sample=key;
  for(const control of [selector,quality,spin])if(control)control.disabled=true;
  if(status)status.textContent='Preparing original material locally…';
  const finish=()=>{pending?.terminate();pending=null;for(const control of [selector,quality,spin])if(control)control.disabled=false};
  try{pending=new Worker('/sample-worker.mjs',{type:'module'});pending.onmessage=({data})=>{if(data.job!==own||own!==request)return;if(data.error){finish();if(status)status.textContent=data.error;return}img=data.maps;sampleKey=key+':'+limit;hero.dataset.sampleResolution=String(limit);hero.dataset.sampleCategory=key;hero.dataset.sampleWorker='ready';finish();draw();sync()};pending.onerror=()=>{if(own!==request)return;finish();if(status)status.textContent='Local sample worker unavailable; choose a material to retry'};pending.postMessage({job:own,category:key,size:limit})}catch(e){finish();if(status)status.textContent='Local sample worker unavailable'}
 }
 function report(message){renderer=message.startsWith('WebGL2')?'webgl2':'cpu';if(status&&status.textContent!==message.replace(' · GGX diagnostic preview',''))status.textContent=message.replace(' · GGX diagnostic preview','');}
 function draw(moving=false){
  if(!img)return;
  const t=performance.now();
  report(renderMaterial(hero,img,{quality:quality?.value||'auto',moving,adaptiveScale:moving?adaptive:1,rotation:.4,uvOffset:angle,repeat:1,shape:0,roughness:.6,lightPreset:lighting?.value||'studio',onStatus:report}));
  lastCost=performance.now()-t;
 }
 function label(){if(!spin)return;spin.textContent=motion.matches?'Rotate sample':paused?'Resume rotation':'Pause rotation';spin.setAttribute('aria-pressed',String(!motion.matches&&!paused))}
 function stop(){if(timer!==null)cancelAnimationFrame(timer);timer=null;previous=0}
 function schedule(){if(timer===null)timer=requestAnimationFrame(tick)}
 function tick(now){
  timer=null;if(!eligible()){stop();return}
  const interval=renderer==='cpu'?Math.max(100,Math.min(300,lastCost*2)):1000/30;
  if(!previous||now-previous>=interval){
   const dt=previous?Math.min(250,now-previous):interval;previous=now;angle=(angle+dt/14000)%1;if(quality?.value==='auto'&&renderer==='webgl2'){slowFrames=dt>55?slowFrames+1:Math.max(0,slowFrames-1);fastFrames=dt<42?fastFrames+1:0;if(slowFrames>=5){adaptive=Math.max(.65,adaptive-.15);slowFrames=0;fastFrames=0}else if(fastFrames>=60){adaptive=Math.min(1,adaptive+.1);fastFrames=0}}draw(true);
  }
  schedule();
 }
 function sync(){label();if(!eligible()){stop();return}schedule()}
 pick(sample);
 if(selector){selector.onchange=()=>{pick(selector.value);const text='Procedural '+sample+' PBR diagnostic sphere';hero.setAttribute('aria-label',text);activeSurface(hero).setAttribute('aria-label',text)}}
 if(lighting){lighting.disabled=false;lighting.onchange=()=>draw(!paused&&!motion.matches)}
 if(quality){quality.onchange=()=>{adaptive=1;pick(sample)}}
 const surface=hero.parentElement;
 surface.addEventListener('pointerdown',e=>{if(e.button!==0||e.target!==activeSurface(hero))return;drag={id:e.pointerId,x:e.clientX,angle};stop();e.target.setPointerCapture(e.pointerId)});
 surface.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;angle=((drag.angle+(e.clientX-drag.x)/Math.max(1,activeSurface(hero).clientWidth))%1+1)%1;draw(true)});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,()=>{if(drag){drag=null;draw();sync()}});
 if(spin){
  spin.addEventListener('click',()=>{if(motion.matches){angle=(angle+.125)%1;draw();return}paused=!paused;stop();label();if(paused)draw();else if(eligible()){angle=(angle+.0125)%1;draw(true);schedule()}});
  const observer=new IntersectionObserver(sync,{threshold:0});observer.observe(surface);
  motion.addEventListener('change',()=>{sync();if(motion.matches)draw()});document.addEventListener('visibilitychange',sync);
  let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!pending)pick(sample)},200)});window.addEventListener('pagehide',stop);window.addEventListener('pageshow',sync);
  sync();
 }
}

for(const gallery of document.querySelectorAll('[data-material-search]')){
 const input=gallery.querySelector('input[type=search]'),status=gallery.querySelector('[data-material-count]'),scope=gallery.closest('.recipe-gallery')||gallery.parentElement;
 const cards=[...scope.querySelectorAll('.materialcard')];if(!input||!status||!cards.length)continue;
 const filter=()=>{const terms=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;for(const card of cards){card.hidden=!terms.every(t=>card.textContent.toLowerCase().includes(t));if(!card.hidden)count++}status.textContent=count+' of '+cards.length+' results'};
 input.addEventListener('input',filter);filter();
}
