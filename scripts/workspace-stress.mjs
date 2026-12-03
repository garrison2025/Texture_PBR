import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {rgb} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
import {decodeRGBA8} from '../public/codecs.mjs';
const proc=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'}),root='stress-results';
const report={schema:1,commit:process.env.GITHUB_SHA||null,scope:'20 full imports/downloads and 5 cancelled local worker jobs, Chromium 390x844 emulation; no physical device or native memory certification',records:[],cancellations:[],state:'NOT_RUN'};
const hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(root,{recursive:true});let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--js-flags=--expose-gc']});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const active=new Set(),urls=new Set(),W=window.Worker,create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
  window.Worker=class extends W{constructor(...args){super(...args);active.add(this)}terminate(){active.delete(this);return super.terminate()}};
  URL.createObjectURL=(...args)=>{const u=create(...args);urls.add(u);return u};URL.revokeObjectURL=u=>{urls.delete(u);return revoke(u)};
  window.__stressResources=()=>({workers:active.size,objectURLs:urls.size,usedJSHeapSize:performance.memory?.usedJSHeapSize??null});
 });
 await page.goto('http://127.0.0.1:4173/normal-map-generator/');await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.locator('#inputMode').selectOption('height');await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const snapshot=()=>page.evaluate(()=>{if(typeof gc==='function')gc();return window.__stressResources()});
 report.before=await snapshot();const fixtures=[];
 for(const [n,w,h] of [[0,257,263],[1,512,384],[2,1024,512],[3,768,513]]){
  const im=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.round(127+48*Math.sin(2*Math.PI*x/w*(n+1))+36*Math.cos(2*Math.PI*y/h*3));im.data.set([v,v,v,255],(y*w+x)*4)}
  const png=encodePNG(im);fixtures.push({w,h,png,sha256:hash(png)});
 }
 const first=new Map();
 for(let i=0;i<20;i++){
  const fixture=fixtures[i%4],start=performance.now();
  await page.locator('#file').setInputFiles({name:'stress-'+i+'.png',mimeType:'image/png',buffer:fixture.png});
  await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();
  await page.locator('#dimensions').filter({hasText:fixture.w+' × '+fixture.h}).waitFor();
  const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);const bytes=await fs.readFile(await dl.path());
  const decoded=await decodeRGBA8(bytes);assert.ok(decoded,'Expected valid RGBA8 normal output');assert.deepEqual([decoded.width,decoded.height],[fixture.w,fixture.h]);let maxUnitError=0;for(let j=0;j<decoded.data.length;j+=4)maxUnitError=Math.max(maxUnitError,Math.abs(Math.hypot(decoded.data[j]/127.5-1,decoded.data[j+1]/127.5-1,decoded.data[j+2]/127.5-1)-1));
  assert.ok(maxUnitError<.008);const digest=hash(bytes);if(first.has(fixture.sha256))assert.equal(digest,first.get(fixture.sha256),'Identical input should produce identical exported bytes');else first.set(fixture.sha256,digest);
  assert.equal((await snapshot()).workers,0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  report.records.push({index:i+1,inputSHA256:fixture.sha256,outputSHA256:digest,width:fixture.w,height:fixture.h,bytes:bytes.length,elapsedMs:Math.round(performance.now()-start),maxUnitError,resources:await snapshot()});
  if(i%4===3){
   await page.evaluate(()=>{document.querySelector('#generate').click();document.querySelector('#cancel').click()});
   await page.locator('#status').filter({hasText:'Cancelled'}).waitFor();assert.ok(await page.locator('#download').isDisabled());assert.ok(await page.locator('#snapshot').isDisabled());assert.equal(await page.locator('#canvasarea canvas').count(),0);assert.equal((await snapshot()).workers,0);
   await page.locator('#generate').click();await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.ok(await page.locator('#download').isEnabled());
   report.cancellations.push({afterInput:i+1,staleDownloadBlocked:true,workerReleased:true,recovery:true});
  }
 }
 await page.waitForFunction(()=>window.__stressResources().objectURLs===0,{},{timeout:10000});report.after=await snapshot();assert.equal(report.after.workers,0);assert.equal(report.after.objectURLs,0);assert.deepEqual(errors,[]);assert.equal(report.records.length,20);assert.equal(report.cancellations.length,5);report.state='PASS_EMULATED_STRESS';report.browser=browser.version();await page.screenshot({path:root+'/stress-final.png',fullPage:true});console.log(JSON.stringify(report));
}catch(e){report.state='FAIL';report.error=String(e.message||e);throw e}
finally{await browser?.close();proc.kill();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2))}
