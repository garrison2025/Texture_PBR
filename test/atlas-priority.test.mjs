import test from 'node:test';
import assert from 'node:assert/strict';
import {rgb} from '../public/engine.mjs';
import {packAtlas} from '../public/atlas.mjs';
const fixture=(size,r)=>{const im=rgb(size,size);for(let i=0;i<im.data.length;i+=4)im.data.set([r,10,50,255],i);return im};
test('input order changes page priority without changing pixels or metadata',()=>{
 const images=[fixture(100,12),fixture(480,210),fixture(300,100)],p={max:512,padding:2,extrude:1,trimAlpha:false,deduplicate:false};
 const normal=packAtlas(images,p),ordered=packAtlas(images,{...p,inputOrder:true});
 assert.equal(normal.frames[1].page,0);assert.equal(ordered.frames[0].page,0);assert.equal(ordered.frames[1].page,1);
 for(const f of ordered.frames){const page=ordered.pages[f.page];assert.ok(f.x>=2&&f.y>=2&&f.x+f.w+2<=page.width&&f.y+f.h+2<=page.height);assert.deepEqual(page.data.subarray((f.y*page.width+f.x)*4,(f.y*page.width+f.x)*4+4),images[f.index].data.subarray(0,4))}
});
