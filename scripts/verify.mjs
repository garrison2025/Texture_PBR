import fs from 'node:fs/promises';import assert from 'node:assert/strict';const c=JSON.parse(await fs.readFile('src/catalog.json','utf8'));assert.equal(c.features.length,50);assert.equal(c.routes.length,40);assert.equal(new Set(c.routes.map(x=>x.path)).size,40);assert.equal(new Set(c.recipes.map(x=>x.id)).size,84);for(const r of c.routes){const h=await fs.readFile('dist'+r.path+'index.html','utf8');assert.ok(h.includes('noindex,follow'));assert.ok(h.includes('id="editor"'));assert.ok(h.includes('data-route="'+r.path+'"'))}console.log('Preview catalog and all 40 HTML routes verified.');
const {buildRevision}=await import('./preview-revision.mjs');assert.deepEqual(JSON.parse(await fs.readFile('dist/build-revision.json','utf8')),buildRevision(process.env));
const kw=JSON.parse(await fs.readFile('src/keyword-map.json','utf8'));assert.equal(kw.length,364);assert.equal(new Set(kw.map(x=>x.word)).size,364);for(const row of kw){if(row.route)await fs.access('dist'+row.route+'index.html');else assert.equal(row.intent,'C')}console.log('364 keyword targets checked; indexing remains disabled.');
const previews=JSON.parse(await fs.readFile('dist/material-previews/manifest.json','utf8'));assert.equal(Object.keys(previews).length,84);const fingerprint=new Set(Object.values(previews).map(x=>x.algorithmFingerprint));assert.equal(fingerprint.size,1);assert.match([...fingerprint][0],/^[a-f0-9]{64}$/);const sizes={flat:192,sphere:192,flatSmall:96,sphereSmall:96};let totalBytes=0;
for(const {id} of c.recipes){
 const p=previews[id], gallery=await fs.readFile('dist'+p.parent+'index.html','utf8');
 for(const [key,width] of Object.entries(sizes)){
  const bytes=await fs.readFile('dist'+p[key]);
  assert.equal(bytes.length,p[key+'Bytes']);assert.ok(bytes.length<=120*1024);
  assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),width);
  totalBytes+=bytes.length;
 }
 for(const key of ['flat','sphere'])assert.ok(gallery.includes('srcset="'+p[key+'Small']+' 96w, '+p[key]+' 192w"'),id+' missing responsive '+key);
}
assert.ok(totalBytes<=24*1024*1024);
console.log('336 original preview images verified at 96px and 192px ('+totalBytes+' bytes total).');
const pageContent=JSON.parse(await fs.readFile('src/page-content.json','utf8'));assert.equal(pageContent.guideCopy.length,3);for(const r of c.routes){const h=await fs.readFile('dist'+r.path+'index.html','utf8');assert.ok(h.includes('id="step-1"')&&h.includes('id="step-3"'));}for(const g of pageContent.guideCopy){let h=await fs.readFile('dist/guides/'+g.id+'/index.html','utf8');for(const [title,,route] of g.sections){assert.ok(h.includes(title));await fs.access('dist'+route+'index.html')}}console.log('Independent product instructions and 3 guide outlines present; SERP gates remain pending.');
const seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8')),routeManifest=JSON.parse(await fs.readFile('dist/routes.json','utf8'));assert.equal(routeManifest.length,40);assert.equal(seo.productRoutes.length,40);for(const r of c.routes){const d=routeManifest.find(x=>x.path===r.path);assert.ok(d&&d.previewIndexable===false);assert.deepEqual(d.featureIds,r.ids);const html=await fs.readFile('dist'+r.path+'index.html','utf8');assert.match(html,/property="og:title"/);assert.match(html,/name="twitter:card"/);if(r.group==='材质'&&d.intentReview!=='PASS')assert.ok(html.includes(d.fallbackTitle));}assert.equal(new Set(routeManifest.map(r=>r.path)).size,40);console.log('40 route-level SEO contracts, preview index safety and social metadata verified.');

const {workflowLinks,validateWorkflowLinks}=await import('../src/workflow-links.mjs');
validateWorkflowLinks(c.routes.map(r=>r.path),pageContent.guideCopy.map(g=>'/guides/'+g.id+'/'));
const allTargets=new Set();
for(const {path} of c.routes){
  const html=await fs.readFile('dist'+path+'index.html','utf8');
  const block=html.match(/<div class="toolgrid" data-related-tools>(.*?)<\/section><\/main>/s);
  assert.ok(block,path+' missing static workflow links');
  const actual=[...block[1].matchAll(/<a class="toolcard" href="([^"]+)"/g)].map(result=>result[1]);
  const expected=workflowLinks.get(path);
  assert.deepEqual(actual,expected.related,path+' wrong workflow targets');
  for(const target of actual){await fs.access('dist'+target+'index.html');allTargets.add(target)}
  assert.ok(html.includes('href="'+expected.guide+'">Read the related guide'),path+' missing workflow guide');
  if(expected.guide==='/guides/normal-maps/')assert.ok(html.includes('href="/guides/pbr-maps/">Read the PBR maps guide'),path+' missing PBR context guide');
}
assert.ok(workflowLinks.get('/pbr-texture-generator/').related.includes('/3d-material-preview/'));
assert.ok(workflowLinks.get('/3d-material-preview/').related.includes('/pbr-texture-generator/'));
assert.equal(allTargets.size,40,'All products need at least one inbound workflow link');
console.log('All 40 products have verified static workflow links, guides and incoming links.');

for(const recipe of c.recipes){const p=previews[recipe.id],h=await fs.readFile('dist'+p.parent+'index.html','utf8');assert.ok(h.indexOf('class="section recipe-gallery"')<h.indexOf('id="editor" data-route='),'Gallery must precede material editor');assert.ok(h.includes('href="'+p.parent+'?recipe='+recipe.id+'#editor"'));assert.ok(h.includes('href="'+p.flat+'" aria-label="Download '));}
console.log('All 84 material recipe and sample download links verified.');

await import('./audit-route-seo.mjs');

const {verifyGuideExamples}=await import('./guide-examples.mjs');await verifyGuideExamples();
const {verifyToolExamples}=await import('./tool-examples.mjs');await verifyToolExamples();
for(const g of pageContent.guideCopy){const html=await fs.readFile('dist/guides/'+g.id+'/index.html','utf8');for(const id of g.exampleIds)assert.ok(html.includes('/guide-examples/'+id+'.png'));for(const [,url] of g.references)assert.ok(html.includes(url));}

const {verifyDistributionRights}=await import('./asset-rights.mjs');await verifyDistributionRights();

// The existing legal routes must expose the same limited output grant even in noindex preview builds.
{const terms=await fs.readFile('dist/terms/index.html','utf8'),licenses=await fs.readFile('dist/licenses/index.html','utf8');assert.ok(terms.includes('To the extent the operator holds rights that can be granted'));assert.ok(terms.includes('without royalties or required attribution'));assert.ok(terms.includes('Source code, branding and third-party inputs'));assert.ok(licenses.includes('conditional royalty-free permission'));assert.ok(licenses.includes('not a certification of source ownership'));for(const c of ['wood','brick','stone','metal','concrete','fabric','grass','carpet','leather','tile','asphalt','plastic'])assert.ok((await fs.readFile('dist/textures/'+c+'/index.html','utf8')).includes('href="/licenses/">Output usage rights'));}
