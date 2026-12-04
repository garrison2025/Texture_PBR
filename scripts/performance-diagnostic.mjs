import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {rgb} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
import {decodeRGBA8} from '../public/codecs.mjs';
const dir='performance-results',origin='http://127.0.0.1:4173';
const report={schema:1,commit:process.env.GITHUB_SHA||null,environment:{platform:process.platform,cpu:os.cpus()[0]?.model,logicalCores:os.cpus().length,runnerRAMBytes:os.totalmem(),physicalDevice:false},scope:'Local CI browser diagnostics, desktop viewport and mobile viewport/touch emulation; no real-device performance, measured device memory or field Core Web Vitals certification.',profiles:[],state:'NOT_RUN'};
const sha=b=>createHash('sha256').update(b).digest('hex');
const stats=a=>{const x=[...a].sort((a,b)=>a-b);return {n:x.length,min:x[0],median:x[Math.ceil(x.length/2)-1],p95:x[Math.ceil(x.length*.95)-1],max:x.at(-1)}};
function fixture(size){const im=rgb(size,size);const row=new Uint8Array(size*4);for(let x=0;x<size;x++){const g=Math.round(128+67*Math.sin(2*Math.PI*x/size*5)+32*Math.cos(2*Math.PI*x/size*13));row.set([g,g,g,255],x*4)}for(let y=0;y<size;y++)im.data.set(row,y*row.length);const png=encodePNG(im);return {png,sha256:sha(png),size};}
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{
 let ready=false;for(let n=0;n<100;n++){try{if((await fetch(origin+'/')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}
 assert.ok(ready,'Local server unavailable');
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.environment.browser=browser.version();
 for(const profile of [{name:'desktop-ci',viewport:{width:1440,height:960},isMobile:false,hasTouch:false,previewTargetMs:200,twoKTargetMs:2000},{name:'mobile-emulated-ci',viewport:{width:390,height:844},isMobile:true,hasTouch:true,previewTargetMs:400,twoKTargetMs:5000}]){
  const row={...profile,measurements:[],physicalDevice:false};
  report.profiles.push(row);
  const context=await browser.newContext({viewport:profile.viewport,isMobile:profile.isMobile,hasTouch:profile.hasTouch,acceptDownloads:true});
  try{
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);
   await p.goto(origin+'/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#inputMode').selectOption('height');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
   row.browserCapabilities=await p.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2'),ext=g?.getExtension('WEBGL_debug_renderer_info');return {userAgent:navigator.userAgent,devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemoryHint:navigator.deviceMemory??null,webgl2:!!g,maxTextureSize:g?.getParameter(g.MAX_TEXTURE_SIZE)??null,renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):null}});
   const input=async f=>{const start=performance.now();await p.locator('#file').setInputFiles({name:'performance-'+f.size+'.png',mimeType:'image/png',buffer:f.png});await p.locator('#dimensions').filter({hasText:f.size+' × '+f.size}).waitFor();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.ok(await p.locator('#download').isEnabled());return performance.now()-start;};
   const preview=()=>p.evaluate(()=>new Promise((resolve,reject)=>{
    const status=document.querySelector('#status'),start=performance.now(),button=document.querySelector('#generate');let computing=false,done=false;
    const timer=setTimeout(()=>finish(new Error('Preview timeout')),60000);
    const observer=new MutationObserver(check);function finish(error){if(done)return;done=true;clearTimeout(timer);observer.disconnect();if(error)reject(error);else requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()-start)))}
    function check(){if(status.classList.contains('error'))return finish(new Error(status.textContent));if(status.textContent.includes('Computing locally'))computing=true;if(computing&&status.textContent.includes('Preview ready'))finish()}
    observer.observe(status,{childList:true,subtree:true,characterData:true,attributes:true});button.click();check();
   }));
   const f512=fixture(512);await input(f512);await preview();const times=[];
   for(let i=0;i<20;i++)times.push(await preview());
   const t=stats(times);row.measurements.push({case:'512-preview',inputSHA256:f512.sha256,definition:'Generate click through worker completion, rendering status and two animation frames; one warmup excluded',samplesMs:times,statistics:t,targetMs:profile.previewTargetMs,withinDiagnosticTarget:t.p95<=profile.previewTargetMs});
   const f2=fixture(2048),t2=[];for(let i=0;i<3;i++)t2.push(await input(f2));const q=stats(t2);row.measurements.push({case:'2K-input-to-preview',inputSHA256:f2.sha256,definition:'Playwright file set through full output dimensions and Preview ready; includes automation/import overhead',samplesMs:t2,statistics:q,targetMs:profile.twoKTargetMs,withinDiagnosticTarget:q.p95<=profile.twoKTargetMs});
   if(!profile.isMobile){
    const f4=fixture(4096),t4=[],exports=[];
    for(let i=0;i<3;i++){
     const started=performance.now(),importMs=await input(f4),exportStart=performance.now();
     const [dl]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.locator('#download').click()]);const path=await dl.path(),bytes=await fs.readFile(path);const exportMs=performance.now()-exportStart,totalMs=performance.now()-started;
     const result=await decodeRGBA8(bytes);assert.ok(result,'Expected exact RGBA8 normal PNG');assert.deepEqual([result.width,result.height],[4096,4096]);
     let maxNormalError=0;for(let k=0;k<result.data.length;k+=4*67){const d=result.data;maxNormalError=Math.max(maxNormalError,Math.abs(Math.hypot(d[k]/127.5-1,d[k+1]/127.5-1,d[k+2]/127.5-1)-1))}assert.ok(maxNormalError<=.008);
     exports.push({importMs,exportMs,totalMs,bytes:bytes.length,outputSHA256:sha(bytes),maxNormalError});t4.push(totalMs);await dl.delete();
    }
    assert.equal(new Set(exports.map(x=>x.outputSHA256)).size,1);const a=stats(t4);
    row.measurements.push({case:'4K-single-normal-export',inputSHA256:f4.sha256,definition:'File set to completed PNG download; decode/hash verification excluded from timing',samplesMs:t4,statistics:a,targetMs:10000,withinDiagnosticTarget:a.p95<=10000,exports});
   }else row.measurements.push({case:'4K-mobile',state:'NOT_RUN_PHYSICAL_CAPABILITY_REQUIRED'});
   assert.deepEqual(errors,[]);row.state='OBSERVED';
  }finally{await context.close()}
 }
 report.state='OBSERVED_CI_NOT_PHYSICAL_CERTIFICATION';console.log(JSON.stringify(report));
}catch(e){report.state='FAIL';report.error=String(e.message||e);throw e}
finally{await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2))}
