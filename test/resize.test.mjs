import {test} from 'node:test';import assert from 'node:assert/strict';import {rgb} from '../public/engine.mjs';import {resizePlan,resizeTexture} from '../public/resize.mjs';import {png16,decodeGray16} from '../public/codecs.mjs';
test('resizing supports one-axis ratio, exact NPOT, POT policies and bounded crop',()=>{
 assert.deepEqual([resizePlan(31,17,{width:62}).width,resizePlan(31,17,{width:62}).height],[62,34]);
 const p=resizePlan(31,17,{width:31,height:17,power:'up',fit:'crop'});assert.deepEqual([p.width,p.height],[32,32]);assert.ok(p.offsetX<0);
 const d=resizePlan(31,17,{width:31,height:17,power:'down'});assert.deepEqual([d.width,d.height],[16,16]);assert.equal(d.padded,true);
 assert.throws(()=>resizePlan(3,5,{width:1.5}));assert.throws(()=>resizePlan(4,4,{width:8192}));
});
test('nearest preserves data bytes, linear color differs from linear scalar, normal vectors are unit length',()=>{
 const a=rgb(2,1);a.data.set([0,0,0,255,255,255,255,255]);const n=resizeTexture(a,{width:1,height:1,fit:'stretch',kind:'data'}).image,c=resizeTexture(a,{width:1,height:1,fit:'stretch'}).image;assert.ok(Math.abs(n.data[0]-128)<=1);assert.ok(Math.abs(c.data[0]-188)<=1);
 const nn=resizeTexture(a,{width:4,height:1,fit:'stretch',filter:'nearest',kind:'data'}).image;assert.deepEqual([...nn.data],[0,0,0,255,0,0,0,255,255,255,255,255,255,255,255,255]);
 a.data.set([255,128,128,255,128,255,128,255]);const nm=resizeTexture(a,{width:3,height:1,fit:'stretch',kind:'normal'}).image;for(let i=0;i<nm.data.length;i+=4)assert.ok(Math.abs(Math.hypot(...Array.from(nm.data.slice(i,i+3),x=>x/127.5-1))-1)<.008);
});
test('height resampling retains genuine precision and refuses transparent grayscale padding',async()=>{
 const im=rgb(257,2);im.heightField=Float32Array.from({length:514},(_,i)=>i/513);
 const result=resizeTexture(im,{width:514,height:4,fit:'stretch'}).image;
 const decoded=await decodeGray16(await png16(result.heightField,result.width,result.height));assert.equal(decoded.width,514);assert.equal(decoded.height,4);assert.ok(new Set(decoded.heightField).size>256);
 assert.throws(()=>resizeTexture(im,{width:512,height:512}),/cannot encode transparent padding/);
 assert.equal(resizeTexture(im,{width:301}).image.width,301);
});
