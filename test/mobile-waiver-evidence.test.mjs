import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {sourceRightsInventory} from '../scripts/asset-rights.mjs';
import {checkMobileWaiver,mobileWaiverApproved} from '../scripts/mobile-waiver-evidence.mjs';
import {classifyReleaseStates} from '../scripts/release-policy.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
test('mobile waiver removes only physicalMobile blocker; actual observation remains NOT_RUN',async()=>{
 const r=await read('reports/release-evidence.json'),{fingerprint}=await sourceRightsInventory();
 assert.equal(r.states.physicalMobile,'NOT_RUN');
 assert.equal(await mobileWaiverApproved(r,fingerprint),true);
 const before=classifyReleaseStates(r.states),after=classifyReleaseStates(r.states,{mobileWaiverApproved:true});
 assert.deepEqual(after.problems,before.problems.filter(x=>!x.startsWith('physicalMobile:')));
 assert.ok(after.advisories.some(x=>x.includes('physicalDesktopGPU: NOT_RUN')));
 assert.ok(after.advisories.some(x=>x.includes('physicalMobile: NOT_RUN')));
 assert.ok(classifyReleaseStates({...r.states,physicalMobile:'FAIL'},{mobileWaiverApproved:true}).problems.includes('physicalMobile: FAIL'));
});
test('waiver fails closed for stale source, absent approval, expanded scope or bad hosted evidence',async()=>{
 const r=await read('reports/release-evidence.json'),b=await read('reports/four-task-deep-acceptance-20261204.json'),{fingerprint}=await sourceRightsInventory();
 assert.equal(checkMobileWaiver(r,'0'.repeat(64),b,true),false);assert.equal(checkMobileWaiver(r,fingerprint,b,false),false);
 const x=structuredClone(r);x.evidence.operatorMobileWaiver20261204.desktopGPUWaived=true;assert.equal(checkMobileWaiver(x,fingerprint,b,true),false);
 const y=structuredClone(b);y.bundle.webkit.report.cases[0].runs.pop();assert.equal(checkMobileWaiver(r,fingerprint,y,true),false);
});
