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
 const sampleSize=512;
 function pick(key){if(!samples.has(key)){const base=material(key,sampleSize,sampleSize,42,0),m=maps(base,2*sampleSize/192);if(key==='metal')m.metallic=scalar(new Float32Array(sampleSize*sampleSize).fill(.9),sampleSize,sampleSize);samples.set(key,m)}sample=key;img=samples.get(key)}pick(sample);
 const context=hero.getContext('2d'),scratch=document.createElement('canvas');
 // The visible canvas stays 2D for screenshots, and an isolated GPU canvas
 // renders the diagnostic sphere at native display resolution without uploading files.
 function initHeroGPU(){
  try{
   const gl=scratch.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});if(!gl)return null;
   const vertex=`#version 300 es
in vec2 pos;out vec2 uv;void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}`;
   const fragment=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D baseTex,normalTex,roughTex,metalTex,aoTex;
uniform float rotation,offset,aspect,pixel,roughScale;
const float PI=3.14159265359;
vec3 linearize(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
void main(){
 vec2 p=uv*vec2(aspect,1.)/0.82;
 float r=length(p),aa=2.*pixel/0.82;
 float coverage=1.-smoothstep(1.-aa,1.+aa,r);
 vec3 bg=vec3(.079,.087,.106)+.035*max(0.,1.-r*.5);
 if(coverage<=0.){color=vec4(bg,1.);return;}
 vec2 q=p/max(1.,r);
 vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
 vec2 st=vec2(atan(n.x,n.z)/(2.*PI)+.5+offset,acos(clamp(n.y,-1.,1.))/PI);
 vec3 t=normalize(vec3(n.z,0.,-n.x)+vec3(.00001,0.,0.)),bt=normalize(cross(n,t));
 vec3 mapN=texture(normalTex,st).rgb*2.-1.;
 n=normalize(t*mapN.x+bt*mapN.y+n*mapN.z);
 vec3 albedo=linearize(texture(baseTex,st).rgb);
 float rough=clamp(texture(roughTex,st).r*roughScale/.6,.045,1.),metal=texture(metalTex,st).r,ao=texture(aoTex,st).r;
 vec3 v=vec3(0.,0.,1.),l=normalize(vec3(cos(rotation*2.*PI)*.7,.55,sin(rotation*2.*PI)*.65+.45)),h=normalize(v+l);
 float nv=max(dot(n,v),.001),nl=max(dot(n,l),0.),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
 vec3 f0=mix(vec3(.04),albedo,metal),f=f0+(1.-f0)*pow(1.-vh,5.);
 float a2=pow(rough,4.),den=nh*nh*(a2-1.)+1.,D=a2/(PI*den*den+.00001),k=pow(rough+1.,2.)/8.,G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
 vec3 result=((1.-f)*(1.-metal)*albedo/PI+D*G*f/max(4.*nv*nl,.001))*nl*3.2+ao*(albedo*(1.-metal)*.2+f0*.12);
 result=pow(max(result/(1.+result),vec3(0.)),vec3(1./2.2));
 color=vec4(mix(bg,result,coverage),1.);
}`;
   const compile=(type,code)=>{const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader};
   const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
   gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
   const keys=['base','normal','roughness','metallic','ao'],textures=keys.map((_,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.uniform1i(gl.getUniformLocation(program,['baseTex','normalTex','roughTex','metalTex','aoTex'][i]),i);return t});
   const uniforms=Object.fromEntries(['rotation','offset','aspect','pixel','roughScale'].map(k=>[k,gl.getUniformLocation(program,k)]));let last=null;
   return (materialMaps,w,h,rotation,offset,roughness)=>{
    if(gl.isContextLost())return false;
    if(scratch.width!==w||scratch.height!==h){scratch.width=w;scratch.height=h}
    gl.viewport(0,0,w,h);gl.useProgram(program);
    if(last!==materialMaps){for(const [i,key] of keys.entries()){const im=materialMaps[key];gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,im.width,im.height,0,gl.RGBA,gl.UNSIGNED_BYTE,im.data);gl.generateMipmap(gl.TEXTURE_2D)}last=materialMaps}
    for(const [key,value] of Object.entries({rotation,offset,aspect:w/h,pixel:1/h,roughScale:roughness}))gl.uniform1f(uniforms[key],value);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return gl.getError()===gl.NO_ERROR;
   };
  }catch{return null}
 }
 let gpu=initHeroGPU();
 let angle=.4,timer=null,previous=0,paused=false,interval=1000/24,drag=null;
 const inView=()=>{const r=hero.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 const eligible=()=>!!spin&&!paused&&!motion.matches&&!document.hidden&&!drag&&inView();
 function draw(){
  const roughness=sample==='metal'?.35:.68,rotation=(light+angle)%1;
  const dimensions=accelerated=>{const w=Math.round(Math.min(accelerated?1600:780,Math.max(accelerated?1040:520,hero.clientWidth*Math.min(2,window.devicePixelRatio||1))));return [w,Math.round(w*8/13)]};
  let [w,h]=dimensions(!!gpu),rendered=false;
  if(gpu){try{rendered=gpu(img,w,h,rotation,angle,roughness)}catch{}if(!rendered){gpu=null;[w,h]=dimensions(false)}}
  if(hero.width!==w||hero.height!==h){hero.width=w;hero.height=h}
  if(rendered)context.drawImage(scratch,0,0);
  else show(hero,shadePBRSphere(img,w,h,{rotation,repeat:1,roughness}));
  hero.dataset.renderer=rendered?'webgl2':'cpu';
  hero.dataset.renderWidth=String(w);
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
  const now=performance.now(),dt=previous?Math.min(750,now-previous):interval;
  previous=now;angle=(angle+dt/14000)%1;
  const begin=performance.now();draw();const cost=performance.now()-begin;
  // Bound CPU work; yield between draws. Do not rely on the browser's rAF
  // clock resuming after page focus or a static orientation change.
  interval=Math.min(750,Math.max(gpu?1000/24:1000/12,cost*(gpu?1.6:2.5)));
  schedule(Math.max(16,interval-cost));
 }
 function sync(){
  label();if(!eligible()){stop();return}
  if(timer===null){previous=0;schedule(0)}
 }
 draw(true);
 if(selector){selector.disabled=false;selector.onchange=()=>{pick(selector.value);hero.setAttribute('aria-label','Procedural '+sample+' PBR diagnostic sphere');draw(true)}}
 if(lighting){lighting.disabled=false;lighting.onchange=()=>{light=Number(lighting.value);draw(true)}}
 let dragFrame=null;
 function queueDragDraw(){
  if(dragFrame!==null)return;
  dragFrame=requestAnimationFrame(()=>{dragFrame=null;draw()});
 }
 hero.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;drag={id:e.pointerId,x:e.clientX,angle};stop();hero.setPointerCapture(e.pointerId)});
 hero.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const width=hero.clientWidth;if(!width)return;
  angle=((drag.angle+(e.clientX-drag.x)/width)%1+1)%1;
  queueDragDraw();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])hero.addEventListener(type,e=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;sync();
  // A visible final pointer position should reach the next paint before autoplay.
  if(dragFrame!==null&&eligible()){stop();schedule(Math.max(83,interval))}
 });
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
  window.addEventListener('resize',()=>{if(inView()&&!eligible())draw()});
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
   const exports=document.createElement('div');exports.className='recipe-exports';const label=document.createElement('span');label.textContent='PBR ZIP';exports.append(label);const customize=recipe.card.querySelector('a[href*="?recipe="]');for(const size of [1024,2048,4096]){const link=document.createElement('a'),target=new URL(customize.href,location.href);target.searchParams.set('resolution',String(size));target.searchParams.set('output','bundle');link.href=target.href;if(target.origin!==location.origin){link.target='_blank';link.rel='noopener noreferrer'}link.textContent=size/1024+'K';link.setAttribute('aria-label','Prepare '+size/1024+'K PBR ZIP for '+recipe.name);exports.append(link)}recipe.card.append(exports);
  }
  select.addEventListener('change',()=>{view=select.value;for(const recipe of recipes){recipe.card.dataset.previewView=view;recipe.images.forEach((img,i)=>{img.hidden=view==='flat'&&i===1||view==='sphere'&&i===0})}});
  updateNote();
 }
 input.addEventListener('input',filter);filter();
}
