import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {rgb,tile,seamScore} from '../public/engine.mjs';
import {repairCandidates} from '../public/seam-workflow.mjs';
import {correctionMetrics} from '../public/edge-balance.mjs';
import {encodePNG} from './preview-png.mjs';
const category=process.argv[2],manifest=JSON.parse(await fs.readFile('data/photoderived-fixture-sources.json','utf8')),source=manifest.sources[category],root='photo-fixture-results/'+category;
assert.ok(source);await fs.mkdir(root,{recursive:true});const hash=x=>createHash('sha256').update(x).digest('hex');
const report={category,source,licenseURL:manifest.licenseURL,sourceKind:'CC0 photo-derived map preview, not raw photograph',state:'NOT_RUN',commit:process.env.GITHUB_SHA||null};
let browser;
try{
 const response=await fetch(source.previewURL,{redirect:'error',signal:AbortSignal.timeout(30000)});assert.ok(response.ok,'Public source HTTP '+response.status);assert.match(response.headers.get('content-type')||'',/^image\//);
 const chunks=[];let length=0;for await(const chunk of response.body){length+=chunk.byteLength;assert.ok(length<=8*1024*1024,'Source exceeds 8 MiB test limit');chunks.push(chunk)}
 const bytes=Buffer.concat(chunks);report.sourceSHA256=hash(bytes);report.sourceBytes=bytes.length;await fs.writeFile(root+'/source.jpg',bytes);
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const page=await browser.newPage();
 const decoded=await page.evaluate(async b64=>{
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),image=await createImageBitmap(new Blob([bytes]));
  try{
   if(image.width<320||image.height<320)throw Error('Source map too small for a useful nonperiodic crop');
   const canvas=document.createElement('canvas');canvas.width=251;canvas.height=193;const x=Math.floor((image.width-251)*.31),y=Math.floor((image.height-193)*.41);
   const ctx=canvas.getContext('2d');ctx.drawImage(image,x,y,251,193,0,0,251,193);
   return {sourceWidth:image.width,sourceHeight:image.height,crop:{x,y,width:251,height:193},data:Array.from(ctx.getImageData(0,0,251,193).data)};
  }finally{image.close()}
 },bytes.toString('base64'));
 const im=rgb(251,193);im.data.set(decoded.data);const input=encodePNG(im);await fs.writeFile(root+'/input.png',input);await fs.writeFile(root+'/input-3x3.png',encodePNG(tile(im,3,3)));report.inputSHA256=hash(input);report.crop=decoded.crop;report.sourceDimensions=[decoded.sourceWidth,decoded.sourceHeight];report.originalSeam=seamScore(im);
 const outputs=[];
 for(let i=0;i<3;i++){
  const start=performance.now(),result=repairCandidates(im,{blend:.15,repairMode:'blend'});assert.deepEqual(Object.keys(result.extra.candidateErrors),[]);
  const rows=[];
  for(const [method,out] of Object.entries(result.extra.maps)){
   assert.ok(out.width>0&&out.height>0);assert.equal(out.data.length,out.width*out.height*4);
   const png=encodePNG(out),sha256=hash(png),seam=seamScore(out);
   if(i===0){await fs.writeFile(root+'/'+method+'.png',png);await fs.writeFile(root+'/'+method+'-3x3.png',encodePNG(tile(out,3,3)))}
   rows.push({method,width:out.width,height:out.height,sha256,seam,...(method==='edge-balance'?{preservation:correctionMetrics(im,out,.15)}:{})});
  }
  outputs.push({repeat:i,elapsedMs:Math.round(performance.now()-start),rows});
 }
 for(const x of outputs.slice(1))assert.deepEqual(x.rows,outputs[0].rows,'Non-deterministic output');
 const previous=JSON.parse(await fs.readFile('reports/photoderived-imgonline-20261203.json','utf8')).records.find(r=>r.category===category);assert.equal(previous.sourceSHA256,report.sourceSHA256,'Source changed: comparison is not same input');assert.equal(previous.inputSHA256,report.inputSHA256,'Input changed: comparison is not same input');const edge=outputs[0].rows.find(r=>r.method==='edge-balance');assert.equal(edge.preservation.interiorMeanAbsoluteRGBChange,0);assert.equal(edge.preservation.alphaMismatch,0);assert.ok(edge.seam<=report.originalSeam,'Adaptive edge balance must not increase raw wrap difference');report.sameInputPriorReference={run:47003874568,seam:previous.reference[0].outputs[0].seam};report.outputs=outputs;report.state='NUMERICAL_OUTPUTS_OBSERVED';report.visualAcceptance='NOT_REVIEWED';report.competitorAcceptance='NOT_RUN';report.limitations='Processed public texture maps, not raw self-made photos; metrics and deterministic output only, no claim of visual quality.';
}catch(e){report.state='BLOCKED';report.error=String(e.message||e);throw e}
finally{await browser?.close();await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
