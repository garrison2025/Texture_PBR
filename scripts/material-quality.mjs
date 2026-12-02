import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {highResMaterial,zipBlobs} from '../public/highres.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {crc32} from '../public/codecs.mjs';
import {seamScore} from '../public/engine.mjs';
const {recipes}=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const evidence=[];const start=performance.now();
// Numerical smoke across 84 recipes and two seeds at a bounded 128px. Not the full 336-case quality gate.
for(const r of recipes)for(const seed of [42,137]){let t=performance.now(),variant=Number(r.id.split('-').at(-1))-1,im=structuredMaterial(r.category,128,128,seed,variant),m=structuredMaps(im);assert.equal(Object.keys(m).length,6);assert.ok(im.heightField.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(im.roughnessField.every(x=>Number.isFinite(x)&&x>=0&&x<=1));evidence.push({id:r.id,seed,size:128,baseCRC:crc32(im.data),edgeDifference:seamScore(im),elapsedMs:Math.round(performance.now()-t)})}
const t=performance.now(),result=await highResMaterial({category:'tile',variant:0,width:4096,height:4096,seed:42,options:{exactLayout:true,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3,fitLayout:true}});const maps=[];for(const [name,blob] of Object.entries(result.maps)){const h=new DataView(await blob.slice(0,33).arrayBuffer());assert.equal(h.getUint32(16),4096);assert.equal(h.getUint32(20),4096);assert.equal(h.getUint8(24),name==='height'?16:8);maps.push({name,width:4096,height:4096,bitDepth:h.getUint8(24),bytes:blob.size})}
const zip=await zipBlobs([...Object.entries(result.maps).map(([k,v])=>[k+'.png',v]),['manifest.json',new Blob([JSON.stringify(result.manifest)])]]);assert.equal(new DataView(await zip.slice(0,4).arrayBuffer()).getUint32(0,true),0x04034b50);await fs.mkdir('quality-results',{recursive:true});await fs.writeFile('quality-results/material-audit.json',JSON.stringify({numericCases:evidence,fullResolution:{...result.manifest,maps,zipBytes:zip.size,elapsedMs:Math.round(performance.now()-t)},environment:{node:process.version,platform:process.platform,arch:process.arch},visualAcceptance:'NOT_RUN',full336:'NOT_RUN',all12Categories4K:'NOT_RUN'},null,2));console.log('168 low-resolution numerical cases and one six-map 4096x4096 export passed in',Math.round(performance.now()-start),'ms; no visual quality claim.');
