import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {rgb} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
const dir='four-light-results',w=257,h=263,truth=[],names=['above','right','below','left'],images=names.map(()=>rgb(w,h)),hash=b=>createHash('sha256').update(b).digest('hex');
const linearToSRGB=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const nx=.35*Math.sin(2*Math.PI*x/w*2),ny=.27*Math.cos(2*Math.PI*y/h*2),nz=Math.sqrt(1-nx*nx-ny*ny),a=.68;truth.push([nx,ny,nz]);
 for(let k=0;k<4;k++){const v=a*(nz+[ny,nx,-ny,-nx][k])*Math.SQRT1_2,q=Math.round(linearToSRGB(v)*255);images[k].data.set([q,q,q,255],(y*w+x)*4)}
}
await fs.mkdir(dir,{recursive:true});const files=[],manifest=[];for(const [i,im] of images.entries()){const b=encodePNG(im),file=dir+'/'+String(i+1)+'-'+names[i]+'.png';await fs.writeFile(file,b);files.push(file);manifest.push({name:names[i],sha256:hash(b),width:w,height:h,license:'Original analytic Lambertian fixture, 45 degree lights, sRGB encoded'})}
const report={date:new Date().toISOString(),competitor:'https://cpetry.github.io/NormalMap-Online/',inputs:manifest,truth:'Known sinusoidal X/Y, positive unit Z, equal calibrated linear-light exposure, sRGB PNG encoding',ours:[],reference:[],state:'NOT_RUN'};
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 for(let rep=0;rep<3;rep++)for(const kind of ['ours','reference']){
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});page.setDefaultTimeout(20000);
  try{
   await page.goto(kind==='ours'?'http://127.0.0.1:4173/normal-map-generator/':report.competitor,{waitUntil:'domcontentloaded',timeout:30000});
   if(kind==='ours'){await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.locator('#inputMode').selectOption('multi');}
   else{await page.locator('#normal_img').waitFor({state:'visible'});await page.locator('#tab_btn_pictures').click();}
   const start=performance.now();
   if(kind==='ours'){await page.locator('#file').setInputFiles(files);await page.locator('#maplist button').filter({hasText:'confidence'}).waitFor();await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();}
   else{for(const [i,name] of names.entries()){await page.locator('#select_file_'+name).setInputFiles(files[i]);await page.waitForFunction(({name,w,h})=>{const p=window.NMO_FileDrop?.['picture_'+name];return p?.complete&&p.naturalWidth===w&&p.naturalHeight===h},{name,w,h})}await page.locator('#tab_btn_heightmap').first().click();await page.locator('#tab_btn_pictures').click();await page.waitForFunction(({w,h})=>window.NMO_NormalMap?.normal_canvas?.width===w&&window.NMO_NormalMap?.normal_canvas?.height===h,{w,h});}
   const readyMs=Math.round(performance.now()-start),settings=kind==='ours'?await page.locator('#info').innerText():await page.evaluate(()=>Object.fromEntries(['strength_nmb','level_nmb','blur_sharp_nmb','invert_r','invert_g'].map(id=>{const n=document.getElementById(id);return[id,n?.type==='checkbox'?n.checked:n?.value]})));
   const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);const file=dir+'/'+kind+'-'+rep+'.png';await dl.saveAs(file);const b=await fs.readFile(file);
   const decoded=await page.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {w:c.width,h:c.height,pixels:Array.from(ctx.getImageData(0,0,c.width,c.height).data)}},b.toString('base64'));assert.equal(decoded.w,w);assert.equal(decoded.h,h);
   const errors=[],dxErrors=[];for(let i=0;i<truth.length;i++){const v=decoded.pixels.slice(i*4,i*4+3).map(x=>x/127.5-1),n=Math.hypot(...v),[x,y,z]=truth[i];const angle=(d)=>Math.acos(Math.max(-1,Math.min(1,d/(n||1))))*180/Math.PI;errors.push(angle(v[0]*x+v[1]*y+v[2]*z));dxErrors.push(angle(v[0]*x-v[1]*y+v[2]*z))}errors.sort((a,b)=>a-b);dxErrors.sort((a,b)=>a-b);const p95=a=>a[Math.floor(a.length*.95)];const result={rep,readyMs,totalMs:Math.round(performance.now()-start),sha256:hash(b),settings,p95OpenGLDeg:p95(errors),p95DirectXDeg:p95(dxErrors)};report[kind].push(result);await page.screenshot({path:dir+'/'+kind+'-'+rep+'.jpg'});
  }catch(e){report[kind].push({rep,error:String(e.message).slice(0,900)});try{await page.screenshot({path:dir+'/'+kind+'-error-'+rep+'.jpg'})}catch{}}
  finally{await page.close()}
 }
 const valid=k=>report[k].length===3&&report[k].every(x=>!x.error);report.ownTruthGate=valid('ours')&&report.ours.every(x=>x.p95OpenGLDeg<=1)?'PASS':'FAIL';report.state=valid('ours')&&valid('reference')?'OBSERVED_NOT_QUALITY_EQUIVALENT':'BLOCKED';
}finally{await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.ownTruthGate!=='PASS'||report.state==='BLOCKED')process.exitCode=1}
