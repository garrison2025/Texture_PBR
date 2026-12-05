import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const origin='http://127.0.0.1:4173',server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const results=[];
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 for(const profile of [{name:'desktop',viewport:{width:1440,height:960},deviceScaleFactor:2},{name:'mobile-emulation',viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true}]){
  const p=await browser.newPage({...profile,reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.__lab={lcp:null,shift:[],events:[],longTasks:[]};for(const [type,fn] of [['largest-contentful-paint',e=>window.__lab.lcp=e.startTime],['layout-shift',e=>{if(!e.hadRecentInput)window.__lab.shift.push({t:e.startTime,value:e.value,sources:e.sources?.map(s=>({node:s.node?.id||s.node?.className||s.node?.nodeName,previous:s.previousRect?.toJSON(),current:s.currentRect?.toJSON()}))})}],['event',e=>{if(e.interactionId)window.__lab.events.push({id:e.interactionId,duration:e.duration})}],['longtask',e=>window.__lab.longTasks.push(e.duration)]]){try{new PerformanceObserver(list=>list.getEntries().forEach(fn)).observe({type,buffered:true,...(type==='event'?{durationThreshold:16}:{})})}catch{}}});
  for(const route of ['/','/normal-map-generator/','/pbr-texture-generator/']){
   await p.goto(origin+route);const t=Date.now();if(route==='/')await p.waitForFunction(()=>document.querySelector('#hero-surface')?.dataset.sampleWorker==='ready');else await p.locator('#status').filter({hasText:'Preview ready'}).waitFor({timeout:60000});const readyWaitMs=Date.now()-t;
   await p.waitForTimeout(500);
   const interaction=Date.now();if(route==='/'){await p.locator('#hero-material').selectOption('metal');await p.waitForFunction(()=>document.querySelector('#hero-surface')?.dataset.sampleCategory==='metal')}else{await p.locator('#previewQuality').selectOption('high');await p.locator('#previewQuality').selectOption('standard')}
   const interactionToReadyMs=Date.now()-interaction;if(route==='/')await p.locator('#hero-spin').click();else{await p.locator('#sample').click();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor({timeout:60000})}await p.waitForTimeout(250);
   const metrics=await p.evaluate(()=>{const m=window.__lab,groups=[];let group=null;for(const s of m.shift){if(!group||s.t-group.last>=1000||s.t-group.start>=5000){group={start:s.t,last:s.t,total:0};groups.push(group)}group.last=s.t;group.total+=s.value}return {lcpMs:m.lcp,cls:Math.max(0,...groups.map(x=>x.total)),maxObservedInteractionDurationMs:m.events.length?Math.max(...m.events.map(x=>x.duration)):null,eventCount:m.events.length,layoutShifts:m.shift,longTasks:m.longTasks,ttfbMs:performance.getEntriesByType('navigation')[0]?.responseStart||null}});
   results.push({profile:profile.name,route,readyWaitMs,interactionToReadyMs,...metrics});
  }assert.deepEqual(errors,[]);await p.close();
 }
 await fs.mkdir('test-results/web-vitals-lab',{recursive:true});await fs.writeFile('test-results/web-vitals-lab/report.json',JSON.stringify({scope:'Hosted local Chromium lab. LCP and CLS are observations in this run, interaction duration is an observed maximum not field INP; no CrUX or real-device certification.',results},null,2));console.log('WEB_VITALS_LAB '+JSON.stringify(results));
}finally{await browser?.close();server.kill()}
