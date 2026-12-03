import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const pkg=await read('package.json'), lock=await read('package-lock.json');
assert.equal(lock.lockfileVersion,3);
assert.equal(lock.name,pkg.name);
assert.equal(lock.version,pkg.version);
for(const field of ['dependencies','optionalDependencies','peerDependencies']) assert.equal(Object.keys(pkg[field]||{}).length,0,'No production dependencies: '+field);
assert.deepEqual(lock.packages[''].devDependencies,pkg.devDependencies);
const allowed=new Set(['Apache-2.0','MIT','BSD-2-Clause','BSD-3-Clause','ISC']);
const deps=[];
for(const [key,item] of Object.entries(lock.packages)){
 if(!key) continue;
 assert.equal(item.dev,true,key+' must be test-only');
 assert.match(item.version,/^\d+\.\d+\.\d+$/);
 assert.match(item.integrity,/^sha512-[A-Za-z0-9+/]+={0,2}$/);
 assert.equal(new URL(item.resolved).origin,'https://registry.npmjs.org');
 assert.ok(allowed.has(item.license),key+' license requires review');
 if(process.argv.includes('--installed')){
  const installed=await read(key+'/package.json');
  assert.equal(installed.version,item.version,key+' version mismatch');
  assert.equal(installed.license,item.license,key+' license mismatch');
 }
 deps.push({name:key.replace(/^node_modules\//,''),version:item.version,license:item.license,scope:'development-only'});
}
const schedules=[];
for(const f of await fs.readdir('.github/workflows')){
 if(!/\.ya?ml$/.test(f))continue;
 const content=await fs.readFile('.github/workflows/'+f,'utf8');
 for(const m of content.matchAll(/^\s*-\s*cron:\s*['"]?([^'"\r\n#]+)['"]?/gm))schedules.push({workflow:f,cron:m[1].trim()});
}
assert.deepEqual(schedules,[{workflow:'validate.yml',cron:'17 3 1 * *'}],'Only one monthly schedule permitted');
const workflow=await fs.readFile('.github/workflows/validate.yml','utf8');
for(const m of workflow.matchAll(/^\s*-\s*uses:\s*(\S+)/gm))assert.match(m[1],/@[0-9a-f]{40}$/,'Unpinned recurring Action');
let assetCount=0,assetBytes=0,maxAssetBytes=0,maxAssetPath='';
async function walk(dir){
 for(const d of await fs.readdir(dir,{withFileTypes:true})){
  const file=path.join(dir,d.name);
  assert.ok(d.name!=='node_modules'&&d.name!=='.git'&&!d.isSymbolicLink(),'Unexpected build artifact '+file);
  if(d.isDirectory())await walk(file);
  else if(d.isFile()){
   const {size}=await fs.stat(file);
   assert.ok(size<25*1024*1024,'Static asset exceeds 25 MiB: '+file);
   assetCount++;assetBytes+=size;
   if(size>maxAssetBytes){maxAssetBytes=size;maxAssetPath=file}
  }
 }
}
await walk('dist');
assert.ok(assetCount>0);
await fs.mkdir('maintenance-results',{recursive:true});
await fs.writeFile('maintenance-results/policy.json',JSON.stringify({checkedAt:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,dependencies:deps,installedChecked:process.argv.includes('--installed'),runtimeDependencies:0,schedules,assetCount,assetBytes,maxAssetBytes,maxAssetPath,accountWideBudget:'UNVERIFIED',scope:'Repository and static build only; npm advisories, browser binaries, platform account quotas and original material rights are separate checks.'},null,2));
console.log('Maintenance policy passed: '+deps.length+' test-only locked packages, one monthly schedule, '+assetCount+' static files.');
