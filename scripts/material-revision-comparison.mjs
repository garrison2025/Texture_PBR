import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {rgb,shadePBRSphere,seamScore} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
const previous=await import(pathToFileURL(process.argv[2]+'/public/recipes.mjs')),cat=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const changed=new Set(['wood-04','wood-05','wood-06','stone-03','stone-05','stone-06','fabric-06']),root='material-comparison-results';
const hash=x=>createHash('sha256').update(x).digest('hex');
await fs.mkdir(root,{recursive:true});
const results=[];
for(const r of cat.recipes)for(const seed of [42,137]){
 const variant=Number(r.id.split('-').at(-1))-1,size=changed.has(r.id)?512:128;
 const a=previous.structuredMaterial(r.category,size,size,seed,variant),b=structuredMaterial(r.category,size,size,seed,variant);
 const maps=[previous.structuredMaps(a),structuredMaps(b)],oldHash=Object.fromEntries(Object.entries(maps[0]).map(([k,m])=>[k,hash(m.data)])),newHash=Object.fromEntries(Object.entries(maps[1]).map(([k,m])=>[k,hash(m.data)]));
 if(!changed.has(r.id)){assert.deepEqual(newHash,oldHash,r.id+' unexpectedly changed');continue;}
 assert.notEqual(newHash.base,oldHash.base,r.id+' unchanged');
 const sheet=rgb(768,512);
 const draw=(im,x0,y0)=>{for(let y=0;y<im.height;y++)sheet.data.set(im.data.subarray(y*im.width*4,(y+1)*im.width*4),((y+y0)*sheet.width+x0)*4)};
 // Area-average pixels instead of nearest-neighbor diagnostic aliasing.
 function sample(im,w,h,tile=1){const out=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const sum=[0,0,0,0],n=4;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=Math.floor(((x+(i+.5)/n)/w*tile%1)*im.width),Y=Math.floor(((y+(j+.5)/n)/h*tile%1)*im.height),p=(Y*im.width+X)*4;for(let c=0;c<4;c++)sum[c]+=im.data[p+c]}out.data.set(sum.map(v=>v/(n*n)),(y*w+x)*4)}return out;}
 for(const [j,im] of [a,b].entries()){draw(sample(im,256,256),0,j*256);draw(shadePBRSphere(maps[j],256,256),256,j*256);draw(sample(im,256,256,3),512,j*256)}
 const png=encodePNG(sheet),name=r.id+'-'+seed+'.png';await fs.writeFile(root+'/'+name,png);
 results.push({id:r.id,seed,size,oldHash,newHash,edgeDifferenceBefore:seamScore(a),edgeDifferenceAfter:seamScore(b),sheet:name,sheetSHA256:hash(png)});
}
const report={schema:1,base:'a37fe4fa50e07ad6e7ca8fc3d70162d4525cf720',commit:process.env.GITHUB_SHA,unchangedRecipeSeedCases:154,changedRecipeSeedCases:results.length,layout:'top before, bottom candidate; columns flat/sphere/3x3',state:'NUMERIC_SCOPE_VERIFIED_VISUAL_REVIEW_REQUIRED',results};
assert.equal(results.length,14);await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log('REVISION_COMPARISON '+JSON.stringify({unchangedRecipeSeedCases:154,changedRecipeSeedCases:14,rows:results.map(r=>({id:r.id,seed:r.seed,before:r.edgeDifferenceBefore,after:r.edgeDifferenceAfter}))}));
