import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
export const destination='docs/generated-route-inventory.json';
export function inventory(c,k){
 assert.equal(c.features.length,50);assert.equal(c.routes.length,40);assert.equal(c.recipes.length,84);assert.equal(k.length,364);
 assert.equal(new Set(c.routes.map(r=>r.path)).size,40);assert.equal(new Set(c.features.map(r=>r.id)).size,50);
 return JSON.stringify({schema:1,scope:'Derived documentation only; not SEO or release approval.',counts:{features:c.features.length,productRoutes:c.routes.length,recipes:c.recipes.length,keywords:k.length},routes:c.routes.map(r=>({path:r.path,featureIds:r.ids,keywordCount:k.filter(x=>x.route===r.path).length}))},null,2)+'\n';
}
export async function repairInventory(root='.',{write=false}={}){
 const read=async p=>JSON.parse(await fs.readFile(root+'/'+p,'utf8'));
 const expected=inventory(await read('src/catalog.json'),await read('src/keyword-map.json'));
 const file=root+'/'+destination;let current=null;
 try{const st=await fs.lstat(file);assert.ok(st.isFile()&&!st.isSymbolicLink(),'Refuse unsafe inventory file');current=await fs.readFile(file,'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
 const drift=current!==expected;
 if(drift&&write){await fs.mkdir(root+'/docs',{recursive:true});await fs.writeFile(file,expected)}
 return {drift,changed:drift&&write};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const mode=process.argv[2]||'--check';assert.ok(['--check','--monthly','--write'].includes(mode));
 const result=await repairInventory('.',{write:mode==='--write'});
 if(process.env.GITHUB_OUTPUT)await fs.appendFile(process.env.GITHUB_OUTPUT,'drift='+String(result.drift)+'\n');
 console.log('Generated route inventory '+(result.changed?'repaired':result.drift?'drift detected':'current'));
 if(result.drift&&mode==='--check')process.exitCode=1;
}
