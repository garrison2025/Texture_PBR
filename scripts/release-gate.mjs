// Fail-closed production evidence checks. This script does not deploy or enable indexing.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {classifyReleaseStates} from './release-policy.mjs';
import {materialEvidenceProblems,visualEvidenceProblems} from './material-evidence.mjs';
import {sourceRightsInventory} from './asset-rights.mjs';
import {practicalCloseoutApproved,finalRouteProblems} from './practical-closeout.mjs';
import {validateSERPRecord,serpEvidenceProblems} from './serp-evidence.mjs';
import {competitorAlternativeProblems} from './competitor-alternative-evidence.mjs';
import {independentRouteProblems} from './independent-route-review.mjs';
import {mobileWaiverApproved} from './mobile-waiver-evidence.mjs';
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),keywords=JSON.parse(await fs.readFile('src/keyword-map.json','utf8')),serp=JSON.parse(await fs.readFile('data/serp-review.json','utf8')),release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8')),seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8'));
assert.match(release.visualFile,/^reports\/[a-zA-Z0-9_.-]+\.json$/);const visualDoc=JSON.parse(await fs.readFile(release.visualFile,'utf8')),visual=Array.isArray(visualDoc)?visualDoc:visualDoc.records;
const generatorSources=['recipes.mjs','recipes-extra.mjs','material-shapes.mjs','geometry.mjs','engine.mjs'];const fingerprint=createHash('sha256');for(const name of generatorSources)fingerprint.update(await fs.readFile('public/'+name));const currentFingerprint=fingerprint.digest('hex');
assert.equal(keywords.length,364);assert.equal(serp.length,108);assert.equal(new Set(serp.map(r=>r.keyword)).size,108);assert.equal(visual.length,84);assert.equal(new Set(visual.map(r=>r.id)).size,84);
for(const r of serp){const k=keywords.find(x=>x.word===r.keyword);assert.ok(k&&k.route===r.route,r.keyword);assert.ok(r.historicalKD<=29&&r.historicalCPCUSD>1);if(['PASS','HOLD'].includes(r.state)){assert.equal(r.country,'US');assert.ok(r.device&&r.checkedAt&&r.organicResults.length>=10&&r.organicResults.every(x=>x.url&&x.type)&&r.reason);}if(r.state==='EXCLUDED')assert.ok(r.reason);}
for(const r of visual){assert.ok(catalog.recipes.some(x=>x.id===r.id));if(r.status==='PASS'){const s=['structure','seams','apparentProportion','color','normalDirection','alignment'].map(k=>r.scores?.[k]??r[k]);assert.ok(s.every(v=>v===1||v===2)&&s.reduce((n,v)=>n+v,0)>=10);assert.match(r.algorithmFingerprint||'',/^[a-f0-9]{64}$/);assert.ok(r.reviewer&&r.checkedAt&&r.physicalScaleEvidence&&r.visualEvidence&&r.normalAndAlignmentEvidence,'A numerical smoke or an unsupported score alone is not a six-axis competitor-assisted acceptance');}}
const rights=await sourceRightsInventory();
const closeout=practicalCloseoutApproved(release,rights.fingerprint,await fs.access('docs/final-practical-closeout-approval-20261204.md').then(()=>true,()=>false));
const {problems,advisories}=classifyReleaseStates(release.states,{mobileWaiverApproved:await mobileWaiverApproved(release,rights.fingerprint),practicalCloseoutApproved:closeout});
if(release.evidence?.operatorPracticalCloseout20261204&&!closeout)problems.push('Practical closeout approval invalid or stale');
problems.push(...rights.problems);
problems.push(...independentRouteProblems(seo,JSON.parse(await fs.readFile('reports/domain-independent-seo-readiness-20261204.json','utf8')),rights.fingerprint));
if(release.states.coreCompetitors==='PASS')problems.push(...await competitorAlternativeProblems(release,rights.fingerprint));
if(release.states.materialNumerical==='PASS')problems.push(...await materialEvidenceProblems(release.evidence?.lastCompleteMaterialAudit));
if(!release.productionDomain||!release.workspaceOrigin||!release.verifiedContact||!release.publicationApproved)problems.push('Production domain/workspace/contact/approval absent');
problems.push(...visualEvidenceProblems(visualDoc,release.evidence?.visualImageManifest,currentFingerprint,catalog.recipes.map(r=>r.id),release.evidence?.lastCompleteMaterialAudit?.run,release.materialVisualPolicy));
if(closeout){
 const invalid=serp.filter(r=>{const x=validateSERPRecord(r);return x&&x!=='pending'});if(invalid.length)problems.push('Invalid submitted US SERP evidence: '+invalid.length);
 const pending=serp.filter(r=>validateSERPRecord(r)==='pending').length;if(pending)advisories.push(pending+' actual US keyword reviews not run; optional under operator approval');
 problems.push(...finalRouteProblems(seo,catalog,keywords,JSON.parse(await fs.readFile('reports/final-route-decisions-20261204.json','utf8')),rights.fingerprint));
}else problems.push(...serpEvidenceProblems(serp));
assert.equal(seo.productRoutes.length,40);for(const route of seo.productRoutes){assert.ok(catalog.routes.some(r=>r.path===route.path));if(route.indexable===true)assert.equal(route.intentReview,'PASS','Indexable route requires verified task match or independent U-route quality evidence');}
if([...seo.productRoutes,...seo.auxiliaryPaths].some(r=>typeof r.indexable!=='boolean'||!r.reason))problems.push('Final per-route index decisions incomplete');
if(!seo.productionIndexApproved)problems.push('Separate production index approval absent (formal domain deferred)');
assert.equal(release.adsEnabled,false,'This release path is ad-free only');
console.log('Release evidence inventory valid. '+problems.length+' outstanding blocking gate groups.');for(const p of problems)console.log('P0 BLOCK: '+p);for(const a of advisories)console.log('P1 ADVISORY: '+a);
if(process.argv.includes('--production')){
 if(problems.length)throw Error('Production release blocked by actual evidence gaps');
 // Fresh artifact check, not a historical PASS alone. No engine installation,
 // license, network access, or uploaded user assets required.
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'texture-engine-gate-'));
 try{const p=spawnSync(process.execPath,['scripts/engine-target-fixtures.mjs',temp],{stdio:'inherit'});assert.equal(p.status,0,'Current P0 engine export payload verification failed')}finally{await fs.rm(temp,{recursive:true,force:true})}
}
