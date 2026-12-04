import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryBytes} from '../public/engine.mjs';

// Reference fixture: Microsoft DDS texture tables (texture bytes only, excluded container headers).
// https://learn.microsoft.com/en-us/windows/win32/direct3ddds/dds-file-layout-for-textures
const ddsFixtures=[
 ['RGB8',256,256,196608,262143],
 ['BC1',256,64,8192,10952],
 ['BC3',256,64,16384,21904],
];
test('texture footprint agrees with three per-level DDS reference examples',()=>{
 for(const [format,w,h,base,full] of ddsFixtures){
  assert.equal(memoryBytes(w,h,format),base,format+' base level');
  assert.equal(memoryBytes(w,h,format,true),full,format+' complete mip payload');
 }
});
test('texture footprints count padded blocks per mip and preserve layer and size limits',()=>{
 // 9×5 has six blocks; 4×2, 2×1 and 1×1 still require one each.
 assert.equal(memoryBytes(9,5,'BC1',true,3),216);
 assert.equal(memoryBytes(9,5,'BC7',true,3),432);
 assert.equal(memoryBytes(1,9,'BC5',true),96); // three blocks then three single-block mips
 assert.equal(memoryBytes(1,1,'R16',true,3),6);
 assert.equal(memoryBytes(65536,65536,'RGBA16F',false,65536),2251799813685248);
 for(const i of [[0,16],[65537,16],[16,2.5],[16,16,'RGBA8',false,0],[16,16,'RGBA8',false,65537]])assert.throws(()=>memoryBytes(...i),/positive integers/);
 assert.throws(()=>memoryBytes(16,16,'JPEG'),/Unknown format/);
});
