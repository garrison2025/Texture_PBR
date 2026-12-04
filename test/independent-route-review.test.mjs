import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {sourceRightsInventory} from '../scripts/asset-rights.mjs';
import {independentRouteProblems} from '../scripts/independent-route-review.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
test('7 independent tool intents have evidence, no invented keyword metrics or index permission',async()=>{
 const seo=await read('src/seo-decisions.json'),report=await read('reports/domain-independent-seo-readiness-20261204.json'),{fingerprint}=await sourceRightsInventory();
 assert.equal(seo.productRoutes.length,40);assert.equal(seo.productionIndexApproved,false);
 assert.deepEqual(independentRouteProblems(seo,report,fingerprint),[]);
 const r=seo.productRoutes.find(x=>x.evidenceGrade==='U');r.indexable=true;r.independentTaskReview.indexEligibility='UNVERIFIED';
 assert.ok(independentRouteProblems(seo,report,fingerprint).length);
 r.indexable=false;r.independentTaskReview.kd=0;
 assert.ok(independentRouteProblems(seo,report,fingerprint).length);
});
