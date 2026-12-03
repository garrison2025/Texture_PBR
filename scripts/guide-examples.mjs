import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {rgb,normalMap,scalar,tile,seamScore,packChannels,memoryBytes} from '../public/engine.mjs';
import {png16,decodeGray16,decodeRGBA8} from '../public/codecs.mjs';
import {encodePNG} from './preview-png.mjs';
import assert from 'node:assert/strict';
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function buildGuideExamples(){
 const dir='dist/guide-examples', records={};
 await fs.mkdir(dir,{recursive:true});
 async function add(id,bytes,width,height,caption,bitDepth=8){
  const url='/guide-examples/'+id+'.png';
  await fs.writeFile('dist'+url,bytes);
  records[id]={url,width,height,bitDepth,caption,sha256:hash(bytes),source:'Original deterministic diagnostic fixture; not a photograph or measured material'};
 }
 const w=512,h=32,ramp=Float32Array.from({length:w*h},(_,i)=>(i%w)/(w-1));
 const flat=normalMap(new Float32Array(64*64),64,64,1,false,'clamp');
 await add('flat-normal',encodePNG(flat),64,64,'Flat tangent-space normal: RGB 128, 128, 255.');
 await add('height-ramp-16',await png16(ramp,w,h),w,h,'Linear 16-bit height ramp, 512 distinct samples along X.',16);
 const slope=normalMap(ramp,w,h,180,false,'clamp');
 await add('ramp-normal',encodePNG(slope),w,h,'Scharr reference normal, strength 180, Clamp, unit spacing.');
 const periodic=rgb(64,64),broken=rgb(64,64);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const i=(y*64+x)*4,a=Math.round(128+55*Math.cos(2*Math.PI*x/64)+40*Math.sin(2*Math.PI*y/64)),b=Math.round(20+210*x/63);
  periodic.data.set([a,a,a,255],i);broken.data.set([b,b,b,255],i);
 }
 await add('periodic-tile',encodePNG(periodic),64,64,'Periodic 64 × 64 source; wrap differences are ordinary adjacent samples.');
 await add('discontinuous-tile',encodePNG(broken),64,64,'Nonperiodic 64 × 64 ramp; deliberate wrap discontinuity.');
 await add('periodic-repeat',encodePNG(tile(periodic,3,3)),192,192,'Periodic source repeated 3 × 3.');
 await add('discontinuous-repeat',encodePNG(tile(broken,3,3)),192,192,'Nonperiodic source repeated 3 × 3: visible vertical joins.');
 const orm=packChannels([scalar(new Float32Array(64*64).fill(1),64,64),scalar(new Float32Array(64*64).fill(128/255),64,64),scalar(new Float32Array(64*64),64,64)],64,64);
 await add('orm-reference',encodePNG(orm),64,64,'Constant ORM diagnostic: AO 255, roughness 128, metalness 0.');
 const manifest={schema:1,records,metrics:{periodicWrap:seamScore(periodic),discontinuousWrap:seamScore(broken),rgba8OneK:memoryBytes(1024,1024),rgba8TwoK:memoryBytes(2048,2048)},scope:'Generated at build from project source; mathematical diagnostic, not real photo, competitor, or engine acceptance.'};
 await fs.writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2));
 return records;
}
export async function verifyGuideExamples(){
 const m=JSON.parse(await fs.readFile('dist/guide-examples/manifest.json','utf8'));
 const expected=['flat-normal','height-ramp-16','ramp-normal','periodic-tile','discontinuous-tile','periodic-repeat','discontinuous-repeat','orm-reference'];
 assert.deepEqual(Object.keys(m.records),expected);
 const images={};
 for(const id of expected){
  const r=m.records[id],bytes=await fs.readFile('dist'+r.url);
  assert.equal(hash(bytes),r.sha256);assert.equal(bytes.readUInt32BE(16),r.width);assert.equal(bytes.readUInt32BE(20),r.height);
  assert.equal(bytes[24],r.bitDepth);
  if(r.bitDepth===8){images[id]=await decodeRGBA8(bytes);assert.ok(images[id],id+' must decode')}
 }
 for(let i=0;i<images['flat-normal'].data.length;i+=4)assert.deepEqual([...images['flat-normal'].data.slice(i,i+4)],[128,128,255,255]);
 const height=await fs.readFile('dist/guide-examples/height-ramp-16.png');
 assert.equal(height[25],0);assert.ok(await decodeGray16(height));
 const slope=images['ramp-normal'],idx=(16*512+256)*4;assert.ok(slope.data[idx]<128);assert.equal(slope.data[idx+1],128);assert.ok(slope.data[idx+2]>128);
 for(let i=0;i<images['orm-reference'].data.length;i+=4)assert.deepEqual([...images['orm-reference'].data.slice(i,i+4)],[255,128,0,255]);
 for(const name of ['periodic','discontinuous']){
  const a=images[name+'-tile'],b=images[name+'-repeat'];
  for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
   const i=(y*b.width+x)*4,j=((y%a.height)*a.width+x%a.width)*4;
   for(let c=0;c<4;c++)assert.equal(b.data[i+c],a.data[j+c]);
  }
 }
 assert.ok(m.metrics.periodicWrap<m.metrics.discontinuousWrap);
 assert.equal(m.metrics.rgba8OneK,4194304);assert.equal(m.metrics.rgba8TwoK,16777216);
 console.log('Eight original guide fixtures: decoded pixels, bit depth, hashes, exact repeat and memory reference verified.');
}
