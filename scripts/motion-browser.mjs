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
  const spin=p.locator('#hero-spin'),canvas=p.locator('#hero-surface:visible, #hero-surface-fallback:visible');
  await spin.waitFor();await p.waitForFunction(()=>!document.querySelector('#hero-spin').disabled);
  const img=()=>canvas.evaluate(c=>{
   const a=c.toDataURL();let h=2166136261;for(let i=0;i<a.length;i+=17)h=Math.imul(h^a.charCodeAt(i),16777619);return String(h>>>0);
  });
  const changes=async(old,stage)=>{
   for(let i=0;i<30;i++){await p.waitForTimeout(200);const value=await img();if(value!==old)return value}
   const info=await p.evaluate(()=>({hidden:document.hidden,scrollY,rect:document.querySelector('#hero-surface').getBoundingClientRect().toJSON(),button:document.querySelector('#hero-spin').textContent,pressed:document.querySelector('#hero-spin').getAttribute('aria-pressed')}));
   throw Error('No pixel change at '+stage+': '+JSON.stringify({info,errors}));
  };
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
   await spin.click();assert.equal(await spin.textContent(),'Pause rotation');const resumed=await changes(stopped,'resume');await changes(resumed,'continuing frames');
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
  results.push({reducedMotion,heroChanged:true,stops:true,mobileNoOverflow:true,busySelector:busy.animation,pixelsUnchanged:true,pageErrors:errors});
  await p.close();
 }
 await fs.writeFile(dir+'/report.json',JSON.stringify({state:'PASS_MOTION_CONTRACT_HOSTED',browser:browser.version(),results,scope:'Actual autoplay, pause/resume, offscreen suspension and reduced-motion cancellation, 390px layout, CSS state probe and unchanged result pixels. Not physical GPU or user timing evidence.'},null,2));
 console.log('Motion contract passed: visible-only automatic sample rotation, reduced motion, mobile layout, busy-state feedback and unchanged preview pixels.');
}finally{await browser?.close();server.kill()}
