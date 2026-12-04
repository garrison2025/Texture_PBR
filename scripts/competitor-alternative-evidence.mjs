// Operator-approved alternative acceptance, not a physical or named-product certification.
import fs from 'node:fs/promises';
export const TASKS=Object.freeze(['height-normal','four-light','photo-seam','tiling-detection','wood-layout','brick-tile','pbr','normal-editor','batch','atlas']);
const APPROVAL='docs/competitor-alternative-approval-20261204.md';
const SHA=/^[a-f0-9]{64}$/;
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export function checkApprovedAlternatives({release,matrix,rightsFingerprint,synthetic,pins,photoSource,alternative,render}){
 const problems=[],need=(ok,msg)=>{if(!ok)problems.push('Competitor alternative evidence: '+msg)};
 const a=release?.evidence?.approvedCompetitorAlternatives20261204,v=release?.evidence||{},policy=matrix?.substitutePolicy;
 need(a?.state==='PASS_APPROVED_SCOPED_ALTERNATIVES_ONLY'&&a?.operatorReply==='可以'&&a?.approvalEvidence===APPROVAL&&a?.approvedAt==='2026-12-04','missing explicit operator approval');
 need(a?.sourceFingerprint===rightsFingerprint&&policy?.sourceFingerprint===rightsFingerprint&&SHA.test(rightsFingerprint||''),'source approval fingerprint stale');
 need(a?.originalNamedComparisonComplete===false&&a?.ownCaptureRequired===false&&a?.physicalAccuracyCertified===false&&a?.physicalMobileWaived===false&&a?.nativeImportsWaived===false,'substitution exceeds authorized scope');
 need(policy?.operatorApproval==='APPROVED'&&policy?.originalBenchmarkStatesUnchanged===true&&policy?.approvalEvidence===APPROVAL&&matrix?.productionGate==='PASS_APPROVED_SCOPED_ALTERNATIVES_ONLY','matrix approval missing');
 const rows=Array.isArray(matrix?.tasks)?matrix.tasks:[];
 need(rows.length===10&&new Set(rows.map(x=>x.task)).size===10&&TASKS.every(k=>rows.some(x=>x.task===k&&x.state!=='PASS'&&x.approvedSubstitution20261204?.state==='ACCEPTED_WITHIN_SCOPE'&&x.approvedSubstitution20261204?.approval===APPROVAL&&x.approvedSubstitution20261204?.scope&&x.limitation)),'exact scoped task roster or original status missing');
 const core=v.finalCoreRefresh20261204;
 need(core?.currentInputMatches===36&&core?.exportDigestsVerified===216&&core?.heldOutCases===24&&Number.isFinite(core?.oursMedianCaseP95)&&core?.run===47253520231,'normal benchmark missing');
 need(synthetic?.ownTruthGate==='PASS'&&synthetic?.ours?.length===3&&synthetic.ours.every(x=>Number.isFinite(x.p95OpenGLDeg)&&x.p95OpenGLDeg<=1&&SHA.test(x.sha256)),'ALG-15 synthetic truth gate failed');
 need(photoSource?.license==='CC BY 4.0'&&photoSource?.testOnly===true&&photoSource?.distribution===false,'research license/scope missing');
 need(pins?.revision==='0fa9faa5d30a995edc62383c44b0d250ca766e3f'&&['plaster','snowman'].every(k=>pins?.[k]?.selection?.length===4&&Object.keys(pins[k].files||{}).length===9&&Object.values(pins[k].files).every(x=>SHA.test(x))),'real photo pin set incomplete');
 const real=v.balancedRealPhotoSameInput20261204;
 need(real?.sourceRevision===pins?.revision&&real?.sourceFilesVerified===18&&real?.outputPNGsVerified===12&&real?.repeatCountPerProductAndObject===3&&real?.allOutputSetsStable&&real?.objects?.length===2&&real.objects.every(x=>Number.isFinite(x.ours?.p95GL)&&x.ours?.coverage>0&&x.ours.coverage<=1&&x.ours.invalidTransparent>=0&&SHA.test(x.ours.outputSHA256)),'actual photo outputs/coverage/error missing');
 for(const key of ['plaster','snowman']){
  const q=alternative?.results?.[key];
  need(q?.report?.state==='PASS_INDEPENDENT_MATCHED_MODEL_NOT_PHYSICAL_CERTIFICATION'&&q.report.cases?.length===4&&q.report.cases.every(x=>x.repetitions?.length&&x.repetitions.every(y=>y.passEquivalentNumerics&&y.maskMismatch===0&&y.confidenceMismatch===0&&y.maxChannelLSB<=1&&Number.isFinite(y.localTruth?.p95Degrees)))&&SHA.test(q.artifactZipSha256||''),'matched-model photo evidence '+key);
 }
 need(v.legalAlternativeArtifactIndependentReview20261204?.state==='PASS_ARCHIVE_REVIEW'&&v.legalAlternativeArtifactIndependentReview20261204?.artifacts?.length===3,'independently reviewed full repeated archives missing');
 const seam=v.finalQualityDiagnostics20261204?.seam;
 need(seam?.inputCount===5&&seam?.referenceRepeats===3&&seam?.localWorkflowRepeats===3&&seam?.archivedPNGDigestsVerified===45&&seam?.allRepeatedMapsStable&&seam?.rows?.length===5&&new Set(seam.rows.map(x=>x.category)).size===5&&seam.rows.every(x=>x.selected?.centerRGBChange===0&&x.selected?.alphaMismatch===0&&x.selected.gradient<=x.reference.gradient),'five licensed seam comparisons missing');
 need(seam?.broken?.exactPixels===true&&v.tilingRepair?.state==='PASS_REAL_SAME_INPUT','repeat or broken-seam evidence missing');
 const blender=alternative?.results?.blender?.report;
 need(blender?.state==='PASS_SUPPLEMENTAL'&&blender?.layout?.length===4&&new Set(blender.layout.map(x=>x.name)).size===4&&blender.layout.every(x=>x.pass&&x.repetitions?.length===3&&x.repetitions.every(y=>y.maskMismatchPixels===0&&y.pixels>0)),'independent four-pattern geometry evidence missing');
 need(blender?.normal?.length===3&&blender.normal.every(x=>x.pass&&x.dxMismatchComponents===0&&x.zeroMaskMismatchComponents===0&&x.maxEditLSB<=1),'normal editor reference missing');
 const pbr=v.materializeCli20261204;
 need(pbr?.reference?.license==='MIT'&&pbr?.inputCount===3&&pbr?.repeatsPerProduct===3&&pbr?.outputDigestsVerified===108&&pbr?.stableAllCases&&pbr?.localLockRestore==='PASS'&&pbr?.localZip==='PASS','PBR independent evidence missing');
 need(render?.report?.state==='PASS_REFERENCE_RENDER'&&render.report.cases?.length===16&&render.report.cases.every(x=>x.pass&&x.metric.maxLSB<=1&&x.metric.p95LSB===0)&&render.report.controls?.length===6&&render.report.controls.every(x=>x.observedDifference),'actual reference renders missing');
 need(v.batchCompetitor?.rows?.length===3&&v.batchCompetitor.rows.every(x=>x.ownValid===76&&x.ownCancellation===true),'batch local evidence missing');
 need(v.atlasComparison?.state==='PASS_EXACT_RECONSTRUCTION_BOTH'&&v.atlasComparison?.repeat===3&&v.atlasComparison?.own?.exactReconstructed===20&&v.atlasComparison?.referenceFirst?.exactReconstructed===20,'atlas reference missing');
 return problems;
}
export async function competitorAlternativeProblems(release,rightsFingerprint){
 try{
  await fs.access(APPROVAL);
  const [matrix,synthetic,pins,photoSource,alternative,render]=await Promise.all(['reports/competitor-final-task-matrix-20261204.json','reports/four-light-benchmark.json','data/dir-balanced-photo-pins.json','data/dir-photometric-source.json','reports/legal-alternative-acceptance-20261204.json','reports/packed-profile-reference-render-20261204.json'].map(read));
  return checkApprovedAlternatives({release,matrix,rightsFingerprint,synthetic,pins,photoSource,alternative,render});
 }catch(e){return ['Competitor alternative evidence: '+e.message]}
}
