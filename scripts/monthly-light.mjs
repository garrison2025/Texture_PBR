// Monthly 512px, seed 42 numerical audit. No additional cron, remote API, or 4K run.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {crc32} from '../public/codecs.mjs';
import {seamScore} from '../public/engine.mjs';
const {recipes,routes,features}=JSON.parse(await fs.readFile('src/catalog.json','utf8'));assert.equal(recipes.length,84);assert.equal(routes.length,40);assert.equal(features.length,50);
const n=512,rows=[];
for(const r of recipes){const im=structuredMaterial(r.category,n,n,42,Number(r.id.split('-').at(-1))-1),maps=structuredMaps(im);assert.equal(Object.keys(maps).length,6);const a=im.heightField;let maxUnitError=0,maxDirectionError=0,samples=0;
 for(const [k,m] of Object.entries(maps)){assert.equal(m.width,n,k);assert.equal(m.height,n,k);assert.equal(m.data.length,n*n*4,k)}
 for(const field of [a,im.roughnessField,im.aoField,im.metallicField])if(field)assert.ok(field.every(x=>Number.isFinite(x)&&x>=0&&x<=1),r.id);
 const v=maps.normal.data;for(let i=0;i<v.length;i+=4){const len=Math.hypot(v[i]/127.5-1,v[i+1]/127.5-1,v[i+2]/127.5-1);maxUnitError=Math.max(maxUnitError,Math.abs(len-1));assert.ok(v[i+2]>=127)}
 // Independent sparse Scharr stencil comparison: verifies direction and alignment
 // at known pixel coordinates, not perceived quality or physically measured slope.
 const at=(x,y)=>a[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y+=13)for(let x=0;x<n;x+=11){let gx=0,gy=0;const weights=[3,10,3];for(let j=-1;j<=1;j++){gx+=weights[j+1]*(at(x+1,y+j)-at(x-1,y+j));gy+=weights[j+1]*(at(x+j,y+1)-at(x+j,y-1))}const nx=-gx*3/32,ny=gy*3/32,l=Math.hypot(nx,ny,1),i=(y*n+x)*4;const expected=[nx/l,ny/l,1/l];for(let c=0;c<3;c++)maxDirectionError=Math.max(maxDirectionError,Math.abs(v[i+c]/127.5-1-expected[c]));samples++}
 assert.ok(maxUnitError<=.008,r.id+' normal unit error');assert.ok(maxDirectionError<=.0041,r.id+' height/normal direction and pixel alignment error');
 rows.push({id:r.id,seed:42,size:n,normalDirectionSamples:samples,maxNormalUnitError:maxUnitError,maxNormalComponentError:maxDirectionError,edgeDifference:seamScore(im),crc32:Object.fromEntries(Object.entries(maps).map(([k,m])=>[k,crc32(m.data)]))});
}
await fs.mkdir('monthly-results',{recursive:true});await fs.writeFile('monthly-results/material-512.json',JSON.stringify({checkedAt:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,recipes:rows,routeCount:40,featureCount:50,visualAcceptance:'NOT_RUN',physicalScale:'NOT_MEASURED',status:'PASS'},null,2));console.log('84/84 512px six-map numerical and normal direction/alignment smoke cases passed.');
