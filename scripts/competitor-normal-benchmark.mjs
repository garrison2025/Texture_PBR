import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {rgb} from '../public/engine.mjs';
import {structuredMaterial} from '../public/recipes.mjs';
import {encodePNG} from './preview-png.mjs';
const category=process.argv[2]||null,catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),core=category?catalog.recipes.filter(r=>r.category===category&&r.tier==='核心基准'):[];if(category&&core.length!==3)throw Error('Expected three core recipes');
const dir=category?'core-normal-results/'+category:'competitor-results',url='https://cpetry.github.io/NormalMap-Online/';
await fs.mkdir(dir,{recursive:true});
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=[],report={date:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,competitor:url,license:'Original synthetic fixtures only; no private or competitor source assets',protocol:'Same PNG, same Chromium runner, default parameter values recorded; strength units not assumed equivalent. Three valid runs per input required.',cases:[],state:'NOT_RUN'};
const w=category?509:257,h=category?521:263;
report.scope=category?'Core recipe height-to-normal only; not full material appearance comparison':'Analytic and brick normal fixtures';
for(const name of category?core.map(r=>r.id):['constant','sine','positive-ramp','negative-ramp','brick']){
 const im=rgb(w,h),mat=category?structuredMaterial(category,w,h,42,Number(name.split('-').at(-1))-1):name==='brick'?structuredMaterial('brick',w,h,42,0):null;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const val=name==='constant'?.5:name==='sine'?.5+.3*Math.sin(2*Math.PI*x/w*4):name==='positive-ramp'?.15+.7*x/(w-1):name==='negative-ramp'?.85-.7*x/(w-1):mat.heightField[y*w+x];const n=Math.round(val*255);im.data.set([n,n,n,255],(y*w+x)*4)}
 const bytes=encodePNG(im),file=dir+'/'+name+'-input.png';await fs.writeFile(file,bytes);manifest.push({name,file,width:w,height:h,sha256:hash(bytes),origin:'Original deterministic synthetic fixture',seed:category||name==='brick'?42:null});
}
await fs.writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2));
const proc=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 const p=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}}),c=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});p.setDefaultTimeout(15000);c.setDefaultTimeout(15000);
 const decode=async (page,bytes)=>page.evaluate(async b64=>{const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let r=0,g=0,b=0,n=0,spread=0,maxLengthError=0;for(let y=8;y<canvas.height-8;y++)for(let x=8;x<canvas.width-8;x++){const i=(y*canvas.width+x)*4,X=data[i]/127.5-1,Y=data[i+1]/127.5-1,Z=data[i+2]/127.5-1;r+=X;g+=Y;b+=Z;spread+=Math.abs(X);maxLengthError=Math.max(maxLengthError,Math.abs(Math.hypot(X,Y,Z)-1));n++}return {width:image.width,height:image.height,meanX:r/n,meanY:g/n,meanZ:b/n,meanAbsX:spread/n,maxLengthError}},Buffer.from(bytes).toString('base64'));
 for(const fixture of manifest){
  const record={name:fixture.name,inputSHA256:fixture.sha256,ours:[],reference:[],status:'NOT_RUN'};report.cases.push(record);
  for(let rep=0;rep<3;rep++){
   for(const [page,kind] of [[p,'ours'],[c,'reference']]){
    if(kind==='reference'&&report.referenceRestricted){record[kind].push({rep,error:'Reference restricted; skipped'});continue}
    try{
     const response=await page.goto(kind==='ours'?'http://127.0.0.1:4173/normal-map-generator/':url,{waitUntil:'domcontentloaded',timeout:30000});
     if(kind==='reference'&&[403,429].includes(response?.status())){report.referenceRestricted=true;throw Error('Reference HTTP '+response.status()+'; stopped without bypass')}
     if(kind==='ours'){await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.locator('#inputMode').selectOption('height');await page.locator('#status').filter({hasText:'Preview ready'}).waitFor()}
     else{await page.locator('#normal_img').waitFor({state:'visible'});await page.waitForFunction(()=>window.NMO_FileDrop?.height_image?.complete&&window.NMO_NormalMap?.normal_canvas?.width>0)}
     // Select the same original file. The reference height canvas can retain the old dimensions until decode completes.
     const start=performance.now();
     await page.locator(kind==='ours'?'#file':'#select_file_height').setInputFiles(fixture.file);
     if(kind==='ours'){await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.waitForFunction(()=>!document.querySelector('#download').disabled)}
     else{await page.waitForFunction(({w,h})=>window.NMO_FileDrop?.height_image?.naturalWidth===w&&window.NMO_FileDrop?.height_image?.naturalHeight===h&&window.NMO_NormalMap?.normal_canvas?.width===w&&window.NMO_NormalMap?.normal_canvas?.height===h,{w,h});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))}
     const readyMs=Math.round(performance.now()-start),settings=kind==='ours'?await page.locator('#strength').inputValue():await page.evaluate(()=>Object.fromEntries(['strength_nmb','level_nmb','blur_sharp_nmb','normal_type','invert_r','invert_g','invert_height'].map(id=>{const n=document.getElementById(id);return [id,n?.type==='checkbox'?n.checked:n?.value]})));
     const dl=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
     const file=dir+'/'+fixture.name+'-'+kind+'-'+rep+'.png';await dl[0].saveAs(file);const bytes=await fs.readFile(file),stats=await decode(p,bytes);
     assert.equal(stats.width,w);assert.equal(stats.height,h);
     record[kind].push({rep,readyMs,totalMs:Math.round(performance.now()-start),sha256:hash(bytes),settings,stats,file});
     if(rep===0)await page.screenshot({path:dir+'/'+fixture.name+'-'+kind+'.png.screen.png'});
    }catch(e){record[kind].push({rep,error:String(e.message).slice(0,1000)});if(kind==='reference'){try{await page.screenshot({path:dir+'/'+fixture.name+'-reference-error-'+rep+'.png'});record[kind].at(-1).diagnostic=await page.evaluate(()=>({input:[window.NMO_FileDrop?.height_image?.naturalWidth,window.NMO_FileDrop?.height_image?.naturalHeight],output:[window.NMO_NormalMap?.normal_canvas?.width,window.NMO_NormalMap?.normal_canvas?.height],size:document.querySelector('#size')?.value}))}catch{}}}
   }
  }
  const ok=kind=>record[kind].length===3&&record[kind].every(x=>!x.error);
  const stable=kind=>new Set(record[kind].map(x=>x.sha256)).size===1;
  record.status=ok('ours')&&ok('reference')&&stable('ours')&&stable('reference')?'OBSERVED':'BLOCKED';
  if(record.status==='OBSERVED'){for(const k of ['ours','reference']){const times=record[k].map(x=>x.totalMs).sort((a,b)=>a-b);record[k+'Timing']={median:times[1],range:[times[0],times[2]]}}}
  await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 }
 report.state=report.cases.every(x=>x.status==='OBSERVED')?'OBSERVED_NOT_QUALITY_CERTIFIED':'BLOCKED';
}finally{await browser?.close();proc.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.state==='BLOCKED')process.exitCode=1}
