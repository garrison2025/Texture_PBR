import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {rgb} from '../public/engine.mjs';
import {decodeRGBA8,crc32} from '../public/codecs.mjs';
import {encodePNG} from './preview-png.mjs';
import {inspectExportPNG,inspectExportZIP} from './export-integrity.mjs';
const dir='ao-zip-results',origin='http://127.0.0.1:4173',w=2048;
const report={schema:1,commit:process.env.GITHUB_SHA,scope:'Real CI browser worker and downloaded files; no physical device or latency threshold for AO/ZIP under V2.3 §5.6.',cpu:os.cpus()[0]?.model,ram:os.totalmem(),logicalCores:os.cpus().length,rows:[],state:'NOT_RUN'};
const hash=b=>createHash('sha256').update(b).digest('hex');
const stat=a=>{const s=[...a].sort((x,y)=>x-y);return {min:s[0],median:s[1],max:s[2],samples:a}};
const im=rgb(w,w);for(let y=0;y<w;y++)for(let x=0;x<w;x++){const g=Math.round(128+50*Math.sin(x/w*20*Math.PI)+50*Math.cos(y/w*14*Math.PI));im.data.set([g,g,g,255],(y*w+x)*4)}
const png=encodePNG(im);
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
function unzip(b){let p=0,entries=[];while(p+30<=b.length&&b.readUInt32LE(p)===0x04034b50){assert.equal(b.readUInt16LE(p+8),0);const n=b.readUInt16LE(p+26),extra=b.readUInt16LE(p+28),size=b.readUInt32LE(p+18),name=b.toString('utf8',p+30,p+30+n),start=p+30+n+extra,body=b.subarray(start,start+size);assert.equal(body.length,size);assert.equal(crc32(body),b.readUInt32LE(p+14));entries.push([name,new Blob([body])]);p=start+size;}return entries}
try{
 let ready=false;for(let i=0;i<90;i++){try{if((await fetch(origin+'/')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready);
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 for(const profile of [{name:'desktop-ci',viewport:{width:1440,height:960},isMobile:false,hasTouch:false},{name:'mobile-emulated-ci',viewport:{width:390,height:844},isMobile:true,hasTouch:true}]){
 const context=await browser.newContext({viewport:profile.viewport,isMobile:profile.isMobile,hasTouch:profile.hasTouch,acceptDownloads:true});try{
 const p=await context.newPage();p.setDefaultTimeout(120000);const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/ao-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const ao=[];for(let i=0;i<3;i++){const t=performance.now();await p.locator('#file').setInputFiles({name:'ao-height.png',mimeType:'image/png',buffer:png});await p.locator('#dimensions').filter({hasText:'2048 × 2048'}).waitFor();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();const readyMs=performance.now()-t;const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const b=await fs.readFile(await d.path()),totalMs=performance.now()-t;const result=await decodeRGBA8(b);let min=255,max=0;if(result){assert.deepEqual([result.width,result.height],[w,w]);for(let k=0;k<result.data.length;k+=4){const a=result.data;assert.equal(a[k],a[k+1]);assert.equal(a[k],a[k+2]);assert.equal(a[k+3],255);min=Math.min(min,a[k]);max=Math.max(max,a[k])}}else{const check=await p.evaluate(async base64=>{const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const a=ctx.getImageData(0,0,c.width,c.height).data;let min=255,max=0,mismatch=0;for(let i=0;i<a.length;i+=4){if(a[i]!==a[i+1]||a[i]!==a[i+2]||a[i+3]!==255)mismatch++;min=Math.min(min,a[i]);max=Math.max(max,a[i])}return {width:c.width,height:c.height,min,max,mismatch}},b.toString('base64'));assert.deepEqual([check.width,check.height,check.mismatch],[w,w,0]);min=check.min;max=check.max}assert.ok(min<max);ao.push({readyMs,totalMs,bytes:b.length,sha256:hash(b),min,max});await d.delete()}
 assert.equal(new Set(ao.map(x=>x.sha256)).size,1);report.rows.push({profile:profile.name,case:'2K-AO',inputSHA256:hash(png),runs:ao,readyMs:stat(ao.map(x=>x.readyMs)),totalMs:stat(ao.map(x=>x.totalMs)),repeatStable:true});
 if(!profile.isMobile){
 await p.goto(origin+'/textures/brick/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#advanced').click();await p.locator('#exportSize').selectOption('4096');await p.locator('#exportHeight').selectOption('0');await p.locator('#exportMap').selectOption('bundle');await p.locator('#engineTarget').selectOption('generic');
 const bundles=[];for(let i=0;i<3;i++){
 const t=performance.now();const [d]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.locator('#highres').click()]);const b=await fs.readFile(await d.path()),elapsedMs=performance.now()-t;
 const entries=unzip(b),byName=Object.fromEntries(entries);assert.deepEqual(Object.keys(byName).sort(),['ao.png','base.png','height.png','manifest.json','metallic.png','normal.png','roughness.png']);assert.equal(entries.length,7);await inspectExportZIP(new Blob([b]),entries);
 const m=JSON.parse(await byName['manifest.json'].text());assert.deepEqual([m.width,m.height],[4096,4096]);assert.equal(m.fullResolution,true);assert.equal(m.export.target,'generic');
 const maps=[];for(const key of ['base','height','normal','roughness','metallic','ao']){const blob=byName[key+'.png'],s=await inspectExportPNG(blob,{width:4096,height:4096,key});assert.equal(m.files[key+'.png'].crc32,s.pngCRC.toString(16).padStart(8,'0'));maps.push({...s,sha256:hash(Buffer.from(await blob.arrayBuffer()))})}
 bundles.push({elapsedMs,bytes:b.length,sha256:hash(b),maps});await d.delete()}
 assert.equal(new Set(bundles.map(x=>x.sha256)).size,1);report.rows.push({profile:profile.name,case:'4K-six-map-ZIP',runs:bundles,elapsedMs:stat(bundles.map(x=>x.elapsedMs)),repeatStable:true});
 }else report.rows.push({profile:profile.name,case:'4K-mobile',state:'NOT_RUN_PHYSICAL_DEVICE_REQUIRED'});
 assert.deepEqual(errors,[]);
 }finally{await context.close()}}
 report.state='OBSERVED_CI';
}catch(e){report.state='FAIL';report.error=String(e.stack||e);throw e}finally{await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2))}
