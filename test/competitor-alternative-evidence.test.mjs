import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {checkApprovedAlternatives,competitorAlternativeProblems} from '../scripts/competitor-alternative-evidence.mjs';
import {sourceRightsInventory} from '../scripts/asset-rights.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
async function inputs(){
 const rights=await sourceRightsInventory();
 const [release,matrix,synthetic,pins,photoSource,alternative,render]=await Promise.all(['reports/release-evidence.json','reports/competitor-final-task-matrix-20261204.json','reports/four-light-benchmark.json','data/dir-balanced-photo-pins.json','data/dir-photometric-source.json','reports/legal-alternative-acceptance-20261204.json','reports/packed-profile-reference-render-20261204.json'].map(read));
 return {release,matrix,synthetic,pins,photoSource,alternative,render,rightsFingerprint:rights.fingerprint};
}
test('approved alternative evidence passes current snapshot, not physical/native gates',async()=>{
 const x=await inputs();assert.deepEqual(await competitorAlternativeProblems(x.release,x.rightsFingerprint),[]);
 assert.equal(x.release.states.coreCompetitors,'PASS');assert.equal(x.release.states.physicalMobile,'NOT_RUN');
 for(const k of ['unityStandard','unityURP','unityHDRP','unreal'])assert.equal(x.release.states[k],'NOT_RUN');
});
test('missing approval, stale source, forged pass, missing real-photo or task evidence fail closed',async()=>{
 const x=await inputs();const mutate=[
  y=>delete y.release.evidence.approvedCompetitorAlternatives20261204,
  y=>y.rightsFingerprint='0'.repeat(64),
  y=>y.release.evidence.approvedCompetitorAlternatives20261204.physicalMobileWaived=true,
  y=>y.matrix.tasks.pop(),
  y=>y.synthetic.ours[0].p95OpenGLDeg=1.01,
  y=>y.photoSource.license='UNKNOWN',
  y=>delete y.pins.plaster.files['036.png'],
  y=>y.alternative.results.plaster.report.cases[0].repetitions[0].maskMismatch=1,
  y=>y.release.evidence.finalQualityDiagnostics20261204.seam.rows.pop(),
  y=>y.render.report.controls[0].observedDifference=false,
  y=>y.release.evidence.batchCompetitor.rows[0].ownValid=75
 ];
 for(const fn of mutate){const y=structuredClone(x);fn(y);assert.ok(checkApprovedAlternatives(y).length>0)}
});
