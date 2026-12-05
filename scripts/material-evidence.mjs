import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
export const auditInputs=Object.freeze([
  "public/advanced.mjs",
  "public/codecs.mjs",
  "public/engine.mjs",
  "public/geometry.mjs",
  "public/highres.mjs",
  "public/material-shapes.mjs",
  "public/presets.mjs",
  "public/recipes-extra.mjs",
  "public/recipes.mjs",
  "scripts/export-integrity.mjs",
  "scripts/full-material-audit.mjs",
  "scripts/preview-png.mjs",
  "src/catalog.json"
]);
export function gitBlobHash(bytes) {
 const data=Buffer.from(bytes);
 return createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
}
// A historical PASS cannot authorize production after a material/audit dependency changes.
export async function materialEvidenceProblems(record, read=path=>fs.readFile(path)) {
 if(!record||record.state!=='PASS'||!Number.isSafeInteger(record.run)||! /^[a-f0-9]{40}$/.test(record.commit||''))return ['Material numerical audit lacks a completed run record'];
 const expected=record.inputGitBlobs||{};
 const jobs=record.categoryJobs||[];
 const categories=['wood','brick','stone','metal','concrete','fabric','grass','carpet','leather','tile','asphalt','plastic'];
 if(jobs.length!==12||!categories.every(c=>jobs.some(j=>j.name==='category ('+c+')'&&j.conclusion==='success'&&Number.isSafeInteger(j.id))))return ['Material numerical audit lacks all 12 successful category jobs'];
 if(Object.keys(expected).length!==auditInputs.length||auditInputs.some(p=>! /^[a-f0-9]{40}$/.test(expected[p]||'')))return ['Material numerical audit input inventory incomplete'];
 const issues=[];
 for(const p of auditInputs){try{if(gitBlobHash(await read(p))!==expected[p])issues.push('Material audit input changed: '+p)}catch{issues.push('Material audit input unavailable: '+p)}}
 return issues;
}

// Bind current competitor-assisted visual review to exact actual image pairs, not only a source fingerprint.
// The digest is canonical ASCII, sorted by recipe id: id flatSHA256 channelSHA256 newline.
export function visualEvidenceDigest(records){
 if(!Array.isArray(records)||!records.every(r=>/^[a-z]+-\d\d$/.test(r.id||'')&&/^[a-f0-9]{64}$/.test(r.evidenceSHA256||'')&&/^[a-f0-9]{64}$/.test(r.channelEvidenceSHA256||'')))return null;
 return createHash('sha256').update([...records].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(r=>r.id+' '+r.evidenceSHA256+' '+r.channelEvidenceSHA256+'\n').join('')).digest('hex');
}
export const visualFields=Object.freeze(['structure','seams','apparentProportion','color','normalDirection','alignment']);
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
function validReviewDate(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const t=Date.parse(s);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;
}
// Identity and structure validation are separate from signoff. An incomplete,
// authentic review can be stored and resumed, but cannot authorize release.
export function validateVisualReview(doc,manifest,currentFingerprint,recipeIds,auditRun,policy=null){
 const rows=doc?.records,issues=[];
 if(!manifest||manifest.state!=='VERIFIED_IMAGE_DIGESTS'||manifest.sourceRun!==auditRun||manifest.algorithmFingerprint!==currentFingerprint||manifest.recipeCount!==recipeIds.length||!/^[a-f0-9]{64}$/.test(manifest.imageDigest||''))return {issues:['Current material visual evidence manifest missing or stale'],reviewed:0,passed:0,failed:0};
 if(!Array.isArray(rows)||rows.length!==recipeIds.length||new Set(rows.map(r=>r.id)).size!==recipeIds.length||!recipeIds.every(id=>rows.some(r=>r.id===id)))return {issues:['Visual review recipe set does not match catalog'],reviewed:0,passed:0,failed:0};
 if(doc.sourceRun!==manifest.sourceRun||doc.algorithmFingerprint!==currentFingerprint||visualEvidenceDigest(rows)!==manifest.imageDigest)issues.push('Visual review is not bound to the verified current 168 image hashes');
 let reviewed=0,passed=0,failed=0;
 if(policy==='COMPETITOR_ASSISTED_AI_V1'){
  const refs=doc.referenceManifest,categories=[...new Set(recipeIds.map(id=>id.split('-')[0]))];
  if(doc.reviewMethod!==policy||doc.imageDigest!==manifest.imageDigest||!Number.isSafeInteger(doc.referenceRun)||!Number.isSafeInteger(doc.referenceArtifact)||!Array.isArray(refs)||!categories.every(c=>refs.some(r=>r.category===c))||!refs.every(r=>categories.includes(r.category)&&/^[a-zA-Z0-9]+$/.test(r.id||'')&&r.page==='https://ambientcg.com/a/'+r.id&&/^[a-f0-9]{64}$/.test(r.sha256||'')))issues.push('Current licensed competitor reference manifest is incomplete or stale');
  if(Array.isArray(refs))for(const r of rows){const cat=r.id.split('-')[0];if(!Array.isArray(r.referenceIds)||!r.referenceIds.length||!r.referenceIds.every(id=>refs.some(x=>x.category===cat&&x.id===id)))issues.push(r.id+': missing matching category competitor evidence')}
 }
 for(const r of rows){
  if(r.algorithmFingerprint!==currentFingerprint){issues.push(r.id+': stale algorithm fingerprint');continue}
  if(r.status==='NOT_REVIEWED'){if(r.scores!=null||r.total!=null)issues.push(r.id+': unreviewed entry contains a score');continue}
  const values=visualFields.map(k=>r.scores?.[k]),total=values.reduce((a,b)=>a+(Number.isInteger(b)?b:0),0);
  if(!['PASS','FAIL'].includes(r.status)||Object.keys(r.scores||{}).length!==6||!values.every(v=>[0,1,2].includes(v))||r.total!==total||!nonempty(r.reviewer)||!validReviewDate(r.checkedAt)){issues.push(r.id+': malformed six-axis review');continue}
  const meets=values.every(v=>v>0)&&total>=10;
  if((r.status==='PASS')!==meets||meets&&![r.physicalScaleEvidence,r.visualEvidence,r.normalAndAlignmentEvidence].every(nonempty)){issues.push(r.id+': status/score/evidence contradiction');continue}
  reviewed++;if(meets)passed++;else failed++;
 }
 return {issues,reviewed,passed,failed};
}
export function visualEvidenceProblems(doc,manifest,currentFingerprint,recipeIds,auditRun,policy=null){
 const r=validateVisualReview(doc,manifest,currentFingerprint,recipeIds,auditRun,policy);
 if(r.issues.length)return r.issues;
 if(r.passed!==recipeIds.length)return ['Final six-axis material quality acceptance incomplete: '+r.passed+'/'+recipeIds.length+' pass, '+r.failed+' fail'];
 return [];
}
