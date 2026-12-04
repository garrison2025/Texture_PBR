// Original deterministic examples from the shipped functions; no external assets.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rgb,scalar,memoryBytes,shadePBRSphere} from '../public/engine.mjs';
import {blendImages,channels,splitChannels} from '../public/advanced.mjs';
import {resizeTexture} from '../public/resize.mjs';
import {spriteGrid} from '../public/sprite.mjs';
import {encodingPolicy} from '../public/encoding-policy.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {encodePNG} from './preview-png.mjs';
import {png16,decodeGray16,decodeRGBA8,pngRGBA8} from '../public/codecs.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function buildToolExamples(){
 const dir='dist/tool-examples',records={},routes={};await fs.mkdir(dir,{recursive:true});
 async function add(id,image,caption,depth=8){
  const bytes=depth===16?await png16(image.heightField,image.width,image.height):encodePNG(image),url='/tool-examples/'+id+'.png';
  await fs.writeFile('dist'+url,bytes);records[id]={url,width:image.width,height:image.height,bitDepth:depth,bytes:bytes.length,sha256:hash(bytes),caption,source:'Original deterministic diagnostic fixture; not a photograph or measured material'};
  return id;
 }
 const solid=(w,h,c)=>{const im=rgb(w,h);for(let i=0;i<im.data.length;i+=4)im.data.set(c,i);return im};
 const w=64,h=64,base=solid(w,h,[60,90,130,255]),layer=solid(w,h,[205,140,70,255]),mask=scalar(Float32Array.from({length:w*h},(_,i)=>i%w<32?0:1),w,h);
 const blend=blendImages(base,[layer,mask],{threshold:.5,masked:true});assert.deepEqual([...blend.data.slice(0,4)],[60,90,130,255]);assert.notDeepEqual([...blend.data.slice(32*4,33*4)],[60,90,130,255]);
 routes['/texture-blender/']={summary:'A black mask preserves the base; a white mask permits the selected layer opacity in linear light.',steps:'Import the base, layer and mask in that order. Select masked blend and 50% mix. The left half stays unchanged; the right is blended, not an sRGB byte average.',ids:[await add('blend-base',base,'Base: opaque blue.'),await add('blend-layer',layer,'Layer: opaque ochre.'),await add('blend-mask',mask,'Black/white half mask.'),await add('blend-result',blend,'Actual masked blend at 50% mix.')],metrics:{unchangedLeftRGBA:[...blend.data.slice(0,4)],blendedRightRGBA:[...blend.data.slice(32*4,33*4)]}};
 const ramp=Float32Array.from({length:128*64},(_,i)=>(i%128)/127),height={...scalar(ramp,128,64),heightField:ramp},resized=resizeTexture(height,{width:64,height:32,fit:'stretch',filter:'linear',kind:'height'}).image;
 assert.equal(resized.heightField.length,2048);
 routes['/batch-texture-converter/']={summary:'A 16-bit grayscale height map can be resized without converting it to 8-bit color.',steps:'Load the input PNG, set 64 × 32, stretch, linear interpolation and PNG with 16-bit preservation. The output is a single-file fixture; repeat in a queue to export a batch ZIP.',ids:[await add('resize-height-input',height,'128 × 64 linear height ramp, 16-bit PNG.',16),await add('resize-height-output',resized,'64 × 32 resized height field, 16-bit PNG.',16)],metrics:{input:[128,64],output:[64,32],bitDepth:16}};
 const a=scalar(Float32Array.from({length:w*h},(_,i)=>(i%w)/63),w,h),rough=scalar(Float32Array.from({length:w*h},(_,i)=>Math.floor(i/w)/63),w,h),metal=scalar(Float32Array.from({length:w*h},(_,i)=>i%w<32?0:1),w,h),orm=channels([a,rough,metal],w,h,'orm'),unpacked=splitChannels(orm);
 assert.deepEqual(unpacked.R.data,a.data);assert.deepEqual(unpacked.G.data,rough.data);assert.deepEqual(unpacked.B.data,metal.data);
 routes['/pbr-channel-packer/']={summary:'ORM stores ambient occlusion in red, roughness in green and metallic in blue. Alpha is 255 in this fixture.',steps:'Import the three scalar PNGs in AO, roughness, metallic order and select ORM. Export as PNG; split the output to recover each source channel. Treat the packed file as non-color data.',ids:[await add('orm-ao',a,'Input R: AO horizontal ramp.'),await add('orm-roughness',rough,'Input G: roughness vertical ramp.'),await add('orm-metallic',metal,'Input B: binary metalness.'),await add('orm-packed',orm,'Actual packed ORM; all three channels round-trip exactly.')],metrics:{scalarChannelsExact:3,alpha:255}};
 const frames=[0,1,2].map(n=>{const im=rgb(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if((x-(8+n*8))**2+(y-16)**2<=36)im.data.set([230,170,60,255],(y*32+x)*4);return im});
 const sheet=spriteGrid(frames,[0,1,2],{columns:3,fps:8});assert.equal(sheet.out.width,96);assert.equal(sheet.frames[2].x,64);
 routes['/sprite-sheet-maker/']={summary:'Three original transparent frames form a 96 × 32 sprite strip.',steps:'Load frames 1–3 in order, choose three columns and 8 frames per second. Export the grid and frame metadata. The three frame X offsets are 0, 32 and 64.',ids:[...await Promise.all(frames.map((im,i)=>add('sprite-frame-'+(i+1),im,'Frame '+(i+1)+', 32 × 32 RGBA.'))),await add('sprite-grid-output',sheet.out,'Actual spriteGrid output, 96 × 32.')],metrics:{width:96,height:32,frames:sheet.frames,fps:8}};
 const src=structuredMaterial('brick',96,96,42,0);const png=await pngRGBA8(src),decoded=await decodeRGBA8(png);assert.deepEqual(decoded.data,src.data);
 const transparent=solid(32,32,[220,60,40,128]);let rejected=false;try{encodingPolicy(transparent,{format:'jpeg'})}catch{rejected=true}assert.ok(rejected);
 const matte=encodingPolicy(transparent,{format:'jpeg',allowLossy:true,jpegBackground:'#ffffff'}).image;
 routes['/texture-compressor/']={summary:'PNG is lossless in this example; JPEG requires an explicit matte for transparent color textures.',steps:'Load the brick input and choose PNG; the decoded bytes match the input pixels. For the transparent fixture, choose JPEG only after explicit loss permission and white matte. The matte image here is the actual pre-encoding result, not a JPEG quality benchmark.',ids:[await add('compress-input',src,'Original brick color fixture.'),await add('compress-roundtrip',decoded,'Decoded lossless PNG result.'),await add('compress-alpha',transparent,'Half-transparent input.'),await add('compress-matte',matte,'White matte, before JPEG encoding.')],metrics:{losslessPNGBytes:png.length,pixelExact:true,jpegWithoutPermissionRejected:true}};
 const mem=memoryBytes(1024,1024,'RGBA8',false),mips=memoryBytes(1024,1024,'RGBA8',true),bc=memoryBytes(1024,1024,'BC1',false);assert.equal(mem,4194304);assert.equal(mips,5592404);assert.equal(bc,524288);
 routes['/texture-memory-calculator/']={summary:'For a 1024 × 1024 texture, RGBA8 uses 4 MiB without mipmaps. BC1 uses 512 KiB.',steps:'Enter 1024 for both axes, one layer, and compare RGBA8 and BC1. Enable the full mip chain to see every level down to 1 × 1. These are calculated storage bytes, not measured GPU allocations.',ids:[],metrics:{rgba8Bytes:mem,rgba8FullMipBytes:mips,bc1Bytes:bc}};
 const material=structuredMaterial('brick',96,96,42,0),maps=structuredMaps(material),left=shadePBRSphere(maps,160,160,{rotation:.15}),right=shadePBRSphere(maps,160,160,{rotation:.7});
 assert.notDeepEqual(left.data,right.data);
 routes['/3d-material-preview/']={summary:'Two diagnostic light angles reveal changes in surface response without changing the original maps.',steps:'Use the brick base and normal, generate the remaining material maps, capture A, and change lighting to compare B. These images are deterministic CPU diagnostic renders, not measured or native-engine reference renders.',ids:[await add('preview-base',material,'Original brick base color.'),await add('preview-normal',maps.normal,'Generated tangent-space normal.'),await add('preview-light-a',left,'Diagnostic sphere, light rotation 0.15.'),await add('preview-light-b',right,'Diagnostic sphere, light rotation 0.70.')],metrics:{lightingChangesPixels:true,sourceSeed:42}};
 const manifest={schema:1,scope:'Build-time original diagnostic outputs; not scanned textures or physical/engine certification.',routes,records};
 await fs.writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2));return manifest;
}
export async function verifyToolExamples(){
 const m=JSON.parse(await fs.readFile('dist/tool-examples/manifest.json','utf8'));assert.equal(Object.keys(m.routes).length,7);assert.equal(Object.keys(m.records).length,22);
 for(const [id,r] of Object.entries(m.records)){
  const b=await fs.readFile('dist'+r.url);assert.equal(hash(b),r.sha256);assert.equal(b.length,r.bytes);assert.equal(b.readUInt32BE(16),r.width);assert.equal(b.readUInt32BE(20),r.height);assert.equal(b[24],r.bitDepth);assert.ok(r.bytes<=120*1024);assert.ok(r.bitDepth===16?await decodeGray16(b):await decodeRGBA8(b));
 }
 for(const [route,entry] of Object.entries(m.routes)){
  const html=await fs.readFile('dist'+route+'index.html','utf8');assert.ok(html.includes('id="worked-example"'));assert.ok(html.includes('content="noindex,follow"'));assert.ok(html.includes('/tool-examples/manifest.json'));
  for(const id of entry.ids){assert.ok(m.records[id]);assert.ok(html.includes('src="'+m.records[id].url+'"'));assert.ok(html.includes('href="'+m.records[id].url+'"'))}
 }
 console.log('Seven original worked examples verified, 22 PNGs decoded and SHA256 checked; preview stays noindex.');
}
