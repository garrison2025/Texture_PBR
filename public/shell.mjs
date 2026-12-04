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

// Local-only gallery preferences: recipe identifiers, never imported images or project data.
const savedRecipeKey='texturemaptools.saved-recipes.v1';
let savedRecipes=new Set(),storageAvailable=true;
try{const value=JSON.parse(localStorage.getItem(savedRecipeKey)||'[]');if(Array.isArray(value))savedRecipes=new Set(value.filter(x=>typeof x==='string'&&/^[a-z]+-\d{2}$/.test(x)).slice(0,84))}catch{storageAvailable=false}
for(const gallery of document.querySelectorAll('[data-material-search]')){
 const input=gallery.querySelector('input[type=search]'),status=gallery.querySelector('[data-material-count]'),scope=gallery.closest('.recipe-gallery')||gallery.parentElement;
 const cards=[...scope.querySelectorAll('.materialcard')];if(!input||!status||!cards.length)continue;
 const recipes=cards.filter(card=>card.classList.contains('recipe-card')).map(card=>{
  const link=card.querySelector('a[href*="?recipe="]'),key=link&&new URL(link.href,location.href).searchParams.get('recipe');
  return {card,key,images:[...card.querySelectorAll('.recipe-pair img')],name:card.querySelector('strong')?.textContent||'recipe'}
 }).filter(x=>x.key&&/^[a-z]+-\d{2}$/.test(x.key));
 let savedOnly=false,view='both',savedButton,storageNote;
 const filter=()=>{const terms=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;for(const card of cards){const recipe=recipes.find(r=>r.card===card);card.hidden=!terms.every(t=>card.textContent.toLowerCase().includes(t))||savedOnly&&(!recipe||!savedRecipes.has(recipe.key));if(!card.hidden)count++}status.textContent=count+' of '+cards.length+' results'};
 if(recipes.length){
  const controls=document.createElement('div');controls.className='gallery-controls';
  const viewLabel=document.createElement('label');viewLabel.textContent='Preview ';
  const select=document.createElement('select');select.setAttribute('aria-label','Material preview view');
  for(const [value,label] of [['both','Flat + 3D'],['flat','Flat texture'],['sphere','3D sphere']]){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option)}
  viewLabel.append(select);controls.append(viewLabel);
  savedButton=document.createElement('button');savedButton.type='button';savedButton.setAttribute('aria-pressed','false');savedButton.textContent='Saved only';savedButton.addEventListener('click',()=>{savedOnly=!savedOnly;savedButton.setAttribute('aria-pressed',String(savedOnly));filter()});controls.append(savedButton);
  storageNote=document.createElement('span');storageNote.className='muted';storageNote.setAttribute('role','status');controls.append(storageNote);gallery.append(controls);
  const updateNote=()=>{storageNote.textContent=storageAvailable?'Saved on this browser':'Saved for this session only (local storage unavailable)'};
  for(const recipe of recipes){
   const button=document.createElement('button');button.type='button';button.className='recipe-save';
   const sync=()=>{const saved=savedRecipes.has(recipe.key);button.textContent=saved?'★ Saved':'☆ Save';button.setAttribute('aria-pressed',String(saved));button.setAttribute('aria-label',(saved?'Unsave ':'Save ')+recipe.name)};
   button.addEventListener('click',()=>{if(savedRecipes.has(recipe.key))savedRecipes.delete(recipe.key);else savedRecipes.add(recipe.key);try{localStorage.setItem(savedRecipeKey,JSON.stringify([...savedRecipes]))}catch{storageAvailable=false}sync();updateNote();filter()});recipe.card.append(button);sync();
   const exports=document.createElement('div');exports.className='recipe-exports';const label=document.createElement('span');label.textContent='PBR ZIP';exports.append(label);const customize=recipe.card.querySelector('a[href*="?recipe="]');for(const size of [1024,2048,4096]){const link=document.createElement('a'),target=new URL(customize.href,location.href);target.searchParams.set('resolution',String(size));target.searchParams.set('output','bundle');link.href=target.pathname+target.search+target.hash;link.textContent=size/1024+'K';link.setAttribute('aria-label','Prepare '+size/1024+'K PBR ZIP for '+recipe.name);exports.append(link)}recipe.card.append(exports);
  }
  select.addEventListener('change',()=>{view=select.value;for(const recipe of recipes){recipe.card.dataset.previewView=view;recipe.images.forEach((img,i)=>{img.hidden=view==='flat'&&i===1||view==='sphere'&&i===0})}});
  updateNote();
 }
 input.addEventListener('input',filter);filter();
}
