import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
export const auditInputs=Object.freeze([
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

// Bind final signed review to the actual current images, not only a source fingerprint.
// The digest is canonical ASCII, sorted by recipe id: id flatSHA256 channelSHA256 newline.
export function visualEvidenceDigest(records){
 if(!Array.isArray(records)||!records.every(r=>/^[a-z]+-\d\d$/.test(r.id||'')&&/^[a-f0-9]{64}$/.test(r.evidenceSHA256||'')&&/^[a-f0-9]{64}$/.test(r.channelEvidenceSHA256||'')))return null;
 return createHash('sha256').update([...records].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(r=>r.id+' '+r.evidenceSHA256+' '+r.channelEvidenceSHA256+'\n').join('')).digest('hex');
}
export function visualEvidenceProblems(doc,manifest,currentFingerprint,recipeIds,auditRun){
 const rows=doc?.records,issues=[],fields=['structure','seams','apparentProportion','color','normalDirection','alignment'];
 if(!manifest||manifest.state!=='VERIFIED_IMAGE_DIGESTS'||manifest.sourceRun!==auditRun||manifest.algorithmFingerprint!==currentFingerprint||manifest.recipeCount!==recipeIds.length||!/^[a-f0-9]{64}$/.test(manifest.imageDigest||''))return ['Current material visual evidence manifest missing or stale'];
 if(!Array.isArray(rows)||rows.length!==recipeIds.length||new Set(rows.map(r=>r.id)).size!==recipeIds.length||!recipeIds.every(id=>rows.some(r=>r.id===id)))return ['Visual review recipe set does not match catalog'];
 if(doc.sourceRun!==manifest.sourceRun||doc.algorithmFingerprint!==currentFingerprint||visualEvidenceDigest(rows)!==manifest.imageDigest)issues.push('Visual review is not bound to the verified current 168 image hashes');
 const nonempty=s=>typeof s==='string'&&s.trim().length>0;
 if(rows.some(r=>{
  const scores=fields.map(k=>r.scores?.[k]),total=scores.reduce((a,b)=>a+(Number.isInteger(b)?b:0),0);
  return r.status!=='PASS'||r.algorithmFingerprint!==currentFingerprint||!scores.every(v=>v===1||v===2)||total<10||r.total!==total||
   !nonempty(r.reviewer)||!/^\d{4}-\d{2}-\d{2}$/.test(r.checkedAt||'')||!nonempty(r.physicalScaleEvidence)||!nonempty(r.visualEvidence)||!nonempty(r.normalAndAlignmentEvidence);
 }))issues.push('Final six-axis human signoff incomplete, stale or internally inconsistent');
 return issues;
}
