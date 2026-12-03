import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {repairInventory,destination,inventory} from '../scripts/route-inventory.mjs';
test('safe documentation repair: stale data, recovery, idempotence, immutable input and unsafe path rejection',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'route-inventory-'));
 try{
  await fs.mkdir(root+'/src');await fs.mkdir(root+'/docs');
  const catalog=await fs.readFile('src/catalog.json'),keywords=await fs.readFile('src/keyword-map.json');
  await fs.writeFile(root+'/src/catalog.json',catalog);await fs.writeFile(root+'/src/keyword-map.json',keywords);
  const dest=root+'/'+destination;await fs.writeFile(dest,'stale');
  assert.deepEqual(await repairInventory(root),{drift:true,changed:false});assert.equal(await fs.readFile(dest,'utf8'),'stale');
  assert.deepEqual(await repairInventory(root,{write:true}),{drift:true,changed:true});
  assert.equal(await fs.readFile(dest,'utf8'),inventory(JSON.parse(catalog),JSON.parse(keywords)));
  assert.deepEqual(await repairInventory(root,{write:true}),{drift:false,changed:false});
  assert.deepEqual(await fs.readFile(root+'/src/catalog.json'),catalog);assert.deepEqual(await fs.readFile(root+'/src/keyword-map.json'),keywords);
  await fs.unlink(dest);await fs.symlink(root+'/src/catalog.json',dest);
  await assert.rejects(repairInventory(root,{write:true}),/unsafe inventory/);
  assert.deepEqual(await fs.readFile(root+'/src/catalog.json'),catalog);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
