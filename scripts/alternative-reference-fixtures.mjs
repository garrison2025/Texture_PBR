import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {exactLayout} from '../public/geometry.mjs';
import {rgb,convertNormal} from '../public/engine.mjs';
import {editNormal} from '../public/advanced.mjs';
import {pngRGBA8} from '../public/codecs.mjs';
const dir='alternative-reference-results';await fs.mkdir(dir,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
async function save(name,im){const b=await pngRGBA8(im);await fs.writeFile(dir+'/'+name+'.png',b);return sha(b);}
const dims=[257,251],cases=[
 {name:'brick-stagger',category:'brick',variant:0,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3,layout:'stagger'},
 {name:'tile-grid',category:'tile',variant:0,coverage:1206,coverageH:606,unit:600,unitH:300,joint:3,layout:'grid'},
 {name:'wood-offset',category:'wood',variant:10,coverage:1806,coverageH:406,unit:600,unitH:200,joint:3,layout:'stagger'},
 {name:'wood-herringbone',category:'wood',variant:8,coverage:1200,coverageH:1200,unit:597,unitH:197,joint:3,layout:'herringbone'}
];
const layouts=[];
for(const c of cases){
 const runs=[];let g;
 for(let i=0;i<3;i++){
  const im=exactLayout(c.category,c.variant,...dims,42,{...c,fitLayout:true,bevel:0,jointDepth:.2});
  assert.ok(im.geometry.periodic);g=im.geometry;
  const mask=rgb(...dims);for(let n=0;n<im.aoField.length;n++){const x=im.aoField[n]>.8?255:0;mask.data.set([x,x,x,255],n*4)}
  runs.push({baseSHA256:await save(c.name+'-base-'+i,im),maskSHA256:await save(c.name+'-mask-'+i,mask)});
 }
 assert.equal(new Set(runs.map(x=>x.maskSHA256)).size,1);
 assert.equal(new Set(runs.map(x=>x.baseSHA256)).size,1);
 layouts.push({...c,geometry:g,dimensions:dims,runs});
}
const w=127,h=83,base=rgb(w,h),detail=rgb(w,h),mask=rgb(w,h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(y*w+x)*4,dx=.55*Math.sin(x*.11),dy=.45*Math.cos(y*.17),z=Math.sqrt(1-dx*dx-dy*dy);
 base.data.set([(dx*.5+.5)*255,(dy*.5+.5)*255,((x%17===0?-z:z)*.5+.5)*255,255],i);
 detail.data.set([128+45*Math.cos(x*.07),128+35*Math.sin(y*.09),235,255],i);
 const m=x%3===0?0:x%3===1?127:255;mask.data.set([m,m,m,y%7===0?128:255],i);
}
const params={strength:.75,mix:.4,flipX:true,flip:true,repairNormal:true,rebuildZ:false},normal={dimensions:[w,h],params,inputs:{base:await save('normal-input',base),detail:await save('normal-detail',detail),mask:await save('normal-mask',mask)},runs:[]};
for(let i=0;i<3;i++){
 const dx=convertNormal(base,false,true),roundtrip=convertNormal(dx,false,true);
 assert.deepEqual(roundtrip.data,base.data);
 const edited=editNormal(base,params,detail,mask);
 normal.runs.push({dxSHA256:await save('normal-dx-'+i,dx),editedSHA256:await save('normal-edited-'+i,edited.out),bad:edited.bad,masked:edited.masked});
}
await fs.writeFile(dir+'/fixtures.json',JSON.stringify({commit:process.env.GITHUB_SHA,layouts,normal},null,2)+'\n');
