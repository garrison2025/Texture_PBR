import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditInputs,gitBlobHash,materialEvidenceProblems} from '../scripts/material-evidence.mjs';
const data=Buffer.from('fixture');
const categories=['wood','brick','stone','metal','concrete','fabric','grass','carpet','leather','tile','asphalt','plastic'];
const record={state:'PASS',run:1,commit:'a'.repeat(40),inputGitBlobs:Object.fromEntries(auditInputs.map(p=>[p,gitBlobHash(data)])),categoryJobs:categories.map((c,i)=>({name:'category ('+c+')',conclusion:'success',id:i+1}))};
test('current source evidence passes and source changes fail closed',async()=>{
 assert.deepEqual(await materialEvidenceProblems(record,async()=>data),[]);
 assert.deepEqual(await materialEvidenceProblems(record,async p=>p==='public/recipes.mjs'?Buffer.from('changed'):data),['Material audit input changed: public/recipes.mjs']);
 assert.equal((await materialEvidenceProblems({...record,categoryJobs:record.categoryJobs.slice(1)},async()=>data)).length,1);
 assert.equal((await materialEvidenceProblems({...record,inputGitBlobs:{}},async()=>data)).length,1);
});
