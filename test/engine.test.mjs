import test from 'node:test';import assert from 'node:assert/strict';import {normalMap,convertNormal,memoryBytes,material,pattern,tile,packChannels,noise,rgb} from '../public/engine.mjs';
test('flat height normal',()=>{let n=normalMap(new Float32Array(16).fill(.5),4,4);assert.deepEqual([...n.data.slice(0,4)],[128,128,255,255])});
test('Y flip round trip',()=>{let n=normalMap(Float32Array.from([0,0,1,1,0,0,1,1,0]),3,3);assert.deepEqual(convertNormal(convertNormal(n)).data,n.data)});
test('GPU block rounding and mip chain',()=>{assert.equal(memoryBytes(4,4,'RGBA8',true),84);assert.equal(memoryBytes(5,5,'BC1'),32);assert.equal(memoryBytes(1,1,'BC7',true,2),32)});
test('deterministic procedural output',()=>{let a=material('wood',32,32,42,0),b=material('wood',32,32,42,0);assert.deepEqual(a.data,b.data);assert.notDeepEqual(a.data,material('brick',32,32,42,0).data)});
test('periodic value noise',()=>assert.ok(Math.abs(noise(.2,.3,42,8)-noise(1.2,.3,42,8))<1e-10));
test('repeat dimensions and pixels',()=>{let a=pattern('checker',4,4);let b=tile(a,2,3);assert.equal(b.width,8);assert.equal(b.height,12);assert.deepEqual([...b.data.slice(0,16)],[...b.data.slice(16,32)])});
test('channel packing',()=>{let a=rgb(1,1);a.data.set([33,22,11,255]);assert.deepEqual([...packChannels([a],1,1).data],[33,128,0,255])});
