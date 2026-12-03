import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {rgb,seamScore,shadePBRSphere} from '../public/engine.mjs';
import {crc32} from '../public/codecs.mjs';
import {inspectExportPNG,inspectExportZIP} from './export-integrity.mjs';
import {highResMaterial,zipBlobs} from '../public/highres.mjs';
import {encodePNG} from './preview-png.mjs';
const {recipes}=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const category=process.argv[2],selected=recipes.filter(r=>r.category===category);assert.ok(selected.length);
const root='quality-results/'+category;await fs.mkdir(root,{recursive:true});
const records=[],scores=[];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const generatorSources=['recipes.mjs','recipes-extra.mjs','material-shapes.mjs','geometry.mjs','engine.mjs'];
const generatorHash=createHash('sha256');
for(const name of generatorSources)generatorHash.update(await fs.readFile('public/'+name));
const generatorFingerprint=generatorHash.digest('hex');
const commit=/^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA||'')?process.env.GITHUB_SHA:null;
for(const r of selected){
 const variant=Number(r.id.split('-').at(-1))-1;
 for(const seed of [42,137])for(const size of [512,2048]){
  const start=performance.now(),im=structuredMaterial(category,size,size,seed,variant),maps=structuredMaps(im);
  assert.equal(Object.keys(maps).length,6);
  for(const [name,m] of Object.entries(maps)){assert.equal(m.width,size,name);assert.equal(m.height,size,name);assert.equal(m.data.length,size*size*4,name)}
  for(const field of [im.heightField,im.roughnessField,im.aoField,im.metallicField].filter(Boolean)){assert.equal(field.length,size*size);assert.ok(field.every(v=>Number.isFinite(v)&&v>=0&&v<=1))}
  let maxNormalError=0;const n=maps.normal.data;for(let i=0;i<n.length;i+=4){let length=Math.hypot(n[i]/127.5-1,n[i+1]/127.5-1,n[i+2]/127.5-1);maxNormalError=Math.max(maxNormalError,Math.abs(length-1));assert.ok(n[i+2]>=127)}
  assert.ok(maxNormalError<=.008,'Normal quantization exceeded');
  records.push({id:r.id,seed,size,nominalFeatureScale:im.featureScale||null,hashes:Object.fromEntries(Object.entries(maps).map(([k,m])=>[k,crc32(m.data)])),maxNormalError,edgeDifference:seamScore(im),elapsedMs:Math.round(performance.now()-start)});
  if(seed===42&&size===512){
   const small=rgb(192,192);for(let y=0;y<192;y++)for(let x=0;x<192;x++){let i=(Math.floor(y*size/192)*size+Math.floor(x*size/192))*4;small.data.set(im.data.subarray(i,i+4),(y*192+x)*4)}
   const sheet=rgb(576,384);const sphere=shadePBRSphere(maps,192,192);
   function draw(m,x0,y0){for(let y=0;y<m.height;y++)sheet.data.set(m.data.subarray(y*m.width*4,(y+1)*m.width*4),((y+y0)*sheet.width+x0)*4)}
   draw(small,0,0);draw(sphere,0,192);for(let y=0;y<3;y++)for(let x=0;x<3;x++){const tiny=rgb(128,128);for(let j=0;j<128;j++)for(let i=0;i<128;i++){let k=(Math.floor(j*192/128)*192+Math.floor(i*192/128))*4;tiny.data.set(small.data.subarray(k,k+4),(j*128+i)*4)}draw(tiny,192+x*128,y*128)}
   const evidencePNG=encodePNG(sheet);await fs.writeFile(root+'/'+r.id+'.png',evidencePNG);
   const channelSheet=rgb(576,384);for(const [j,key] of ['base','normal','height','roughness','metallic','ao'].entries()){const m=maps[key];for(let y=0;y<192;y++)for(let x=0;x<192;x++){let i=(Math.floor(y*size/192)*size+Math.floor(x*size/192))*4;channelSheet.data.set(m.data.subarray(i,i+4),((Math.floor(j/3)*192+y)*576+j%3*192+x)*4)}}
   const channelPNG=encodePNG(channelSheet);await fs.writeFile(root+'/'+r.id+'-channels.png',channelPNG);scores.push({id:r.id,seed,size,algorithmFingerprint:generatorFingerprint,evidenceSHA256:sha256(evidencePNG),channelEvidenceSHA256:sha256(channelPNG),structure:null,seams:null,scale:null,color:null,normalDirection:null,alignment:null,status:'NOT_REVIEWED',evidence:r.id+'.png',channelEvidence:r.id+'-channels.png',channelOrder:['base','normal','height','roughness','metallic','ao'],sphereMode:'CPU GGX diagnostic using aligned base, normal, roughness, metallic and AO'});
  }
 }
}
const start=performance.now(),four=await highResMaterial({category,variant:0,width:4096,height:4096,seed:42});const maps=[];
for(const [key,blob] of Object.entries(four.maps)){const info=await inspectExportPNG(blob,{width:4096,height:4096,key});if(key==='height')assert.ok(info.uniqueHeightLevels>256,'Height precision collapsed to 8 bits');maps.push(info)}
const entries=[...Object.entries(four.maps).map(([k,v])=>[k+'.png',v]),['manifest.json',new Blob([JSON.stringify(four.manifest)])]];
const zip=await zipBlobs(entries),archive=await inspectExportZIP(zip,entries);
await fs.writeFile(root+'/report.json',JSON.stringify({schema:2,category,commit,generatorFingerprint,numerical:records,fourK:{...four.manifest,maps,archive,elapsedMs:Math.round(performance.now()-start)},visual:scores,environment:{node:process.version,platform:process.platform,arch:process.arch},visualAcceptance:'NOT_REVIEWED',competitorAcceptance:'NOT_RUN'},null,2));
console.log(category+': '+records.length+' 512/2048 numeric cases, six full 4K PNG payloads and ZIP contents verified, '+scores.length+' visual and six-channel sheets generated; human visual review NOT_RUN.');
