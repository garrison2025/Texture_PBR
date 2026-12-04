import test from 'node:test';
import assert from 'node:assert/strict';
import {material,rgb,scalar} from '../public/engine.mjs';
import {protectedPatch,repairWorkflow} from '../public/seam-workflow.mjs';
function mask(w,h,white){const m=rgb(w,h);for(let j=0;j<w*h;j++)m.data.set([white?255:0,white?255:0,white?255:0,255],j*4);return m}
test('white protected patch retains all original 8-bit and scalar samples',()=>{
 const im=material('brick',32,32,42,0),m=mask(32,32,true);
 const r=protectedPatch(im,m,{blend:.12});assert.deepEqual(r.out.data,im.data);assert.deepEqual(r.out.heightField,im.heightField);assert.equal(r.extra.protection.protectedPixels,1024);
 const color={width:32,height:32,data:im.data};
 assert.deepEqual(protectedPatch(color,m).out.data,color.data);
});
test('mask workflow validates constraints and rejects incompatible geometry',()=>{
 const im=material('brick',32,32,42,0),m=mask(32,32,false);
 assert.throws(()=>repairWorkflow(im,{seamProtect:true,repairMode:'patch'},[]),/exactly two/);
 assert.throws(()=>repairWorkflow(im,{seamProtect:true,repairMode:'cut'},[m]),/requires Local patch/);
 assert.throws(()=>protectedPatch(im,mask(31,32,true)),/same-size/);
 const r=repairWorkflow(im,{seamProtect:true,repairMode:'patch',blend:.12},[m]);assert.equal(r.out.width,32);assert.equal(r.extra.protection.protectedPixels,0);
});

test('protection mask preserves a selected rectangular region of a complex periodic fixture',()=>{
 const w=128,h=96,im=material('wood',w,h,42,0),m=mask(w,h,false);
 for(let y=16;y<64;y++)for(let x=20;x<88;x++)m.data.set([255,255,255,255],(y*w+x)*4);
 const r=protectedPatch(im,m,{blend:.12});
 assert.equal(r.extra.protection.protectedPixels,48*68);
 for(let y=16;y<64;y++)for(let x=20;x<88;x++){const i=y*w+x;assert.deepEqual(r.out.data.subarray(i*4,i*4+4),im.data.subarray(i*4,i*4+4));assert.equal(r.out.heightField[i],im.heightField[i])}
 assert.ok(Number.isFinite(r.extra.score));
});
