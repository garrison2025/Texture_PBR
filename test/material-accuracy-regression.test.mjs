import test from 'node:test';
import assert from 'node:assert/strict';
import {remap} from '../public/advanced.mjs';
import {rgb} from '../public/engine.mjs';
import {MaterialProject} from '../public/project.mjs';
import {saveProject,restoreProject} from '../public/project-store.mjs';
import {repairWorkflow} from '../public/seam-workflow.mjs';
import {graphRepair,graphAligned,patchBothPlanned,patchAligned,offsetImage} from '../public/graph-repair.mjs';
import {overlapRepair,applyAlignedRepair} from '../public/repair.mjs';
import {preprocessSeam,cropAligned} from '../public/texture-preprocess.mjs';
test('height levels clamp after normalization before gamma and strength',()=>{
 const a=Float32Array.from([0,.25,.5,.75,1]);
 const actual=remap(a,{black:.25,white:.75,gamma:2,strength:.5,midlevel:.5});
 const expect=[.25,.25,.5+(Math.sqrt(.5)-.5)*.5,.75,.75];
 actual.forEach((v,i)=>assert.ok(Math.abs(v-expect[i])<1e-6));
 assert.deepEqual(Array.from(remap(a,{black:.25,white:.75,strength:0,midlevel:.375})),Array(5).fill(.375));
});
test('manual derived maps become stale and survive bulk recalculation and project archives',()=>{
 const p=new MaterialProject(),im=rgb(8,8);im.data.fill(125);p.newBase(im);p.recalculate();
 p.replace('normal',p.slots.normal.image,'manual',{height:p.slots.height.revision});
 p.replace('metallic',p.slots.metallic.image,'manual',{});const before=p.slots.normal.image.data.slice();
 p.recalculate(4,['height']);assert.equal(p.slots.normal.stale,true);assert.equal(p.slots.metallic.stale,false);
 p.recalculate(4);assert.equal(p.slots.normal.source,'manual');assert.deepEqual(p.slots.normal.image.data,before);
 const restored=restoreProject(saveProject(p)).project;assert.equal(restored.slots.normal.stale,true);assert.deepEqual(restored.slots.normal.inputs,p.slots.normal.inputs);assert.equal(restored.slots.metallic.stale,false);
});
test('aligned repair outputs are recomputed for each selected professional algorithm',()=>{
 const a=rgb(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;a.data.set([x*7,y*7,(x+y)*3,255],i)}
 for(const method of ['cut','structure','patch']){
  const q=repairWorkflow(a,{repairMode:method,seamPreviewLimit:0,blend:.15},[a]);
  assert.equal(q.extra.alignedMethod,method);assert.equal(q.out,q.extra.maps[method]);assert.equal(q.out.width,q.extra.maps['aligned-1'].width);assert.equal(q.out.height,q.extra.maps['aligned-1'].height);// Color and data maps deliberately use different interpolation rules.
  const settings={repairMode:method,seamPreviewLimit:0,blend:.15},source=offsetImage(preprocessSeam(a,settings),0,0),aligned=offsetImage(cropAligned(a,settings),0,0);
  const ref=method==='cut'?graphRepair(source,.15):method==='structure'?overlapRepair(source,.15,'structure'):patchBothPlanned(source,.12);
  const expected=method==='cut'?graphAligned(aligned,ref.plan,'data'):method==='structure'?applyAlignedRepair(aligned,ref.plan,'data'):patchAligned(aligned,ref.plan,'data');
  assert.deepEqual(q.out.data,ref.out.data);assert.deepEqual(q.extra.maps['aligned-1'].data,expected.data);
 }
});
