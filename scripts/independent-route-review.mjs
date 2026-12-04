// Validate the completed independent U task-intent evidence without inventing SERP metrics.
import assert from 'node:assert/strict';
export function independentRouteProblems(seo,report,fingerprint){
 const problems=[];
 const expected=['/texture-blender/','/batch-texture-converter/','/pbr-channel-packer/','/sprite-sheet-maker/','/texture-compressor/','/texture-memory-calculator/','/3d-material-preview/'];
 const rows=seo.productRoutes.filter(x=>x.evidenceGrade==='U');
 if(rows.length!==7||!expected.every(path=>rows.some(r=>r.path===path)))problems.push('Independent route roster changed');
 for(const row of rows){
  const d=row.independentTaskReview;if(row.intentReview!=='PASS'||!d){problems.push('Missing U route task intent evidence: '+row.path);continue}
  const record=report.routes.find(r=>r.path===row.path);
  if(d.state!=='PASS_TASK_INTENT_ONLY'||d.sourceFingerprint!==fingerprint||d.run!==47287993536||!d.reference.startsWith('https://')||!d.observedTask||!d.localEvidence||!d.limitation||!['searchVolume','kd','cpc','serpRank'].every(k=>d[k]===null)||row.primaryKeyword!==null||row.secondaryKeywords.length||record?.evidence?.reference!==d.reference)problems.push('Stale or incomplete independent task evidence: '+row.path);
  if(row.indexable===true&&d.indexEligibility!== 'VERIFIED_VISIBLE_EXAMPLES')problems.push('Independent task intent is not public index approval: '+row.path);
 }
 return problems;
}
