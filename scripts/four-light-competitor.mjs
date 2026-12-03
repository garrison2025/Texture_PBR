import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {rgb} from '../public/engine.mjs';
import {pngRGBA8,decodeRGBA8} from '../public/codecs.mjs';
import {calibratedNormal,lightCalibration} from '../public/photometric.mjs';
const dir='four-light-comparison-results',root='dir-photometric-inputs',sha=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(dir,{recursive:true});
const w=173,h=181,truth=new Float32Array(w*h*3),cal=lightCalibration(),imgs=cal.map(()=>rgb(w,h));
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=y*w+x,nx=.36*Math.sin(2*Math.PI*x/w*2),ny=.29*Math.cos(2*Math.PI*y/h*3),nz=Math.sqrt(1-nx*nx-ny*ny),n=[nx,ny,nz];truth.set(n,i*3);
 const albedo=.44+.1*Math.sin(2*Math.PI*x/w)*Math.cos(2*Math.PI*y/h);
 for(const [k,q] of cal.entries()){const v=Math.round(255*srgb(albedo*q.vector.reduce((s,v,j)=>s+v*n[j],0)));imgs[k].data.set([v,v,v,255],i*4)}
}
const m=JSON.parse(await fs.readFile(root+'/manifest.json','utf8')),real=await Promise.all(Array.from({length:4},async(_,i)=>({width:m.width,height:m.height,data:new Uint8ClampedArray(await fs.readFile(root+'/light'+i+'.rgba'))})));
const realTruth=new Float32Array(m.width*m.height*3),tb=await fs.readFile(root+'/truth.f32');for(let i=0;i<realTruth.length;i++)realTruth[i]=tb.readFloatLE(i*4);
const cases=[{id:'analytic-cardinal',images:imgs,truth,mask:new Uint8Array(w*h).fill(1),params:{lightEncoding:'srgb'},source:'Original analytic Lambertian fixture with cardinal 45° lights and varying albedo'}, {id:'dir-plaster',images:real,truth:realTruth,mask:await fs.readFile(root+'/mask.u8'),params:{...m.params,lightEncoding:'linear'},source:'CC BY 4.0 DIR Plaster, pinned original nine hashes, actual non-cardinal illumination and relative exposure metadata. Reference has no arbitrary calibration controls.'}];
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'}),report={schema:1,commit:process.env.GITHUB_SHA||null,reference:'https://cpetry.github.io/NormalMap-Online/',referenceSourceReviewed:'b806a793581cd42e31c857a28eeea8079ee583f8',date:new Date().toISOString(),state:'NOT_RUN',cases:[],scope:'Actual downloaded PNGs, three fresh browser executions per product, same input file hashes. Reference slot mapping follows spatial labels in its rendered UI (top=below, right=left, bottom=above, left=right). Default reference parameters are not calibrated to truth. Raw encoded vector and explicit alternative Y-flip both recorded; no per-case sign or scale optimization. Real near-field lighting is not strictly equal to ideal directional model. No performance superiority or full quality certification.'};
let browser,blocked=false;
const angles=(im,t,mask,flip=false)=>{const errors=[];let available=0,n=0,nonPositiveZ=0;for(let i=0;i<mask.length;i++){if(!mask[i])continue;n++;const v=[im.data[i*4]/127.5-1,(im.data[i*4+1]/127.5-1)*(flip?-1:1),im.data[i*4+2]/127.5-1],l=Math.hypot(...v),tt=[t[i*3],t[i*3+1],t[i*3+2]],tl=Math.hypot(...tt);if(im.data[i*4+3]!==255||!l||!tl)continue;if(v[2]<=0){nonPositiveZ++;continue}available++;errors.push(Math.acos(Math.max(-1,Math.min(1,v.reduce((s,x,j)=>s+x*tt[j],0)/(l*tl))))*180/Math.PI)}errors.sort((a,b)=>a-b);return {truthPixels:n,valid:available,coverage:available/n,nonPositiveZ,meanDegrees:errors.length?errors.reduce((s,v)=>s+v,0)/errors.length:null,p95Degrees:errors.length?errors[Math.min(errors.length-1,Math.floor(.95*errors.length))]:null}};
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 for(const fixture of cases){
  const {width,height}=fixture.images[0],files=await Promise.all(fixture.images.map(async(im,i)=>({name:fixture.id+'-light'+i+'.png',mimeType:'image/png',buffer:Buffer.from(await pngRGBA8(im))})));
  const rec={id:fixture.id,width,height,source:fixture.source,inputSHA256:files.map(x=>sha(x.buffer)),params:fixture.params,ours:[],reference:[]};report.cases.push(rec);
  for(let rep=0;rep<3;rep++)for(const kind of ['ours','reference']){
   if(kind==='reference'&&blocked){rec[kind].push({rep,error:'Reference access restricted; no retries'});continue}
   const p=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});p.setDefaultTimeout(20000);
   try{
    const resp=await p.goto(kind==='ours'?'http://127.0.0.1:4173/normal-map-generator/':report.reference,{waitUntil:'domcontentloaded',timeout:30000});
    if(kind==='reference'&&[403,429].includes(resp?.status())){blocked=true;throw Error('HTTP '+resp.status()+'; stopped')}
    const start=performance.now();let settings;
    if(kind==='ours'){
     await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#inputMode').selectOption('multi');await p.locator('#light-calibration').evaluate(e=>e.open=true);
     for(const [key,v] of Object.entries(fixture.params)){if(key==='lightEncoding')await p.locator('#lightEncoding').selectOption(v);else await p.locator('#'+key).fill(String(v))}
     await p.locator('#file').setInputFiles(files);await p.getByRole('button',{name:'Export four-light calibration report (JSON)'}).waitFor();
     settings=fixture.params;
    }else{
     await p.locator('#normal_img').waitFor({state:'visible'});await p.locator('#tab_btn_pictures').click();
     const slots=['below','left','above','right'];
     for(const [i,slot] of slots.entries()){
      await p.locator('#select_file_'+slot).setInputFiles(files[i]);
      await p.waitForFunction(({slot,width,height})=>{const im=window.NMO_FileDrop?.['picture_'+slot];return im?.complete&&im.naturalWidth===width&&im.naturalHeight===height},{slot,width,height});
     }
     // Public source creates maps before async images finish loading. Call the existing render/update methods only after all four are decoded; do not change reference algorithm or settings.
     await p.evaluate(()=>{NMO_RenderNormalview.renderNormalview_update('pictures');NMO_NormalMap.createNormalMap()});
     await p.waitForFunction(({width,height})=>window.NMO_NormalMap?.normal_canvas?.width===width&&window.NMO_NormalMap?.normal_canvas?.height===height,{width,height});
     settings=await p.evaluate(()=>({strength:document.getElementById('strength_nmb').value,level:document.getElementById('level_nmb').value,blur:document.getElementById('blur_sharp_nmb').value,uniforms:Object.fromEntries(['invertR','invertG','invertH','heightOffset','dz'].map(k=>[k,NMO_RenderNormalview.normalmap_from_pictures_uniforms[k].value]))}));
    }
    const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const bytes=await fs.readFile(await dl.path()),name=fixture.id+'-'+kind+'-'+rep+'.png';await fs.writeFile(dir+'/'+name,bytes);
    // Browser canvas decoder, independent of input generation, handles upstream PNG variants.
    const decoded=await p.evaluate(async b64=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);const d=ctx.getImageData(0,0,c.width,c.height).data;let chunks=[];for(let j=0;j<d.length;j+=16384)chunks.push(String.fromCharCode(...d.subarray(j,j+16384)));return {width:c.width,height:c.height,b64:btoa(chunks.join(''))}},bytes.toString('base64'));
    assert.equal(decoded.width,width);assert.equal(decoded.height,height);const im={data:Buffer.from(decoded.b64,'base64')};
    if(kind==='ours'){const native=await decodeRGBA8(bytes);assert.deepEqual(native.data,calibratedNormal(fixture.images,fixture.params).out.data)}
    const stats=angles(im,fixture.truth,fixture.mask);rec[kind].push({rep,file:name,sha256:sha(bytes),decodedSHA256:sha(im.data),elapsedMs:Math.round(performance.now()-start),settings,stats,alternativeYFlip:angles(im,fixture.truth,fixture.mask,true)});
    // No screenshot of upstream copyrighted example assets; actual exported data is retained.
   }catch(e){rec[kind].push({rep,error:String(e.message).slice(0,1500)})}finally{await p.close()}
  }
  rec.state=['ours','reference'].every(k=>rec[k].length===3&&rec[k].every(r=>!r.error)&&new Set(rec[k].map(r=>r.decodedSHA256)).size===1)?'OBSERVED':'BLOCKED';
  await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 }
 report.state=report.cases.every(x=>x.state==='OBSERVED')?'OBSERVED_NOT_QUALITY_CERTIFIED':'BLOCKED';
}finally{await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log('FOUR_LIGHT_COMPARISON '+JSON.stringify(report.cases.map(x=>({id:x.id,state:x.state,ours:x.ours.map(r=>r.stats||r.error),reference:x.reference.map(r=>r.stats||r.error)}))));if(report.state==='BLOCKED')process.exitCode=1}
