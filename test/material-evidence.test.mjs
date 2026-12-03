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

import {visualEvidenceDigest,visualEvidenceProblems} from '../scripts/material-evidence.mjs';
test('visual gate binds all actual reviewed image hashes and fails on stale or altered evidence',()=>{
 const fp='a'.repeat(64),ids=['wood-01','wood-02'],run=123,record=id=>({id,algorithmFingerprint:fp,status:'PASS',scores:{structure:2,seams:2,apparentProportion:1,color:2,normalDirection:2,alignment:1},total:10,reviewer:'TEST_FIXTURE_NOT_REAL_SIGNOFF',checkedAt:'2026-12-03',physicalScaleEvidence:'fixture',visualEvidence:'fixture',normalAndAlignmentEvidence:'fixture',evidenceSHA256:'b'.repeat(64),channelEvidenceSHA256:'c'.repeat(64)});
 const rows=ids.map(record),doc={sourceRun:run,algorithmFingerprint:fp,records:rows},manifest={state:'VERIFIED_IMAGE_DIGESTS',sourceRun:run,algorithmFingerprint:fp,recipeCount:2,imageDigest:visualEvidenceDigest(rows)};
 assert.deepEqual(visualEvidenceProblems(doc,manifest,fp,ids,run),[]);
 assert.deepEqual(visualEvidenceProblems({...doc,records:[...rows].reverse()},manifest,fp,ids,run),[]);
 for(const invalid of [{...doc,sourceRun:124},{...doc,records:[rows[0],rows[0]]},{...doc,records:[{...rows[0],evidenceSHA256:'d'.repeat(64)},rows[1]]},{...doc,records:[{...rows[0],total:12},rows[1]]},{...doc,records:[{...rows[0],reviewer:' '},rows[1]]},{...doc,records:[{...rows[0],status:'NOT_REVIEWED'},rows[1]]}])assert.ok(visualEvidenceProblems(invalid,manifest,fp,ids,run).length);
 assert.ok(visualEvidenceProblems(doc,manifest,'e'.repeat(64),ids,run).length);
});

import {validateVisualReview} from '../scripts/material-evidence.mjs';
test('current visual review accepts honest partial progress but never treats it as final; rejects dates, extra score axes and changed hashes',()=>{
 const fp='a'.repeat(64),ids=['wood-01','wood-02'],run=123,base=id=>({id,algorithmFingerprint:fp,evidenceSHA256:'b'.repeat(64),channelEvidenceSHA256:'c'.repeat(64)}),pass={...base(ids[0]),status:'PASS',scores:{structure:2,seams:2,apparentProportion:1,color:2,normalDirection:2,alignment:1},total:10,reviewer:'TEST_ONLY',checkedAt:'2026-12-03',physicalScaleEvidence:'TEST_ONLY',visualEvidence:'TEST_ONLY',normalAndAlignmentEvidence:'TEST_ONLY'},pending={...base(ids[1]),status:'NOT_REVIEWED'},doc={sourceRun:run,algorithmFingerprint:fp,records:[pass,pending]},manifest={state:'VERIFIED_IMAGE_DIGESTS',sourceRun:run,algorithmFingerprint:fp,recipeCount:2,imageDigest:visualEvidenceDigest(doc.records)};
 assert.deepEqual(validateVisualReview(doc,manifest,fp,ids,run),{issues:[],reviewed:1,passed:1,failed:0});assert.ok(visualEvidenceProblems(doc,manifest,fp,ids,run).length);
 for(const bad of [{...pass,checkedAt:'2026-02-30'},{...pass,scores:{...pass.scores,extra:2}},{...pass,status:'FAIL'},{...pass,evidenceSHA256:'d'.repeat(64)},{...pass,status:'NOT_REVIEWED'}])assert.ok(validateVisualReview({...doc,records:[bad,pending]},manifest,fp,ids,run).issues.length);
 const fail={...pass,status:'FAIL',scores:{...pass.scores,structure:0},total:8};assert.deepEqual(validateVisualReview({...doc,records:[fail,pending]},manifest,fp,ids,run),{issues:[],reviewed:1,passed:0,failed:1});
});

test('operator-authorized competitor-assisted review requires exact source digests and reference coverage without human signoff',()=>{
 const fp='a'.repeat(64),ids=['wood-01','metal-01'],run=123,policy='COMPETITOR_ASSISTED_AI_V1',row=id=>({id,algorithmFingerprint:fp,status:'PASS',scores:{structure:2,seams:2,apparentProportion:1,color:2,normalDirection:2,alignment:1},total:10,reviewer:'AI TEST FIXTURE',checkedAt:'2026-12-04',physicalScaleEvidence:'nominal only',visualEvidence:'test fixture',normalAndAlignmentEvidence:'test fixture',evidenceSHA256:'b'.repeat(64),channelEvidenceSHA256:'c'.repeat(64),referenceIds:[id.split('-')[0]+'01']});
 const records=ids.map(row),manifest={state:'VERIFIED_IMAGE_DIGESTS',sourceRun:run,algorithmFingerprint:fp,recipeCount:2,imageDigest:visualEvidenceDigest(records)},doc={sourceRun:run,algorithmFingerprint:fp,records,imageDigest:manifest.imageDigest,reviewMethod:policy,referenceRun:124,referenceArtifact:125,referenceManifest:ids.map(id=>({category:id.split('-')[0],id:id.split('-')[0]+'01',page:'https://ambientcg.com/a/'+id.split('-')[0]+'01',sha256:'d'.repeat(64)}))};
 assert.deepEqual(visualEvidenceProblems(doc,manifest,fp,ids,run,policy),[]);
 for(const bad of [{...doc,referenceManifest:doc.referenceManifest.slice(0,1)},{...doc,imageDigest:'f'.repeat(64)},{...doc,reviewMethod:'human'},{...doc,records:[{...records[0],referenceIds:['metal01']},records[1]]}])assert.ok(visualEvidenceProblems(bad,manifest,fp,ids,run,policy).length);
});
