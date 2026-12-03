import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateVisualReview} from './material-evidence.mjs';
const input=process.argv[2];if(!input)throw Error('Usage: node scripts/import-visual-review.mjs reviewed.json [--write]');
const releasePath='reports/release-evidence.json',release=JSON.parse(await fs.readFile(releasePath,'utf8')),catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),doc=JSON.parse(await fs.readFile(input,'utf8'));
const hash=createHash('sha256');for(const p of ['recipes.mjs','recipes-extra.mjs','material-shapes.mjs','geometry.mjs','engine.mjs'])hash.update(await fs.readFile('public/'+p));
const fp=hash.digest('hex'),ids=catalog.recipes.map(r=>r.id);
const result=validateVisualReview(doc,release.evidence?.visualImageManifest,fp,ids,release.evidence?.lastCompleteMaterialAudit?.run);
console.log(JSON.stringify(result,null,2));if(result.issues.length)throw Error('Review rejected: current evidence identity or score contract invalid');
if(process.argv.includes('--write')){
 // Preserve historical reports and prevent an imported JSON from silently
 // enabling indexing, ads or publication, even if all rows claim PASS.
 const name='reports/visual-review-current-'+fp.slice(0,12)+'.json';
 await fs.writeFile(name,JSON.stringify(doc,null,2)+'\n');
 release.visualFile=name;
 release.states.materialVisual=result.failed?'FAIL':'NOT_RUN';
 release.evidence.importedVisualReview={path:name,algorithmFingerprint:fp,sourceRun:doc.sourceRun,reviewed:result.reviewed,passed:result.passed,failed:result.failed,state:'IMPORTED_PENDING_INDEPENDENT_SIGNOFF'};
 await fs.writeFile(releasePath,JSON.stringify(release,null,2)+'\n');
 console.log('Imported review; verify reviewer/evidence authenticity independently before setting materialVisual PASS. No production approval changed.');
}else console.log('Dry run only; evidence authenticity and human review are not established by this validator.');
