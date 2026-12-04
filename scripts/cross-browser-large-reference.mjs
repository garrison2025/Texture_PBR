// Real hosted browser processes, resource-limited container; never physical hardware certification.
import {firefox,webkit} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {rgb} from '../public/engine.mjs';
import {pngRGBA8,decodeRGBA8} from '../public/codecs.mjs';
const name=process.argv[2];assert.ok(['firefox','webkit'].includes(name));
const root='large-browser-results';await fs.mkdir(root,{recursive:true});
const origin='http://127.0.0.1:4173',server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const report={commit:process.env.GITHUB_SHA,engine:name,physicalDevice:false,scope:'Real browser process, Linux resource-limited software/virtual GPU, not mobile hardware or native engine.',cases:[]};
const sha=b=>createHash('sha256').update(b).digest('hex');
try{
 let ready=false;for(let i=0;i<80;i++){try{if((await fetch(origin+'/')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready);
 browser=await ({firefox,webkit}[name]).launch({headless:true});
 report.version=browser.version();
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,acceptDownloads:true});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(120000);
 await p.goto(origin+'/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 await p.locator('#inputMode').selectOption('height');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 report.capabilities=await p.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2'),ext=g?.getExtension('WEBGL_debug_renderer_info');return {userAgent:navigator.userAgent,hardwareConcurrency:navigator.hardwareConcurrency,webgl2:!!g,maxTextureSize:g?.getParameter(g.MAX_TEXTURE_SIZE)??null,renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):null}});
 report.siteRenderer=await p.locator('#renderer-info').textContent();
 for(const size of [512,2048,4096]){
  const im=rgb(size,size),row=new Uint8ClampedArray(size*4);
  for(let x=0;x<size;x++){const a=128+70*Math.sin(2*Math.PI*x/size*9);row.set([a,a,a,255],x*4)}
  for(let y=0;y<size;y++)im.data.set(row,y*row.length);
  const png=Buffer.from(await pngRGBA8(im)),runs=[];
  for(let rep=0;rep<3;rep++){
   const start=performance.now();await p.locator('#file').setInputFiles({name:'same-'+size+'-'+rep+'.png',mimeType:'image/png',buffer:png});
   await p.locator('#dimensions').filter({hasText:size+' × '+size}).waitFor();
   await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
   const [download]=await Promise.all([p.waitForEvent('download',{timeout:120000}),p.locator('#download').click()]);
   const bytes=await fs.readFile(await download.path());
   const elapsedMs=performance.now()-start;assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);
   let normalError=0,decoded=await decodeRGBA8(bytes);
   if(decoded){for(let k=0;k<decoded.data.length;k+=4*67){const a=decoded.data;normalError=Math.max(normalError,Math.abs(Math.hypot(a[k]/127.5-1,a[k+1]/127.5-1,a[k+2]/127.5-1)-1));assert.equal(a[k+3],255)}}
   else{
    const q=await p.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);const a=ctx.getImageData(0,0,c.width,c.height).data;let err=0,bad=0;for(let i=0;i<a.length;i+=4*67){err=Math.max(err,Math.abs(Math.hypot(a[i]/127.5-1,a[i+1]/127.5-1,a[i+2]/127.5-1)-1));if(a[i+3]!==255)bad++}return {w:c.width,h:c.height,err,bad}},bytes.toString('base64'));assert.deepEqual([q.w,q.h,q.bad],[size,size,0]);normalError=q.err;
   }
   assert.ok(normalError<=.012,'Invalid normal length');
   runs.push({elapsedMs,sha256:sha(bytes),bytes:bytes.length,maxNormalLengthError:normalError});
   await download.delete();
  }
  report.cases.push({size,inputSHA256:sha(png),runs,repeatStable:new Set(runs.map(x=>x.sha256)).size===1});
  assert.ok(report.cases.at(-1).repeatStable);
 }
 assert.deepEqual(errors,[]);report.state='PASS_HOSTED_BROWSER_NOT_PHYSICAL_DEVICE';
}catch(e){report.state='FAIL';report.error=String(e.stack||e);throw e}
finally{await browser?.close();server.kill();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
