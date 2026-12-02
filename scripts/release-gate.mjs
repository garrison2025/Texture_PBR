// Fail-closed production evidence checks. This script does not deploy or enable indexing.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8')),keywords=JSON.parse(await fs.readFile('src/keyword-map.json','utf8')),serp=JSON.parse(await fs.readFile('data/serp-review.json','utf8')),visual=JSON.parse(await fs.readFile('reports/visual-review-e5d69b0.json','utf8')),release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8'));
assert.equal(keywords.length,364);assert.equal(serp.length,108);assert.equal(new Set(serp.map(r=>r.keyword)).size,108);assert.equal(visual.length,84);assert.equal(new Set(visual.map(r=>r.id)).size,84);
for(const r of serp){const k=keywords.find(x=>x.word===r.keyword);assert.ok(k&&k.route===r.route,r.keyword);assert.ok(r.historicalKD<=29&&r.historicalCPCUSD>1);if(r.state==='PASS'){assert.equal(r.country,'US');assert.ok(r.device&&r.checkedAt&&r.organicResults.length>=10&&r.organicResults.every(x=>x.url&&x.type));}}
for(const r of visual){assert.ok(catalog.recipes.some(x=>x.id===r.id));if(r.status==='PASS'){const s=['structure','seams','apparentProportion','color','normalDirection','alignment'].map(k=>r[k]);assert.ok(s.every(v=>v===1||v===2)&&s.reduce((n,v)=>n+v,0)>=10);}}
const problems=Object.entries(release.states).filter(([,v])=>v!=='PASS').map(([k,v])=>k+': '+v);
if(!release.productionDomain||!release.workspaceOrigin||!release.verifiedContact||!release.publicationApproved)problems.push('Production domain/workspace/contact/approval absent');
if(visual.some(x=>x.status!=='PASS'))problems.push('84 visual signoffs incomplete');
if(serp.some(x=>x.state!=='PASS'&&x.state!=='EXCLUDED'))problems.push('108 US-specific SERP decisions incomplete');
assert.equal(release.adsEnabled,false,'This release path is ad-free only');
console.log('Release evidence inventory valid. '+problems.length+' outstanding gate groups.');for(const p of problems)console.log(p);
if(process.argv.includes('--production')&&problems.length)throw Error('Production release blocked by actual evidence gaps');
