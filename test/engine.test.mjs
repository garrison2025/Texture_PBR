import test from 'node:test';import assert from 'node:assert/strict';import {normalMap,convertNormal,memoryBytes,material,pattern,tile,packChannels,noise,rgb} from '../public/engine.mjs';
test('flat height normal',()=>{let n=normalMap(new Float32Array(16).fill(.5),4,4);assert.deepEqual([...n.data.slice(0,4)],[128,128,255,255])});
test('Y flip round trip',()=>{let n=normalMap(Float32Array.from([0,0,1,1,0,0,1,1,0]),3,3);assert.deepEqual(convertNormal(convertNormal(n)).data,n.data)});
test('GPU block rounding and mip chain',()=>{assert.equal(memoryBytes(4,4,'RGBA8',true),84);assert.equal(memoryBytes(5,5,'BC1'),32);assert.equal(memoryBytes(1,1,'BC7',true,2),32)});
test('deterministic procedural output',()=>{let a=material('wood',32,32,42,0),b=material('wood',32,32,42,0);assert.deepEqual(a.data,b.data);assert.notDeepEqual(a.data,material('brick',32,32,42,0).data)});
test('periodic value noise',()=>assert.ok(Math.abs(noise(.2,.3,42,8)-noise(1.2,.3,42,8))<1e-10));
test('repeat dimensions and pixels',()=>{let a=pattern('checker',4,4);let b=tile(a,2,3);assert.equal(b.width,8);assert.equal(b.height,12);assert.deepEqual([...b.data.slice(0,16)],[...b.data.slice(16,32)])});
test('channel packing',()=>{let a=rgb(1,1);a.data.set([33,22,11,255]);assert.deepEqual([...packChannels([a],1,1).data],[33,128,0,255])});

import {png16,decodeGray16,zipStore,crc32} from '../public/codecs.mjs';
import {reconstructFour,maxRects} from '../public/engine.mjs';
test('16-bit PNG round trip preserves high precision',async()=>{const v=Float32Array.from([0,1/65535,257/65535,32769/65535,1,.3]);const bytes=await png16(v,3,2);assert.equal(bytes[24],16);const d=await decodeGray16(bytes);assert.equal(d.width,3);for(let i=0;i<v.length;i++)assert.ok(Math.abs(d.heightField[i]-v[i])<1/65535)});
test('archive has valid local header, CRC and central directory',()=>{const bytes=zipStore([['a.txt','abc'],['b.txt','xyz']]);const d=new DataView(bytes.buffer);assert.equal(d.getUint32(0,true),0x04034b50);assert.equal(d.getUint32(14,true),crc32(new TextEncoder().encode('abc')));assert.equal(d.getUint32(bytes.length-22,true),0x06054b50);assert.equal(d.getUint16(bytes.length-12,true),2)});
test('four equal directional photos reconstruct front normal',()=>{const imgs=Array.from({length:4},()=>{let a=rgb(1,1);a.data.set([140,140,140,255]);return a});const r=reconstructFour(imgs);assert.deepEqual([...r.out.data],[128,128,255,255]);assert.equal(r.low,0)});
test('MaxRects output contains all frames with no overlap',()=>{const {frames,width,height}=maxRects([{w:80,h:20},{w:32,h:40},{w:55,h:80}],128,2);assert.equal(frames.length,3);for(const a of frames){assert.ok(a.x>=2&&a.y>=2&&a.x+a.w<=width&&a.y+a.h<=height);for(const b of frames.filter(b=>b!==a))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y)}});

import {overlapRepair,applyAlignedRepair,edgeHeatmap} from '../public/repair.mjs';
import {MaterialProject} from '../public/project.mjs';
test('minimum path repair preserves constant color, dimensions and aligned transform',()=>{let a=rgb(40,32);for(let i=0;i<a.data.length;i+=4)a.data.set([120,60,40,255],i);const r=overlapRepair(a,.2,'structure');assert.equal(r.out.width,32);assert.equal(r.out.height,26);assert.deepEqual(applyAlignedRepair(a,r.plan).data,r.out.data);assert.deepEqual([...r.out.data.slice(0,4)],[120,60,40,255]);assert.equal(edgeHeatmap(a).width,40)});
test('project preserves locked maps, marks dependents stale and refuses invalid full exports',()=>{const p=new MaterialProject();const base=material('brick',16,16);p.newBase(base);p.recalculate();p.assertComplete();p.lock('normal',true);const old=p.slots.normal.image;p.replace('height',rgb(16,16));assert.equal(p.slots.normal.stale,true);assert.throws(()=>p.assertComplete());p.recalculate(2);assert.equal(p.slots.normal.image,old);assert.equal(p.slots.normal.stale,true);p.lock('normal',false);p.recalculate(2,['normal']);p.assertComplete();assert.throws(()=>p.replace('base',rgb(32,32)));});

import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
test('wood and brick structural variants have distinct deterministic pixels',()=>{for(const [cat,count] of [['wood',12],['brick',8]]){const keys=new Set();for(let i=0;i<count;i++){const a=structuredMaterial(cat,48,48,42,i),b=structuredMaterial(cat,48,48,42,i);assert.deepEqual(a.data,b.data);keys.add(crc32(a.data));assert.equal(Object.keys(structuredMaps(a)).length,6);assert.ok(a.actualUnitMm>0)}assert.equal(keys.size,count)}});
test('project full recalculation preserves explicitly imported unlocked maps',()=>{let p=new MaterialProject();p.newBase(material('brick',8,8));p.recalculate();let im=rgb(8,8);p.replace('height',im);p.recalculate();assert.equal(p.slots.height.image,im);assert.equal(p.slots.normal.stale,false)});
