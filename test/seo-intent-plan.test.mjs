import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
test('provisional SEO plans cover frozen 40 routes and 108 terms without promoting release state',async()=>{
 const [seo,serp,discovery,catalog,keywords]=await Promise.all([read('src/seo-decisions.json'),read('data/serp-review.json'),read('reports/us-search-discovery-20261203.json'),read('src/catalog.json'),read('src/keyword-map.json')]);
 assert.equal(keywords.length,364);assert.equal(serp.length,108);assert.equal(catalog.routes.length,40);assert.equal(seo.productRoutes.length,40);
 const lookup=new Map(discovery.queries.map(r=>[r.keyword,r]));
 for(const r of seo.productRoutes){assert.ok(r.plannedIntent&&r.planningReason);if(r.plannedPrimaryKeyword!==null)assert.ok(r.candidateKeywords.includes(r.plannedPrimaryKeyword));for(const k of r.plannedSecondaryKeywords)assert.ok(r.candidateKeywords.includes(k));if(r.planningStatus==='PROVISIONAL_NOT_APPROVED'&&r.intentReview==='HOLD')assert.notEqual(r.indexable,true);}
 assert.equal(seo.productRoutes.filter(r=>r.plannedPrimaryKeyword!==null).length,33);
 for(const r of serp){const q=lookup.get(r.keyword),p=r.preliminaryReview;assert.ok(q&&p?.action&&p.reason);assert.equal(q.route,r.route);assert.equal(p.resultCount,q.results.length);assert.equal(p.device,discovery.source.device);assert.equal(p.searchEngine,discovery.source.searchEngine);}
 assert.equal(serp.find(r=>r.keyword==='brass seamless texture').preliminaryReview.action,'HOLD_UNSUPPORTED_RECIPE');
 const hex=serp.find(r=>r.keyword==='hex tile pattern generator');assert.equal(hex.route,'/pattern-generator/');assert.equal(hex.preliminaryReview.alternativeRoute,'/textures/tile/');assert.equal(hex.decision,'HOLD');assert.ok(catalog.recipes.some(r=>r.id===hex.preliminaryReview.alternativeRecipe&&r.category==='tile'));
 assert.equal(serp.find(r=>r.keyword==='height map generator').preliminaryReview.action,'HOLD_TERRAIN_MIXED');
});
