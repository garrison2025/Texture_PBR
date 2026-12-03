import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {stripTypeScriptTypes} from 'node:module';
import {pathToFileURL} from 'node:url';
import {MaterialProject,SLOTS} from '../public/project.mjs';
import {rgb,shadePBRSphere} from '../public/engine.mjs';
import {structuredMaterial} from '../public/recipes.mjs';
import {encodePNG} from './preview-png.mjs';
import {decodeRGBA8,png16,decodeGray16,zipStore,crc32} from '../public/codecs.mjs';
const rev='d3e6041b4777fa2c692d72329a35caefe706b1a1',reference='https://github.com/dev-doshi/materialililil',root='independent-pbr-results',tmp=await fs.mkdtemp(path.join(os.tmpdir(),'pbr-reference-'));
const sha=b=>createHash('sha256').update(b).digest('hex'),gitHash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const sources=[['src/types/maps.ts','5aa9caff6373efff2ee801c1a4426476fd4b1182','maps.mjs'],['src/engine/algorithms.ts','ed358be86fcfa300e7c0e0e4a7c7769e93f08859','algorithms.mjs'],['src/engine/mapGenerators.ts','9e9cf1772018b4ba2d469bbcd29a6ffe9721a12b','mapGenerators.mjs']];
await fs.mkdir(root,{recursive:true});
const report={schema:1,commit:process.env.GITHUB_SHA||null,reference,referenceRevision:rev,license:'MIT, copyright 2026 Dev Doshi',state:'NOT_RUN',sources:[],fixtures:[],scope:'Supplemental independent open-source algorithm comparator, not original Materialize or reference UI/export. Pinned source modules executed in temporary test directory, no reference code shipped. Same original opaque RGBA8 input bytes and dimensions. Defaults differ and outputs inferred, not measured physical maps. Six common channels; same test-only PNG encoder and sphere renderer, local actual project generation and native height encoding. Timings exclude UI/encoding and are not equivalent quality claims.'};
try{
 for(const [src,gitBlob,dest] of sources){
  const r=await fetch('https://raw.githubusercontent.com/dev-doshi/materialililil/'+rev+'/'+src,{signal:AbortSignal.timeout(20000)});assert.equal(r.status,200);const raw=Buffer.from(await r.arrayBuffer());assert.ok(raw.length<100000);assert.equal(gitHash(raw),gitBlob);
  report.sources.push({src,gitBlob,sha256:sha(raw)});
  let code=raw.toString('utf8').replace('import { MapType, MapParams, DEFAULT_PARAMS } from "@/types/maps";','import { MapType, DEFAULT_PARAMS } from "./maps.mjs";').replace('from "./algorithms";','from "./algorithms.mjs";');
  await fs.writeFile(path.join(tmp,dest),stripTypeScriptTypes(code,{mode:'transform'}));
 }
 globalThis.ImageData=class{constructor(a,b,c){if(typeof a==='number'){this.width=a;this.height=b;this.data=new Uint8ClampedArray(a*b*4)}else{this.data=a;this.width=b;this.height=c}assert.equal(this.data.length,this.width*this.height*4)}};
 const {generateMap}=await import(pathToFileURL(path.join(tmp,'mapGenerators.mjs'))),{MapType,getMapDefaults}=await import(pathToFileURL(path.join(tmp,'maps.mjs')));
 const keys={base:MapType.Diffuse,height:MapType.Height,normal:MapType.Normal,roughness:MapType.Roughness,metallic:MapType.Metallic,ao:MapType.AO},defaults=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,getMapDefaults(v)]));
 const w=257,h=263,flat=rgb(w,h),sine=rgb(w,h),brick=structuredMaterial('brick',w,h,42,0);
 for(let i=0;i<w*h;i++){flat.data.set([105,105,105,255],i*4);const x=i%w,y=Math.floor(i/w),q=Math.round(128+48*Math.sin(2*Math.PI*x/w*4)+36*Math.cos(2*Math.PI*y/h*3));sine.data.set([q,q,q,255],i*4)}
 const stats=(maps,source)=>{
  const out={};for(const [k,m] of Object.entries(maps)){
   assert.equal(m.width,w);assert.equal(m.height,h);assert.equal(m.data.length,w*h*4);let min=255,max=0,total=0,alpha=0,unitError=0,rgbMismatch=0;const d=m.data;
   for(let i=0;i<d.length;i+=4){min=Math.min(min,d[i]);max=Math.max(max,d[i]);total+=d[i];if(d[i+3]!==255)alpha++;if(d[i]!==d[i+1]||d[i]!==d[i+2])rgbMismatch++;if(k==='normal')unitError=Math.max(unitError,Math.abs(Math.hypot(d[i]/127.5-1,d[i+1]/127.5-1,d[i+2]/127.5-1)-1))}
   out[k]={min,max,mean:total/(w*h),nonOpaque:alpha,rgbMismatch,maxNormalUnitError:k==='normal'?unitError:null};if(!['base','normal'].includes(k))assert.equal(rgbMismatch,0);
  }
  let abs=0;for(let i=0;i<source.data.length;i+=4)for(let c=0;c<3;c++)abs+=Math.abs(maps.base.data[i+c]-source.data[i+c]);out.base.meanAbsoluteSourceChange=abs/(w*h*3);
  // Compare normals to each product's own exported height gradient direction.
  // Strength and Y convention are deliberately not fitted or selected post hoc.
  let n=0,agreeX=0,agreeYGL=0,agreeYDX=0,countX=0,countY=0;const f=maps.height.heightField,hh=(x,y)=>f?f[y*w+x]:maps.height.data[(y*w+x)*4]/255,d=maps.normal.data;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const dx=hh(x+1,y)-hh(x-1,y),dy=hh(x,y+1)-hh(x,y-1),i=(y*w+x)*4,nx=d[i]/127.5-1,ny=d[i+1]/127.5-1;
   if(Math.abs(dx)>.015){countX++;if(Math.sign(nx)===Math.sign(-dx))agreeX++}
   if(Math.abs(dy)>.015){countY++;if(Math.sign(ny)===Math.sign(dy))agreeYGL++;if(Math.sign(ny)===Math.sign(-dy))agreeYDX++}n++;
  }out.normal.direction={sampled:n,eligibleX:countX,eligibleY:countY,agreeX:countX?agreeX/countX:null,agreeYGL:countY?agreeYGL/countY:null,agreeYDX:countY?agreeYDX/countY:null};
  return out;
 };
 for(const [name,input] of [['flat-dielectric',flat],['periodic-height',sine],['brick-color',brick]]){
  const png=encodePNG(input),decoded=await decodeRGBA8(png);assert.deepEqual(decoded.data,input.data);await fs.writeFile(root+'/'+name+'-input.png',png);
  const item={name,source:'Original deterministic synthetic fixture; no external textures',inputSHA256:sha(png),size:[w,h],runs:{ours:[],reference:[]}};report.fixtures.push(item);
  for(let rep=0;rep<3;rep++)for(const kind of ['ours','reference']){
   const start=performance.now();let maps,manifest,lockPreserved=null;
   if(kind==='ours'){
    const project=new MaterialProject();project.newBase(decoded);project.recalculate(3);project.assertComplete();const n=sha(project.slots.normal.image.data);project.lock('normal',true);project.recalculate(3,['roughness']);project.assertComplete();lockPreserved=sha(project.slots.normal.image.data)===n;assert.ok(lockPreserved);
    maps=project.images();manifest=project.manifest();
   }else maps=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,generateMap(v,new ImageData(new Uint8ClampedArray(decoded.data),w,h),defaults[k])]));
   const computeMs=performance.now()-start,metrics=stats(maps,input),files={},entries={};
   for(const k of SLOTS){const m=maps[k],b=k==='height'&&m.heightField?Buffer.from(await png16(m.heightField,w,h)):encodePNG(m);
    const check=b[24]===16?await decodeGray16(b):await decodeRGBA8(b);assert.equal(check.width,w);assert.equal(check.height,h);if(b[24]===8)assert.deepEqual(check.data,m.data);else for(let i=0;i<w*h;i++)assert.ok(Math.abs(check.heightField[i]-m.heightField[i])<=.5/65535+1e-7);
    const file=name+'-'+kind+'-'+rep+'-'+k+'.png';await fs.writeFile(root+'/'+file,b);files[k]={file,sha256:sha(b),width:w,height:h,bitDepth:b[24]};entries[k+'.png']=b;
   }
   if(rep===0)await fs.writeFile(root+'/'+name+'-'+kind+'-sphere.png',encodePNG(shadePBRSphere(maps,384,384,{repeat:2})));
   item.runs[kind].push({rep,computeMs,lockPreserved,files,metrics,manifest:kind==='ours'?manifest:null,settings:kind==='ours'?{strength:3}:defaults});
  }
  for(const kind of ['ours','reference'])for(const k of SLOTS)assert.equal(new Set(item.runs[kind].map(x=>x.files[k].sha256)).size,1);
  for(const k of ['ours','reference']){const times=item.runs[k].map(x=>x.computeMs).sort((a,b)=>a-b);item[k+'MedianMs']=times[1]}
 }
 report.state='OBSERVED_6_CHANNELS_NOT_FULL_COMPETITOR_CERTIFICATION';
}finally{await fs.rm(tmp,{recursive:true,force:true});await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log('PBR_COMPARISON '+JSON.stringify({state:report.state,fixtures:report.fixtures.map(x=>({name:x.name,ours:x.runs.ours[0]?.metrics,reference:x.runs.reference[0]?.metrics,oursMedianMs:x.oursMedianMs,referenceMedianMs:x.referenceMedianMs}))}));}
