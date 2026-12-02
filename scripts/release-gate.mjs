// Fail-closed production evidence checks. This script does not deploy or enable indexing.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),keywords=JSON.parse(await fs.readFile('src/keyword-map.json','utf8')),serp=JSON.parse(await fs.readFile('data/serp-review.json','utf8')),release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8')),seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8'));
assert.match(release.visualFile,/^reports\/[a-zA-Z0-9_.-]+\.json$/);const visualDoc=JSON.parse(await fs.readFile(release.visualFile,'utf8')),visual=Array.isArray(visualDoc)?visualDoc:visualDoc.records;
const generatorSources=['recipes.mjs','recipes-extra.mjs','material-shapes.mjs','geometry.mjs','engine.mjs'];const fingerprint=createHash('sha256');for(const name of generatorSources)fingerprint.update(await fs.readFile('public/'+name));const currentFingerprint=fingerprint.digest('hex');
assert.equal(keywords.length,364);assert.equal(serp.length,108);assert.equal(new Set(serp.map(r=>r.keyword)).size,108);assert.equal(visual.length,84);assert.equal(new Set(visual.map(r=>r.id)).size,84);
for(const r of serp){const k=keywords.find(x=>x.word===r.keyword);assert.ok(k&&k.route===r.route,r.keyword);assert.ok(r.historicalKD<=29&&r.historicalCPCUSD>1);if(['PASS','HOLD'].includes(r.state)){assert.equal(r.country,'US');assert.ok(r.device&&r.checkedAt&&r.organicResults.length>=10&&r.organicResults.every(x=>x.url&&x.type)&&r.reason);}if(r.state==='EXCLUDED')assert.ok(r.reason);}
for(const r of visual){assert.ok(catalog.recipes.some(x=>x.id===r.id));if(r.status==='PASS'){const s=['structure','seams','apparentProportion','color','normalDirection','alignment'].map(k=>r.scores?.[k]??r[k]);assert.ok(s.every(v=>v===1||v===2)&&s.reduce((n,v)=>n+v,0)>=10);assert.match(r.algorithmFingerprint||'',/^[a-f0-9]{64}$/);assert.ok(r.reviewer&&r.checkedAt&&r.physicalScaleEvidence&&r.visualEvidence&&r.normalAndAlignmentEvidence,'A numerical smoke or an AI overview alone is not a final six-axis signoff');}}
const problems=Object.entries(release.states).filter(([,v])=>v!=='PASS').map(([k,v])=>k+': '+v);
if(!release.productionDomain||!release.workspaceOrigin||!release.verifiedContact||!release.publicationApproved)problems.push('Production domain/workspace/contact/approval absent');
if(visual.some(x=>x.status!=='PASS'||x.algorithmFingerprint!==currentFingerprint))problems.push('84 current-fingerprint visual signoffs incomplete or stale');
if(serp.some(x=>!['PASS','HOLD','EXCLUDED'].includes(x.state)))problems.push('108 US-specific SERP decisions incomplete');
assert.equal(seo.productRoutes.length,40);for(const route of seo.productRoutes){assert.ok(catalog.routes.some(r=>r.path===route.path));if(route.indexable===true)assert.equal(route.intentReview,'PASS','Indexable route requires verified task match or independent U-route quality evidence');}
if(!seo.productionIndexApproved||[...seo.productRoutes,...seo.auxiliaryPaths].some(r=>typeof r.indexable!=='boolean'||!r.reason))problems.push('Final per-route index decisions incomplete');
assert.equal(release.adsEnabled,false,'This release path is ad-free only');
console.log('Release evidence inventory valid. '+problems.length+' outstanding gate groups.');for(const p of problems)console.log(p);
if(process.argv.includes('--production')&&problems.length)throw Error('Production release blocked by actual evidence gaps');
