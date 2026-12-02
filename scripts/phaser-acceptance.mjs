import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {rgb} from '../public/engine.mjs';
import {packAtlas} from '../public/atlas.mjs';
import {phaserAtlas} from '../public/sprite.mjs';
import {encodePNG} from './preview-png.mjs';
const dir='dist/phaser-acceptance',evidence='phaser-results';await fs.mkdir(dir,{recursive:true});await fs.mkdir(evidence,{recursive:true});
const make=(w,h,x0,y0,sw,sh,color)=>{const im=rgb(w,h);for(let y=y0;y<y0+sh;y++)for(let x=x0;x<x0+sw;x++)im.data.set([...color,255],(y*w+x)*4);return im};
const a=make(320,320,7,11,300,300,[220,35,40]),b=make(320,320,12,8,300,300,[40,180,65]),c=make(50,40,5,7,20,15,[40,80,220]);
const wide=make(404,304,2,2,400,300,[210,120,50]),tall=make(190,390,5,5,180,380,[70,90,220]);for(let y=5;y<385;y++)for(let x=5;x<185;x++)tall.data.set([...(y<195?(x<95?[230,40,50]:[40,220,60]):(x<95?[50,70,230]:[220,200,40])),255],(y*tall.width+x)*4);
const images=[a,b,c,c],result=packAtlas(images,{max:512,padding:2,extrude:1,trimAlpha:true,deduplicate:true,rotate:false});
const rotation=packAtlas([wide,tall],{max:512,padding:2,extrude:1,trimAlpha:true,deduplicate:false,rotate:true});assert.equal(rotation.pages.length,1);assert.equal(rotation.frames[1].rotated,true);
const rotatedMeta=phaserAtlas({pages:rotation.pages.map((im,i)=>({file:'rotated-'+i+'.png',width:im.width,height:im.height})),frames:rotation.frames.map((f,i)=>({...f,name:'rotated-'+i+'.png'}))});await fs.writeFile(dir+'/rotated-0.png',encodePNG(rotation.pages[0]));await fs.writeFile(dir+'/rotated.json',JSON.stringify(rotatedMeta));
assert.ok(result.pages.length>=2);assert.equal(result.uniqueCount,3);
const pages=result.pages.map((im,i)=>({file:'atlas-'+i+'.png',width:im.width,height:im.height}));
const frames=result.frames.map((f,i)=>({...f,name:'frame-'+i+'.png'})),json=phaserAtlas({pages,frames});
for(let i=0;i<pages.length;i++)await fs.writeFile(dir+'/'+pages[i].file,encodePNG(result.pages[i]));
await fs.writeFile(dir+'/atlas.json',JSON.stringify(json));await fs.copyFile('node_modules/phaser/dist/phaser.min.js',dir+'/phaser.min.js');
await fs.writeFile(dir+'/index.html',`<!doctype html><meta charset="utf-8"><script src="phaser.min.js"></script><body style="margin:0"><div id="game"></div><script>
window.report=null;window.failures=[];new Phaser.Game({type:Phaser.WEBGL,width:1100,height:400,preserveDrawingBuffer:true,parent:'game',backgroundColor:'#101010',pixelArt:true,scene:{preload(){this.load.on('loaderror',file=>window.failures.push(file.key));this.load.multiatlas('material','/phaser-acceptance/atlas.json','/phaser-acceptance/');this.load.multiatlas('rotated','/phaser-acceptance/rotated.json','/phaser-acceptance/')},create(){const texture=this.textures.get('material');const names=texture.getFrameNames();let frames=[];for(let i=0;i<4;i++){const name=String(i+1).padStart(2,'0')+'-frame-'+i+'.png',frame=texture.get(name);frames.push({name,sourceIndex:frame.sourceIndex,realWidth:frame.realWidth,realHeight:frame.realHeight,cutWidth:frame.cutWidth,cutHeight:frame.cutHeight});this.add.image(i===0?0:i===1?330:i===2?670:730,0,'material',name).setOrigin(0)}const rotated=this.textures.get('rotated').get('02-rotated-1.png');this.add.image(800,0,'rotated','02-rotated-1.png').setOrigin(0);window.report={version:Phaser.VERSION,names,frames,sourcePages:texture.source.length,errors:window.failures,rotated:{rotated:rotated.rotated,realWidth:rotated.realWidth,realHeight:rotated.realHeight}};}}});</script>`);
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});const p=await browser.newPage({viewport:{width:1100,height:400}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4173/phaser-acceptance/');await p.waitForFunction(()=>window.report!==null,{},{timeout:30000});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const report=await p.evaluate(()=>window.report);assert.equal(report.version,'3.90.0');assert.deepEqual(report.errors,[]);assert.deepEqual(errors,[]);assert.equal(report.sourcePages,pages.length);assert.equal(report.names.length,4);for(let i=0;i<4;i++){assert.equal(report.frames[i].realWidth,images[i].width);assert.equal(report.frames[i].realHeight,images[i].height);assert.equal(report.frames[i].sourceIndex,frames[i].page)}
 const pixels=await p.evaluate(async()=>{const image=new Image();image.src=document.querySelector('canvas').toDataURL();await image.decode();const copy=document.createElement('canvas');copy.width=image.width;copy.height=image.height;const ctx=copy.getContext('2d');ctx.drawImage(image,0,0);return [[20,20],[350,20],[678,10],[738,10],[1,1],[671,1],[820,20],[960,20],[820,350],[960,350]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data))});
 assert.deepEqual(report.rotated,{rotated:true,realWidth:190,realHeight:390});assert.deepEqual(pixels,[[220,35,40,255],[40,180,65,255],[40,80,220,255],[40,80,220,255],[16,16,16,255],[16,16,16,255],[230,40,50,255],[40,220,60,255],[50,70,230,255],[220,200,40,255]]);
 await p.screenshot({path:evidence+'/render.png'});await fs.writeFile(evidence+'/report.json',JSON.stringify({...report,pixels,rotationTested:true,pass:true},null,2));await fs.copyFile(dir+'/atlas.json',evidence+'/atlas.json');console.log(JSON.stringify({...report,pixels,rotationTested:true,pass:true}));
}finally{await browser?.close();server.kill()}
