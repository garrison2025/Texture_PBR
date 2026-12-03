import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rgb,seamScore} from '../public/engine.mjs';
import {patchRepair,patchBoth,offsetImage} from '../public/graph-repair.mjs';
import {repairCandidates} from '../public/seam-workflow.mjs';
const make=(w,h,fn)=>{const im=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)im.data.set(fn(x,y),(y*w+x)*4);return im};
test('patch preserves constant color, size, deterministic output and interior bytes',()=>{
 const flat=make(17,19,()=>[52,101,190,160]);assert.deepEqual(patchBoth(flat,.12).data,flat.data);
 const im=make(67,53,(x,y)=>[(x*5+y*3)%256,(x*9+y)%256,120,255]),r=patchRepair(im,.12);
 assert.equal(r.width,67);assert.equal(r.height,53);
 assert.deepEqual(r.data,patchRepair(im,.12).data);
 for(let y=0;y<53;y++)for(let x=12;x<55;x++){let p=(y*67+x)*4;assert.deepEqual(r.data.slice(p,p+4),im.data.slice(p,p+4))}
});
test('overlap-add reduces an inserted horizontal discontinuity in a smooth controlled field',()=>{
 const im=make(97,79,(x,y)=>{const z=35+Math.round(170*x/96)+Math.round(8*Math.sin(y/79*2*Math.PI));return [z,z,z,255]});
 const result=patchBoth(im,.12);assert.ok(seamScore(result)<seamScore(im)*.5);
});
test('unavailable advanced candidates cannot prevent usable fast repair or fake selected success',()=>{
 const small=make(7,11,()=>[60,80,100,255]),a=repairCandidates(small,{repairMode:'blend',blend:.15});
 assert.ok(a.extra.maps.blend);assert.ok(a.extra.candidateErrors.cut);assert.ok(a.extra.candidateErrors.patch);
 assert.throws(()=>repairCandidates(small,{repairMode:'cut',blend:.15}),/Selected cut method unavailable/);
});
test('manual offset is exact and graph aligned inputs reject incompatible original dimensions',()=>{
 const im=make(35,37,(x,y)=>[x*5,y*5,100,255]);
 const p={blend:.15,repairMode:'cut',seamOffsetX:3,seamOffsetY:-2};
 const r=repairCandidates(im,p,[im]);assert.equal(r.extra.offset.x,3);assert.equal(r.extra.offset.y,-2);
 assert.deepEqual(r.extra.maps['aligned-1'].data,r.out.data);
 assert.throws(()=>repairCandidates(im,p,[make(36,37,()=>[1,2,3,255])]),/match original image dimensions/);
 assert.throws(()=>repairCandidates(im,{...p,seamOffsetX:.5}),/whole pixel/);
 const explicit=repairCandidates(offsetImage(im,3,-2),{...p,seamOffsetX:0,seamOffsetY:0});
 assert.deepEqual(r.out.data,explicit.out.data);
});

test('shared overlap and patch coordinates preserve constant 16-bit data and normalized normals',()=>{
 const base=make(65,51,(x,y)=>[(x*5+y*3)%256,(x*7+y)%256,120,255]);
 const height=make(65,51,()=>[128,128,128,255]);height.heightField=new Float32Array(65*51).fill(32771/65535);
 const normal=make(65,51,(x,y)=>x<32?[204,128,230,177]:[51,128,230,177]);
 for(const method of ['cut','structure','patch']){
  const p={repairMode:method,blend:.15,cropLeft:1,cropRight:2,cropTop:1,cropBottom:2,seamOffsetX:5,seamOffsetY:-3,alignedNormal:true};
  const result=repairCandidates(base,p,[normal,height]);const n=result.extra.maps['aligned-1'],h=result.extra.maps['aligned-2'];assert.equal(result.extra.alignedMethod,method);assert.deepEqual([n.width,n.height],[result.out.width,result.out.height]);assert.deepEqual([h.width,h.height],[n.width,n.height]);assert.ok(h.heightField.every(x=>Math.abs(x-32771/65535)<1e-7));for(let i=0;i<n.data.length;i+=4){assert.ok(Math.abs(Math.hypot(n.data[i]/127.5-1,n.data[i+1]/127.5-1,n.data[i+2]/127.5-1)-1)<.008);assert.equal(n.data[i+3],177)}
 }
 assert.throws(()=>repairCandidates(base,{repairMode:'blend'},[height]),/Multiple aligned maps require/);
});

test('native vertical passes match the previous explicit transpose reference for color, scalar and aligned normals',async()=>{
 const {transposeAligned}=await import('../public/seam-samples.mjs'),{graphPlan,graphRepair,graphAligned,patchPlan,applyPatch,patchBothPlanned,patchAligned}=await import('../public/graph-repair.mjs'),{overlapRepair,planOverlap,applyOverlap,applyAlignedRepair}=await import('../public/repair.mjs');
 const im=make(67,53,(x,y)=>[(x*5+y*3)%256,(x*7+y)%256,120,200+(x+y)%56]);
 const h=make(67,53,()=>[120,120,120,255]);h.heightField=Float32Array.from({length:67*53},(_,i)=>(i%997)/996);
 const p=patchBothPlanned(im,.12),px=applyPatch(im,patchPlan(im,.12)),pt=transposeAligned(px),expected=transposeAligned(applyPatch(pt,patchPlan(pt,.12)));
 assert.deepEqual(p.out.data,expected.data);
 const hp=patchAligned(h,p.plan),hx=applyPatch(h,p.plan.x,'data'),ht=transposeAligned(hx),he=transposeAligned(applyPatch(ht,{...p.plan.y,vertical:false},'data'));
 assert.deepEqual(hp.heightField,he.heightField);assert.deepEqual(hp.data,he.data);
 const o=overlapRepair(im,.15,'structure'),ox=applyOverlap(im,planOverlap(im,.15,'structure')),ot=transposeAligned(ox),oe=transposeAligned(applyOverlap(ot,planOverlap(ot,.15,'structure')));
 assert.deepEqual(o.out.data,oe.data);
 const oh=applyAlignedRepair(h,o.plan),ot2=transposeAligned(applyOverlap(h,o.plan.x,'data')),oh2=transposeAligned(applyOverlap(ot2,{...o.plan.y,vertical:false},'data'));
 assert.deepEqual(oh.heightField,oh2.heightField);
 const g=graphRepair(im,.15);assert.equal(g.plan.y.vertical,true);assert.deepEqual(graphAligned(im,g.plan,'color').data,g.out.data);
});
