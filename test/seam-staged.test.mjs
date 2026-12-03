import {test} from 'node:test';import assert from 'node:assert/strict';import {rgb} from '../public/engine.mjs';import {repairWorkflow} from '../public/seam-workflow.mjs';
test('bounded preview uses scaled offset, selected full-pixel recompute uses exact original offset and aligned dimensions',()=>{const im=rgb(301,193);for(let y=0;y<193;y++)for(let x=0;x<301;x++){const i=(y*301+x)*4;im.data.set([x%255,y%255,(x+y)%255,255],i)}const height=rgb(301,193);height.heightField=Float32Array.from({length:301*193},(_,i)=>(i%65536)/65535);const p={seamPreviewLimit:128,repairMode:'patch',blend:.12,cropLeft:1,cropRight:2,seamOffsetX:7,seamOffsetY:-3};const a=repairWorkflow(im,p,[height]);assert.deepEqual(a.extra.seamPreview.crop,[298,193]);assert.deepEqual(a.extra.seamPreview.preview,[128,83]);assert.deepEqual(a.extra.seamPreview.fullOffset,{x:7,y:-3});assert.ok(a.extra.maps.blend&&a.extra.maps.cut&&a.extra.maps.patch);assert.equal(a.extra.maps['aligned-1'],undefined);const q=repairWorkflow(im,{...p,seamStage:'full',seamFullOffset:a.extra.seamPreview.fullOffset},[height]);assert.deepEqual(Object.keys(q.extra.maps),['patch','aligned-1']);assert.deepEqual([q.out.width,q.out.height],[298,193]);assert.equal(q.extra.maps['aligned-1'].heightField.length,298*193);assert.deepEqual(q.extra.offset,{x:7,y:-3});assert.equal(q.extra.seamFull.sourcePixels,true);assert.throws(()=>repairWorkflow(height,{...p,seamScalar:true,equalize:.5}),/equalization/);assert.throws(()=>repairWorkflow(height,{...p,seamScalar:true,seamPreviewLimit:0,repairMode:'blend'}),/16-bit scalar/)});


test('4096 square staged edge balance uses original pixels, preserves alpha and center and rejects unsupported high-resolution methods',()=>{
 const w=4096,h=4096,im=rgb(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,z=65+Math.round(100*x/(w-1));im.data[i]=z;im.data[i+1]=z+8;im.data[i+2]=z-6;im.data[i+3]=y===2048?128:255}
 const p={repairMode:'edge-balance',blend:.15,seamPreviewLimit:128};
 const preview=repairWorkflow(im,p);
 assert.equal(preview.extra.seamPreview.sourcePixels,false);
 const options={...p,seamStage:'full',seamFullOffset:preview.extra.seamPreview.fullOffset};
 const q=repairWorkflow(im,options);
 assert.deepEqual([q.out.width,q.out.height],[w,h]);assert.equal(q.extra.seamFull.sourcePixels,true);
 assert.ok(q.extra.score<q.extra.originalScore*.15);
 for(let y=0;y<h;y++){for(let x=0;x<w;x++){const i=(y*w+x)*4;assert.equal(q.out.data[i+3],im.data[i+3]);if(x>=1024&&x<3072&&y>=1024&&y<3072){assert.equal(q.out.data[i],im.data[i]);assert.equal(q.out.data[i+1],im.data[i+1]);assert.equal(q.out.data[i+2],im.data[i+2])}}}
 assert.equal(im.data[0],65);assert.equal(im.data[(w-1)*4],165);
 assert.throws(()=>repairWorkflow(im,{...options,repairMode:'unknown'}),/Above 4 MP/);
 assert.throws(()=>repairWorkflow(im,{...options,equalize:.5}),/Above 4 MP/);
 assert.throws(()=>repairWorkflow(im,options,[im]),/Above 4 MP/);
});

test('all professional methods compute 4096 square source pixels with expected output dimensions',()=>{
 const w=4096,h=4096,im=rgb(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,z=64+Math.round(70*x/(w-1)+24*y/(h-1));im.data[i]=z;im.data[i+1]=z+5;im.data[i+2]=z-8;im.data[i+3]=255}
 for(const method of ['blend','cut','structure','patch']){
  const q=repairWorkflow(im,{repairMode:method,blend:.1,seamStage:'full',seamFullOffset:{x:0,y:0}});
  const expected=['cut','structure'].includes(method)?w-Math.round(w*.1):w;
  assert.deepEqual([q.out.width,q.out.height],[expected,expected],method);
  assert.equal(q.extra.seamFull.sourcePixels,true);assert.ok(q.extra.seamFull.logicalWorkerRGBABytes<=256*1024*1024);
  assert.ok(q.extra.score<q.extra.originalScore,method);assert.equal(q.out.data.length,expected*expected*4);
 }
 assert.equal(im.data[0],64);assert.equal(im.data[im.data.length-4],158);
});
