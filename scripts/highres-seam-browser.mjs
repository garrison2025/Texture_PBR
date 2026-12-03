import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {rgb} from '../public/engine.mjs';
import {png16,pngRGBA8,decodeGray16,decodeRGBA8,crc32} from '../public/codecs.mjs';
const dir='highres-seam-results',w=4096,h=4096;await fs.mkdir(dir,{recursive:true});
const report={commit:process.env.GITHUB_SHA||null,scope:'Actual editor import, candidate-only control, original-pixel worker and exported PNG/ZIP decoded on Chromium Linux. No physical device RAM, GPU or user performance certification.',cases:[],state:'NOT_RUN'};
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const hash=b=>createHash('sha256').update(b).digest('hex'),fieldAt=i=>(10000+(i%65536)*.6)/65535;
function unzip(b){let p=0,entries={};while(b.readUInt32LE(p)===0x04034b50){assert.equal(b.readUInt16LE(p+8),0);const size=b.readUInt32LE(p+18),nl=b.readUInt16LE(p+26),xl=b.readUInt16LE(p+28),start=p+30+nl+xl,name=b.toString('utf8',p+30,p+30+nl),body=b.subarray(start,start+size);assert.equal(crc32(body),b.readUInt32LE(p+14));entries[name]=body;p=start+size}assert.equal(b.readUInt16LE(b.length-12),Object.keys(entries).length);return entries}
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});report.browser=browser.version();
 const prepare=async()=>{const p=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});p.setDefaultTimeout(120000);await p.goto('http://127.0.0.1:4173/seamless-texture-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#repairMode').selectOption('patch');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();return p};
 const finish=async(p,files)=>{await p.locator('#file').setInputFiles(files);await p.locator('#seam-compute-original').waitFor();assert.ok(await p.locator('#download').isDisabled());await p.screenshot({path:dir+'/candidate-'+files.length+'.png'});const start=performance.now();await p.locator('#seam-compute-original').click();await p.locator('#dimensions').filter({hasText:'4096 × 4096 px · ORIGINAL PIXELS'}).waitFor();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.ok(await p.locator('#download').isEnabled());await p.screenshot({path:dir+'/full-'+files.length+'.png'});return Math.round(performance.now()-start)};
 {
  const a=Float32Array.from({length:w*h},(_,i)=>fieldAt(i)),file=dir+'/source-height.png';await fs.writeFile(file,await png16(a,w,h));
  const p=await prepare();try{const elapsedMs=await finish(p,[file]);assert.ok((await p.locator('#dimensions').textContent()).includes('16-bit PNG export'));const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const b=await fs.readFile(await dl.path()),r=await decodeGray16(b);assert.equal(b[24],16);assert.deepEqual([r.width,r.height],[w,h]);const centre=2048*w+2048;assert.ok(Math.abs(r.heightField[centre]-fieldAt(centre))<=1/65535);const distinct=new Set(Array.from({length:65536},(_,i)=>Math.round(r.heightField[w*1024+i]*65535)));assert.ok(distinct.size>256);report.cases.push({kind:'16-bit scalar',elapsedMs,size:[r.width,r.height],bitDepth:16,distinctHeightCodes:distinct.size,bytes:b.length,sha256:hash(b)});}finally{await p.close()}
 }
 {
  const a=rgb(w,h),n=rgb(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,z=64+Math.round(96*x/(w-1)),nx=.2*Math.sin(x/w*6.283185),ny=.17*Math.cos(y/h*6.283185),nz=Math.sqrt(1-nx*nx-ny*ny);a.data[i]=a.data[i+1]=a.data[i+2]=z;a.data[i+3]=255;n.data[i]=(nx*.5+.5)*255;n.data[i+1]=(ny*.5+.5)*255;n.data[i+2]=(nz*.5+.5)*255;n.data[i+3]=255}
  const fa=dir+'/source-base.png',fn=dir+'/source-normal.png';await fs.writeFile(fa,await pngRGBA8(a));await fs.writeFile(fn,await pngRGBA8(n));const p=await prepare();try{await p.locator('#alignedNormal').check();const elapsedMs=await finish(p,[fa,fn]);const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Export aligned patch bundle (ZIP)',exact:true}).click()]);const b=await fs.readFile(await dl.path()),entries=unzip(b),m=JSON.parse(entries['manifest.json']);assert.deepEqual(Object.keys(entries).sort(),['aligned-1.png','manifest.json','patch.png']);assert.equal(m.export.sourcePixels,true);assert.equal(m.export.fullRepair.alignedCount,1);assert.equal(m.export.channels['aligned-1'].kind,'normal');for(const k of ['patch.png','aligned-1.png']){const d=await decodeRGBA8(entries[k]);assert.deepEqual([d.width,d.height],[w,h]);assert.equal(m.crc32[k],crc32(entries[k]).toString(16).padStart(8,'0'));if(k==='aligned-1.png')for(let i=0;i<d.data.length;i+=4*997)assert.ok(Math.abs(Math.hypot(d.data[i]/127.5-1,d.data[i+1]/127.5-1,d.data[i+2]/127.5-1)-1)<.008)}
   report.cases.push({kind:'two aligned 4K maps',elapsedMs,bytes:b.length,sha256:hash(b),manifest:m.export,entries:Object.keys(entries)});}finally{await p.close()}
 }
 report.state='PASS_BROWSER_IMPORT_AND_EXPORT';
}finally{await browser?.close();server.kill();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
