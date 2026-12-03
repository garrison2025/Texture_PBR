import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {calibratedNormal,DIRECTIONS} from '../public/photometric.mjs';
import {rgb} from '../public/engine.mjs';
const root='dir-photometric-inputs',outDir='dir-photometric-results',manifest=JSON.parse(await fs.readFile(root+'/manifest.json','utf8')),w=manifest.width,h=manifest.height;
const images=await Promise.all(Array.from({length:4},async(_,i)=>({width:w,height:h,data:new Uint8ClampedArray(await fs.readFile(root+'/light'+i+'.rgba'))})));
const mask=await fs.readFile(root+'/mask.u8'),truth=await fs.readFile(root+'/truth.f32');
const shifts=[[0,0],[2.35,-1.15],[-1.6,2.2],[.75,.55]];
const clamp=x=>Math.min(1,Math.max(0,x)),linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function translate(im,[dx,dy],encoding){
 if(dx===0&&dy===0)return im;
 const out=rgb(w,h),a=im.data,b=out.data,decode=encoding==='linear'?x=>x:linear,encode=encoding==='linear'?x=>x:srgb;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const X=x-dx,Y=y-dy,j=(y*w+x)*4,x0=Math.floor(X),y0=Math.floor(Y),fx=X-x0,fy=Y-y0;
  if(x0<0||y0<0||x0+1>=w||y0+1>=h)continue;
  const taps=[[(y0*w+x0)*4,(1-fx)*(1-fy)],[(y0*w+x0+1)*4,fx*(1-fy)],[((y0+1)*w+x0)*4,(1-fx)*fy],[((y0+1)*w+x0+1)*4,fx*fy]].filter(t=>t[1]>0);
  if(taps.some(([i])=>a[i+3]<250||Math.max(a[i],a[i+1],a[i+2])>=254))continue;
  for(let c=0;c<3;c++)b[j+c]=Math.round(clamp(encode(taps.reduce((s,[i,t])=>s+t*decode(a[i+c]/255),0)))*255);
  b[j+3]=255;
 }
 return out;
}
const normal=(r,x,y)=>{const c=r.report.crop;if(x<c.x||y<c.y||x>=c.x+c.width||y>=c.y+c.height)return null;const i=((y-c.y)*c.width+x-c.x)*4,d=r.out.data;if(!d[i+3])return null;const n=[d[i]/127.5-1,d[i+1]/127.5-1,d[i+2]/127.5-1],l=Math.hypot(...n);return n.map(v=>v/l)};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0)/Math.hypot(...b))))*180/Math.PI;
const summary=a=>{a.sort((x,y)=>x-y);return {n:a.length,mean:a.length?a.reduce((s,v)=>s+v,0)/a.length:null,p95:a.length?a[Math.min(a.length-1,Math.floor(.95*a.length))]:null}};
const rows=[];
for(const encoding of ['linear','srgb']){
 const p={...manifest.params,lightEncoding:encoding},base=calibratedNormal(images,p),strict=calibratedNormal(images,{...p,lightRequireFour:true}),shifted=images.map((im,i)=>translate(im,shifts[i],encoding)),offsets=Object.fromEntries(DIRECTIONS.flatMap((d,i)=>[[d+'DX',shifts[i][0]],[d+'DY',shifts[i][1]]])),
  naive=calibratedNormal(shifted,p),corrected=calibratedNormal(shifted,{...p,...offsets});
 const all={base,strict,naive,corrected},metrics=Object.fromEntries(Object.keys(all).map(k=>[k,{errors:[],valid:0}]));
 const rawDrift=[],correctedDrift=[],naiveTruth=[],correctedTruth=[],baselineTruth=[];let truthCount=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(!mask[i])continue;truthCount++;
  const n=[0,1,2].map(c=>truth.readFloatLE(i*12+c*4)),pred=Object.fromEntries(Object.entries(all).map(([k,r])=>[k,normal(r,x,y)]));
  for(const [k,v] of Object.entries(pred))if(v){metrics[k].errors.push(angle(v,n));metrics[k].valid++}
  if(pred.base&&pred.naive&&pred.corrected){rawDrift.push(angle(pred.naive,pred.base));correctedDrift.push(angle(pred.corrected,pred.base));naiveTruth.push(angle(pred.naive,n));correctedTruth.push(angle(pred.corrected,n));baselineTruth.push(angle(pred.base,n))}
 }
 assert.equal(truthCount,manifest.validTruthPixels);assert.equal(strict.report.counts.partial,0);assert.ok(rawDrift.length>100);
 const byMode=Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,{...summary(v.errors),coverage:v.valid/truthCount,counts:all[k].report.counts,rejectionReasons:all[k].report.rejectionReasons,crop:all[k].report.crop}]));
 rows.push({encoding,truthCount,metrics:byMode,commonValidPixels:rawDrift.length,driftFromUnshifted:{withoutRegistration:summary(rawDrift),withKnownSubpixelRegistration:summary(correctedDrift)},commonGroundTruth:{unshifted:summary(baselineTruth),withoutRegistration:summary(naiveTruth),withRegistration:summary(correctedTruth)}});
}
const report={schema:1,commit:process.env.GITHUB_SHA||null,object:manifest.source.object,revision:manifest.source.revision,sourceFiles:manifest.files,scope:'Actual public licensed photographs, original scanned truth and a controlled artificial subpixel displacement stress case. Not an independently captured misregistered photograph set. Both intensity encodings are evaluated without choosing by ground truth. Strict validity and same-coordinate common-mask error reported separately.',shifts,rows,state:'OBSERVED_REAL_PHOTO_REGISTRATION_STRESS'};
await fs.mkdir(outDir,{recursive:true});await fs.writeFile(outDir+'/registration-stress.json',JSON.stringify(report,null,2));console.log('DIR_REGISTRATION_STRESS '+JSON.stringify(rows.map(x=>({encoding:x.encoding,commonValidPixels:x.commonValidPixels,driftFromUnshifted:x.driftFromUnshifted,commonGroundTruth:x.commonGroundTruth}))));
