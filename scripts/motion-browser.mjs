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
  const spin=p.getByRole('button',{name:'Rotate sample'}),canvas=p.locator('#hero-surface');
  await spin.waitFor();await p.waitForFunction(()=>!document.querySelector('#hero-spin').disabled);
  const img=()=>canvas.evaluate(c=>c.toDataURL());
  const original=await img();
  assert.ok(original.length>1000);
  const initialAnimations=await p.locator('.hero-visual').evaluate(x=>getComputedStyle(x).animationName);
  assert.equal(initialAnimations,reducedMotion==='reduce'?'none':'studio-hero-arrive');
  await p.screenshot({path:dir+'/home-'+reducedMotion+'.png'});
  await spin.click();if(reducedMotion==='no-preference')await p.waitForFunction(()=>document.querySelector('#hero-spin').getAttribute('aria-pressed')==='false',null,{timeout:4000});
  const changed=await img();assert.ok(changed!==original,'Sample orientation changes');
  await p.waitForTimeout(350);assert.equal(await img(),changed,'No background drawing after finite motion');
  assert.equal(await spin.getAttribute('aria-pressed'),'false');
  if(reducedMotion==='no-preference'){
   await spin.click(); // May already have stopped on a slow renderer; still verify no subsequent frames.
   await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.querySelector('#hero-spin').getAttribute('aria-pressed')==='false');
   const stopped=await img();await p.waitForTimeout(300);assert.equal(await img(),stopped,'Reduced motion change cancels current sample rotation');
   await p.emulateMedia({reducedMotion:'no-preference'});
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
 await fs.writeFile(dir+'/report.json',JSON.stringify({state:'PASS_MOTION_CONTRACT_HOSTED',browser:browser.version(),results,scope:'Actual home rotation and reduced-motion cancellation, 390px layout, CSS state probe and unchanged result pixels. Not physical GPU or user timing evidence.'},null,2));
 console.log('Motion contract passed: bounded real sample rotation, reduced motion, mobile layout, busy-state feedback and unchanged preview pixels.');
}finally{await browser?.close();server.kill()}
