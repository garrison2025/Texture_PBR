import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateVisualReview} from './material-evidence.mjs';
const input=process.argv[2];if(!input)throw Error('Usage: node scripts/import-visual-review.mjs reviewed.json [--write]');
const releasePath='reports/release-evidence.json',release=JSON.parse(await fs.readFile(releasePath,'utf8')),catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),doc=JSON.parse(await fs.readFile(input,'utf8'));
const hash=createHash('sha256');for(const p of ['recipes.mjs','recipes-extra.mjs','material-shapes.mjs','geometry.mjs','engine.mjs'])hash.update(await fs.readFile('public/'+p));
const fp=hash.digest('hex'),ids=catalog.recipes.map(r=>r.id);
const result=validateVisualReview(doc,release.evidence?.visualImageManifest,fp,ids,release.evidence?.lastCompleteMaterialAudit?.run,release.materialVisualPolicy);
console.log(JSON.stringify(result,null,2));if(result.issues.length)throw Error('Review rejected: current evidence identity or score contract invalid');
if(process.argv.includes('--write')){
 // Preserve historical reports and prevent an imported JSON from silently
 // enabling indexing, ads or publication, even if all rows claim PASS.
 const name='reports/visual-review-current-'+fp.slice(0,12)+'.json';
 await fs.writeFile(name,JSON.stringify(doc,null,2)+'\n');
 release.visualFile=name;
 release.states.materialVisual=result.failed?'FAIL':release.materialVisualPolicy==='COMPETITOR_ASSISTED_AI_V1'&&result.passed===ids.length?'PASS':'NOT_RUN';
 release.evidence.importedVisualReview={path:name,algorithmFingerprint:fp,sourceRun:doc.sourceRun,reviewed:result.reviewed,passed:result.passed,failed:result.failed,state:release.materialVisualPolicy==='COMPETITOR_ASSISTED_AI_V1'?'COMPETITOR_ASSISTED_REVIEW_IMPORTED':'IMPORTED_PENDING_INDEPENDENT_SIGNOFF'};
 await fs.writeFile(releasePath,JSON.stringify(release,null,2)+'\n');
 console.log('Imported review; operator-authorized competitor-assisted method requires current exact evidence and all 84 quality passes. No production approval changed.');
}else console.log('Dry run only; evidence identity and score structure validated, not the authenticity of an unsupported score.');
