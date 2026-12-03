import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {decodeRGBA8} from '../public/codecs.mjs';
import {edgeBalance,correctionMetrics} from '../public/edge-balance.mjs';
import {rgb,seamScore} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';

const root=process.argv[2]||'retrieved-seam';
const output='saved-seam-results',compareCurrent=process.argv.includes('--current');
const history=JSON.parse(await fs.readFile('reports/photoderived-imgonline-20261203.json','utf8'));
const prior=JSON.parse(await fs.readFile('reports/adaptive-edge-balance-20261203.json','utf8'));
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
await fs.mkdir(output,{recursive:true});

function joinResidual95({data,width,height}){
 const residuals=[];
 for(const vertical of [false,true]){
  const span=vertical?height:width,lines=vertical?width:height;
  const at=(x,y)=>4*(vertical?x*width+y:y*width+x);
  for(let row=0;row<lines;row++){
   const first=at(0,row),second=at(1,row),last=at(span-1,row),previous=at(span-2,row);
   for(let c=0;c<3;c++){
    const continuation=((data[second+c]-data[first+c])+(data[last+c]-data[previous+c]))/2;
    residuals.push(Math.abs(data[first+c]-data[last+c]-continuation)/255);
   }
  }
 }
 residuals.sort((a,b)=>a-b);
 return residuals[Math.ceil(.95*residuals.length)-1];
}

function repeatComparison(source,local,reference){
 const {width,height}=source,blockW=width*2,gap=6;
 const sheet=rgb(blockW*3+gap*2,height*2);
 for(const [index,image] of [source,local,reference].entries()){
  for(let y=0;y<sheet.height;y++)for(let x=0;x<blockW;x++){
   const i=((y%height)*width+x%width)*4,j=(y*sheet.width+x+index*(blockW+gap))*4;
   sheet.data.set(image.data.subarray(i,i+4),j);
  }
 }
 return encodePNG(sheet);
}

const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 const decoded=async bytes=>{
  const result=await page.evaluate(async base64=>{
   const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
   return {width:canvas.width,height:canvas.height,data:Array.from(ctx.getImageData(0,0,canvas.width,canvas.height).data)};
  },bytes.toString('base64'));
  result.data=Uint8ClampedArray.from(result.data);return result;
 };
 const rows=[];
 for(const fixture of history.records){
  const category=fixture.category,archive=path.join(root,'photoderived-'+category,'imgonline-photo-results',category);
  const input=await fs.readFile(path.join(archive,'input.png'));
  assert.equal(sha256(input),fixture.inputSHA256,category+' input');
  const src=await decodeRGBA8(input);assert.ok(src);
  const baseline=edgeBalance(src,.15,true),own=edgeBalance(src),baselineBytes=encodePNG(baseline),ownBytes=encodePNG(own),expected=prior.records.find(r=>r.category===category);
  assert.equal(sha256(baselineBytes),expected.edge.sha256,category+' baseline bytes differ from archived comparison');
  if(!compareCurrent)assert.equal(sha256(ownBytes),expected.edge.sha256,category+' current output differs from stored comparison');
  const metrics=image=>{
   assert.equal(image.width,src.width);assert.equal(image.height,src.height);
   return {wrapDifference:seamScore(image),joinResidualP95:joinResidual95(image),...correctionMetrics(src,image)};
  };
  const refs=[];
  assert.equal(fixture.reference.length,3);
  for(const ref of fixture.reference){
   const bytes=await fs.readFile(path.join(archive,'reference-'+ref.repeat+'.png'));
   assert.equal(sha256(bytes),ref.outputs[0].sha256,category+' saved reference export');
   const image=await decoded(bytes),observed=metrics(image);
   if(ref.repeat===0){await fs.writeFile(path.join(output,category+'-repeat.png'),repeatComparison(src,own,image));if(compareCurrent)await fs.writeFile(path.join(output,category+'-before-after.png'),repeatComparison(baseline,own,image));}
   refs.push({repeat:ref.repeat,exportSHA256:sha256(bytes),...observed});
  }
  const a=metrics(baseline),b=metrics(own);
  assert.ok(b.wrapDifference<=a.wrapDifference,category+' wrap regression');
  assert.ok(b.meanInteriorGradientChange<=a.meanInteriorGradientChange,category+' gradient regression');
  assert.equal(b.alphaMismatch,0);assert.equal(b.interiorMeanAbsoluteRGBChange,0);
  rows.push({category,inputSHA256:fixture.inputSHA256,inputSize:[src.width,src.height],source:metrics(src),baseline:{exportSHA256:sha256(baselineBytes),...a},texturePBR:{exportSHA256:sha256(ownBytes),...b},gradientImproved:b.meanInteriorGradientChange<a.meanInteriorGradientChange,references:refs});
 }
 assert.equal(rows.length,5);
 const report={commit:process.env.GITHUB_SHA||null,referenceRun:history.run,referenceMode:'Archived real IMGonline exports; the reference site was not called by this run.',browser:browser.version(),inputKind:history.sourceKind,scope:'Identical photo-derived input bytes. Measures on decoded output coordinates. Crop, translation or texture changes can influence same-coordinate differences. Visual equivalence is ungraded.',repeatColumnOrder:['Source crop','Texture PBR edge balance','IMGonline first export'],rows};
 await fs.writeFile(path.join(output,'comparison.json'),JSON.stringify(report,null,2)+'\n');
 console.log('SAVED_SEAM_RESULT '+JSON.stringify(report));
}finally{await browser.close()}
