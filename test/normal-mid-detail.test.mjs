import test from 'node:test';
import assert from 'node:assert/strict';
import {normalAdvanced} from '../public/advanced.mjs';

test('mid-frequency detail is opt-in and preserves flat normal and alpha',()=>{
 const w=32,h=24,a=new Float32Array(w*h).fill(.5),alpha=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<a.length;i++)alpha[i*4+3]=i%256;
 const base=normalAdvanced(a,w,h,{strength:3},alpha);
 assert.deepEqual(normalAdvanced(a,w,h,{strength:3,normalMidDetail:0},alpha),base);
 assert.deepEqual(normalAdvanced(a,w,h,{strength:3,normalMidDetail:2},alpha),base);
 for(let i=0;i<a.length;i++)assert.equal(base.data[i*4+3],alpha[i*4+3]);
});
test('mid-frequency detail changes periodic texture, preserves dimensions and alpha',()=>{
 const w=64,h=48,a=Float32Array.from({length:w*h},(_,i)=>.5+.15*Math.sin(2*Math.PI*(i%w)/16)+.08*Math.cos(2*Math.PI*Math.floor(i/w)/12)),alpha=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<a.length;i++)alpha[i*4+3]=i%256;
 const p={strength:3,boundary:'repeat'},base=normalAdvanced(a,w,h,p,alpha),mid=normalAdvanced(a,w,h,{...p,normalMidDetail:1.5},alpha),fine=normalAdvanced(a,w,h,{...p,normalDetail:1.5},alpha);
 assert.notDeepEqual(mid.data,base.data);assert.notDeepEqual(mid.data,fine.data);assert.equal(mid.width,w);assert.equal(mid.height,h);
 for(let i=0;i<a.length;i++)assert.equal(mid.data[i*4+3],alpha[i*4+3]);
 assert.throws(()=>normalAdvanced(a,w,h,{...p,normalMidDetail:3}),/gain must be/);
 assert.throws(()=>normalAdvanced(new Float32Array(1),2049,2049,{...p,normalMidDetail:1}),/up to 4 MP/);
});
