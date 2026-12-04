// One-time, actual browser downloads; no physical-device or native-engine claim.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {firefox,webkit} from 'playwright';
import {crc32} from '../public/codecs.mjs';
import {inspectExportPNG,inspectExportZIP} from './export-integrity.mjs';
const name=process.argv[2];assert.ok(['firefox','webkit'].includes(name));
const dir='full-bundle-cross-browser-results',origin='http://127.0.0.1:4173';
const hash=b=>createHash('sha256').update(b).digest('hex');
const report={schema:1,commit:process.env.GITHUB_SHA,engine:name,scope:'Actual hosted browser, 4 GiB/2 CPU container, 390x844 viewport; not physical mobile/GPU. Full 4K PNG/ZIP payload verification; sampled elapsed time, not performance certification.',cases:[],state:'NOT_RUN'};
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
function unzip(b){let p=0,entries=[];while(p+30<=b.length&&b.readUInt32LE(p)===0x04034b50){assert.equal(b.readUInt16LE(p+8),0);const n=b.readUInt16LE(p+26),extra=b.readUInt16LE(p+28),size=b.readUInt32LE(p+18),name=b.toString('utf8',p+30,p+30+n),start=p+30+n+extra,body=b.subarray(start,start+size);assert.equal(body.length,size);assert.equal(crc32(body),b.readUInt32LE(p+14));entries.push([name,new Blob([body])]);p=start+size;}return entries}
try{
 let ready=false;for(let i=0;i<80;i++){try{if((await fetch(origin+'/')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready);
 browser=await ({firefox,webkit}[name]).launch({headless:true});report.version=browser.version();
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,acceptDownloads:true});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(120000);
 await p.addInitScript(()=>{const workers=new Set(),urls=new Set(),W=window.Worker,create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);window.Worker=class extends W{constructor(...args){super(...args);workers.add(this)}terminate(){workers.delete(this);return super.terminate()}};URL.createObjectURL=(...args)=>{const u=create(...args);urls.add(u);return u};URL.revokeObjectURL=u=>{urls.delete(u);return revoke(u)};window.__bundleResources=()=>({workers:workers.size,urls:urls.size})});
 await p.goto(origin+'/textures/brick/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 report.renderer=await p.locator('#renderer-info').textContent();
 await p.locator('.workspace-actions summary').click();await p.locator('#advanced').click();assert.equal(await p.locator('#advanced').getAttribute('aria-pressed'),'true');await p.locator('#exportSize').selectOption('4096');await p.locator('#exportHeight').selectOption('0');await p.locator('#exportMap').selectOption('bundle');
 // Two targets cover distinct packed alpha and DX conventions; repeat exact workload.
 for(const target of ['unity-hdrp','unreal']){
  await p.locator('#engineTarget').selectOption(target);
  const runs=[],key=target==='unreal'?'orm':'mask';
  for(let i=0;i<3;i++){
   const t=performance.now(),[d]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.locator('#highres').click()]);
   const b=await fs.readFile(await d.path()),elapsedMs=performance.now()-t,entries=unzip(b),byName=Object.fromEntries(entries);
   assert.deepEqual(Object.keys(byName).sort(),['ao.png','base.png','height.png','manifest.json','metallic.png','normal.png','roughness.png',key+'.png'].sort());
   await inspectExportZIP(new Blob([b]),entries);
   const m=JSON.parse(await byName['manifest.json'].text());assert.deepEqual([m.width,m.height],[4096,4096]);assert.equal(m.fullResolution,true);assert.equal(m.export.target,target);
   assert.equal(m.normalConvention,target==='unreal'?'DirectX':'OpenGL');
   const maps=[];for(const k of ['base','height','normal','roughness','metallic','ao',key]){
    const blob=byName[k+'.png'],st=await inspectExportPNG(blob,{width:4096,height:4096,key:k});
    assert.equal(m.files[k+'.png'].crc32,st.pngCRC.toString(16).padStart(8,'0'));
    maps.push({...st,sha256:hash(Buffer.from(await blob.arrayBuffer()))});
   }
   await d.delete();await p.waitForFunction(()=>window.__bundleResources().workers===0,{}, {timeout:10000});
   runs.push({elapsedMs,bytes:b.length,sha256:hash(b),maps,resources:await p.evaluate(()=>window.__bundleResources())});
  }
  assert.equal(new Set(runs.map(x=>x.sha256)).size,1);
  report.cases.push({target,runs,repeatStable:true,medianMs:runs.map(x=>x.elapsedMs).sort((a,b)=>a-b)[1]});
 }
 await p.waitForFunction(()=>window.__bundleResources().urls===0,{}, {timeout:15000});
 report.after=await p.evaluate(()=>window.__bundleResources());assert.deepEqual(report.after,{workers:0,urls:0});assert.deepEqual(errors,[]);
 report.state='PASS_HOSTED_FULL_BUNDLE_NOT_PHYSICAL_DEVICE';
}catch(e){report.state='FAIL';report.error=String(e.stack||e);throw e}
finally{await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
