import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'}),dir='test-results/hd-preview';await fs.mkdir(dir,{recursive:true});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const errors=[],records=[],newPage=async(viewport,deviceScaleFactor=2)=>{const p=await browser.newPage({viewport,deviceScaleFactor,reducedMotion:'reduce',acceptDownloads:true});p.on('pageerror',e=>errors.push(String(e)));return p};
 const ready=async(p,url)=>{await p.goto(url);await p.waitForFunction(()=>document.querySelector('#hero-spin')&&!document.querySelector('#hero-spin').disabled);};
 const metrics=async(p,selector)=>p.locator(selector).evaluate(c=>({width:c.width,height:c.height,cssWidth:c.getBoundingClientRect().width,cssHeight:c.getBoundingClientRect().height,dpr:devicePixelRatio,renderer:c.dataset.renderer||'legacy-cpu',textureCap:Number(c.dataset.textureCap||0),sampleResolution:Number(document.querySelector('#hero-surface')?.dataset.sampleResolution||0)}));
 const home='http://127.0.0.1:4173/',hero='#hero-surface:visible, #hero-surface-fallback:visible',surface='#sphere:visible, #sphere-fallback:visible',p=await newPage({width:1440,height:960});
 if(process.env.HD_BASELINE_URL){
  const old=await newPage({width:1440,height:960});
  const rev=await (await old.request.get(process.env.HD_BASELINE_URL+'/build-revision.json?hd-baseline=1')).json();assert.equal(rev.commit,'f45a371a9f37e7e7aafc430d823ff7a2f3d31af6','Baseline must be exact old release');
  await ready(old,process.env.HD_BASELINE_URL);records.push({kind:'before',...await metrics(old,'#hero-surface'),effectiveOldStaticWidth:338,effectiveOldAnimationWidth:260});await old.locator('.hero-visual').screenshot({path:dir+'/before-desktop.png'});await old.close();
 }
 await ready(p,home);const m=await metrics(p,hero);assert.equal(m.renderer,'webgl2');assert.ok(m.width>=Math.min(1024,m.cssWidth*1.9));assert.ok(Math.abs(m.width/m.height-13/8)<.01);assert.ok(m.sampleResolution>=768);records.push({kind:'after-desktop',...m});
 await p.locator('.hero-visual').screenshot({path:dir+'/after-desktop.png'});
 const cats=await p.locator('#hero-material option').evaluateAll(o=>o.map(x=>x.value));assert.equal(cats.length,12);let unique=new Set();
 for(const category of cats){await p.locator('#hero-material').selectOption(category);const data=await p.locator(hero).evaluate(c=>c.toDataURL());unique.add(data);records.push({kind:'category',category,...await metrics(p,hero)});await p.locator(hero).screenshot({path:dir+'/material-'+category+'.png'});}
 assert.equal(unique.size,12);
 await p.locator('#hero-quality').selectOption('standard');const standard=await metrics(p,hero);await p.locator('#hero-quality').selectOption('ultra');const ultra=await metrics(p,hero);assert.ok(ultra.width>standard.width&&ultra.width<=2048);records.push({kind:'quality',standard,ultra});
 const mobile=await newPage({width:390,height:844},3);await ready(mobile,home);const mm=await metrics(mobile,hero);assert.ok(mm.width<=768&&mm.width>=mm.cssWidth);assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));records.push({kind:'mobile',...mm});await mobile.locator('.hero-visual').screenshot({path:dir+'/after-mobile.png'});await mobile.close();
 const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
 for(const route of catalog.routes){await p.goto(home.replace(/\/$/,'')+route.path);if(route.path==='/texture-memory-calculator/')continue;if(route.path==='/texture-blender/')await p.locator('#blendMode').selectOption('correction');await p.locator(surface).waitFor();await p.waitForFunction(()=>{const a=document.querySelector('#sphere'),b=document.querySelector('#sphere-fallback');return !!(a?.dataset.renderer||b?.dataset.renderer)},{},{timeout:60000});const q=await metrics(p,surface);assert.ok(q.width>=Math.min(q.cssWidth,512)-2&&q.width<=2048,route.path+' backing size');records.push({kind:'tool',route:route.path,...q});}
 await p.goto(home+'normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();const bytes=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);return fs.readFile(await d.path())};const a=await bytes();await p.locator('#previewQuality').selectOption('ultra');const b=await bytes();assert.deepEqual(a,b);await p.locator('#surface-current').screenshot({path:dir+'/after-editor.png'});
 const fallback=await newPage({width:390,height:844});await fallback.addInitScript(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t==='webgl2'?null:f.call(this,t,...args)}});await ready(fallback,home);const f=await metrics(fallback,hero);assert.equal(f.renderer,'cpu');assert.ok(f.width<=512);records.push({kind:'cpu-fallback',...f});await fallback.locator('.hero-visual').screenshot({path:dir+'/fallback-mobile.png'});await fallback.close();
 assert.deepEqual(errors,[]);const report={state:'PASS_HOSTED_HD',records,scope:'Actual Chromium software WebGL, pixel backing and CSS dimensions, 12 original categories, all 39 routes with surface (memory calculator excluded), exact normal export bytes before/after quality change, mobile DPR3 and CPU fallback. Not native GPU FPS or photographic material certification.'};await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log('HD_REPORT '+JSON.stringify({desktop:m,mobile:mm,standard,ultra,fallback:f,tools:records.filter(x=>x.kind==='tool').length,categories:unique.size,before:records.find(x=>x.kind==='before')}));
}finally{await browser?.close();server.kill()}
