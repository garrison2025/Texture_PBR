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
test('wood and brick structural variants have distinct deterministic pixels',()=>{for(const [cat,count] of [['wood',12],['brick',8]]){const keys=new Set();for(let i=0;i<count;i++){const a=structuredMaterial(cat,48,48,42,i),b=structuredMaterial(cat,48,48,42,i);assert.deepEqual(a.data,b.data);keys.add(crc32(a.data));assert.equal(Object.keys(structuredMaps(a)).length,6);if(cat==='brick'||[0,6,7,8,9,10,11].includes(i))assert.ok(a.actualUnitMm>0);else assert.equal(a.actualUnitMm,undefined)}assert.equal(keys.size,count)}});
test('project full recalculation preserves explicitly imported unlocked maps',()=>{let p=new MaterialProject();p.newBase(material('brick',8,8));p.recalculate();let im=rgb(8,8);p.replace('height',im);p.recalculate();assert.equal(p.slots.height.image,im);assert.equal(p.slots.normal.stale,false)});

import {counts} from '../public/recipes-extra.mjs';
test('64 additional material recipes produce distinct six-map deterministic outputs',()=>{let total=0;for(const [cat,count] of Object.entries(counts)){let hashes=new Set();for(let k=0;k<count;k++){const a=structuredMaterial(cat,32,32,42,k),b=structuredMaterial(cat,32,32,42,k);assert.deepEqual(a.data,b.data);assert.deepEqual(a.heightField,b.heightField);hashes.add(crc32(a.data));const m=structuredMaps(a);assert.equal(Object.keys(m).length,6);assert.ok([...a.heightField].every(v=>Number.isFinite(v)&&v>=0&&v<=1));if(cat!=='metal')assert.ok(m.metallic.data.every((v,i)=>i%4===3?v===255:v===0))}assert.equal(hashes.size,count);total+=count}assert.equal(total,64)});
test('metal and oxidized metal produce different metallic masks',()=>{const a=structuredMaps(structuredMaterial('metal',32,32,42,0)),b=structuredMaps(structuredMaterial('metal',32,32,42,1));assert.equal(a.metallic.data[0],255);assert.notDeepEqual(a.metallic.data,b.metallic.data)});

import {saveProject,restoreProject,readStoredProjectZip} from '../public/project-store.mjs';
test('project archive roundtrip preserves high precision, locks and stale dependencies',()=>{const p=new MaterialProject();p.newBase(material('brick',16,16));p.recalculate();p.lock('normal',true);const f=Float32Array.from({length:256},(_,i)=>i/257);const h=rgb(16,16);h.heightField=f;p.replace('height',h);const bytes=saveProject(p,{strength:2.5});const r=restoreProject(bytes);assert.equal(r.settings.strength,2.5);assert.equal(r.project.slots.normal.locked,true);assert.equal(r.project.slots.normal.stale,true);assert.deepEqual(r.project.slots.height.image.heightField,f);assert.deepEqual(r.project.slots.normal.image.data,p.slots.normal.image.data);assert.throws(()=>r.project.assertComplete());const invalid=bytes.slice();invalid[80]^=1;assert.throws(()=>restoreProject(invalid))});
test('reject unexpected archive entries and unsafe dependency metadata',()=>{assert.throws(()=>readStoredProjectZip(zipStore([['unexpected.txt','bad']])));const p=new MaterialProject();p.newBase(material('brick',8,8));p.recalculate();p.slots.height.inputs={normal:1};assert.throws(()=>restoreProject(saveProject(p)))});

import {encodeTGA,decodeTGA,decodeBMP,decodeTIFF} from '../public/desktop-codecs.mjs';
test('TGA preserves RGBA, orientation and RLE grayscale',()=>{const a=rgb(2,2);a.data.set([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]);assert.deepEqual(decodeTGA(encodeTGA(a)).data,a.data);let r=new Uint8Array(20);r[2]=11;r[12]=2;r[14]=1;r[16]=8;r[17]=32;r[18]=129;r[19]=77;assert.deepEqual([...decodeTGA(r).data],[77,77,77,255,77,77,77,255]);assert.throws(()=>decodeTGA(r.slice(0,19)))});
test('BMP 24-bit rows and padding decode correctly',()=>{const a=new Uint8Array(62),d=new DataView(a.buffer);a.set([66,77]);d.setUint32(2,62,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,2,true);d.setInt32(22,1,true);d.setUint16(26,1,true);d.setUint16(28,24,true);a.set([3,2,1,6,5,4,0,0],54);assert.deepEqual([...decodeBMP(a).data],[1,2,3,255,4,5,6,255]);assert.throws(()=>decodeBMP(a.slice(0,60)))});
test('TIFF grayscale 16-bit preserves precision for bounded uncompressed strips',async()=>{const tags=[[256,4,2],[257,4,1],[258,3,16],[259,3,1],[262,3,1],[273,4,122],[277,3,1],[278,4,1],[279,4,4]],a=new Uint8Array(126),d=new DataView(a.buffer);a.set([73,73]);d.setUint16(2,42,true);d.setUint32(4,8,true);d.setUint16(8,tags.length,true);for(let i=0;i<tags.length;i++){let p=10+i*12;d.setUint16(p,tags[i][0],true);d.setUint16(p+2,tags[i][1],true);d.setUint32(p+4,1,true);d.setUint32(p+8,tags[i][2],true)}d.setUint16(122,257,true);d.setUint16(124,32769,true);const im=await decodeTIFF(a);assert.equal(im.width,2);assert.ok(Math.abs(im.heightField[0]-257/65535)<1e-7);assert.ok(Math.abs(im.heightField[1]-32769/65535)<1e-7);await assert.rejects(decodeTIFF(a.slice(0,125)))});

import {packAtlas} from '../public/atlas.mjs';
test('atlas trim, duplicate mapping, extrusion and multipage preserve source coordinates',()=>{let a=rgb(8,8);a.data.set([10,20,30,255],(3*8+2)*4);const r=packAtlas([a,a],{max:512});assert.equal(r.uniqueCount,1);assert.equal(r.frames[0].trimX,2);assert.equal(r.frames[0].trimY,3);assert.equal(r.frames[0].w,1);assert.equal(r.frames[1].x,r.frames[0].x);const f=r.frames[0],p=r.pages[0];assert.deepEqual([...p.data.slice(((f.y-1)*p.width+f.x-1)*4,((f.y-1)*p.width+f.x-1)*4+4)],[10,20,30,255]);const x=rgb(300,300),y=rgb(300,300);x.data.fill(255);y.data.fill(127);const m=packAtlas([x,y],{max:512,trimAlpha:false});assert.equal(m.pages.length,2);assert.notEqual(m.frames[0].page,m.frames[1].page)});

import {normalAdvanced,editNormal,curvature,integrateNormal,periodicSimplex,noiseImage,splitChannels,channels,ambient,colorCorrect,tileTransform} from '../public/advanced.mjs';
test('advanced normals flat and clamp boundary, curvature and integration',()=>{let a=new Float32Array(64).fill(.5),n=normalAdvanced(a,8,8,{kernel:'sobel',boundary:'clamp'});assert.deepEqual([...n.data.slice(0,4)],[128,128,255,255]);let r=editNormal(n,{strength:1,rebuildZ:true});assert.equal(r.bad,0);assert.ok(curvature(r.out).edge.data.every((v,i)=>i%4===3?v===255:v===0));assert.ok(integrateNormal(n,20).residual<=1/255+1e-6);assert.ok(ambient(a,8,8).every(v=>v===1))});
test('periodic simplex and deterministic distinct noise modes',()=>{assert.ok(Math.abs(periodicSimplex(.2,.3,42,8)-periodicSimplex(1.2,.3,42,8))<1e-10);let hashes=new Set();for(const mode of ['perlin','simplex','fractal','ridged','turbulence','value']){const p={mode,seed:42,frequency:4,octaves:3};let a=noiseImage(16,16,p);assert.deepEqual(a.data,noiseImage(16,16,p).data);hashes.add(crc32(a.data))}assert.equal(hashes.size,6)});
test('RGBA split and RMA channel ordering',()=>{let a=rgb(1,1);a.data.set([10,20,30,40]);const m=splitChannels(a);assert.deepEqual([...channels(Object.values(m),1,1).data],[10,20,30,40]);assert.deepEqual([...channels(Object.values(m),1,1,'rma').data],[20,30,10,40])});
test('identity color correction and tile transform dimensions',()=>{let a=rgb(2,2);a.data.set([10,20,30,40,80,90,100,255,30,40,50,255,60,70,80,255]);assert.deepEqual(colorCorrect(a,{}).data,a.data);let b=tileTransform(a,{repeat:2,repeatY:2});assert.equal(b.width,4);assert.equal(b.height,4)});

import {graphRepair,graphAligned,patchBoth,chooseOffset} from '../public/graph-repair.mjs';
test('bounded graph cut and aligned maps use consistent cropped dimensions',()=>{const a=material('brick',40,32),r=graphRepair(a,.2);assert.equal(r.out.width,32);assert.equal(r.out.height,26);const b=graphAligned(a,r.plan,'color');assert.deepEqual(b.data,r.out.data);assert.equal(patchBoth(a,.08).width,40);assert.equal(patchBoth(a,.08).height,32);assert.ok(Number.isFinite(chooseOffset(a).score))});

import {engineMaps} from '../public/presets.mjs';
test('engine layout packs ORM and Unity HDRP mask without changing inputs',()=>{const m=structuredMaps(structuredMaterial('metal',8,8,42,0));let a=engineMaps(m,'gltf'),b=engineMaps(m,'unity-hdrp');assert.equal(a.maps.orm.data[0],m.ao.data[0]);assert.equal(a.maps.orm.data[1],m.roughness.data[0]);assert.equal(a.maps.orm.data[2],m.metallic.data[0]);assert.deepEqual([...b.maps.mask.data.slice(0,4)],[m.metallic.data[0],m.ao.data[0],255,255-m.roughness.data[0]]);assert.equal(a.manifest.verified,false);assert.equal(engineMaps(m,'unreal').maps.normal.data[1],255-m.normal.data[1])});
test('atlas POT and rotation preserve source trim dimensions',()=>{let a=rgb(17,8);a.data.fill(255);let r=packAtlas([a],{max:512,rotate:true,pot:true});assert.equal(r.frames[0].sourceWidth,17);assert.equal(r.frames[0].sourceHeight,8);assert.ok(Number.isInteger(Math.log2(r.pages[0].width)));assert.ok(Number.isInteger(Math.log2(r.pages[0].height)))});

import {patternAdvanced,specularImage} from '../public/patterns.mjs';
test('pattern palette, transparent grid and voronoi field modes',()=>{const p={frequency:4,seed:42,colorA:'#ff0000',colorB:'#00ff00',lineWidth:.05,transparent:true};let a=patternAdvanced(32,32,p,'grid');assert.ok(a.data.some((v,i)=>i%4===3&&v===0));assert.notDeepEqual(patternAdvanced(32,32,{...p,cellMode:'f1'},'voronoi').data,patternAdvanced(32,32,{...p,cellMode:'f2'},'voronoi').data);assert.equal(specularImage(rgb(2,2),{specMode:'dielectric',specLevel:.04,specColor:'#ffffff'}).data[0],10)});

import {layoutGeometry,toMM} from '../public/geometry.mjs';
import {highResMaterial,zipBlobs,resolutionCapability} from '../public/highres.mjs';
test('physical tile contract 600x300 body and 3mm joints, unit conversion, crop warning',()=>{const g=layoutGeometry({width:1206,height:606,bodyW:600,bodyH:300,joint:3});assert.equal(g.pitchX,603);assert.equal(g.pitchY,303);assert.equal(g.cols,2);assert.equal(g.rows,2);assert.equal(g.periodic,true);assert.equal(layoutGeometry({width:1200,height:606,bodyW:600,bodyH:300,joint:3,fit:false}).periodic,false);assert.equal(toMM(2,'in'),50.8);const a=structuredMaterial('tile',60,30,42,0,1,{exactLayout:true,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3});assert.equal(a.geometry.widthMm,1206);assert.equal(a.geometry.mmPerPixelX,20.1)});
test('strip export real PNG dimensions and 16-bit field equal direct sampling',async()=>{let p={category:'wood',variant:0,width:64,height:72,seed:42,maps:['height','normal']};let r=await highResMaterial(p);const bytes=new Uint8Array(await r.maps.height.arrayBuffer()),decoded=await decodeGray16(bytes),ref=structuredMaterial('wood',64,72,42,0);assert.equal(bytes[24],16);assert.equal(decoded.width,64);assert.equal(decoded.height,72);assert.ok(decoded.heightField.every((v,i)=>Math.abs(v-ref.heightField[i])<=1/65535));const z=await zipBlobs([['height.png',r.maps.height]]);assert.equal(new DataView(await z.slice(0,4).arrayBuffer()).getUint32(0,true),0x04034b50);assert.equal(resolutionCapability(8192).allowed,false)});

import {spriteGrid,moveFrame,phaserAtlas} from '../public/sprite.mjs';
test('sprite order, cell padding, timing and metadata agree',()=>{let a=rgb(2,2),b=rgb(3,1);a.data.fill(255);b.data.fill(127);let order=moveFrame([0,1],1,-1),r=spriteGrid([a,b],order,{columns:2,cellWidth:4,cellHeight:3,fps:12,loop:false});assert.equal(r.out.width,8);assert.equal(r.out.height,3);assert.equal(r.frames[0].sourceIndex,1);assert.equal(r.out.data[0],127);assert.equal(r.out.data[4*4],255);assert.equal(r.out.data[3*4+3],0);assert.equal(r.fps,12);assert.equal(r.loop,false);assert.throws(()=>spriteGrid([a,b],order,{cellWidth:1}))});
test('Phaser-style atlas manifest retains source dimensions and frames',()=>{const r=phaserAtlas({pages:[{file:'atlas-1.png',width:16,height:16}],frames:[{index:0,name:'x.png',page:0,x:2,y:2,w:3,h:4,sourceWidth:5,sourceHeight:6,trimX:1,trimY:1,rotated:false}]});assert.equal(r.textures[0].frames[0].trimmed,true);assert.equal(r.textures[0].frames[0].sourceSize.w,5);assert.equal(r.meta.verified,false)});

test('non-square strip export has actual requested height and all channels',async()=>{const r=await highResMaterial({category:'tile',variant:0,width:64,height:32,seed:42,options:{exactLayout:true,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3,fitLayout:true}});assert.equal(Object.keys(r.maps).length,6);for(const b of Object.values(r.maps)){let v=new DataView(await b.slice(0,33).arrayBuffer());assert.equal(v.getUint32(16),64);assert.equal(v.getUint32(20),32)}assert.equal(r.manifest.geometry.mmPerPixelX,1206/64)});

import {imageDimensions} from '../public/image-dimensions.mjs';
test('raster header preflight rejects oversized PNG before decoding',()=>{const a=new Uint8Array(33);a.set([137,80,78,71,13,10,26,10]);a.set([73,72,68,82],12);const d=new DataView(a.buffer);d.setUint32(16,4096);d.setUint32(20,4096);assert.equal(imageDimensions(a).width,4096);d.setUint32(20,4097);assert.throws(()=>imageDimensions(a));assert.throws(()=>imageDimensions(new Uint8Array(12)))});

import {cropAligned,preprocessSeam,batchMapSet} from '../public/texture-preprocess.mjs';
test('seam crop dimensions and aligned bytes are predictable',()=>{const a=rgb(8,8);a.data.set([1,2,3,255],(2*8+1)*4);const b=cropAligned(a,{cropLeft:1,cropTop:2,cropRight:3,cropBottom:1});assert.equal(b.width,4);assert.equal(b.height,5);assert.deepEqual([...b.data.slice(0,4)],[1,2,3,255]);assert.throws(()=>cropAligned(a,{cropLeft:8}));assert.equal(preprocessSeam(a,{equalize:.4}).width,8)});
test('batch height map set yields 4 aligned maps and high precision field',()=>{const a=rgb(8,8);let m=batchMapSet(a,{strength:3});assert.deepEqual(Object.keys(m),['normal','height','ao','specular']);assert.equal(m.height.heightField.length,64);assert.equal(m.normal.data[2],255)});

import {herringboneCell,bladeField} from '../public/material-shapes.mjs';
test('herringbone covers every repeat cell with an intact orthogonal rectangle',()=>{let ids=new Map();const n=12;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const h=herringboneCell((x+.5)/n,(y+.5)/n,n,3);let a=ids.get(h.index)||[];a.push(h);ids.set(h.index,a);const b=herringboneCell((x+.5)/n+1,(y+.5)/n,n,3);assert.equal(b.index,h.index);assert.ok(Math.abs(b.edge-h.edge)<1e-8)}assert.equal(ids.size,n*n/3);for(const a of ids.values()){assert.equal(a.length,3);assert.ok(a.every(v=>v.vertical===a[0].vertical))}assert.ok([...ids.values()].some(a=>a[0].vertical)&&[...ids.values()].some(a=>!a[0].vertical))});
test('grass blade fields wrap and have varying local density',()=>{const a=bladeField(.123,.456,42),b=bladeField(1.123,.456,42);assert.ok(Math.abs(a.blade-b.blade)<1e-8);let n=0;for(let i=0;i<64;i++)n+=bladeField(i/64,.37,42).blade>0;assert.ok(n>0&&n<64)});

import {complexLayoutGeometry,complexLayoutSample} from '../public/geometry.mjs';
test('physical herringbone uses actual millimeter pitch and rejects incompatible body dimensions',()=>{
 const g=complexLayoutGeometry({pattern:'herringbone',width:1200,height:1200,bodyW:603,bodyH:300,joint:3});
 assert.equal(g.pitchX,1212);assert.equal(g.pitchY,1212);assert.equal(g.periodic,true);
 assert.throws(()=>complexLayoutGeometry({pattern:'herringbone',bodyW:600,bodyH:300,joint:3}),/long body/);
 const a=complexLayoutSample(g,45,75),b=complexLayoutSample(g,45+g.pitchX,75+g.pitchY);
 assert.ok(Math.abs(a.edge-b.edge)<1e-8);assert.equal(a.vertical,b.vertical);
 assert.equal(complexLayoutGeometry({pattern:'herringbone',width:1200,height:1200,bodyW:603,bodyH:300,joint:3,fit:false}).periodic,false);
 const m=structuredMaterial('tile',64,64,42,1,1,{exactLayout:true,coverage:1212,coverageH:1212,unit:603,unitH:300,joint:3});
 assert.equal(m.geometry.pattern,'herringbone');assert.ok(m.heightField.every(Number.isFinite));
});
test('regular hexagonal physical layout has true flat-to-flat body size and joint width',()=>{
 const g=complexLayoutGeometry({pattern:'hexagonal',width:606,height:1000,bodyW:300,bodyH:300,joint:3});
 assert.equal(g.pitchX,303);assert.ok(Math.abs(g.bodyH-600/Math.sqrt(3))<1e-9);
 assert.ok(Math.abs(complexLayoutSample(g,0,0).edge-150)<1e-9);
 assert.ok(Math.abs(complexLayoutSample(g,151.5,0).edge+1.5)<1e-9);
 const a=complexLayoutSample(g,37,55),b=complexLayoutSample(g,37+g.pitchX,55+g.pitchY);
 assert.ok(Math.abs(a.edge-b.edge)<1e-8);
 const m=structuredMaterial('tile',80,60,42,2,1,{exactLayout:true,coverage:606,coverageH:g.pitchY,unit:300,unitH:300,joint:3});
 assert.equal(m.geometry.pattern,'hexagonal');assert.ok(m.heightField.every(Number.isFinite));
});

import {inspectExportPNG,inspectExportZIP} from '../scripts/export-integrity.mjs';
test('non-periodic crop normals clamp opposite edges instead of wrapping',()=>{
 const field=Float32Array.from([0,.2,1,0,.2,1,0,.2,1]);
 const clamped=normalMap(field,3,3,3,false,'clamp'),wrapped=normalMap(field,3,3,3);
 assert.ok(clamped.data[0]<128);assert.ok(wrapped.data[0]>128);
});
test('all six strip PNGs equal direct sampling for periodic and cropped complex physical layouts',async()=>{
 for(const [variant,fitLayout,unit] of [[0,false,600],[1,false,603],[1,true,603],[2,false,300],[2,true,300]]){
  const width=73,height=67,options={exactLayout:true,coverage:1150,coverageH:780,unit,unitH:300,joint:3,fitLayout};
  const direct=structuredMaps(structuredMaterial('tile',width,height,42,variant,1,options),3);
  const r=await highResMaterial({category:'tile',variant,width,height,seed:42,options});
  assert.equal(r.manifest.normalBoundary,fitLayout?'repeat':'clamp');
  for(const [key,blob] of Object.entries(r.maps))await inspectExportPNG(blob,{width,height,key,reference:direct[key]});
  const entries=[...Object.entries(r.maps).map(([k,v])=>[k+'.png',v]),['manifest.json',new Blob([JSON.stringify(r.manifest)])]];
  await inspectExportZIP(await zipBlobs(entries),entries);
 }
});
test('independent export reader detects damaged PNG and ZIP payloads',async()=>{
 const r=await highResMaterial({category:'tile',width:24,height:35,maps:['height']});
 const bytes=new Uint8Array(await r.maps.height.arrayBuffer());bytes[40]^=1;
 await assert.rejects(inspectExportPNG(new Blob([bytes]),{width:24,height:35,key:'height'}));
 const entries=[['height.png',r.maps.height]],zip=await zipBlobs(entries),z=new Uint8Array(await zip.arrayBuffer());z[41]^=1;
 await assert.rejects(inspectExportZIP(new Blob([z]),entries));
});

test('exact basketweave alternates two intact boards and rejects mismatched dimensions',()=>{
 const g=complexLayoutGeometry({pattern:'basketweave',width:1212,height:1212,bodyW:603,bodyH:300,joint:3});
 assert.equal(g.pitchX,1212);assert.equal(g.pitchY,1212);
 assert.equal(complexLayoutSample(g,100,100).vertical,false);assert.equal(complexLayoutSample(g,700,100).vertical,true);
 assert.equal(complexLayoutSample(g,100,303).edge,-1.5);
 assert.throws(()=>complexLayoutGeometry({pattern:'basketweave',bodyW:600,bodyH:300,joint:3}));
});
test('chevron uses 45 degree edge, physical width and periodic mitre seams',()=>{
 const g=complexLayoutGeometry({pattern:'chevron',bodyW:600,bodyH:100,joint:3});
 assert.ok(Math.abs((g.boardPitch-3)*Math.SQRT2-600)<1e-9);
 assert.ok(Math.abs(g.pitchY/Math.SQRT2-103)<1e-9);
 const x=70,y=70+g.pitchY/2,a=complexLayoutSample(g,x,y),b=complexLayoutSample(g,x+g.pitchX,y+g.pitchY);
 assert.ok(Math.abs(a.edge-50)<1e-8);assert.ok(Math.abs(a.edge-b.edge)<1e-8);assert.equal(complexLayoutSample(g,0,y).edge,-1.5);
});
test('octagon and dot uses regular octagon and derived square separated by requested joint',()=>{
 const g=complexLayoutGeometry({pattern:'octagon-dot',bodyW:300,bodyH:100,joint:3});
 const a=complexLayoutSample(g,0,0),d=complexLayoutSample(g,g.pitchX/2,g.pitchY/2);
 assert.equal(a.dot,false);assert.equal(a.edge,150);assert.equal(d.dot,true);
 assert.ok(Math.abs(d.edge-g.dotSideMm/2)<1e-8);
 assert.ok(Math.abs((g.cornerCut+3-g.dotRadius)/Math.SQRT2-3)<1e-8);
});
test('brick bond headers and stretchers use aligned physical modules',()=>{
 for(const pattern of ['flemish','english','header']){
  const g=complexLayoutGeometry({pattern,width:1000,height:500,bodyW:215,bodyH:65,joint:10});
  assert.equal(g.headerWidth,102.5);
  const a=complexLayoutSample(g,31,25),b=complexLayoutSample(g,31+g.widthMm,25+g.heightMm);
  assert.ok(Math.abs(a.edge-b.edge)<1e-8);assert.equal(a.col,b.col);assert.equal(a.row,b.row);
 }
});
test('all brick and tile exact recipes export six aligned maps with physical period metadata',async()=>{
 for(const category of ['brick','tile'])for(let variant=0;variant<8;variant++){
  const width=39,height=35,options={exactLayout:true,coverage:1200,coverageH:800,unit:603,unitH:300,joint:3,fitLayout:true};
  const direct=structuredMaterial(category,width,height,42,variant,1,options),m=structuredMaps(direct);
  assert.equal(direct.geometry.periodic,true);
  const result=await highResMaterial({category,variant,width,height,seed:42,options});
  for(const [key,blob] of Object.entries(result.maps))await inspectExportPNG(blob,{width,height,key,reference:m[key]});
 }
});

import {anisotropicNoise,shadePBRSphere} from '../public/engine.mjs';
import {woodFiber} from '../public/material-shapes.mjs';
test('anisotropic wood fiber stays periodic on both axes',()=>{
 for(const [u,v] of [[.125,.32],[.33,.91],[.997,.002]]){
  assert.ok(Math.abs(anisotropicNoise(u,v,42,96,4)-anisotropicNoise(u+1,v-1,42,96,4))<1e-10);
  assert.ok(Math.abs(woodFiber(u,v,42,24,1)-woodFiber(u+1,v+1,42,24,1))<1e-10);
 }
});
test('walnut has bounded, seed-dependent directional fibers at visual-preview scale',()=>{
 const step=1/320, seeds=[42,137,281], seen=new Set();
 for(const seed of seeds){
  let across=0,along=0,lo=1,hi=0;
  for(let y=0;y<32;y++)for(let x=0;x<96;x++){
   const u=x/96,v=y/32,a=woodFiber(u,v,seed,12,1);
   assert.ok(a>=0&&a<=1);
   assert.ok(Math.abs(a-woodFiber(u+1,v-1,seed,12,1))<1e-10);
   across+=Math.abs(a-woodFiber(u+step,v,seed,12,1));
   along+=Math.abs(a-woodFiber(u,v+step,seed,12,1));
   lo=Math.min(lo,a);hi=Math.max(hi,a);
  }
  assert.ok(hi-lo>.45,'the profile should retain broad and fine tonal variation');
  assert.ok(across>4*along,'elongated vessels must read across rather than along the grain');
  seen.add(woodFiber(.22,.39,seed,12,1));
 }
 assert.equal(seen.size,seeds.length);
});
test('CPU GGX diagnostic uses normal, roughness, metallic and AO without editing maps',()=>{
 const m=structuredMaps(structuredMaterial('metal',48,48,42,1)),original=Object.fromEntries(Object.entries(m).map(([k,v])=>[k,crc32(v.data)]));
 const before=shadePBRSphere(m,64,64),normalOff=shadePBRSphere(m,64,64,{normalOn:false}),aoOff=shadePBRSphere(m,64,64,{aoOn:false});
 assert.notDeepEqual(before.data,normalOff.data);
 // Oxidized metal recipe AO is unity; use an independently controlled AO fixture.
 const dark=rgb(48,48);dark.data.fill(0);for(let i=3;i<dark.data.length;i+=4)dark.data[i]=255;
 assert.notDeepEqual(before.data,shadePBRSphere({...m,ao:dark},64,64).data);
 assert.notDeepEqual(before.data,shadePBRSphere({...m,metallic:dark},64,64).data);
 assert.notDeepEqual(before.data,shadePBRSphere({...m,roughness:dark},64,64).data);
 assert.deepEqual(Object.fromEntries(Object.entries(m).map(([k,v])=>[k,crc32(v.data)])),original);
});

import {ProjectHistory} from '../public/project.mjs';
test('project history restores actual map revisions, lock states and dependency freshness',()=>{
 const p=new MaterialProject(),h=new ProjectHistory();p.newBase(material('brick',16,16));p.recalculate();h.capture(p,3);
 const original=p.slots.normal.image;p.lock('normal',true);h.capture(p,3);p.replace('height',rgb(16,16));h.capture(p,3,'height');
 assert.equal(p.slots.normal.stale,true);assert.equal(h.move(p,-1).active,'normal');assert.equal(p.slots.normal.stale,false);assert.equal(p.slots.normal.locked,true);assert.equal(p.slots.normal.image,original);
 h.move(p,-1);assert.equal(p.slots.normal.locked,false);h.move(p,1);assert.equal(p.slots.normal.locked,true);p.lock('normal',false);h.capture(p,4);assert.equal(h.canRedo,false);
 assert.equal(h.move(p,-1).strength,3);assert.equal(p.slots.normal.locked,true);
});
test('project history evicts large snapshots and never retains unbounded maps',()=>{
 const p=new MaterialProject(),h=new ProjectHistory({maxStates:3,maxBytes:5000});p.newBase(material('brick',8,8));p.recalculate();h.capture(p);
 for(let i=0;i<10;i++){p.recalculate(2+i/10);h.capture(p)}
 assert.ok(h.states.length<=3);assert.ok(h.index===h.states.length-1);
 const small=new ProjectHistory({maxBytes:1});small.capture(p);p.recalculate();small.capture(p);assert.equal(small.canUndo,false);assert.equal(small.states.length,1);
});

test('streamed engine bundles match ordinary export layouts including normal convention and alpha',async()=>{
 const category='metal',variant=1,width=71,height=69,seed=42;
 const source=structuredMaps(structuredMaterial(category,width,height,seed,variant),3);
 for(const target of ['blender','unity-standard','unity-urp','unity-hdrp','unreal','godot','gltf']){
  const direct=engineMaps(source,target),r=await highResMaterial({category,variant,width,height,seed,target});
  assert.deepEqual(Object.keys(r.maps),Object.keys(direct.maps));assert.equal(r.manifest.export.target,target);
  assert.equal(r.manifest.normalConvention,target==='unreal'?'DirectX':'OpenGL');
  assert.deepEqual(r.manifest.export.channels,direct.manifest.channels);
  for(const [key,blob] of Object.entries(r.maps))await inspectExportPNG(blob,{width,height,key,reference:direct.maps[key]});
 }
 await assert.rejects(highResMaterial({category,width,height,target:'unreal',maps:['normal']}),/complete map bundle/);
 await assert.rejects(highResMaterial({category,width,height,target:'unknown'}),/Unknown export target/);
});

import {normalizedPattern,normalizedPatternSample} from '../public/geometry.mjs';
test('default complex patterns reuse intact periodic geometry with matching cell identity',()=>{
 for(const pattern of ['chevron','hexagonal','basketweave','octagon-dot','flemish','english','header']){
  const g=normalizedPattern(pattern,5,.035,13);
  for(const [u,v] of [[.13,.27],[.67,.93],[.995,.002]]){
   const a=normalizedPatternSample(g,u,v),b=normalizedPatternSample(g,u+1,v-1);
   assert.ok(Math.abs(a.edge-b.edge)<1e-9);assert.equal(a.col,b.col);assert.equal(a.row,b.row);
  }
 }
 const g=normalizedPattern('chevron',5,.035),a=normalizedPatternSample(g,.02,.1),b=normalizedPatternSample(g,.02+g.boardPitch/g.widthMm,.1);
 assert.notEqual(a.vertical,b.vertical);assert.ok(a.short>=0&&a.short<1&&a.long>=0&&a.long<1);
});
test('corrected default recipes preserve direct and strip channel equivalence',async()=>{
 for(const [category,variant] of [['wood',9],['brick',1],['brick',4],['brick',5],['brick',6],['tile',2],['tile',3],['tile',4],['tile',5],['tile',7]]){
  const width=71,height=69,seed=137,scale=1.3,options={coverage:1170,joint:3};
  const m=structuredMaps(structuredMaterial(category,width,height,seed,variant,scale,options));
  const r=await highResMaterial({category,variant,width,height,seed,scale,options});
  for(const [key,blob] of Object.entries(r.maps))await inspectExportPNG(blob,{width,height,key,reference:m[key]});
 }
});

import {warpedCell,shrinkageCrack,treadField,bladeField as naturalBladeField} from '../public/material-shapes.mjs';
test('organic structure fields wrap in both axes and retain finite bounded relief',()=>{
 for(const [u,v] of [[.124,.37],[.61,.86],[.999,.002]]){
  const a=warpedCell(u,v,137,17),b=warpedCell(u+1,v-1,137,17);
  assert.ok(Math.abs(a.edge-b.edge)<1e-9);assert.equal(a.tone,b.tone);
  for(const fn of [(x,y)=>shrinkageCrack(x,y,42,12),(x,y)=>treadField(x,y,42,10),(x,y)=>naturalBladeField(x,y,42,30,5).blade]){
   const z=fn(u,v);assert.ok(z>=0&&z<=1);assert.ok(Math.abs(z-fn(u+1,v-1))<1e-9);
  }
 }
});
test('organic material variants preserve exact strip sampling with aligned maps',async()=>{
 for(const [category,variant] of [['stone',0],['stone',1],['stone',5],['metal',7],['concrete',5],['grass',2],['grass',3],['leather',5],['asphalt',1]]){
  const width=67,height=65,seed=137,scale=1.3;
  const direct=structuredMaps(structuredMaterial(category,width,height,seed,variant,scale));
  const result=await highResMaterial({category,variant,width,height,seed,scale});
  for(const [key,blob] of Object.entries(result.maps))await inspectExportPNG(blob,{width,height,key,reference:direct[key]});
 }
});

import {dryStoneCell} from '../public/material-shapes.mjs';
test('dry stone wall courses use irregular but periodic individual stone boundaries',()=>{
 const samples=[[.122,.317],[.996,.002],[.4,.65]];
 for(const [u,v] of samples){const a=dryStoneCell(u,v,42,7,21),b=dryStoneCell(u+1,v-1,42,7,21);assert.ok(Math.abs(a.edge-b.edge)<1e-9);assert.equal(a.row,b.row);assert.equal(a.col,b.col);assert.equal(a.tone,b.tone);assert.ok(a.cx>=0&&a.cx<=1&&a.cy>=0&&a.cy<=1)}
 const counts=new Set(Array.from({length:40},(_,i)=>dryStoneCell(.31,i/40,42,6,18).row));assert.ok(counts.size>=16);
});
test('four visual correction recipes retain aligned direct and strip output',async()=>{
 for(const [category,variant] of [['stone',7],['grass',0],['grass',5],['carpet',5]]){
  const width=67,height=65,seed=42;
  const direct=structuredMaps(structuredMaterial(category,width,height,seed,variant));
  const result=await highResMaterial({category,variant,width,height,seed});
  for(const [key,blob] of Object.entries(result.maps))await inspectExportPNG(blob,{width,height,key,reference:direct[key]});
 }
});

test('CPU fallback supports four surfaces, UV repeat and channel solo',()=>{const m=structuredMaps(structuredMaterial('brick',48,48,42,0));const images=[0,1,2,3].map(shape=>shadePBRSphere(m,64,64,{shape,repeat:1}));assert.equal(new Set(images.map(x=>crc32(x.data))).size,4);assert.notDeepEqual(images[0].data,shadePBRSphere(m,64,64,{shape:0,repeat:3}).data);assert.notDeepEqual(images[0].data,shadePBRSphere(m,64,64,{shape:0,solo:2,repeat:1}).data);for(const im of images)assert.equal(im.data.length,64*64*4)});

import {phaserCompatiblePack} from '../public/atlas.mjs';
test('generic rotation is preserved and Phaser receives independent upright pages',()=>{const a=rgb(400,300),b=rgb(180,380);a.data.fill(120);b.data.fill(220);const opts={max:512,rotate:true,trimAlpha:false,deduplicate:false};const generic=packAtlas([a,b],opts);assert.equal(generic.pages.length,1);assert.ok(generic.frames[1].rotated);const safe=phaserCompatiblePack([a,b],generic,opts);assert.ok(safe.repacked);assert.equal(safe.packed.pages.length,2);assert.ok(safe.packed.frames.every(f=>!f.rotated));assert.ok(generic.frames[1].rotated);assert.throws(()=>phaserAtlas({pages:[],frames:generic.frames}),/upright/);});

test('engine export converts imported DX exactly once and declares target shader',()=>{const m=structuredMaps(structuredMaterial('metal',12,12,42,1));const dx=engineMaps(m,'unreal').maps.normal,fromDX={...m,normal:dx};assert.deepEqual(engineMaps(fromDX,'unreal',{sourceNormalConvention:'DirectX'}).maps.normal.data,dx.data);assert.deepEqual(engineMaps(fromDX,'blender',{sourceNormalConvention:'DirectX'}).maps.normal.data,m.normal.data);assert.equal(engineMaps(fromDX,'unity-hdrp',{sourceNormalConvention:'DirectX'}).manifest.shader,'HDRP/Lit');assert.equal(engineMaps(m,'unity-standard').manifest.actualImport,'NOT_RUN');assert.throws(()=>engineMaps(m,'gltf',{sourceNormalConvention:'unknown'}));});
test('full resolution manifest declares physical coverage and streaming encoded checksums',async()=>{const r=await highResMaterial({category:'tile',variant:0,width:63,height:47,target:'unity-hdrp',options:{exactLayout:true,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3,fitLayout:true}});assert.equal(r.manifest.coverage.widthMm,1206);assert.equal(r.manifest.coverage.heightMm,606);assert.equal(r.manifest.coverage.mmPerPixelY,606/47);assert.equal(r.manifest.export.shader,'HDRP/Lit');for(const [k,b] of Object.entries(r.maps)){const m=r.manifest.files[k+'.png'];assert.equal(m.bytes,b.size);assert.equal(m.crc32,crc32(new Uint8Array(await b.arrayBuffer())).toString(16).padStart(8,'0'));assert.equal(m.bitDepth,k==='height'?16:8);}});

import {endGrainField,knotField,knitField,pileField} from '../public/material-shapes.mjs';
test('new structural material fields repeat exactly at full-period coordinates',()=>{for(const field of [(u,v)=>endGrainField(u,v,42),(u,v)=>knotField(u,v,42),(u,v)=>knitField(u,v,42,72,true),(u,v)=>pileField(u,v,42,43,true)])for(const [u,v] of [[.13,.22],[.92,.81],[.001,.998]]){const a=field(u,v),b=field(u+1,v+1);for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])<1e-8,k)}});

import {marbleVeins,cloverField} from '../public/material-shapes.mjs';
test('procedural reference-strength is resolution-stable for analytic UV gradients',()=>{const sample=n=>{const im=rgb(n,n);im.heightField=new Float32Array(n*n);im.roughnessField=new Float32Array(n*n);im.aoField=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)im.heightField[y*n+x]=.5+.2*Math.sin(2*Math.PI*x/n*3)+.2*Math.cos(2*Math.PI*y/n*3);return [...structuredMaps(im,24).normal.data.slice((n*n/8+n/8)*4,(n*n/8+n/8)*4+4)]};let a=sample(256),b=sample(1024);assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=1),JSON.stringify({a,b}));});
test('marble vein and clover leaflet masks repeat continuously across periods',()=>{for(const fn of [marbleVeins,cloverField])for(const [u,v] of [[.12,.31],[.91,.81],[.003,.997]]){const a=fn(u,v,42,6),b=fn(u+1,v+1,42,6);for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])<1e-8,k)}});

import {decodeRGBA8,pngRGBA8} from '../public/codecs.mjs';
test('odd-size semitransparent tile preserves exact RGBA including zero alpha',async()=>{const im=rgb(251,193);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)im.data.set([x%256,y%256,(x*17+y*29)%256,(x+y)%256],(y*im.width+x)*4);const decoded=await decodeRGBA8(await pngRGBA8(im));assert.deepEqual(decoded.data,im.data);const out=tileTransform(decoded,{repeat:3,repeatY:3,rotation:0,offsetX:0,offsetY:0,scaleX:1,scaleY:1});assert.equal(out.width,753);assert.equal(out.height,579);const restored=await decodeRGBA8(await pngRGBA8(out));for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){const k=(y*out.width+x)*4,j=((y%193)*251+x%251)*4;for(let c=0;c<4;c++)assert.equal(restored.data[k+c],im.data[j+c])}});

import {equalizePlane} from '../public/texture-preprocess.mjs';
test('directional illumination equalization removes a controlled ramp without erasing fine detail',()=>{const w=251,h=193,im=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let z=(120+(x%2?18:-18))*(.7+.3*x/(w-1));im.data.set([z,z,z,255],(y*w+x)*4)}let out=equalizePlane(im,1),band=(m,l,r)=>{let sum=0,n=0;for(let y=0;y<h;y++)for(let x=l;x<r;x++){sum+=m.data[(y*w+x)*4];n++}return sum/n};assert.ok(Math.abs(band(out,0,20)-band(out,w-20,w))<Math.abs(band(im,0,20)-band(im,w-20,w))*.25);assert.ok(Math.abs(out.data[(100*w+100)*4]-out.data[(100*w+101)*4])>25);assert.equal(out.data[3],255)});
test('offset blend averages both pixels at the central join for odd and even widths',()=>{for(const w of [251,252]){const h=8,a=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let z=Math.round(32+192*x/(w-1));a.data.set([z,z,z,255],(y*w+x)*4)}const result=seamless(a,.15),x=w-Math.floor(w/2);assert.ok(Math.abs(result.data[(3*w+x)*4]-result.data[(3*w+x-1)*4])<=1);}});

import {seamless} from '../public/engine.mjs';

test('wood exact herringbone and staggered flooring keep physical dimensions and export aligned channels',async()=>{for(const [variant,unit,unitH,joint,coverage,coverageH] of [[8,603,300,3,1212,1212],[10,600,300,3,1206,606],[7,300,300,3,606,606]]){const options={exactLayout:true,coverage,coverageH,unit,unitH,joint,fitLayout:true};const width=79,height=71,m=structuredMaterial('wood',width,height,42,variant,1,options);assert.equal(m.geometry.widthMm,coverage);assert.equal(m.geometry.heightMm,coverageH);assert.equal(m.geometry.bodyW,unit);assert.equal(m.geometry.bodyH,unitH);assert.equal(m.geometry.periodic,true);const maps=structuredMaps(m);const r=await highResMaterial({category:'wood',variant,width,height,options});for(const [k,b] of Object.entries(r.maps))await inspectExportPNG(b,{width,height,key:k,reference:maps[k]});}assert.throws(()=>structuredMaterial('wood',32,32,42,8,1,{exactLayout:true,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3}));});

import {classifyReleaseStates,REQUIRED_STATES,OPTIONAL_ENGINE_IMPORTS} from '../scripts/release-policy.mjs';
test('engine-only release amendment keeps all original mandatory gates and current export contract fail closed',()=>{const states=Object.fromEntries([...REQUIRED_STATES.map(k=>[k,'PASS']),...OPTIONAL_ENGINE_IMPORTS.map(k=>[k,'NOT_RUN'])]);const ok=classifyReleaseStates(states);assert.equal(ok.problems.length,0);assert.equal(ok.advisories.length,4);for(const key of REQUIRED_STATES){assert.equal(classifyReleaseStates({...states,[key]:'FAIL'}).problems.length,1,key);const missing={...states};delete missing[key];assert.equal(classifyReleaseStates(missing).problems.length,1,key)}assert.equal(classifyReleaseStates({...states,otherRequired:'BLOCKED'}).problems.length,1);assert.throws(()=>classifyReleaseStates({...states,unityURP:'UNKNOWN'}));});

test('end-grain and marble revised fields are deterministic, bounded and periodic',()=>{for(const fn of [endGrainField,marbleVeins])for(const [u,v] of [[.0001,.003],[.9999,.5],[.49,.51],[.3,.8]]){const a=fn(u,v,42,6),b=fn(u+1,v+1,42,6);for(const k of Object.keys(a)){assert.ok(a[k]>=0&&a[k]<=1,k);assert.ok(Math.abs(a[k]-b[k])<1e-8,k)}}});

import {shagTuftField} from '../public/material-shapes.mjs';
test('warped mineral bands and compact-support tuft fibres are bounded and tile-periodic across scale',()=>{for(const n of [6,12,24])for(const fn of [marbleVeins,shagTuftField])for(const [u,v] of [[.003,.997],[.9999,.45],[.34,.87],[.5,.5]]){const a=fn(u,v,42,n),b=fn(u+1,v-1,42,n);for(const k of Object.keys(a)){assert.ok(a[k]>=0&&a[k]<=1,k);assert.ok(Math.abs(a[k]-b[k])<1e-8,k)}}});

test('local normal mask preserves black and transparent pixels byte-exactly, blends gray and renormalizes white',()=>{const a=rgb(4,1),m=rgb(4,1),d=rgb(4,1);for(let i=0;i<4;i++){a.data.set([150,160,248,100+i*30],i*4);d.data.set([190,128,238,255],i*4)}m.data.set([0,0,0,255,255,255,255,0,128,128,128,255,255,255,255,255]);const p={strength:1.7,mix:.6,flip:true},full=editNormal(a,p,d).out,r=editNormal(a,p,d,m);assert.deepEqual(r.out.data.slice(0,8),a.data.slice(0,8));assert.deepEqual(r.out.data.slice(12,16),full.data.slice(12,16));assert.equal(r.masked,.5);const k=8;assert.equal(r.out.data[k+3],a.data[k+3]);const n=Array.from(r.out.data.slice(k,k+3),x=>x/127.5-1);assert.ok(Math.abs(Math.hypot(...n)-1)<.008);assert.notDeepEqual(r.out.data.slice(k,k+3),a.data.slice(k,k+3));assert.notDeepEqual(r.out.data.slice(k,k+3),full.data.slice(k,k+3));assert.throws(()=>editNormal(a,p,d,rgb(1,1)),/dimensions differ/)});

test('knit and rib yarn profiles join continuously across stitches and UV repeats',()=>{
 for(const n of [16,72,160])for(const rib of [false,true])for(const seed of [42,137]){
  const cols=Math.max(4,Math.round(n/3)*2),rows=Math.max(4,Math.round(n/2));
  for(const u of [.001,.138,.541,.999])for(const v of [.007,.23,.77,.999]){
   const p=knitField(u,v,seed,n,rib), q=knitField(u+1,v-1,seed,n,rib);
   assert.ok(p.height>=0&&p.height<=1&&p.tone>=0&&p.tone<=1.2);
   assert.ok(Math.abs(p.height-q.height)<1e-8&&Math.abs(p.tone-q.tone)<1e-8);
  }
  for(let i=1;i<11;i++){
   const u=i/cols,v=(i+.31)/rows,d=1e-8;
   for(const [p,q] of [[knitField(u-d,v,seed,n,rib),knitField(u+d,v,seed,n,rib)],[knitField(u,(i/rows)-d,seed,n,rib),knitField(u,(i/rows)+d,seed,n,rib)]]){
    assert.ok(Math.abs(p.height-q.height)<.002&&Math.abs(p.tone-q.tone)<.002,'visible stitch-cell jump');
   }
  }
 }
});
test('knit revisions retain aligned strip exports for both existing recipes',async()=>{
 for(const variant of [2,7]){
  const width=101,height=139,seed=137,category='fabric';
  const reference=structuredMaps(structuredMaterial(category,width,height,seed,variant));
  const output=await highResMaterial({category,variant,width,height,seed});
  for(const [key,blob] of Object.entries(output.maps))await inspectExportPNG(blob,{width,height,key,reference:reference[key]});
 }
});

test('ash and birch stay tileable without dominant regular growth bands',()=>{
 for(const [variant,frequency] of [[4,32],[5,46]]){
  for(const seed of [42,177]){
   const size=384,material=structuredMaterial('wood',size,size,seed,variant);
   let frequencyEnergy=0;
   for(let y=0;y<size;y++){
    let sum=0,squares=0,real=0,imaginary=0;
    for(let x=0;x<size;x++){
     const red=material.data[4*(y*size+x)],phase=2*Math.PI*frequency*x/size;
     sum+=red;
     squares+=red*red;
     real+=red*Math.cos(phase);
     imaginary+=red*Math.sin(phase);
    }
    frequencyEnergy+=(real*real+imaginary*imaginary)/Math.max(1,size*squares-sum*sum);
   }
   assert.ok(frequencyEnergy/size<.0045,'A regular dominant growth band should not return');
   const doubled=structuredMaterial('wood',size,8,seed,variant,1,{startY:8,fullHeight:8});
   const first=structuredMaterial('wood',size,8,seed,variant);
   assert.deepEqual(doubled.data,first.data,'The material must wrap over a full vertical period');
  }
 }
});

import {nominalOrganicPitch} from '../public/recipes-extra.mjs';
test('nominal pebbled grain and weathered aggregate scale track coverage without claiming measurements',async()=>{
 for(const [category,variant,coverage,pitch] of [['leather',1,300,3],['asphalt',2,1000,10]]){
  const q=nominalOrganicPitch(category,variant,coverage);assert.equal(q.pitchMm,pitch);assert.equal(q.measured,false);assert.equal(nominalOrganicPitch(category,variant,coverage,2).pitchMm,pitch/2);
  const m=structuredMaterial(category,79,65,42,variant,1,{coverage});assert.equal(m.nominalFeaturePitchMm,pitch);assert.equal(m.featureScale.measured,false);
  const r=await highResMaterial({category,variant,width:79,height:65,seed:42,options:{coverage}});assert.equal(r.manifest.coverage.nominalFeaturePitchMm,pitch);assert.equal(r.manifest.coverage.featureScale.measured,false);
  for(const [key,blob] of Object.entries(r.maps))await inspectExportPNG(blob,{width:79,height:65,key,reference:structuredMaps(m)[key]});
 }
});
test('eight material refinements retain exact same-coordinate strip outputs for both seeds',async()=>{
 for(const [category,variant] of [['wood',2],['wood',3],['stone',5],['grass',4],['grass',5],['carpet',3],['leather',1],['asphalt',2]])for(const seed of [42,137]){
  const width=73,height=65,m=structuredMaps(structuredMaterial(category,width,height,seed,variant));const r=await highResMaterial({category,variant,width,height,seed});
  for(const [key,blob] of Object.entries(r.maps))await inspectExportPNG(blob,{width,height,key,reference:m[key]});
 }
});

import {endGrainField,knotField} from '../public/material-shapes.mjs';
test('cropped end-grain arcs and knot displacement are periodic and bounded',()=>{
 for(const seed of [42,137])for(let i=0;i<32;i++){const x=i/32,y=(i*13%32)/32;
  const a=endGrainField(x,y,seed),b=endGrainField(x+1,y,seed),c=endGrainField(x,y+1,seed);
  assert.ok(Math.abs(a.grain-b.grain)<1e-8&&Math.abs(a.grain-c.grain)<1e-8);assert.ok(Math.abs(a.split-b.split)<1e-8&&Math.abs(a.split-c.split)<1e-8);
  const k=knotField(x,y,seed),l=knotField(x+1,y,seed),m=knotField(x,y+1,seed);
  assert.ok(Math.abs(k.bend)<.12&&Math.abs(k.bend-l.bend)<1e-8&&Math.abs(k.bend-m.bend)<1e-8);
 }
 for(const variant of [1,2,3,4,5]){const a=structuredMaterial('wood',96,80,42,variant,1,{coverage:1000}),b=structuredMaterial('wood',96,80,42,variant,2,{coverage:1000}),c=structuredMaterial('wood',96,80,42,variant,1,{coverage:2000});assert.notEqual(crc32(a.data),crc32(b.data));assert.deepEqual(b.data,c.data)}
});
