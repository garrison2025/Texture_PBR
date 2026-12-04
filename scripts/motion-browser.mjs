import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const dir='test-results/motion';await fs.mkdir(dir,{recursive:true});
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const results=[];
 for(const reducedMotion of ['no-preference','reduce']){
  const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto('http://127.0.0.1:4173/');
  const spin=p.locator('#hero-spin'),canvas=p.locator('#hero-surface');
  await spin.waitFor();await p.waitForFunction(()=>!document.querySelector('#hero-spin').disabled);
  const img=()=>canvas.evaluate(c=>{
   const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let h=2166136261;for(let i=0;i<a.length;i+=17)h=Math.imul(h^a[i],16777619);return String(h>>>0);
  });
  const changes=async(old,stage)=>{
   for(let i=0;i<30;i++){await p.waitForTimeout(200);const value=await img();if(value!==old)return value}
   const info=await p.evaluate(()=>({hidden:document.hidden,scrollY,rect:document.querySelector('#hero-surface').getBoundingClientRect().toJSON(),button:document.querySelector('#hero-spin').textContent,pressed:document.querySelector('#hero-spin').getAttribute('aria-pressed')}));
   throw Error('No pixel change at '+stage+': '+JSON.stringify({info,errors}));
  };
  const quality=()=>canvas.evaluate(c=>({width:c.width,height:c.height,renderer:c.dataset.renderer}));
  const initialQuality=await quality();assert.ok(['webgl2','cpu'].includes(initialQuality.renderer));assert.ok(initialQuality.width>=(initialQuality.renderer==='webgl2'?1040:520));assert.ok(Math.abs(initialQuality.width/initialQuality.height-13/8)<.01);
  const original=await img();
  assert.ok(/^\d+$/.test(original));
  const initialAnimations=await p.locator('.hero-visual').evaluate(x=>getComputedStyle(x).animationName);
  assert.equal(initialAnimations,reducedMotion==='reduce'?'none':'studio-hero-arrive');
  await p.screenshot({path:dir+'/home-'+reducedMotion+'.png'});
  if(reducedMotion==='no-preference'){
   await changes(original,'autoplay');
   assert.equal(await spin.textContent(),'Pause rotation');
   await spin.click();assert.equal(await spin.textContent(),'Resume rotation');
   const stopped=await img();await p.waitForTimeout(350);assert.equal(await img(),stopped,'Pause stops animation');
   await spin.click();assert.equal(await spin.textContent(),'Pause rotation');const resumed=await changes(stopped,'resume');await changes(resumed,'continuing frames');const during=await quality();assert.equal(during.width,initialQuality.width,'Rotation must not shrink backing resolution');assert.equal(during.renderer,initialQuality.renderer);
   await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(350);
   const offscreen=await img();await p.waitForTimeout(350);assert.equal(await img(),offscreen,'Offscreen stops drawing');
   await p.evaluate(()=>window.scrollTo(0,0));await changes(offscreen,'reentry');
   await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(150);
   const reduced=await img();await p.waitForTimeout(350);assert.equal(await img(),reduced,'Motion preference stops drawing');
   await p.emulateMedia({reducedMotion:'no-preference'});
  }else{
   await p.waitForTimeout(350);assert.equal(await img(),original,'No autoplay in reduced-motion mode');
   await spin.click();assert.ok(await img()!==original,'Manual static step changes angle');
   const changed=await img();await p.waitForTimeout(350);assert.equal(await img(),changed);
  }
  await p.setViewportSize({width:390,height:844});await p.reload();await spin.waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:dir+'/home-mobile-'+reducedMotion+'.png',fullPage:true});
  await p.goto('http://127.0.0.1:4173/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
  const result=p.locator('#canvasarea canvas').first();
  const data=await result.evaluate(c=>c.toDataURL());
  // Simulate only the visual busy selector; do not misrepresent this as a real processing test.
  const cancel=p.locator('#cancel');
  await cancel.evaluate(x=>x.disabled=false);
  const busy=await p.locator('.statusbar:has(#status)').evaluate(x=>({animation:getComputedStyle(x,'::before').animationName,content:getComputedStyle(x,'::before').content}));
  assert.equal(busy.animation,reducedMotion==='reduce'?'none':'studio-busy-track');
  assert.notEqual(busy.content,'none');
  await cancel.evaluate(x=>x.disabled=true);
  assert.equal(await p.locator('.statusbar:has(#status)').evaluate(x=>getComputedStyle(x,'::before').content),'none');
  assert.equal(await result.evaluate(c=>c.toDataURL()),data,'Motion never alters preview pixels');
  assert.deepEqual(errors,[]);
  results.push({reducedMotion,heroQuality:initialQuality,heroChanged:true,stops:true,mobileNoOverflow:true,busySelector:busy.animation,pixelsUnchanged:true,pageErrors:errors});
  await p.close();
 }
 const fallback=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});await fallback.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:native.call(this,type,...args)}});await fallback.goto('http://127.0.0.1:4173/');await fallback.waitForFunction(()=>!document.querySelector('#hero-spin').disabled);const cpu=await fallback.locator('#hero-surface').evaluate(c=>({renderer:c.dataset.renderer,width:c.width,height:c.height}));assert.equal(cpu.renderer,'cpu');assert.ok(cpu.width>=520);await fallback.screenshot({path:dir+'/home-cpu-fallback.png'});await fallback.close();
 const slow=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await slow.addInitScript(()=>{
  const context=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:context.call(this,type,...args)};
  const put=CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData=function(...args){
   if(this.canvas.id==='hero-surface')window.heroCpuDraws=(window.heroCpuDraws||0)+1;
   return put.apply(this,args);
  };
 });
 const cdp=await slow.context().newCDPSession(slow);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await slow.goto('http://127.0.0.1:4173/');await slow.waitForFunction(()=>!document.querySelector('#hero-spin').disabled);
 const burst=await slow.evaluate(()=>{
  const hero=document.querySelector('#hero-surface'),before=window.heroCpuDraws;
  const pixel0=hero.toDataURL();
  // Isolate drawing work from native input scheduling: enqueue events in one turn.
  hero.setPointerCapture=()=>{};
  const event=(type,x,id=9)=>hero.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,button:0,bubbles:true}));
  event('pointerdown',10);
  for(let i=1;i<=24;i++)event('pointermove',10+i*3);
  event('pointerup',82,7); // A different pointer must not end the active drag.
  event('pointermove',91);event('pointerup',91);
  return {before,synchronousDraws:window.heroCpuDraws-before,pixel0};
 });
 assert.equal(burst.synchronousDraws,0,'Pointer bursts must not trigger full synchronous CPU renders');
 await slow.waitForFunction(base=>window.heroCpuDraws>base,burst.before);
 const drag=await slow.locator('#hero-surface').evaluate((hero,before)=>({renderer:hero.dataset.renderer,draws:window.heroCpuDraws-before}),burst.before);
 const after=await slow.locator('#hero-surface').evaluate(hero=>hero.toDataURL());
 assert.equal(drag.renderer,'cpu');assert.equal(drag.draws,1);assert.notEqual(after,burst.pixel0,'Final pointer offset paints after release');
 await slow.close();
 await fs.writeFile(dir+'/report.json',JSON.stringify({state:'PASS_MOTION_CONTRACT_HOSTED',browser:browser.version(),results,cpuFallback:cpu,slowCpuDrag:{viewport:390,cpuThrottle:4,pointerMoves:25,synchronousDraws:burst.synchronousDraws,renderedFrames:drag.draws,outputChanged:true},scope:'Native-resolution hero and CPU fallback, actual autoplay, pause/resume, offscreen suspension and reduced-motion cancellation, 390px layout, CSS state probe and unchanged result pixels. Not physical GPU or user timing evidence.'},null,2));
 console.log('Motion contract passed: visible-only automatic sample rotation, reduced motion, mobile layout, busy-state feedback and unchanged preview pixels.');
}finally{await browser?.close();server.kill()}
