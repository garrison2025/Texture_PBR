import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {calibratedNormal} from '../public/photometric.mjs';
const root='dir-photometric-inputs',manifest=JSON.parse(await fs.readFile(root+'/manifest.json','utf8')),w=manifest.width,h=manifest.height;
const images=await Promise.all(Array.from({length:4},async(_,i)=>({width:w,height:h,data:new Uint8ClampedArray(await fs.readFile(root+'/light'+i+'.rgba'))})));
const truth=await fs.readFile(root+'/truth.f32'),mask=await fs.readFile(root+'/mask.u8');assert.equal(truth.length,w*h*12);assert.equal(mask.length,w*h);
const p95=a=>a.length?a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(.95*a.length))]:null;
const metrics=[];
for(const encoding of ['linear','srgb'])for(const channel of ['luma','red','green','blue'])for(const weighting of ['equal','measured']){
 const result=calibratedNormal(images,{...manifest.params,lightEncoding:encoding,lightChannel:channel,lightWeighting:weighting});
 const errors=[],fullErrors=[],partialErrors=[];let invalid=0,valid=0;
 for(let i=0;i<w*h;i++){
  if(!mask[i])continue;valid++;
  const d=result.out.data,confidence=result.confidence.data[i*4];
  if(d[i*4+3]===0){invalid++;continue}
  const v=[0,1,2].map(j=>d[i*4+j]/127.5-1),n=[0,1,2].map(j=>truth.readFloatLE(i*12+j*4)),dot=v.reduce((s,x,j)=>s+x*n[j],0)/(Math.hypot(...v)*Math.hypot(...n));
  const a=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;errors.push(a);(confidence===255?fullErrors:partialErrors).push(a);
 }
 assert.equal(valid,manifest.validTruthPixels);assert.equal(errors.length+invalid,valid);
 const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 metrics.push({encoding,channel,weighting,invalidReasons:result.report.invalidReasons,groundTruthPixels:valid,validPredictions:errors.length,invalid,coverage:errors.length/valid,fullConfidence:fullErrors.length,partialConfidence:partialErrors.length,meanDegrees:mean(errors),p95Degrees:p95(errors),fullMeanDegrees:mean(fullErrors),partialMeanDegrees:mean(partialErrors),condition:result.report.normalEquationCondition});
}
await fs.mkdir('dir-photometric-results',{recursive:true});
const report={schema:1,commit:process.env.GITHUB_SHA||null,state:'REAL_PHOTO_OBSERVATION_NOT_CARDINAL_CERTIFICATION',manifest,metrics,limitations:'Four non-cardinal lights selected from 144, one object, scanned ground truth, original 16/8-bit samples quantized to 8-bit, both explicit linear and sRGB interpretations reported because transfer encoding is not independently verified. Spatially varying near-field display illumination, no own capture, not the reference authors 144-light results. Exposure weighted and equal modes are both evaluated without fitting to ground truth. No acceptance threshold or axis sign fit selected after results.'};
await fs.writeFile('dir-photometric-results/report.json',JSON.stringify(report,null,2));console.log('DIR_REAL_PHOTO_METRICS '+JSON.stringify(metrics));
