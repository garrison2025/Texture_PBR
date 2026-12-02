import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {inflateRawSync} from 'node:zlib';
import {structuredMaterial} from '../public/recipes.mjs';
import {rgb,scalar,shadePBRSphere} from '../public/engine.mjs';
import {crc32} from '../public/codecs.mjs';
import {encodePNG} from './preview-png.mjs';
const w=257,h=263,root='vextrude-results',url='https://vextrude.com/normal_map',hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(root,{recursive:true});
const input=rgb(w,h),recipe=structuredMaterial('brick',w,h,42,0);
for(let i=0;i<w*h;i++){const v=Math.round(recipe.heightField[i]*255);input.data.set([v,v,v,255],i*4)}
const bytes=encodePNG(input),filename=root+'/input.png';await fs.writeFile(filename,bytes);
const report={date:new Date().toISOString(),reference:url,inputSHA256:hash(bytes),size:[w,h],fixture:'Original brick height, identical grayscale PNG in both tools. No personal data.',scope:'Full own six-map ZIP and common normal/height/AO comparison. Actual public All Maps (ZIP) option, shared quota-respecting browser session. Compare available channels only; specular is not equivalent to metallic or roughness. Same diagnostic renderer, fixed common roughness and metallic.',runs:[],state:'NOT_RUN'};
function unzipStored(b){const out={};let e=b.length-22;while(e>=Math.max(0,b.length-65557)&&b.readUInt32LE(e)!==0x06054b50)e--;assert.ok(e>=0,'ZIP directory missing');const n=b.readUInt16LE(e+10);assert.ok(n<=64);let p=b.readUInt32LE(e+16),total=0;for(let i=0;i<n;i++){assert.equal(b.readUInt32LE(p),0x02014b50);const method=b.readUInt16LE(p+10),crc=b.readUInt32LE(p+16),size=b.readUInt32LE(p+20),plain=b.readUInt32LE(p+24),nl=b.readUInt16LE(p+28),extra=b.readUInt16LE(p+30),comment=b.readUInt16LE(p+32),off=b.readUInt32LE(p+42),name=b.toString('utf8',p+46,p+46+nl);assert.equal(b.readUInt32LE(off),0x04034b50);const offset=off+30+b.readUInt16LE(off+26)+b.readUInt16LE(off+28);assert.ok(offset+size<=b.length);total+=plain;assert.ok(total<=64*1024*1024);const compressed=b.subarray(offset,offset+size),body=method===0?compressed:method===8?inflateRawSync(compressed,{maxOutputLength:plain||1}):null;assert.ok(body&&body.length===plain);assert.equal(crc32(body),crc);assert.ok(!out[name]);out[name]=body;p+=46+nl+extra+comment}return out}
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 const decode=async(page,b)=>{const m=await page.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {width:c.width,height:c.height,data:Array.from(ctx.getImageData(0,0,c.width,c.height).data)}},b.toString('base64'));assert.equal(m.width,w);assert.equal(m.height,h);m.data=Uint8ClampedArray.from(m.data);return m};
 const inspectNormal=m=>{let max=0,mean=0;for(let i=0;i<m.data.length;i+=4){const a=m.data.slice(i,i+3).map(x=>x),len=Math.hypot(a[0]/127.5-1,a[1]/127.5-1,a[2]/127.5-1);max=Math.max(max,Math.abs(len-1));mean+=Math.abs(len-1)}return {maxUnitError:max,meanUnitError:mean/(w*h)}};
 const referenceContext=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}});let quotaStopped=false;
 for(let rep=0;rep<3;rep++){
  const rec={rep,ours:null,reference:null};report.runs.push(rec);
  for(const kind of ['ours','reference']){
   if(kind==='reference'&&quotaStopped){rec[kind]={error:'Free quota or access limit encountered; no retry in a new session'};continue}const page=kind==='reference'?await referenceContext.newPage():await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);if(kind==='reference'){const announcement=page.locator('#vex-emergency-dismiss');await page.addLocatorHandler(announcement,async()=>{await announcement.click()});}
   try{
    await page.goto(kind==='ours'?'http://127.0.0.1:4173/pbr-texture-generator/':url,{waitUntil:'domcontentloaded',timeout:40000});const start=performance.now();let output={},stats={};
    if(kind==='ours'){
     await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.locator('#file').setInputFiles(filename);await page.locator('#dimensions').filter({hasText:w+' × '+h}).waitFor();await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();
     const download=async label=>{const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export map bundle (ZIP)',exact:true}).click()]);const f=root+'/ours-'+rep+'-'+label+'.zip';await dl.saveAs(f);return unzipStored(await fs.readFile(f))};
     const baseline=await download('baseline');assert.equal(Object.keys(baseline).length,7);await page.getByRole('button',{name:'Lock normal',exact:true}).click();await page.getByRole('button',{name:'Recalculate roughness',exact:true}).click();const locked=await download('locked');
     assert.equal(hash(baseline['normal.png']),hash(locked['normal.png']));const manifest=JSON.parse(locked['manifest.json']);assert.equal(manifest.slots.normal.locked,true);assert.equal(manifest.slots.normal.stale,false);stats.lockedNormalPreserved=true;stats.manifest=manifest;
     for(const name of ['base','normal','height','roughness','metallic','ao']){assert.ok(locked[name+'.png']);output[name]=locked[name+'.png']}
    }else{
     const f=page.locator('#image-input');await f.waitFor({state:'attached'});
     const announcement=page.locator('#vex-emergency-dismiss');if(await announcement.isVisible())await announcement.click();
     await f.setInputFiles(filename);
     const trigger=page.locator('#nm-dl-trigger'),format=page.locator('#download-format'),button=page.locator('#download-all-btn'),quota=page.locator('#vxdl-pill');
     await page.waitForFunction(()=>[...document.querySelectorAll('canvas,img')].some(e=>(e.width===257||e.naturalWidth===257)&&(e.height===263||e.naturalHeight===263)));
     stats.quotaBefore=await quota.innerText().catch(()=>null);
     if(stats.quotaBefore&&/^\s*0\s*\//.test(stats.quotaBefore)){quotaStopped=true;throw Error('Free download allowance exhausted')}
     await trigger.click();await button.waitFor({state:'visible'});await format.selectOption({label:'PNG'});
     await page.screenshot({path:root+'/reference-'+rep+'-before-zip.jpg'});
     let dl;try{[dl]=await Promise.all([page.waitForEvent('download',{timeout:25000}),button.click()])}catch(e){quotaStopped=true;throw Error('ZIP not offered; stop rather than bypass quota or restrictions: '+e.message)}
     const archive=root+'/reference-'+rep+'.zip';await dl.saveAs(archive);stats.quotaAfter=await quota.innerText().catch(()=>null);const maps=unzipStored(await fs.readFile(archive));stats.archiveEntries=Object.keys(maps);
     for(const [name,re] of [['normal',/normal/i],['height',/displacement|height/i],['ao',/(?:ambient|(?:^|[_-])ao(?:[_.-]|$))/i],['roughness',/roughness/i],['metallic',/metallic|metalness/i],['specular',/specular/i],['orm',/(?:^|[/_-])orm(?:[_.-]|$)/i]]){
      const key=Object.keys(maps).find(k=>k.toLowerCase().endsWith('.png')&&re.test(k));if(key)output[name]=maps[key];
     }
     for(const key of ['normal','height','ao'])assert.ok(output[key],key+' absent from reference ZIP');
    }
    stats.elapsedMs=Math.round(performance.now()-start);stats.files={};
    const maps={};for(const [name,b] of Object.entries(output)){const m=await decode(page,b);maps[name]=m;stats.files[name]={sha256:hash(b),width:m.width,height:m.height,bytes:b.length};await fs.writeFile(root+'/'+kind+'-'+rep+'-'+name+'.png',b)}
    stats.normal=inspectNormal(maps.normal);
    const common={base:input,normal:maps.normal,ao:maps.ao,roughness:scalar(new Float32Array(w*h).fill(.6),w,h),metallic:scalar(new Float32Array(w*h),w,h)};await fs.writeFile(root+'/'+kind+'-'+rep+'-common-render.png',encodePNG(shadePBRSphere(common,384,384,{repeat:2})));
    await page.screenshot({path:root+'/'+kind+'-'+rep+'-ui.jpg'});rec[kind]=stats;
   }catch(e){rec[kind]={error:String(e.message).slice(0,1200)};try{await page.screenshot({path:root+'/'+kind+'-'+rep+'-error.jpg'});rec[kind].controls=await page.locator('select,button,input').evaluateAll(es=>es.slice(0,80).map(e=>({tag:e.tagName,id:e.id,text:e.innerText?.slice(0,200),type:e.type,options:e.tagName==='SELECT'?[...e.options].map(o=>o.text):null})))}catch{}}
   finally{await page.close()}
  }
 }
 report.state=report.runs.length===3&&report.runs.every(r=>r.ours&&!r.ours.error&&r.reference&&!r.reference.error)?'OBSERVED_COMMON_CHANNELS_ONLY':'BLOCKED';
}finally{await browser?.close();server.kill();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.state==='BLOCKED')process.exitCode=1}
