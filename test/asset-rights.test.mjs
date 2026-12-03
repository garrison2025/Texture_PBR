import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rightsApprovalFingerprint,grantInputPaths} from '../scripts/asset-rights.mjs';
test('owner fingerprint covers actual legal page builders, source notices, dependency lock and provenance claims, not the approval itself',()=>{
 for(const path of ['scripts/build.mjs','scripts/build-production.mjs','THIRD_PARTY_NOTICES.md','package-lock.json','docs/output-license-approval.md'])assert.ok(grantInputPaths.includes(path),path);
 const sources=[{path:'editor.mjs',sha256:'a'}],inputs=grantInputPaths.map(path=>({path,sha256:'b'})),ledger={schema:1,publicSourceFiles:[{path:'editor.mjs',rights:'original'}],outputPolicy:{scope:'eligible outputs'},ownerApproval:null};
 const fingerprint=rightsApprovalFingerprint(sources,inputs,ledger);
 assert.match(fingerprint,/^[a-f0-9]{64}$/);
 assert.equal(rightsApprovalFingerprint(sources,[...inputs].reverse(),{...ledger,ownerApproval:{status:'APPROVED',sourceFingerprint:fingerprint}}),fingerprint);
 assert.notEqual(rightsApprovalFingerprint(sources,inputs.map(x=>x.path==='scripts/build.mjs'?{...x,sha256:'changed'}:x),ledger),fingerprint);
 assert.notEqual(rightsApprovalFingerprint(sources,inputs,{...ledger,outputPolicy:{scope:'different grant'}}),fingerprint);
 assert.notEqual(rightsApprovalFingerprint(sources,inputs,{...ledger,publicSourceFiles:[{path:'editor.mjs',rights:'third party'}]}),fingerprint);
});
