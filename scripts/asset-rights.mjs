import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
// The approved snapshot covers the delivered grant, its production rewrite,
// source/dependency notices and provenance assertions, not only runtime files.
export const grantInputPaths=Object.freeze(['data/keyword-expansion-20261205.json','scripts/guide-examples.mjs','scripts/tool-examples.mjs','scripts/preview-png.mjs','src/catalog.json','docs/output-license-approval.md','scripts/build.mjs','scripts/adfree-index.mjs','scripts/build-production.mjs','scripts/build-isolated.mjs','src/page-content.json','THIRD_PARTY_NOTICES.md','package.json','package-lock.json']);
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
 return v;
}
export function rightsApprovalFingerprint(sources,grantInputs,ledger){
 // Omit approval itself to avoid a self-referential digest. The full remaining
 // inventory (including each rights assertion and output policy) is bound.
 const {ownerApproval,...claims}=ledger;
 return sha(JSON.stringify(canonical({schema:2,files:[...sources,...grantInputs].map(x=>[x.path,x.sha256]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),claims})));
}
export async function sourceRightsInventory(){
 const ledger=await read('data/asset-rights.json'),pkg=await read('package.json'),lock=await read('package-lock.json');
 assert.equal(ledger.schema,1);
 const expected=ledger.publicSourceFiles.map(x=>x.path).sort(),actual=(await fs.readdir('public')).sort();
 assert.deepEqual(actual,expected,'Public source inventory changed: review new asset/source before distribution');
 const sources=[];
 for(const entry of ledger.publicSourceFiles){
  assert.match(entry.path,/^[a-z0-9-]+\.(mjs|css|html|svg)$/);assert.ok(entry.origin&&entry.rights);
  const b=await fs.readFile('public/'+entry.path),s=b.toString('utf8');
  if(entry.path.endsWith('.css')){assert.ok(!/@import\s/i.test(s),'External style import requires review');assert.ok(!/url\(\s*['"]?https?:/i.test(s),'External CSS assets require review')}
  if(entry.path.endsWith('.mjs'))assert.ok(!/(?:from\s*|import\s*\(?\s*)['"]https?:\/\//.test(s),'Remote runtime module requires review');
  sources.push({path:entry.path,sha256:sha(b),bytes:b.length,origin:entry.origin,rights:entry.rights});
 }
 assert.equal(Object.keys(pkg.dependencies||{}).length,0);
 for(const [key,item] of Object.entries(lock.packages)){
  if(!key)continue;const r=ledger.dependencies.find(x=>'node_modules/'+x.name===key);
  assert.ok(r&&r.version===item.version&&r.license===item.license&&r.scope==='development-only','Lock license not inventoried: '+key);
 }
 const grantInputs=await Promise.all(grantInputPaths.map(async path=>({path,sha256:sha(await fs.readFile(path))})));
 const fingerprint=rightsApprovalFingerprint(sources,grantInputs,ledger);
 const approval=ledger.ownerApproval,problems=[];
 if(!approval||approval.status!=='APPROVED')problems.push('Original source, mark and commercial output permission not approved by operator');
 else {
  if(approval.sourceFingerprint!==fingerprint)problems.push('Source approval fingerprint stale');
  if(!(typeof approval.reviewer==='string'&&approval.reviewer.trim()&&typeof approval.checkedAt==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(approval.checkedAt)&&Number.isFinite(Date.parse(approval.checkedAt))&&new Date(approval.checkedAt).toISOString().slice(0,10)===approval.checkedAt&&approval.scope==='source, mark, generated assets and commercial output grant'&&typeof approval.approvalEvidence==='string'&&approval.approvalEvidence.trim()))problems.push('Operator approval evidence incomplete');
 }
 return {sources,grantInputs,fingerprint,problems,ledger};
}
export async function verifyDistributionRights(){
 const {sources,grantInputs,fingerprint,problems,ledger}=await sourceRightsInventory();
 const pm=await read('dist/material-previews/manifest.json'),gm=await read('dist/guide-examples/manifest.json');
 assert.equal(Object.keys(pm).length,84);assert.equal(Object.keys(gm.records).length,8);
 const tm=await read('dist/tool-examples/manifest.json');assert.equal(Object.keys(tm.routes).length,28);assert.equal(Object.keys(tm.records).length,52);
 const expectedImages=[];
 for(const [id,r] of Object.entries(pm)){
  assert.equal(r.recipeId,id);assert.equal(r.license,'Original procedural sample; not scanned');assert.equal(r.source,'Original project-generated sample');
  for(const key of ['flat','sphere','flatSmall','sphereSmall'])expectedImages.push(r[key].slice(1));
 }
 for(const r of [...Object.values(gm.records),...Object.values(tm.records)]){assert.match(r.source,/Original deterministic diagnostic fixture/);expectedImages.push(r.url.slice(1))}
 const images=[];
 async function walk(dir){
  for(const entry of await fs.readdir(dir,{withFileTypes:true})){
   const p=dir+'/'+entry.name;
   if(entry.isDirectory())await walk(p);
   else {assert.ok(!entry.isSymbolicLink());if(/\.(png|jpe?g|webp|gif|avif|woff2?|ttf|otf|svg|zip)$/i.test(p))images.push(p.slice(5))}
  }
 }
 await walk('dist');
 assert.deepEqual(images.sort(),[...expectedImages,'icon.svg'].sort(),'Unexpected distributable image/font/archive: provenance review required');
 await fs.mkdir('maintenance-results',{recursive:true});
 await fs.writeFile('maintenance-results/rights-inventory.json',JSON.stringify({schema:2,commit:process.env.GITHUB_SHA||null,fingerprint,sources,grantInputs,generatedImages:expectedImages.length,distributionFiles:images.length,testSourceManifest:ledger.testAssets[0].sourceManifest,technicalInventory:'PASS',ownerApproval:problems.length?'BLOCKED':'APPROVED',problems,scope:'Inventory and provenance guard only; not proof of historical authorship or rights clearance'},null,2));
 console.log('Distribution provenance inventory checked: '+sources.length+' source files, '+expectedImages.length+' generated PNGs, no extra fonts or test assets. Owner approval: '+(problems.length?'BLOCKED':'recorded')+'.');
}
