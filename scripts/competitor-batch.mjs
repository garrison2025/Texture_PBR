import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {rgb} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
import {crc32} from '../public/codecs.mjs';
const root='batch-competitor-results',url='https://cpetry.github.io/NormalMap-Online/',hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(root,{recursive:true});const manifest=[],inputs=[];
for(let i=0;i<20;i++){const bad=i===9,w=97+i*3,h=111+i*5,name='height-'+String(i).padStart(2,'0')+'.png';let bytes;if(bad)bytes=Buffer.from('Deliberately malformed PNG: original test fixture');else{const im=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.round(128+55*Math.sin(x/w*Math.PI*2*(1+i%4))+44*Math.cos(y/h*Math.PI*2));im.data.set([v,v,v,255],(y*w+x)*4)}bytes=encodePNG(im)}const file=root+'/'+name;await fs.writeFile(file,bytes);inputs.push(file);manifest.push({name,w:bad?null:w,h:bad?null:h,bad,sha256:hash(bytes)})}
const report={reference:url,fixtures:manifest,scope:'19 distinct non-square original height PNGs plus one deliberately malformed PNG at position 10; both public batch workflows, three repetitions; bad-input isolation and actual output sizes, naming, hashes, ZIP integrity. Parameters not calibrated. Cancellation and recovery own only unless present in reference UI.',runs:[],state:'NOT_RUN'};
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
function zip(b){let pos=0,files={};while(b.readUInt32LE(pos)===0x04034b50){assert.equal(b.readUInt16LE(pos+8),0);const size=b.readUInt32LE(pos+18),n=b.readUInt16LE(pos+26),extra=b.readUInt16LE(pos+28),name=b.toString('utf8',pos+30,pos+30+n),start=pos+30+n+extra,body=b.subarray(start,start+size);assert.equal(crc32(body),b.readUInt32LE(pos+14));assert.ok(!files[name]);files[name]=body;pos=start+size}assert.equal(b.readUInt16LE(b.length-12),Object.keys(files).length);return files}
function shape(b){assert.deepEqual([...b.subarray(0,8)],[137,80,78,71,13,10,26,10]);return [b.readUInt32BE(16),b.readUInt32BE(20)]}
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 for(let rep=0;rep<3;rep++){const record={rep};report.runs.push(record);
 for(const kind of ['ours','reference']){
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}}),dest=root+'/'+kind+'-'+rep;await fs.mkdir(dest,{recursive:true});page.setDefaultTimeout(30000);
 try{
 await page.goto(kind==='ours'?'http://127.0.0.1:4173/normal-map-generator/':url,{waitUntil:'domcontentloaded',timeout:45000});
 if(kind==='ours'){
 await page.locator('#status').filter({hasText:'Preview ready'}).waitFor();await page.locator('#inputMode').selectOption('batch');await page.locator('#status').filter({hasText:'Batch maps ready'}).waitFor();const start=performance.now();
 await page.locator('#file').setInputFiles(inputs);await page.locator('#status').filter({hasText:'Batch maps ready · 19 input(s) · 1 failed'}).waitFor({timeout:90000});assert.equal(await page.locator('#batch-result option').count(),19);
 const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);const file=dest+'/batch.zip';await dl.saveAs(file);const entries=zip(await fs.readFile(file)),names=Object.keys(entries);assert.equal(names.length,77);const pngs=names.filter(n=>n.endsWith('.png'));assert.equal(pngs.length,76);
 const observed=pngs.map(n=>({name:n,shape:shape(entries[n]),sha256:hash(entries[n])}));for(const f of manifest.filter(x=>!x.bad)){assert.equal(observed.filter(x=>x.shape[0]===f.w&&x.shape[1]===f.h).length,4)}const mf=names.find(n=>n.endsWith('.json'));assert.ok(mf);const metadata=JSON.parse(entries[mf]);assert.ok(JSON.stringify(metadata).includes('height-09.png'));
 const elapsedMs=Math.round(performance.now()-start);
 await page.evaluate(()=>{document.querySelector('#generate').click();document.querySelector('#cancel').click()});assert.ok(await page.locator('#download').isDisabled());await page.locator('#generate').click();await page.locator('#status').filter({hasText:'Batch maps ready · 19 input(s) · 1 failed'}).waitFor({timeout:90000});
 record.ours={elapsedMs,validMaps:76,badInputReported:true,cancelRecovery:true,observed,metadata};
 }else{
 await page.locator('#normal_img').waitFor({state:'visible'});await page.waitForFunction(()=>window.NMO_FileDrop?.height_image?.complete&&window.NMO_NormalMap?.normal_canvas?.width>0);
 for(const id of ['normal_tick','displacement_tick','ambient_tick','specular_tick'])await page.locator('#'+id).check();
 const downloads=[],pending=[];page.on('download',d=>{const index=downloads.length,name=d.suggestedFilename();const v={name,index};downloads.push(v);pending.push((async()=>{try{const f=dest+'/'+index+'-'+name.replace(/[^a-zA-Z0-9_.-]/g,'_');await d.saveAs(f);const b=await fs.readFile(f);v.shape=shape(b);v.sha256=hash(b)}catch(e){v.error=String(e.message)}})())});
 // Observe the existing batch promise without changing inputs or processing.
 await page.evaluate(()=>{const obj=window.NMO_FileDrop,original=obj.processBatchFiles;window.__batchObserved={state:'waiting'};obj.processBatchFiles=async function(...args){try{await original.apply(this,args);window.__batchObserved={state:'complete'}}catch(e){window.__batchObserved={state:'error',message:String(e)};throw e}}});
 const start=performance.now();await page.locator('#select_multiple_height_files').setInputFiles(inputs);let completed=true;try{await page.waitForFunction(()=>['complete','error'].includes(window.__batchObserved?.state),{},{timeout:120000})}catch{completed=false}
 await page.waitForTimeout(1500);await Promise.all(pending);const status=await page.evaluate(()=>window.__batchObserved);
 const observed=downloads.map(x=>({...x}));let valid=0,wrong=0,badExports=0;for(const x of observed){const f=manifest.find(f=>x.name.startsWith(f.name.replace('.png','')+'_'));if(f?.bad)badExports++;else if(f&&x.shape?.[0]===f.w&&x.shape?.[1]===f.h)valid++;else wrong++}
 record.reference={elapsedMs:Math.round(performance.now()-start),completed,status,downloads:observed.length,validMaps:valid,wrongOrUnknown:wrong,badInputExports:badExports,observed,cancelAvailable:await page.getByRole('button',{name:/cancel/i}).count()>0,settings:['normal','displacement','ambient','specular']};
 }
 await page.screenshot({path:dest+'/ui.jpg'});
 }catch(e){record[kind]={error:String(e.message).slice(0,1200)};try{await page.screenshot({path:dest+'/error.jpg'})}catch{}}
 finally{await page.close()}
 }}
 report.state=report.runs.length===3&&report.runs.every(r=>r.ours?.validMaps===76&&r.reference?.completed===true&&r.reference.downloads>=1)?'OBSERVED_BATCH_ERROR_HANDLING':'BLOCKED';
}finally{await browser?.close();server.kill();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.state==='BLOCKED')process.exitCode=1}
