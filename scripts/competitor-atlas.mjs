import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {rgb} from '../public/engine.mjs';
import {packAtlas} from '../public/atlas.mjs';
import {encodePNG} from './preview-png.mjs';
const require=createRequire(import.meta.url),{packAsync}=require('free-tex-packer-core'),sharp=require('sharp'),version=require('free-tex-packer-core/package.json').version,root='atlas-benchmark-results',hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(root,{recursive:true});const fixtures=[];
for(let n=0;n<20;n++){const w=79+(n*37)%133,h=61+(n*29)%151,x0=3+n%7,y0=4+n%5,im=rgb(w,h);
 for(let y=y0;y<h-5;y++)for(let x=x0;x<w-8;x++){const k=(y*w+x)*4;im.data.set([(x*3+n*19)%256,(y*5+n*31)%256,(x+y*2+n*13)%256,255],k)}
 fixtures.push(im);
}
fixtures[18]=fixtures[2];fixtures[19]=fixtures[3];
const inputs=fixtures.map((im,i)=>({path:'sprite-'+String(i).padStart(2,'0')+'.png',contents:Buffer.from(encodePNG(im))}));
for(const f of inputs)await fs.writeFile(root+'/'+f.path,f.contents);
const report={reference:'https://github.com/odrick/free-tex-packer-core',version,license:'MIT',scope:'Supplementary open-source reference, not commercial TexturePacker certification. Identical original PNGs and equivalent upright trim/dedup/512px settings. Timing excludes engine installation; both paths include encode/decode and metadata verification.',options:{max:512,padding:2,extrude:0,trimAlpha:true,deduplicate:true,rotate:false},fixtures:inputs.map(x=>({name:x.path,sha256:hash(x.contents)})),runs:[],state:'NOT_RUN'};
const decode=async b=>{const {data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data}};
function inspect(pages,frames){let area=0,uniqueArea=0;const seen=new Set();assert.equal(frames.length,fixtures.length);for(const p of pages){assert.ok(p.width<=512&&p.height<=512);area+=p.width*p.height}
 for(const [i,src] of fixtures.entries()){const f=frames[i],p=pages[f.page];assert.ok(p&&f.x>=0&&f.y>=0&&f.x+f.w<=p.width&&f.y+f.h<=p.height);assert.equal(f.sourceWidth,src.width);assert.equal(f.sourceHeight,src.height);assert.ok(!f.rotated);const recon=rgb(src.width,src.height);
 for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){const k=((y+f.trimY)*src.width+x+f.trimX)*4,j=((y+f.y)*p.width+x+f.x)*4;recon.data.set(p.data.subarray(j,j+4),k)}
 assert.deepEqual(Buffer.from(recon.data),Buffer.from(src.data),'reconstruction '+i);const key=[f.page,f.x,f.y,f.w,f.h].join(':');if(!seen.has(key)){uniqueArea+=f.w*f.h;seen.add(key)}
 }return {pages:pages.length,area,uniqueRects:seen.size,utilization:uniqueArea/area,exactReconstructed:frames.length};
}
try{for(let rep=0;rep<3;rep++){
 const record={rep};report.runs.push(record);
 let started=performance.now();const source=await Promise.all(inputs.map(x=>decode(x.contents)));const ours=packAtlas(source,report.options),ourPngs=ours.pages.map(im=>Buffer.from(encodePNG(im)));const elapsed=performance.now()-started;
 const ourPages=await Promise.all(ourPngs.map(decode));record.ours={elapsedMs:Math.round(elapsed),...inspect(ourPages,ours.frames),hashes:ourPngs.map(hash)};
 for(const [i,b] of ourPngs.entries())await fs.writeFile(root+'/ours-'+rep+'-'+i+'.png',b);await fs.writeFile(root+'/ours-'+rep+'.json',JSON.stringify(ours.frames));
 started=performance.now();const result=await packAsync(inputs,{textureName:'reference',width:512,height:512,fixedSize:false,powerOfTwo:false,padding:2,extrude:0,allowRotation:false,allowTrim:true,detectIdentical:true,alphaThreshold:0,removeFileExtension:false,prependFolderName:false,exporter:'JsonHash',textureFormat:'png',tinify:false});
 const refMs=performance.now()-started,pages=[],frames=Array(inputs.length);
 for(const file of result)await fs.writeFile(root+'/ref-'+rep+'-'+file.name,file.buffer);
 for(const file of result.filter(f=>f.name.endsWith('.json'))){const json=JSON.parse(file.buffer),name=json.meta.image,bitmap=result.find(f=>f.name===name);assert.ok(bitmap,name);const page=pages.length;pages.push(await decode(bitmap.buffer));
 for(const [name,f] of Object.entries(json.frames)){const i=inputs.findIndex(x=>x.path===name);assert.ok(i>=0,name);assert.ok(!frames[i]);frames[i]={page,x:f.frame.x,y:f.frame.y,w:f.frame.w,h:f.frame.h,rotated:f.rotated,sourceWidth:f.sourceSize.w,sourceHeight:f.sourceSize.h,trimX:f.spriteSourceSize.x,trimY:f.spriteSourceSize.y};}}
 record.reference={elapsedMs:Math.round(refMs),...inspect(pages,frames),hashes:result.filter(x=>x.name.endsWith('.png')).map(x=>hash(x.buffer))};
}report.state='PASS_EXACT_RECONSTRUCTION_BOTH'}catch(e){report.error=String(e.stack||e);process.exitCode=1}finally{await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
