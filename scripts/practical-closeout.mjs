// Explicit scoped policy; never manufacture actual SERP or hardware observations.
const APPROVAL='docs/final-practical-closeout-approval-20261204.md';
export function practicalCloseoutApproved(release,fingerprint,approvalExists){
 const a=release?.evidence?.operatorPracticalCloseout20261204;
 return Boolean(approvalExists&&a?.state==='APPROVED'&&a.operatorReply==='可以'&&a.approvedAt==='2026-12-04'&&a.approvalEvidence===APPROVAL&&a.sourceFingerprint===fingerprint&&/^[a-f0-9]{64}$/.test(fingerprint||'')&&a.fullUS108SERPRequired===false&&a.actualUSRankVerified===false&&a.desktopGPURequired===false&&a.nativeImportsRequired===false&&a.branchProtectionRequiredForMonthlyHealth===false&&a.accountWideQuotaScope==='ACCOUNT_ADMINISTRATION_UNVERIFIED');
}
export function finalRouteProblems(seo,catalog,keywords,report,fingerprint){
 const problems=[],need=(ok,msg)=>{if(!ok)problems.push('Final route policy: '+msg)},rows=seo?.productRoutes||[],aux=seo?.auxiliaryPaths||[];
 need(rows.length===40&&new Set(rows.map(r=>r.path)).size===40&&catalog.routes.every(c=>rows.some(r=>r.path===c.path)),'product roster changed');
 need(keywords.length===364&&new Set(keywords.map(x=>x.word)).size===364,'keyword roster changed');
 need(seo.finalRouteDecisions?.state==='COMPLETE_CANDIDATE_POLICY'&&seo.finalRouteDecisions.sourceFingerprint===fingerprint&&seo.finalRouteDecisions.approvalEvidence===APPROVAL&&seo.finalRouteDecisions.actualUSRankVerified===false,'approval snapshot mismatch');
 need(report?.sourceFingerprint===fingerprint&&report.approvalEvidence===APPROVAL&&report.productRoutes?.length===40,'review report mismatch');
 const used=new Set();
 for(const r of rows){
  const q=report?.productRoutes?.find(x=>x.path===r.path),review=r.finalReview;
  need(typeof r.indexable==='boolean'&&r.reason&&review?.sourceFingerprint===fingerprint&&review.actualUSRankVerified===false&&review.contentEvidence&&q?.indexable===r.indexable&&q?.primaryKeyword===r.primaryKeyword&&JSON.stringify(q?.secondaryKeywords)===JSON.stringify(r.secondaryKeywords)&&q?.reason===r.reason,'missing or inconsistent decision '+r.path);
  const direct=r.supplementaryTaskReview;
  const expectedDirect={'/ao-map-generator/':'height map to ambient occlusion','/voronoi-generator/':'tileable Voronoi noise texture','/pattern-generator/':'checkerboard texture generator','/texture-atlas-packer/':'texture atlas packer','/albedo-map-generator/':'texture de-lighting','/textures/plastic/':'procedural plastic texture generator'};
  const additional=['/albedo-map-generator/','/textures/plastic/'].includes(r.path),approval=additional?'docs/all-product-index-20261205.md':'docs/four-direct-task-index-20261205.md';
  const directApproved=direct&&direct.state==='PASS_DIRECT_TASK_ONLY'&&direct.target===expectedDirect[r.path]&&direct.approvalEvidence===approval&&(additional?report.additionalSupplementaryApprovalEvidence:report.supplementaryApprovalEvidence)===approval&&direct.sourceFingerprint===fingerprint&&direct.actualUSRankVerified===false&&['searchVolume','kd','cpcUSD'].every(k=>direct[k]===null)&&direct.localEvidence&&direct.references?.length>=(r.path==='/textures/plastic/'?1:2)&&direct.references.every(x=>x.startsWith('https://'))&&review?.decision==='OPEN_DIRECT_TASK_UNMEASURED'&&r.primaryKeyword===null&&r.secondaryKeywords.length===0;
  need(r.indexable?(r.intentReview==='PASS'&&(direct?Boolean(directApproved):r.evidenceGrade==='U'?r.primaryKeyword===null&&r.independentTaskReview?.indexEligibility==='VERIFIED_VISIBLE_EXAMPLES':typeof r.primaryKeyword==='string'&&r.primaryKeyword.length>0)):r.intentReview==='HOLD'&&r.primaryKeyword===null&&r.secondaryKeywords.length===0,'incompatible task or index decision '+r.path);
  for(const k of [r.primaryKeyword,...r.secondaryKeywords].filter(Boolean)){
   need(!used.has(k)&&keywords.some(x=>x.word===k&&x.route===r.path&&x.intent!=='C'),'duplicate or unmapped keyword '+k);used.add(k);
  }
 }
 need(aux.length===12&&new Set(aux.map(r=>r.path)).size===12&&aux.every(r=>typeof r.indexable==='boolean'&&r.reason)&&aux.some(r=>r.path==='/'&&r.indexable)&&JSON.stringify(aux)===JSON.stringify(report?.auxiliaryPaths),'supporting page decisions incomplete');
 need(report?.counts?.indexable===rows.filter(r=>r.indexable).length&&report?.counts?.noindex===rows.filter(r=>!r.indexable).length,'decision counts mismatch');
 return problems;
}
