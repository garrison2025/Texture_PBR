// Test only: real research input pinned by verify-balanced-photo-pins.mjs.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {calibratedNormal} from '../public/photometric.mjs';
import {pngRGBA8} from '../public/codecs.mjs';
const root='dir-photometric-inputs',dir='independent-photo-results';
const m=JSON.parse(await fs.readFile(root+'/manifest.json','utf8'));
assert.equal(m.source.license,'CC BY 4.0');
assert.equal(m.source.testOnly,true);
const images=await Promise.all(Array.from({length:4},async(_,i)=>({width:m.width,height:m.height,data:new Uint8ClampedArray(await fs.readFile(root+'/light'+i+'.rgba'))})));
await fs.mkdir(dir,{recursive:true});
const sha=x=>createHash('sha256').update(x).digest('hex');
const cases=[];
for(const encoding of ['linear','srgb'])for(const strict of [false,true]){
 const name=encoding+'-'+(strict?'four':'partial'),runs=[];
 for(let i=0;i<3;i++){
  const start=performance.now(),out=calibratedNormal(images,{...m.params,lightEncoding:encoding,lightRequireFour:strict});
  const elapsedMs=performance.now()-start,png=await pngRGBA8(out.out),confidence=await pngRGBA8(out.confidence);
  await fs.writeFile(dir+'/'+name+'-'+i+'.png',png);
  await fs.writeFile(dir+'/'+name+'-'+i+'-confidence.png',confidence);
  runs.push({elapsedMs,sha256:sha(png),confidenceSHA256:sha(confidence),counts:out.report.counts,invalidReasons:out.report.invalidReasons});
 }
 assert.equal(new Set(runs.map(x=>x.sha256)).size,1);
 assert.equal(new Set(runs.map(x=>x.confidenceSHA256)).size,1);
 cases.push({name,encoding,strict,runs});
}
await fs.writeFile(dir+'/local.json',JSON.stringify({source:m.source,files:m.files,dimensions:[m.width,m.height],inputs:images.map(x=>sha(x.data)),cases},null,2)+'\n');
