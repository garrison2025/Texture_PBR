import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {highResMaterial,zipBlobs} from '../public/highres.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {engineMaps} from '../public/presets.mjs';
import {inspectExportPNG,inspectExportZIP} from './export-integrity.mjs';
const root=process.argv[2]||'engine-target-fixtures',width=512,height=512,targets=['unity-standard','unity-urp','unity-hdrp','unreal'],manifest=[];
for(const [category,variant] of [['brick',0],['metal',1]]){
 const direct=structuredMaps(structuredMaterial(category,width,height,42,variant));
 for(const target of targets){
  const dir=path.join(root,target,category);await fs.mkdir(dir,{recursive:true});
  const r=await highResMaterial({category,variant,width,height,seed:42,target}),ref=engineMaps(direct,target).maps,records=[];
  for(const [key,b] of Object.entries(r.maps)){
   const stats=await inspectExportPNG(b,{width,height,key,reference:ref[key]});
   const data=Buffer.from(await b.arrayBuffer());await fs.writeFile(path.join(dir,key+'.png'),data);
   records.push({...stats,sha256:createHash('sha256').update(data).digest('hex'),colorSpace:key==='base'?'sRGB':'non-color'});
  }
  const metadata={...r.manifest,sha256:records,actualImport:'NOT_RUN'};const json=JSON.stringify(metadata,null,2);
  await fs.writeFile(path.join(dir,'manifest.json'),json);
  const entries=[...Object.entries(r.maps).map(([key,b])=>[key+'.png',b]),['manifest.json',new Blob([json])]],zip=await zipBlobs(entries);await inspectExportZIP(zip,entries);await fs.writeFile(path.join(dir,'material.zip'),Buffer.from(await zip.arrayBuffer()));
  manifest.push({category,target,records,shader:r.manifest.export.shader,status:'PNG_CHANNEL_AND_ZIP_PASS_ONLY',actualImport:'NOT_RUN'});
 }
}
await fs.writeFile(path.join(root,'fixtures.json'),JSON.stringify({width,height,seed:42,commit:process.env.GITHUB_SHA||null,manifest,scope:'Verified decoded PNG channels, normal convention, CRC/SHA, 16-bit height and ZIP; real engine evidence separate'},null,2));
console.log('8/8 target bundles, actual full PNG pixel and ZIP verification. Unity/Unreal actual import NOT_RUN.');
