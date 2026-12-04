import test from 'node:test';
import assert from 'node:assert/strict';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {woodFiber,knotField,marbleVeins,bladeField,cloverField,shagTuftField} from '../public/material-shapes.mjs';
const targets={wood:[1,3,4,5],stone:[5],metal:[5],concrete:[3],fabric:[3],grass:[1,3,4],carpet:[3]};
test('organic refinements keep periodic helper fields',()=>{
 const fields=[(u,v)=>woodFiber(u,v,42,24,1),(u,v)=>woodFiber(u,v,137,32,4),(u,v)=>woodFiber(u,v,42,46,5),(u,v)=>knotField(u,v,42),(u,v)=>marbleVeins(u,v,42,6),(u,v)=>bladeField(u,v,42,24,1),(u,v)=>bladeField(u,v,42,24,3),(u,v)=>bladeField(u,v,42,24,4),(u,v)=>cloverField(u,v,42,6),(u,v)=>shagTuftField(u,v,42,18)];
 for(const field of fields)for(let k=0;k<17;k++){const u=(k+.31)/17,v=((k*7)%17+.23)/17;const a=field(u,v);for(const b of [field(u+1,v),field(u,v+1)]){const av=typeof a==='number'?[a]:Object.values(a),bv=typeof b==='number'?[b]:Object.values(b);assert.equal(av.length,bv.length);for(let i=0;i<av.length;i++)assert.ok(Number.isFinite(av[i])&&Math.abs(av[i]-bv[i])<1e-5);}}
});
test('twelve refined recipes keep deterministic six-map fields and strip alignment at two seeds',()=>{
 for(const [cat,variants] of Object.entries(targets))for(const variant of variants)for(const seed of [42,137]){
  const w=64,h=64,a=structuredMaterial(cat,w,h,seed,variant),b=structuredMaterial(cat,w,16,seed,variant,1,{startY:23,fullHeight:h}),c=structuredMaterial(cat,w,h,seed,variant);
  assert.deepEqual(a.data,c.data);assert.deepEqual(a.heightField,c.heightField);assert.deepEqual(b.data,a.data.subarray(23*w*4,39*w*4));
  for(const key of ['heightField','roughnessField','aoField','metallicField'])if(a[key]){assert.ok(a[key].every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.deepEqual(b[key],a[key].subarray(23*w,39*w));}
  const maps=structuredMaps(a);assert.equal(Object.keys(maps).length,6);
  if(cat==='metal')assert.ok(a.metallicField.some(x=>x<.1)&&a.metallicField.some(x=>x>.9));
 }
});

// The marble pattern must occupy multiple local regions, not just one dominant ring.
test('marble mineral aggregation has distributed deposits across the tile',()=>{
 for(const seed of [42,137,281]){
  let groups=0,total=0,peak=0;
  for(let by=0;by<4;by++)for(let bx=0;bx<4;bx++){
   let local=0;
   for(let y=0;y<16;y++)for(let x=0;x<16;x++){const a=marbleVeins((bx*16+x+.5)/64,(by*16+y+.5)/64,seed,6);local+=a.vein>.16?1:0;peak=Math.max(peak,a.vein);}
   groups+=local>=5?1:0;total+=local;
  }
  assert.ok(groups>=6,'distributed mineral patches');assert.ok(total>64&&total<2048,'bounded deposit coverage');assert.ok(peak>.25,'visible mineral contrast');
 }
});
