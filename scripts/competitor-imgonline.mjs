import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {structuredMaterial} from '../public/recipes.mjs';
import {rgb,tile,seamScore} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
import {decodeRGBA8} from '../public/codecs.mjs';
const category=process.argv[2],root='imgonline-results/'+category,w=251,h=193,hash=b=>createHash('sha256').update(b).digest('hex'),isTile=category==='tiling';
await fs.mkdir(root,{recursive:true});
const source=structuredMaterial(isTile?'brick':category,367,331,137,0),im=rgb(w,h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,j=((y+31)*source.width+x+53)*4;for(let c=0;c<3;c++)im.data[i+c]=Math.round(source.data[j+c]*(.69+.31*x/(w-1)));im.data[i+3]=isTile?Math.round(90+165*y/(h-1)):255}
const input=encodePNG(im),file=root+'/input.png';await fs.writeFile(file,input);
const url='https://www.imgonline.com.ua/eng/'+(isTile?'check-texture-tiling':'make-seamless-texture')+'.php';
const report={category,url,inputSHA256:hash(input),inputOrigin:'Original nonperiodic crop of procedural material, deliberate illumination mismatch; NOT a real photo',width:w,height:h,repeat:3,originalSeam:seamScore(im),ours:[],reference:[],state:'NOT_RUN'};
const proc=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 const decode=async(page,b)=>page.evaluate(async b64=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return {width:c.width,height:c.height,data:Array.from(ctx.getImageData(0,0,c.width,c.height).data)}},b.toString('base64'));
 for(let repeat=0;repeat<3;repeat++)for(const kind of ['ours','reference']){
  const p=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});p.setDefaultTimeout(30000);
  try{
   await p.goto(kind==='ours'?'http://127.0.0.1:4173/'+(isTile?'texture-tiler':'seamless-texture-generator')+'/':url,{waitUntil:'domcontentloaded',timeout:45000});
   const start=performance.now(),outputs=[];
   if(kind==='ours'){
    await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#file').setInputFiles(file);await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
    for(const candidate of isTile?['tile']:['blend','cut','structure','patch','balanced-blend']){
     if(candidate==='balanced-blend'){await p.locator('details').filter({hasText:'Preprocess image'}).locator('summary').click();await p.locator('#equalize').evaluate(e=>{e.value='.85';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});await p.locator('#generate').click();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#maplist button').filter({hasText:/^blend$/}).click()}else if(!isTile)await p.locator('#maplist button').filter({hasText:new RegExp('^'+candidate+'
     const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const dest=root+'/ours-'+repeat+'-'+candidate+'.png';await d.saveAs(dest);outputs.push({candidate,file:dest,bytes:await fs.readFile(dest)});
    }
   }else{
    // Interact only with public, normally available form controls. Never bypass challenge, quota or payment.
    const form=p.locator('form').filter({has:p.locator('input[type=file]')}).first();await form.waitFor();
    const settings=await form.evaluate(form=>{const fields=[...form.elements].map(e=>({tag:e.tagName,type:e.type,name:e.name,value:e.value,checked:e.checked,options:e.tagName==='SELECT'?[...e.options].map(o=>({label:o.text,value:o.value})):null}));const radio=[...form.querySelectorAll('input[type=radio]')];const png=radio.find(e=>/png/i.test(e.value)||/PNG-24/i.test(e.nextSibling?.textContent||'')||/PNG-24/i.test(e.parentElement?.textContent||'')&&!/JPEG/i.test(e.parentElement?.textContent||''));if(!png)throw Error('PNG option ambiguous');png.checked=true;png.dispatchEvent(new Event('change',{bubbles:true}));return {fields,png:png.value}});
    report.referenceForm=settings;
    if(isTile){
     const textFields=form.locator('input[type=text],input[type=number]');const n=await textFields.count();assert.ok(n>=4);await textFields.nth(0).fill('3');await textFields.nth(1).fill('3');await textFields.nth(2).fill('0');await textFields.nth(3).fill('0');
     // The form may resize to input dimensions: choose the explicitly negative option when present.
     const selects=await form.locator('select').all();for(const select of selects){const opts=await select.locator('option').allTextContents();if(opts.some(x=>/original image|original size/i.test(x))){const off=opts.find(x=>/no|not|disable/i.test(x));if(off)await select.selectOption({label:off})}}
    }
    await form.locator('input[type=file]').setInputFiles(file);
    await p.screenshot({path:root+'/reference-form-'+repeat+'.jpg'});
    await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:90000}),form.locator('input[type=submit],button[type=submit]').first().click()]);
    const links=await p.locator('a').evaluateAll(as=>as.map(a=>({text:a.innerText.trim(),url:a.href})));report.referenceLinks=links.filter(a=>/download|processed|texture|result/i.test(a.text)).slice(0,20);
    const matches=links.filter(a=>/download/i.test(a.text)&&/image|texture|result|processed/i.test(a.text)&&!/tile|example/i.test(a.text));const link=matches[0]||links.find(a=>/download/i.test(a.text));if(!link)throw Error('Result download link not found; inspect evidence');
    const response=await p.request.get(link.url,{timeout:60000});assert.ok(response.ok());const bytes=await response.body();assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);const dest=root+'/reference-'+repeat+'.png';await fs.writeFile(dest,bytes);outputs.push({candidate:'reference-default',file:dest,bytes});
   }
   const observations=[];for(const o of outputs){const raw=isTile?await decodeRGBA8(o.bytes):null;const dec=raw||await decode(p,o.bytes);dec.data=new Uint8ClampedArray(dec.data);const stats={width:dec.width,height:dec.height,seam:seamScore(dec)};
    if(isTile){const expected=tile(im,3,3);stats.exactDimensions=dec.width===expected.width&&dec.height===expected.height;if(stats.exactDimensions){let max=0,mismatch=0;for(let i=0;i<dec.data.length;i++){const d=Math.abs(dec.data[i]-expected.data[i]);max=Math.max(max,d);if(d>1)mismatch++}stats.maxPixelError=max;stats.mismatchedComponents=mismatch;stats.sampleMode=raw?'raw RGBA8':'browser canvas';if(kind==='ours'){assert.equal(max,0,'Tiling changed original RGBA samples');assert.ok(raw,'Raw lossless PNG expected')}}}
    else{await fs.writeFile(root+'/'+kind+'-'+repeat+'-'+o.candidate+'-3x3.png',encodePNG(tile(dec,3,3)));stats.sameDimensions=dec.width===w&&dec.height===h;}
    observations.push({candidate:o.candidate,sha256:hash(o.bytes),...stats});}
   report[kind].push({repeat,elapsedMs:Math.round(performance.now()-start),outputs:observations});await p.screenshot({path:root+'/'+kind+'-'+repeat+'.jpg'});
  }catch(e){report[kind].push({repeat,error:String(e.message).slice(0,1200)});try{await p.screenshot({path:root+'/'+kind+'-error-'+repeat+'.jpg'})}catch{}}
  finally{await p.close()}
 }
 const valid=k=>report[k].length===3&&report[k].every(x=>!x.error);
 report.state=valid('ours')&&valid('reference')?'OBSERVED_NOT_VISUALLY_CERTIFIED':'BLOCKED';
}finally{await browser?.close();proc.kill();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.state==='BLOCKED')process.exitCode=1}
)}).click();
     const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const dest=root+'/ours-'+repeat+'-'+candidate+'.png';await d.saveAs(dest);outputs.push({candidate,file:dest,bytes:await fs.readFile(dest)});
    }
   }else{
    // Interact only with public, normally available form controls. Never bypass challenge, quota or payment.
    const form=p.locator('form').filter({has:p.locator('input[type=file]')}).first();await form.waitFor();
    const settings=await form.evaluate(form=>{const fields=[...form.elements].map(e=>({tag:e.tagName,type:e.type,name:e.name,value:e.value,checked:e.checked,options:e.tagName==='SELECT'?[...e.options].map(o=>({label:o.text,value:o.value})):null}));const radio=[...form.querySelectorAll('input[type=radio]')];const png=radio.find(e=>/png/i.test(e.value)||/PNG-24/i.test(e.nextSibling?.textContent||'')||/PNG-24/i.test(e.parentElement?.textContent||'')&&!/JPEG/i.test(e.parentElement?.textContent||''));if(!png)throw Error('PNG option ambiguous');png.checked=true;png.dispatchEvent(new Event('change',{bubbles:true}));return {fields,png:png.value}});
    report.referenceForm=settings;
    if(isTile){
     const textFields=form.locator('input[type=text],input[type=number]');const n=await textFields.count();assert.ok(n>=4);await textFields.nth(0).fill('3');await textFields.nth(1).fill('3');await textFields.nth(2).fill('0');await textFields.nth(3).fill('0');
     // The form may resize to input dimensions: choose the explicitly negative option when present.
     const selects=await form.locator('select').all();for(const select of selects){const opts=await select.locator('option').allTextContents();if(opts.some(x=>/original image|original size/i.test(x))){const off=opts.find(x=>/no|not|disable/i.test(x));if(off)await select.selectOption({label:off})}}
    }
    await form.locator('input[type=file]').setInputFiles(file);
    await p.screenshot({path:root+'/reference-form-'+repeat+'.jpg'});
    await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:90000}),form.locator('input[type=submit],button[type=submit]').first().click()]);
    const links=await p.locator('a').evaluateAll(as=>as.map(a=>({text:a.innerText.trim(),url:a.href})));report.referenceLinks=links.filter(a=>/download|processed|texture|result/i.test(a.text)).slice(0,20);
    const matches=links.filter(a=>/download/i.test(a.text)&&/image|texture|result|processed/i.test(a.text)&&!/tile|example/i.test(a.text));const link=matches[0]||links.find(a=>/download/i.test(a.text));if(!link)throw Error('Result download link not found; inspect evidence');
    const response=await p.request.get(link.url,{timeout:60000});assert.ok(response.ok());const bytes=await response.body();assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);const dest=root+'/reference-'+repeat+'.png';await fs.writeFile(dest,bytes);outputs.push({candidate:'reference-default',file:dest,bytes});
   }
   const observations=[];for(const o of outputs){const raw=isTile?await decodeRGBA8(o.bytes):null;const dec=raw||await decode(p,o.bytes);dec.data=new Uint8ClampedArray(dec.data);const stats={width:dec.width,height:dec.height,seam:seamScore(dec)};
    if(isTile){const expected=tile(im,3,3);stats.exactDimensions=dec.width===expected.width&&dec.height===expected.height;if(stats.exactDimensions){let max=0,mismatch=0;for(let i=0;i<dec.data.length;i++){const d=Math.abs(dec.data[i]-expected.data[i]);max=Math.max(max,d);if(d>1)mismatch++}stats.maxPixelError=max;stats.mismatchedComponents=mismatch;stats.sampleMode=raw?'raw RGBA8':'browser canvas';if(kind==='ours'){assert.equal(max,0,'Tiling changed original RGBA samples');assert.ok(raw,'Raw lossless PNG expected')}}}
    else{await fs.writeFile(root+'/'+kind+'-'+repeat+'-'+o.candidate+'-3x3.png',encodePNG(tile(dec,3,3)));stats.sameDimensions=dec.width===w&&dec.height===h;}
    observations.push({candidate:o.candidate,sha256:hash(o.bytes),...stats});}
   report[kind].push({repeat,elapsedMs:Math.round(performance.now()-start),outputs:observations});await p.screenshot({path:root+'/'+kind+'-'+repeat+'.jpg'});
  }catch(e){report[kind].push({repeat,error:String(e.message).slice(0,1200)});try{await p.screenshot({path:root+'/'+kind+'-error-'+repeat+'.jpg'})}catch{}}
  finally{await p.close()}
 }
 const valid=k=>report[k].length===3&&report[k].every(x=>!x.error);
 report.state=valid('ours')&&valid('reference')?'OBSERVED_NOT_VISUALLY_CERTIFIED':'BLOCKED';
}finally{await browser?.close();proc.kill();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.state==='BLOCKED')process.exitCode=1}
