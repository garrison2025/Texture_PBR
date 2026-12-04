import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {crc32} from '../public/codecs.mjs';
import {visualEvidenceDigest} from './material-evidence.mjs';
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8'));
const sourceRun=Number(process.env.MATERIAL_SOURCE_RUN||release.evidence.visualImageManifest?.sourceRun);
const auditCommit=process.env.MATERIAL_AUDIT_COMMIT||release.evidence.lastCompleteMaterialAudit?.commit;
const hashInput=createHash('sha256');
for(const name of ['recipes.mjs','recipes-extra.mjs','material-shapes.mjs','geometry.mjs','engine.mjs'])hashInput.update(await fs.readFile('public/'+name));
const fingerprint=hashInput.digest('hex'),existing=process.env.MATERIAL_SOURCE_RUN?null:release.evidence.visualImageManifest;
assert.ok(Number.isSafeInteger(sourceRun)&&sourceRun>0,'Invalid material source run');
assert.match(auditCommit||'',/^[a-f0-9]{40}$/);
if(existing){assert.equal(existing.sourceRun,sourceRun);assert.equal(existing.algorithmFingerprint,fingerprint);}
const manifest={state:'VERIFIED_IMAGE_DIGESTS',sourceRun,algorithmFingerprint:fingerprint,recipeCount:catalog.recipes.length,imageDigest:existing?.imageDigest||null};
const audit={commit:auditCommit},root='retrieved-material',rows=[],visual=[];
const hash=b=>createHash('sha256').update(b).digest('hex');
const percentile=(a,q)=>{const sorted=[...a].sort((x,y)=>x-y);return sorted[Math.min(sorted.length-1,Math.floor(sorted.length*q))]};
function independentNormal(field,w,h,x,y){
 const get=(a,b)=>field[((b%h+h)%h)*w+(a%w+w)%w];
 // Direct independent convolution from Scharr kernel matrices; +Y in tangent space follows the product contract.
 const kx=[[-3,0,3],[-10,0,10],[-3,0,3]],ky=[[-3,-10,-3],[0,0,0],[3,10,3]];
 let gx=0,gy=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++){const a=get(x+j-1,y+i-1);gx+=a*kx[i][j];gy+=a*ky[i][j]}
 const n=[-gx*3*w/16384,gy*3*h/16384,1],l=Math.hypot(...n);return n.map(v=>v/l);
}
function neighborStats(im){
 const {width:w,height:h,data:d}=im,delta=(a,b)=>{let s=0;for(let k=0;k<3;k++)s+=Math.abs(d[a*4+k]-d[b*4+k]);return s/(3*255)},horizontal=[],vertical=[],innerX=[],innerY=[];
 for(let y=0;y<h;y++){horizontal.push(delta(y*w,y*w+w-1));for(let x=1;x<w;x+=17)innerX.push(delta(y*w+x,y*w+x-1))}
 for(let x=0;x<w;x++){vertical.push(delta(x,(h-1)*w+x));for(let y=1;y<h;y+=17)innerY.push(delta(y*w+x,(y-1)*w+x))}
 const stat=(a,b)=>({wrapMean:a.reduce((s,v)=>s+v,0)/a.length,interiorMean:b.reduce((s,v)=>s+v,0)/b.length,wrapP95:percentile(a,.95),interiorP95:percentile(b,.95)});
 return {horizontal:stat(horizontal,innerX),vertical:stat(vertical,innerY)};
}
for(const category of [...new Set(catalog.recipes.map(x=>x.category))]){
 const dir=root+'/material-evidence-'+category+'/'+category,report=JSON.parse(await fs.readFile(dir+'/report.json','utf8'));
 assert.equal(report.category,category);assert.equal(report.commit,audit.commit);assert.equal(report.generatorFingerprint,manifest.algorithmFingerprint);
 for(const v of report.visual){assert.equal(hash(await fs.readFile(dir+'/'+v.evidence)),v.evidenceSHA256);assert.equal(hash(await fs.readFile(dir+'/'+v.channelEvidence)),v.channelEvidenceSHA256);visual.push(v)}
 const recipes=catalog.recipes.filter(x=>x.category===category);
 assert.equal(report.numerical.length,recipes.length*4);
 assert.deepEqual(report.visual.map(v=>v.id).sort(),recipes.map(r=>r.id).sort());
 for(const r of recipes)for(const seed of [42,137])for(const size of [512,2048])assert.equal(report.numerical.filter(v=>v.id===r.id&&v.seed===seed&&v.size===size).length,1,r.id+' missing or duplicate audit combination');
 for(const r of recipes){
  const w=512,h=512,seed=42,variant=Number(r.id.split('-').at(-1))-1,im=structuredMaterial(category,w,h,seed,variant),maps=structuredMaps(im),record=report.numerical.find(x=>x.id===r.id&&x.seed===seed&&x.size===512);
  assert.ok(record,r.id);assert.deepEqual(Object.keys(maps).sort(),['ao','base','height','metallic','normal','roughness']);
  for(const [k,v] of Object.entries(maps)){assert.equal(v.width,w);assert.equal(v.height,h);assert.equal(crc32(v.data),record.hashes[k],r.id+' '+k+' source bytes no longer match audited PNG generation')}
  assert.equal(maps.base,im);assert.equal(maps.height.heightField,im.heightField);
  const fields={height:im.heightField,roughness:im.roughnessField,metallic:im.metallicField||new Float32Array(w*h),ao:im.aoField},maxScalarErrors={};
  for(const [k,a] of Object.entries(fields)){assert.equal(a.length,w*h);const d=maps[k].data;let max=0;for(let i=0;i<a.length;i++){const z=Math.round(a[i]*255);assert.ok(Number.isFinite(a[i])&&a[i]>=0&&a[i]<=1);for(let c=0;c<3;c++)max=Math.max(max,Math.abs(d[i*4+c]-z));assert.equal(d[i*4+3],255)}assert.ok(max<=1,r.id+' '+k+' mismatched scalar position');maxScalarErrors[k]=max}
  const angular=[],border=[],n=maps.normal.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const edge=x===0||y===0||x===w-1||y===h-1;if(!edge&&(x%11||y%13))continue;const p=(y*w+x)*4,ref=independentNormal(im.heightField,w,h,x,y),obs=[0,1,2].map(k=>n[p+k]/127.5-1),len=Math.hypot(...obs);assert.equal(n[p+3],255);assert.ok(len>.99&&len<1.01);const error=Math.acos(Math.max(-1,Math.min(1,obs.reduce((s,v,i)=>s+v*ref[i],0)/len)))*180/Math.PI;assert.ok(error<=1,r.id+' normal coordinate/angular error '+error);angular.push(error);if(edge)border.push(error)}
  const channels=Object.fromEntries(Object.entries(maps).map(([k,v])=>[k,neighborStats(v)]));
  rows.push({id:r.id,seed,size:w,sourceCRC32:record.hashes,scalarPixelsChecked:4*w*h,maxScalarErrors,normalSamples:angular.length,wrappedBorderSamples:border.length,normalP95Degrees:percentile(angular,.95),normalMaxDegrees:Math.max(...angular),borderP95Degrees:percentile(border,.95),channelNeighborStats:channels,nominalCoverageMm:im.coverageMm||null,nominalFeatureScale:im.featureScale||null,physicalOrVisualSignoff:false});
 }
}
assert.equal(rows.length,84);assert.equal(visual.length,84);assert.equal(new Set(visual.map(v=>v.id)).size,84);
const digest=visualEvidenceDigest(visual);assert.match(digest||'',/^[a-f0-9]{64}$/);if(existing)assert.equal(digest,manifest.imageDigest);manifest.imageDigest=digest;
await fs.mkdir('alignment-results',{recursive:true});
await fs.writeFile('alignment-results/candidate-manifest.json',JSON.stringify({...manifest,auditCommit,scope:'Independently verified archived image hashes and current coordinate contract; not visual quality signoff.'},null,2));
await fs.writeFile('alignment-results/visual-review-template.json',JSON.stringify({schema:1,algorithmFingerprint:manifest.algorithmFingerprint,sourceRun:manifest.sourceRun,records:visual.map(v=>({id:v.id,status:'NOT_REVIEWED',algorithmFingerprint:manifest.algorithmFingerprint,evidenceSHA256:v.evidenceSHA256,channelEvidenceSHA256:v.channelEvidenceSHA256}))},null,2));await fs.writeFile('alignment-results/report.json',JSON.stringify({schema:1,state:'PASS_CURRENT_COORDINATE_AND_ENCODING_CONTRACT',testedCommit:process.env.GITHUB_SHA||null,sourceRun:manifest.sourceRun,algorithmFingerprint:manifest.algorithmFingerprint,imageDigest:manifest.imageDigest,recipeCount:rows.length,scalarPixelsChecked:rows.reduce((s,r)=>s+r.scalarPixelsChecked,0),normalSamples:rows.reduce((s,r)=>s+r.normalSamples,0),maxNormalDegrees:Math.max(...rows.map(r=>r.normalMaxDegrees)),maxScalarLSB:Math.max(...rows.flatMap(r=>Object.values(r.maxScalarErrors))),scope:'Same 84 seed-42 512px original byte outputs; every scalar pixel checked against its coordinate in original fields; independent Scharr convolution sampled interiors and all wrap edges; all 168 archived PNG hashes verified. Boundary metrics observed, not perceptual pass. No measured material, human appearance or physical-device claim.',rows},null,2));console.log('CURRENT_ALIGNMENT_PASS '+JSON.stringify({recipes:rows.length,normalSamples:rows.reduce((s,r)=>s+r.normalSamples,0),maxNormalDegrees:Math.max(...rows.map(r=>r.normalMaxDegrees)),scalarPixelsChecked:rows.reduce((s,r)=>s+r.scalarPixelsChecked,0),imageDigest:manifest.imageDigest}));
