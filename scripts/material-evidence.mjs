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
