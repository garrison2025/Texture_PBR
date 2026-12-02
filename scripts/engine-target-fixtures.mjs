import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {highResMaterial,zipBlobs} from '../public/highres.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {rgb} from '../public/engine.mjs';
import {inspectExportPNG,inspectExportZIP} from './export-integrity.mjs';
const root=process.argv[2]||'engine-target-fixtures',width=512,height=512,targets=['unity-standard','unity-urp','unity-hdrp','unreal'],manifest=[];
for(const [category,variant] of [['brick',0],['metal',1]]){
 const direct=structuredMaps(structuredMaterial(category,width,height,42,variant));
 for(const target of targets){
  const dir=path.join(root,target,category);await fs.mkdir(dir,{recursive:true});
  const r=await highResMaterial({category,variant,width,height,seed:42,target}),ref={...direct},records=[];
  // Independent reference from original scalar maps, NOT engineMaps().
  const packed=rgb(width,height),normal=rgb(width,height),packedKey=target==='unreal'?'orm':target==='unity-hdrp'?'mask':'metallicSmoothness';
  for(let i=0;i<width*height;i++){const j=i*4,metal=direct.metallic.data[j],rough=direct.roughness.data[j],ao=direct.ao.data[j];packed.data.set(target==='unreal'?[ao,rough,metal,255]:target==='unity-hdrp'?[metal,ao,255,255-rough]:[metal,0,0,255-rough],j);normal.data.set([direct.normal.data[j],target==='unreal'?255-direct.normal.data[j+1]:direct.normal.data[j+1],direct.normal.data[j+2],direct.normal.data[j+3]],j)}
  ref.normal=normal;ref[packedKey]=packed;assert.deepEqual(Object.keys(r.maps).sort(),Object.keys(ref).sort());assert.equal(r.manifest.export.target,target);assert.equal(r.manifest.export.actualImport,'NOT_RUN');assert.equal(r.manifest.export.sourceNormalConvention,'OpenGL');assert.equal(r.manifest.export.outputNormalConvention,target==='unreal'?'DirectX':'OpenGL');assert.equal(r.manifest.normalConvention,target==='unreal'?'DirectX':'OpenGL');assert.equal(r.manifest.heightBitDepth,16);
  for(const [key,b] of Object.entries(r.maps)){
   const stats=await inspectExportPNG(b,{width,height,key,reference:ref[key]});
   const data=Buffer.from(await b.arrayBuffer()),meta=r.manifest.files[key+'.png'],color=key==='base'?'sRGB':'linear/non-color';assert.equal(meta.colorSpace,color);assert.equal(r.manifest.export.colorSpaces[key],color);assert.equal(meta.bitDepth,key==='height'?16:8);assert.equal(meta.width,width);assert.equal(meta.height,height);assert.equal(meta.bytes,b.size);assert.equal(meta.crc32,stats.pngCRC.toString(16).padStart(8,'0'));await fs.writeFile(path.join(dir,key+'.png'),data);
   records.push({...stats,sha256:createHash('sha256').update(data).digest('hex'),colorSpace:key==='base'?'sRGB':'non-color'});
  }
  const metadata={...r.manifest,sha256:records,actualImport:'NOT_RUN'};const json=JSON.stringify(metadata,null,2);
  await fs.writeFile(path.join(dir,'manifest.json'),json);
  const entries=[...Object.entries(r.maps).map(([key,b])=>[key+'.png',b]),['manifest.json',new Blob([json])]],zip=await zipBlobs(entries);await inspectExportZIP(zip,entries);await fs.writeFile(path.join(dir,'material.zip'),Buffer.from(await zip.arrayBuffer()));
  manifest.push({category,target,records,shader:r.manifest.export.shader,status:'PNG_CHANNEL_AND_ZIP_PASS_ONLY',actualImport:'NOT_RUN'});
 }
}
await fs.writeFile(path.join(root,'fixtures.json'),JSON.stringify({width,height,seed:42,commit:process.env.GITHUB_SHA||null,manifest,scope:'Verified decoded PNG channels, normal convention, CRC/SHA, 16-bit height and ZIP; real engine evidence separate'},null,2));
assert.equal(manifest.length,8);console.log('P0 engine export PASS: 8/8 independent channel, normal direction, color metadata, decoded PNG and ZIP checks. P1 Unity/Unreal actual import NOT_RUN.');
