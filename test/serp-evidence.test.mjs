import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serpEvidenceProblems,mergeReviewedSERP,validateSERPRecord,stageReviewedSERP} from '../scripts/serp-evidence.mjs';
const baseline=Array.from({length:108},(_,i)=>({keyword:'fixture-'+i,route:'/normal-map-generator/',historicalUSVolume:10,historicalKD:1,historicalCPCUSD:2,state:'NOT_RUN',originalIntent:'A',source:'TEST_ONLY'}));
const valid=baseline.map(x=>({...x,state:'HOLD',decision:'HOLD',country:'US',device:'desktop',checkedAt:'2026-12-03',searchEngine:'Google',evidenceRef:'TEST_ONLY fixture evidence',reason:'TEST_ONLY',actualTask:'TEST_ONLY',organicResults:Array.from({length:10},(_,i)=>({rank:i+1,url:'https://example.invalid/'+i,title:'Fixture',type:'tool'}))}));
test('SERP import is exact, does not mutate frozen metrics, requires dated actual ordered evidence',()=>{
 assert.equal(serpEvidenceProblems(baseline).length,1);assert.equal(serpEvidenceProblems(valid).length,0);
 assert.equal(mergeReviewedSERP(baseline,valid).length,108);
 assert.throws(()=>mergeReviewedSERP(baseline,[{...valid[0],historicalKD:2},...valid.slice(1)]),/Frozen/);
 for(const bad of [{...valid[0],route:'/other/'},{...valid[0],searchEngine:null},{...valid[0],evidenceRef:''},{...valid[0],device:null},{...valid[0],organicResults:valid[0].organicResults.slice(1)},{...valid[0],organicResults:valid[0].organicResults.map((r,i)=>i===1?{...r,url:valid[0].organicResults[0].url}:r)},{...valid[0],state:'EXCLUDED',decision:'EXCLUDED',organicResults:[]}])assert.throws(()=>mergeReviewedSERP(baseline,[bad,...valid.slice(1)]));
});

test('partial staging preserves the full production gate and refuses conflicting evidence',()=>{
 const first=stageReviewedSERP(baseline,[],valid.slice(0,10));
 assert.equal(first.records.length,10);assert.equal(first.pending.length,98);
 assert.equal(baseline[0].state,'NOT_RUN');
 assert.throws(()=>mergeReviewedSERP(baseline,first.records),/108/);
 assert.throws(()=>stageReviewedSERP(baseline,first.records,[valid[0]]),/Duplicate/);
 assert.throws(()=>stageReviewedSERP(baseline,[],[{...valid[0],route:'/other/'}]),/Frozen/);
 assert.throws(()=>stageReviewedSERP(baseline,[],[{...valid[0],historicalCPCUSD:99}]),/Frozen/);
 assert.throws(()=>stageReviewedSERP(baseline,[],[{...valid[0],organicResults:[]}]),/10–20/);
 const complete=stageReviewedSERP(baseline,first.records,valid.slice(10));
 assert.equal(complete.pending.length,0);
 assert.equal(mergeReviewedSERP(baseline,complete.records).length,108);
});
