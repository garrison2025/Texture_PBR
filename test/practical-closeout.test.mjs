import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {sourceRightsInventory} from '../scripts/asset-rights.mjs';
import {practicalCloseoutApproved,finalRouteProblems} from '../scripts/practical-closeout.mjs';
import {classifyReleaseStates} from '../scripts/release-policy.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
test('operator approved practical closeout and 40 actual task decisions, not real rank or publication',async()=>{
 const [r,seo,c,k,report,rights]=await Promise.all([read('reports/release-evidence.json'),read('src/seo-decisions.json'),read('src/catalog.json'),read('src/keyword-map.json'),read('reports/final-route-decisions-20261204.json'),sourceRightsInventory()]);
 const fp=rights.fingerprint;
 assert.equal(practicalCloseoutApproved(r,fp,true),true);
 assert.equal(practicalCloseoutApproved(r,fp,false),false);
 assert.equal(practicalCloseoutApproved(r,'0'.repeat(64),true),false);
 assert.equal(r.states.US108SERP,'NOT_RUN');assert.equal(seo.productionIndexApproved,false);
 assert.deepEqual(finalRouteProblems(seo,c,k,report,fp),[]);
 const before=classifyReleaseStates(r.states,{mobileWaiverApproved:true});
 const after=classifyReleaseStates(r.states,{mobileWaiverApproved:true,practicalCloseoutApproved:true});
 assert.deepEqual(after.problems,before.problems.filter(x=>!x.startsWith('US108SERP:')));
 assert.ok(classifyReleaseStates({...r.states,US108SERP:'FAIL'},{mobileWaiverApproved:true,practicalCloseoutApproved:true}).problems.includes('US108SERP: FAIL'));
 assert.ok(after.problems.includes('productionHttpsIsolation: BLOCKED'));
 assert.ok(after.problems.includes('productionRollback: BLOCKED'));
 assert.equal(seo.productRoutes.filter(x=>x.indexable).length,40);
 const opened=seo.productRoutes.filter(x=>x.supplementaryTaskReview);
 assert.deepEqual(opened.map(x=>x.path).sort(),['/albedo-map-generator/','/ao-map-generator/','/pattern-generator/','/texture-atlas-packer/','/textures/plastic/','/voronoi-generator/']);
 for(const field of ['target','sourceFingerprint','approvalEvidence','references']){const invalid=structuredClone(seo);invalid.productRoutes.find(x=>x.supplementaryTaskReview).supplementaryTaskReview[field]=null;assert.ok(finalRouteProblems(invalid,c,k,report,fp).length);}
 const bad=structuredClone(seo);bad.productRoutes[0].primaryKeyword='fabricated';assert.ok(finalRouteProblems(bad,c,k,report,fp).length);
 const held=structuredClone(seo);held.productRoutes.find(x=>x.path==='/textures/plastic/').indexable=false;assert.ok(finalRouteProblems(held,c,k,report,fp).length);
 const unknown=structuredClone(r);unknown.evidence.operatorPracticalCloseout20261204.actualUSRankVerified=true;assert.equal(practicalCloseoutApproved(unknown,fp,true),false);
});
