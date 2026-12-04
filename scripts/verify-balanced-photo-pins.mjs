import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const source=JSON.parse(await fs.readFile('data/dir-balanced-photo-pins.json','utf8')),kind=process.argv[2];
assert.ok(['plaster','snowman'].includes(kind));
const pin=source[kind],root='dir-photometric-inputs',m=JSON.parse(await fs.readFile(root+'/manifest.json','utf8'));
assert.equal(m.source.license,'CC BY 4.0');assert.equal(m.source.testOnly,true);assert.equal(m.source.distribution,false);
assert.equal(m.source.revision,source.revision);assert.equal(m.source.object,pin.object);assert.deepEqual(m.source.selection,pin.selection);
assert.deepEqual(Object.keys(m.files).sort(),Object.keys(pin.files).sort());
for(const [name,digest] of Object.entries(pin.files)){assert.match(digest,/^[a-f0-9]{64}$/);assert.equal(m.files[name].sha256,digest);assert.equal(createHash('sha256').update(await fs.readFile(root+'/'+name)).digest('hex'),digest)}
console.log('Exact previous balanced acquisition verified: '+kind+', nine original hashes.');
