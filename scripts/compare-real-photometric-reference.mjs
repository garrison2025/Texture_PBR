import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {pngRGBA8,decodeRGBA8} from '../public/codecs.mjs';
import {calibratedNormal} from '../public/photometric.mjs';
const root='dir-photometric-inputs',dir='real-photo-reference-results',m=JSON.parse(await fs.readFile(root+'/manifest.json','utf8')),w=m.width,h=m.height;
const truth=await fs.readFile(root+'/truth.f32'),mask=await fs.readFile(root+'/mask.u8');
assert.equal(truth.length,w*h*12);assert.equal(mask.length,w*h);
const images=await Promise.all(Array.from({length:4},async(_,i)=>({width:w,height:h,data:new Uint8ClampedArray(await fs.readFile(root+'/light'+i+'.rgba'))})));
const hash=b=>createHash('sha256').update(b).digest('hex'),ref='https://cpetry.github.io/NormalMap-Online/',names=['above','right','below','left'];
await fs.mkdir(dir,{recursive:true});
const files=await Promise.all(images.map(async(im,i)=>({name:'dir-'+m.decoded[i].file,mimeType:'image/png',buffer:Buffer.from(await pngRGBA8(im))})));
const report={schema:1,commit:process.env.GITHUB_SHA||null,source:m,reference:ref,inputs:files.map((f,i)=>({name:f.name,sha256:hash(f.buffer),order:names[i]})),scope:'Identical repacked RGB8 photo samples with source hashes. Local solver uses actual known non-cardinal vectors and exposures; reference UI uses its fixed cardinal assumption and default strength/level. Both linear and sRGB local interpretations reported because transfer metadata not independently confirmed. Scan normals are independent. Outputs not equivalent calibrated workloads; no superiority or self-made capture claim.',results:{ours:[],reference:[]},state:'NOT_RUN'};
const percentile=(a,q)=>a.length?a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*q))]:null;
function evaluate(im,eligible=null){
 let count=0,positive=0,nonpositive=0,transparent=0,invalidLength=0,gl=[],dx=[];
 for(let i=0;i<w*h;i++){
  if(!mask[i]||(eligible&&!eligible[i]))continue;count++;
  const p=i*4,v=[0,1,2].map(j=>im.data[p+j]/127.5-1),len=Math.hypot(...v),n=[0,1,2].map(j=>truth.readFloatLE(i*12+j*4)),norm=Math.hypot(...n);
  if(im.data[p+3]!==255){transparent++;continue}
  if(len<.01){invalidLength++;continue}
  if(v[2]>.02)positive++;else nonpositive++;
  const ang=dot=>Math.acos(Math.max(-1,Math.min(1,dot/(len*norm))))*180/Math.PI;
  gl.push(ang(v[0]*n[0]+v[1]*n[1]+v[2]*n[2]));dx.push(ang(v[0]*n[0]-v[1]*n[1]+v[2]*n[2]));
 }
 return {truthPixels:count,validPredictions:gl.length,coverage:count?gl.length/count:null,positiveZ:positive,nonpositiveZ:nonpositive,transparent,invalidLength,meanGL:gl.length?gl.reduce((a,b)=>a+b,0)/gl.length:null,p95GL:percentile(gl,.95),p95DX:percentile(dx,.95)};
}
const localLinear=calibratedNormal(images,{...m.params,lightEncoding:'linear'}),localSRGB=calibratedNormal(images,{...m.params,lightEncoding:'srgb'});
report.localExplicitEncoding={linear:evaluate(localLinear.out),srgb:evaluate(localSRGB.out)};
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser,blocked=false;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();let first={};
 for(let rep=0;rep<3;rep++)for(const kind of ['ours','reference']){
  if(kind==='reference'&&blocked)continue;
  const p=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});p.setDefaultTimeout(30000);
  try{
   const r=await p.goto(kind==='ours'?'http://127.0.0.1:4173/normal-map-generator/':ref,{waitUntil:'domcontentloaded',timeout:30000});
   if(kind==='reference'&&r&&[401,403,429].includes(r.status())){blocked=true;throw Error('Reference access blocked: HTTP '+r.status())}
   if(kind==='ours'){
    await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#inputMode').selectOption('multi');await p.locator('#light-calibration').evaluate(x=>x.open=true);
    for(const [key,val] of Object.entries(m.params))await p.locator('#'+key).fill(String(val));await p.locator('#lightEncoding').selectOption('linear');
   }else{await p.locator('#normal_img').waitFor({state:'visible'});await p.locator('#tab_btn_pictures').click();}
   const start=performance.now();
   if(kind==='ours'){await p.locator('#file').setInputFiles(files);await p.getByRole('button',{name:'Export four-light calibration report (JSON)'}).waitFor();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor()}
   else{
    for(const [i,name] of names.entries()){
     await p.locator('#select_file_'+name).setInputFiles(files[i]);
     await p.waitForFunction(({name,w,h})=>{const im=window.NMO_FileDrop?.['picture_'+name];return im?.complete&&im.naturalWidth===w&&im.naturalHeight===h},{name,w,h});
    }
    await p.locator('#tab_btn_heightmap').first().click();await p.locator('#tab_btn_pictures').click();await p.waitForFunction(({w,h})=>window.NMO_NormalMap?.normal_canvas?.width===w&&window.NMO_NormalMap?.normal_canvas?.height===h,{w,h});
   }
   const readyMs=Math.round(performance.now()-start),settings=kind==='ours'?{...m.params,encoding:'linear'}:await p.evaluate(()=>Object.fromEntries(['strength_nmb','level_nmb','blur_sharp_nmb','invert_r','invert_g'].map(id=>{const n=document.getElementById(id);return[id,n?.type==='checkbox'?n.checked:n?.value]})));
   const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const file=dir+'/'+kind+'-'+rep+'.png';await dl.saveAs(file);const bytes=await fs.readFile(file);
   let im=await decodeRGBA8(bytes);if(!im){const d=await p.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {width:c.width,height:c.height,data:Array.from(ctx.getImageData(0,0,c.width,c.height).data)}},bytes.toString('base64'));im={...d,data:Uint8ClampedArray.from(d.data)}}
   assert.equal(im.width,w);assert.equal(im.height,h);if(kind==='ours')assert.deepEqual(im.data,localLinear.out.data);
   if(rep===0)first[kind]=im;
   report.results[kind].push({rep,readyMs,totalMs:Math.round(performance.now()-start),sha256:hash(bytes),settings,metrics:evaluate(im)});
   await p.screenshot({path:dir+'/'+kind+'-'+rep+'.jpg'});
  }catch(e){report.results[kind].push({rep,error:String(e.message).slice(0,1200)});if(kind==='reference'){blocked=true;try{await p.screenshot({path:dir+'/reference-error.jpg'})}catch{}}}
  finally{await p.close()}
 }
 const valid=k=>report.results[k].length===3&&report.results[k].every(x=>!x.error);
 if(first.ours&&first.reference){
  const overlap=new Uint8Array(w*h);for(let i=0;i<w*h;i++)overlap[i]=mask[i]&&first.ours.data[i*4+3]===255&&first.reference.data[i*4+3]===255?1:0;
  report.sharedValidMask={ours:evaluate(first.ours,overlap),reference:evaluate(first.reference,overlap)};
 }
 report.state=valid('ours')&&valid('reference')?'OBSERVED_NOT_EQUIVALENT':'BLOCKED';
}finally{
 await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log('REAL_PHOTO_REFERENCE '+JSON.stringify({state:report.state,source:m.source.object,results:report.results,shared:report.sharedValidMask}));
 if(report.state!=='OBSERVED_NOT_EQUIVALENT')process.exitCode=1;
}
