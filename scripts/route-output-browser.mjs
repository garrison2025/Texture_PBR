import fs from 'node:fs/promises';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {crc32} from '../public/codecs.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function validateStoredZIP(bytes){
 const end=bytes.length-22;assert.ok(end>=0);assert.equal(bytes.readUInt32LE(end),0x06054b50);
 const total=bytes.readUInt16LE(end+10);assert.ok(total>0&&total<=128);let p=bytes.readUInt32LE(end+16),offset=0;const entries=[];
 for(let n=0;n<total;n++){
  assert.equal(bytes.readUInt32LE(p),0x02014b50);assert.equal(bytes.readUInt16LE(p+10),0);const size=bytes.readUInt32LE(p+24),crc=bytes.readUInt32LE(p+16),nameLen=bytes.readUInt16LE(p+28),extraLen=bytes.readUInt16LE(p+30),comment=bytes.readUInt16LE(p+32),local=bytes.readUInt32LE(p+42);assert.equal(local,offset);assert.equal(bytes.readUInt32LE(local),0x04034b50);assert.equal(bytes.readUInt16LE(local+8),0);const name=bytes.toString('utf8',p+46,p+46+nameLen),ln=bytes.readUInt16LE(local+26),le=bytes.readUInt16LE(local+28);
  assert.equal(bytes.toString('utf8',local+30,local+30+ln),name);const start=local+30+ln+le,data=bytes.subarray(start,start+size);assert.equal(data.length,size);assert.equal(crc32(data),crc);assert.equal(bytes.readUInt32LE(local+14),crc);entries.push(name);offset=start+size;p+=46+nameLen+extraLen+comment;
 }
 assert.equal(p,end);assert.equal(offset,bytes.readUInt32LE(end+16));assert.equal(new Set(entries).size,total);return entries;
}
export async function verifyDefaultRouteOutputs(p,go,cat){
 const records=[];await p.setViewportSize({width:390,height:844});
 for(const r of cat.routes){
  await go(r.path);const id=r.ids[0];const evidence={path:r.path,featureIds:r.ids,viewport:[390,844],scope:'sample input, default route output; not full feature certification'};
  if(id==='48'){
   await p.locator('#bytes').filter({hasText:'4 MiB'}).waitFor();await p.locator('#w').fill('0');await p.locator('#bytes').filter({hasText:'Dimensions and layers'}).waitFor();await p.locator('#w').fill('2048');await p.locator('#bytes').filter({hasText:'8 MiB'}).waitFor();
   evidence.calculation='4 MiB → invalid dimension rejected → 8 MiB';
  }else{
   if(id==='30'){await p.locator('#blendMode').selectOption('correction');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor()}
   else if(['33','45','46','47'].includes(id)){await p.locator('#download').waitFor();await p.waitForFunction(()=>!document.querySelector('#download')?.disabled)}
   else await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
   const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const bytes=await fs.readFile(await download.path());assert.ok(bytes.length>20);
   if(id==='45'){evidence.zipEntries=validateStoredZIP(bytes);assert.ok(evidence.zipEntries.includes('frames.json'))}
   else{
    assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10],r.path+' PNG signature');
    const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20),decoded=await p.evaluate(async b64=>{const a=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),i=await createImageBitmap(new Blob([a],{type:'image/png'}));try{return [i.width,i.height]}finally{i.close()}},bytes.toString('base64'));
    assert.deepEqual(decoded,[width,height],r.path+' PNG decode dimensions');
    evidence.png={width,height,bitDepth:bytes[24]};if(id==='07')assert.equal(bytes[24],16);
   }
   evidence.export={filename:download.suggestedFilename(),bytes:bytes.length,sha256:hash(bytes)};
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),r.path+' mobile overflow');
  evidence.state='ROUTE_DEFAULT_OUTPUT_PASS';records.push(evidence);
 }
 assert.equal(records.length,40);assert.equal(new Set(records.flatMap(x=>x.featureIds)).size,50);
 const features=cat.features.map(f=>({id:f.id,name:f.name,path:f.path,routeState:records.find(r=>r.path===f.path)?.state||'MISSING',status:'ROUTE_ONLY',note:'Default route output verified; dedicated capability input/parameter/error/reset acceptance remains separate.'}));
 await fs.mkdir('test-results',{recursive:true});await fs.writeFile('test-results/route-output-evidence.json',JSON.stringify({schema:1,commit:process.env.GITHUB_SHA||null,records,features,limitations:'Chromium emulated viewport, default sample output only. Does not certify all 50 feature contracts or physical mobile device.'},null,2));
 console.log('40 route outputs verified, 50 catalog IDs mapped; not a full 50-capability signoff.');
}
