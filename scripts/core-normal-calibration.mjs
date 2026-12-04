import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {structuredMaterial} from '../public/recipes.mjs';
import {rgb} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
const root=process.argv[2]||'retrieved-core',out='calibrated-core-results';
const sourceRun=47027910858,sourceCommit='233937c2722507b7de4923f02c541e89d1618b1a';
const current=process.argv.includes('--current-sources');
const freshRun=Number(process.env.FRESH_CORE_RUN||0),freshCommit=process.env.FRESH_CORE_COMMIT||'';
if(freshRun){assert.ok(current&&Number.isSafeInteger(freshRun)&&/^[a-f0-9]{40}$/.test(freshCommit),'Invalid fresh core source');}
const sourceFor=c=>freshRun&&c==='wood'?{run:47251199353,commit:'249ea7786a1951c4fc63b066cccc7dfbf7b0d78d'}:freshRun&&c==='grass'?{run:freshRun,commit:freshCommit}:!current?{run:sourceRun,commit:sourceCommit}:c==='wood'?{run:47217713406,commit:'23389d7eaa7e283b8c95b032cc73c76b70e2e53e'}:c==='grass'?{run:47072172690,commit:'9ceab5f981ddf80f9a2e27be775ebdbfdaa76cdc'}:['leather','asphalt'].includes(c)?{run:47068252342,commit:'0dc7ef5ba07b7628c1e3f21ec3692b9b9fad91eb'}:{run:sourceRun,commit:sourceCommit};
const cat=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const wanted=cat.recipes.filter(x=>x.tier==='核心基准');assert.equal(wanted.length,36);
await fs.mkdir(out,{recursive:true});
let browser;
const rows=[],fit={ours:{xx:0,xy:0,yy:0,yx:0},reference:{xx:0,xy:0,yy:0,yx:0}};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage();
 async function decode(bytes){
  const r=await page.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);const d=ctx.getImageData(0,0,c.width,c.height).data;let chunks=[];for(let i=0;i<d.length;i+=16384)chunks.push(String.fromCharCode(...d.subarray(i,i+16384)));return {w:c.width,h:c.height,b64:btoa(chunks.join(''))}},Buffer.from(bytes).toString('base64'));
  return {w:r.w,h:r.h,data:Buffer.from(r.b64,'base64')};
 }
 const categories=[...new Set(wanted.map(r=>r.category))];
 const training=new Set(categories.map(c=>wanted.filter(r=>r.category===c).sort((a,b)=>a.id.localeCompare(b.id))[0].id));
 const inputs=[];
 for(const c of categories){
  const dir=path.join(root,'core-normal-'+c,c),report=JSON.parse(await fs.readFile(path.join(dir,'report.json'),'utf8'));assert.equal(report.commit,sourceFor(c).commit);assert.equal(report.state,'OBSERVED_NOT_QUALITY_CERTIFIED');
  assert.equal(report.cases.length,3);
  for(const rec of report.cases){
   const recipe=wanted.find(x=>x.id===rec.name);assert.ok(recipe&&recipe.category===c);assert.equal(rec.status,'OBSERVED');
   const raw=await fs.readFile(path.join(dir,rec.name+'-input.png'));assert.equal(hash(raw),rec.inputSHA256);
   const input=await decode(raw);const {w,h,data}=input;assert.equal(w,509);assert.equal(h,521);
   const mat=structuredMaterial(c,w,h,42,Number(rec.name.split('-').at(-1))-1),im=rgb(w,h);
   for(let i=0;i<w*h;i++){const q=Math.round(mat.heightField[i]*255);im.data.set([q,q,q,255],i*4)}
   assert.equal(hash(encodePNG(im)),rec.inputSHA256,'Current recipe input differs: '+rec.name);
   const at=(x,y)=>data[(y*w+x)*4]/255;
   // Independent central differences, not either product's implementation.
   const truth=[];for(let y=8;y<h-8;y+=3)for(let x=8;x<w-8;x+=3){
    truth.push({i:(y*w+x)*4,x:-(at(x+1,y)-at(x-1,y))/2,y:(at(x,y+1)-at(x,y-1))/2});
   }
   const decoded={};
   for(const kind of ['ours','reference']){
    assert.equal(rec[kind].length,3);assert.equal(new Set(rec[kind].map(x=>x.sha256)).size,1);
    for(const rep of rec[kind]){
     assert.ok(!rep.error);const b=await fs.readFile(path.join(dir,rec.name+'-'+kind+'-'+rep.rep+'.png'));assert.equal(hash(b),rep.sha256);
     if(rep.rep===0){decoded[kind]=await decode(b);assert.equal(decoded[kind].w,w);assert.equal(decoded[kind].h,h)}
    }
   }
   const points=truth.map(t=>{const r={x:t.x,y:t.y};for(const k of ['ours','reference']){
    const b=decoded[k].data,x=b[t.i]/127.5-1,y=b[t.i+1]/127.5-1,z=b[t.i+2]/127.5-1;
    r[k]={x,y,z,alpha:b[t.i+3]};
    if(training.has(rec.name)&&z>.02&&r[k].alpha===255){
     const sx=x/z,sy=y/z;fit[k].xx+=sx*sx;fit[k].xy+=sx*t.x;fit[k].yy+=sy*sy;fit[k].yx+=sy*t.y;
    }
   }return r});
   inputs.push({id:rec.name,source:sourceFor(c),training:training.has(rec.name),inputSHA256:rec.inputSHA256,points,settings:{ours:rec.ours[0].settings,reference:rec.reference[0].settings},hashes:{ours:rec.ours[0].sha256,reference:rec.reference[0].sha256}});
  }
 }
 assert.equal(inputs.length,36);assert.equal(new Set(inputs.map(r=>r.id)).size,36);
 const coefficients=Object.fromEntries(Object.entries(fit).map(([k,f])=>{assert.ok(f.xx>0&&f.yy>0);return[k,{x:f.xy/f.xx,y:f.yx/f.yy}]}));
 const normalize=(x,y,z)=>{const n=Math.hypot(x,y,z);return n?[x/n,y/n,z/n]:null};
 const percentile=(a,q)=>{a.sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(a.length*q))]:null};
 const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0))))*180/Math.PI;
 for(const item of inputs){
  const row={id:item.id,source:item.source,split:item.training?'calibration':'held-out',inputSHA256:item.inputSHA256,settings:item.settings,hashes:item.hashes,metrics:{}};
  for(const k of ['ours','reference']){
   const raw=[],scaled=[],length=[],coeff=coefficients[k];let excluded=0,signCorrect=0,signTotal=0;
   for(const p of item.points){
    const v=p[k],n=normalize(v.x,v.y,v.z);if(!n||v.alpha!==255||v.z<=.02){excluded++;continue}
    const truth=normalize(p.x*3,p.y*3,1);
    raw.push(angle(n,truth));length.push(Math.abs(Math.hypot(v.x,v.y,v.z)-1));
    scaled.push(angle(normalize(v.x/v.z*coeff.x*3,v.y/v.z*coeff.y*3,1),truth));
    for(const axis of ['x','y'])if(Math.abs(p[axis])>.01){signTotal++;if(Math.sign(v[axis]*coeff[axis])===Math.sign(p[axis]))signCorrect++}
   }
   row.metrics[k]={sampleCount:item.points.length,eligible:raw.length,excluded,rawP95Degrees:percentile(raw,.95),calibratedP95Degrees:percentile(scaled,.95),maxUnitLengthError:length.length?Math.max(...length):null,calibratedSlopeSignAgreement:signTotal?signCorrect/signTotal:null};
  }
  rows.push(row);
 }
 const held=rows.filter(r=>r.split==='held-out');assert.equal(held.length,24);
 const summary={heldOutCases:held.length,oursLowerCalibratedP95Cases:held.filter(r=>r.metrics.ours.calibratedP95Degrees!==null&&r.metrics.reference.calibratedP95Degrees!==null&&r.metrics.ours.calibratedP95Degrees<r.metrics.reference.calibratedP95Degrees).length,oursExcluded:held.reduce((a,r)=>a+r.metrics.ours.excluded,0),referenceExcluded:held.reduce((a,r)=>a+r.metrics.reference.excluded,0),sampleCountPerProduct:held.reduce((a,r)=>a+r.metrics.ours.sampleCount,0),oursMedianCaseP95:percentile(held.map(r=>r.metrics.ours.calibratedP95Degrees).filter(v=>v!==null),.5),referenceMedianCaseP95:percentile(held.map(r=>r.metrics.reference.calibratedP95Degrees).filter(v=>v!==null),.5)};
 const result={schema:1,commit:process.env.GITHUB_SHA||null,sourceRun,sourceCommit,browser:browser.version(),state:'OBSERVED_CALIBRATED_NUMERICAL_NOT_VISUAL_CERTIFICATION',sourcesByCategory:Object.fromEntries(categories.map(c=>[c,sourceFor(c)])),scope:'Retrospective evaluation of 36 matched-input cases, 216 hash-verified actual exported PNGs. The current-sources option selects the most recent applicable evidence per category and verifies all 36 regenerated current input PNG hashes before analysis. Current original input PNG hashes verified. First recipe per category fits a single global signed coefficient per axis/product; remaining 24 are held out. Independent central-difference height gradients at nominal slope scale 3, interior stride 3. Calibration postprocess is not a changed reference UI setting. Nonpositive/near-zero Z and nonopaque pixels excluded and counted. No new speed, physical-scale, six-map visual or full competitor pass claim.',coefficients,summary,rows};
 await fs.writeFile(out+'/report.json',JSON.stringify(result,null,2));console.log('CALIBRATED_CORE_SUMMARY '+JSON.stringify(summary));console.log('CALIBRATED_COEFFICIENTS '+JSON.stringify(coefficients));
}finally{await browser?.close()}
