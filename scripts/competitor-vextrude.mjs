import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {structuredMaterial} from '../public/recipes.mjs';
import {rgb,scalar,shadePBRSphere} from '../public/engine.mjs';
import {crc32} from '../public/codecs.mjs';
import {encodePNG} from './preview-png.mjs';
const w=257,h=263,root='vextrude-results',url='https://vextrude.com/normal_map',hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(root,{recursive:true});
const input=rgb(w,h),recipe=structuredMaterial('brick',w,h,42,0);
for(let i=0;i<w*h;i++){const v=Math.round(recipe.heightField[i]*255);input.data.set([v,v,v,255],i*4)}
const bytes=encodePNG(input),filename=root+'/input.png';await fs.writeFile(filename,bytes);
const report={date:new Date().toISOString(),reference:url,inputSHA256:hash(bytes),size:[w,h],fixture:'Original brick height, identical grayscale PNG in both tools. No personal data.',scope:'Full own six-map ZIP and common normal/height/AO comparison. Vextrude actual UI offers roughness, metallic and ORM as well as specular. Specular is not equivalent to metallic or roughness. Same diagnostic renderer, fixed common roughness and metallic.',runs:[],state:'NOT_RUN'};
function unzipStored(b){let i=0,out={};while(b.readUInt32LE(i)===0x04034b50){const method=b.readUInt16LE(i+8),size=b.readUInt32LE(i+18),n=b.readUInt16LE(i+26),e=b.readUInt16LE(i+28),name=b.toString('utf8',i+30,i+30+n),start=i+30+n+e;assert.equal(method,0);assert.ok(start+size<=b.length);const body=b.subarray(start,start+size);assert.equal(crc32(body),b.readUInt32LE(i+14));assert.ok(!out[name]);out[name]=body;i=start+size}return out}
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 const decode=async(page,b)=>{const m=await page.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {width:c.width,height:c.height,data:Array.from(ctx.getImageData(0,0,c.width,c.height).data)}},b.toString('base64'));assert.equal(m.width,w);assert.equal(m.height,h);m.data=Uint8ClampedArray.from(m.data);return m};
 const inspectNormal=m=>{let max=0,mean=0;for(let i=0;i<m.data.length;i+=4){const a=m.data.slice(i,i+3).map(x=>x),len=Math.hypot(a[0]/127.5-1,a[1]/127.5-1,a[2]/127.5-1);max=Math.max(max,Math.abs(len-1));mean+=Math.abs(len-1)}return {maxUnitError:max,meanUnitError:mean/(w*h)}};
 for(let rep=0;rep<3;rep++){
  const rec={rep,ours:null,reference:null};report.runs.push(rec);
  for(const kind of ['ours','reference']){
   const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);
   try{
    await page.goto(kind==='ours'?'http://127.0.0.1:4173/pbr-texture-generator/':url,{waitUntil:'domcontentloaded',timeout:40000});const start=performance.now();let output={},stats={};
    if(kind==='ours'){
     await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.locator('#file').setInputFiles(filename);await page.locator('#dimensions').filter({hasText:w+' × '+h}).waitFor();await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();
     const download=async label=>{const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export map bundle (ZIP)',exact:true}).click()]);const f=root+'/ours-'+rep+'-'+label+'.zip';await dl.saveAs(f);return unzipStored(await fs.readFile(f))};
     const baseline=await download('baseline');assert.equal(Object.keys(baseline).length,7);await page.getByRole('button',{name:'Lock normal',exact:true}).click();await page.getByRole('button',{name:'Recalculate roughness',exact:true}).click();const locked=await download('locked');
     assert.equal(hash(baseline['normal.png']),hash(locked['normal.png']));const manifest=JSON.parse(locked['manifest.json']);assert.equal(manifest.slots.normal.locked,true);assert.equal(manifest.slots.normal.stale,false);stats.lockedNormalPreserved=true;stats.manifest=manifest;
     for(const name of ['base','normal','height','roughness','metallic','ao']){assert.ok(locked[name+'.png']);output[name]=locked[name+'.png']}
    }else{
     const f=page.locator('input[type=file]').first();await f.waitFor({state:'attached'});await f.setInputFiles(filename);
     const trigger=page.locator('#nm-dl-trigger'),select=page.locator('#download-map'),format=page.locator('#download-format'),button=page.locator('#download-btn');
     await page.waitForFunction(()=>[...document.querySelectorAll('canvas,img')].some(e=>(e.width===257||e.naturalWidth===257)&&(e.height===263||e.naturalHeight===263)));
     await trigger.click();await button.waitFor({state:'visible'});await format.selectOption({label:'PNG'});
     const options=await select.locator('option').evaluateAll(os=>os.map(o=>({label:o.text.trim(),value:o.value})));stats.mapOptions=options;
     for(const [name,re] of [['normal',/^Normal$/i],['height',/displacement|height/i],['ao',/^AO$|ambient/i],['specular',/^specular$/i],['roughness',/^roughness$/i],['metallic',/^metallic$/i],['orm',/^ORM/i]]){
      if(!await button.isVisible()){await trigger.click();await button.waitFor({state:'visible'})}
      await format.selectOption({label:'PNG'});const opt=options.find(o=>re.test(o.label));if(!opt)throw Error('Missing common map option '+name);await select.selectOption(opt.value);
      const [dl]=await Promise.all([page.waitForEvent('download'),button.click()]);const f=root+'/reference-'+rep+'-'+name+'.png';await dl.saveAs(f);output[name]=await fs.readFile(f);
     }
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
