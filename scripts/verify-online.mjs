import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {requirePreviewRevision} from './preview-revision.mjs';
const release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8'));
const configuredApex=release.productionDomain?new URL(release.productionDomain):null;
const publicIndex=release.evidence?.adFreePublicIndex20261204?.state==='APPROVED';
const expectedCommit=process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const base=new URL('https://texture-pbr.pages.dev/');
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const request=async (path,origin=base)=>{const r=await fetch(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});assert.equal(r.status,200,path+' HTTP '+r.status);return r};
const assets=(await fs.readdir('public')).filter(name=>/\.(mjs|css|svg)$/.test(name)).sort();
// Wait for the complete deployment, not only an unchanged editor entry point.
const expected=new Map(await Promise.all(assets.map(async name=>[name,hash(await fs.readFile('public/'+name))])));
const verifyMissing=async (path,origin=base)=>{
 const r=await fetch(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});
 assert.equal(r.status,404,origin.origin+path+' should return a real HTTP 404');
 assert.match(await r.text(),/<h1>Page not found<\/h1>/);
};
const configuredWait=Number(process.env.PREVIEW_DEPLOY_WAIT_MS||150000);
assert.ok(Number.isSafeInteger(configuredWait)&&configuredWait>=150000&&configuredWait<=900000,'Invalid preview deployment wait budget');
const deadline=Date.now()+configuredWait;
for(let attempt=0;;attempt++){
 try{
  await requirePreviewRevision(await request('/build-revision.json'),expectedCommit);
  if(configuredApex)await requirePreviewRevision(await request('/build-revision.json',configuredApex),expectedCommit);
  await Promise.all(assets.map(async name=>{const remote=await request('/'+name);assert.equal(hash(Buffer.from(await remote.arrayBuffer())),expected.get(name),name+' version mismatch')}));
  if(configuredApex)await Promise.all(assets.map(async name=>{const remote=await request('/'+name,configuredApex);assert.equal(hash(Buffer.from(await remote.arrayBuffer())),expected.get(name),'Apex '+name+' version mismatch')}));
  await Promise.all([...(publicIndex?[]:['/sitemap.xml']),'/ads.txt','/__release-check-missing-route__/'].map(path=>verifyMissing(path)));
  if(publicIndex){const mode=await (await request('/publication-mode.json',configuredApex)).json();assert.equal(mode.mode,'AD_FREE_PUBLIC_INDEX');assert.equal(mode.ads,false);assert.equal(mode.isolatedProduction,false)}
  for(const name of assets)console.log('Asset matches repository:',name);
  break;
 }catch(e){if(Date.now()>=deadline)throw e;console.log('Deployment not yet consistent:',e.message);await new Promise(r=>setTimeout(r,Math.min(15000,Math.max(0,deadline-Date.now()))))}
}
const seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8'));
const allPaths=[...new Set([...seo.auxiliaryPaths.map(r=>r.path),...catalog.routes.map(r=>r.path)])];
for(const path of allPaths){
 const r=await request(path),body=await r.text();assert.match(r.headers.get('content-type')||'',/text\/html/);
 assert.match(r.headers.get('x-robots-tag')||'',/noindex/i);const row=[...seo.productRoutes,...seo.auxiliaryPaths].find(x=>x.path===path);assert.match(body,publicIndex&&row.indexable?/name="robots" content="index,follow"/:/name="robots" content="noindex,follow"/);
 if(catalog.routes.some(r=>r.path===path))assert.ok(body.includes('data-route="'+path+'"')&&body.includes('id="editor"'),path+' route mismatch');
 assert.match(r.headers.get('content-security-policy')||'',/connect-src 'self'/);console.log('HTTP 200, preview headers:',path)
}
const robots=await request('/robots.txt');assert.match(await robots.text(),publicIndex?/Allow: \//:/Disallow: \//);
const gm=await (await request('/guide-examples/manifest.json')).json();
assert.equal(Object.keys(gm.records).length,8);
for(const r of Object.values(gm.records)){
 assert.match(r.url,/^\/guide-examples\/[a-z0-9-]+\.png$/);
 const response=await request(r.url),bytes=Buffer.from(await response.arrayBuffer());
 assert.match(response.headers.get('content-type')||'',/image\/png/);
 assert.equal(hash(bytes),r.sha256);assert.equal(bytes.readUInt32BE(16),r.width);assert.equal(bytes.readUInt32BE(20),r.height);assert.equal(bytes[24],r.bitDepth);
}
const tm=await (await request('/tool-examples/manifest.json')).json();
assert.equal(Object.keys(tm.routes).length,28);assert.equal(Object.keys(tm.records).length,52);
for(const r of Object.values(tm.records)){
 assert.match(r.url,/^\/tool-examples\/[a-z0-9-]+\.png$/);
 const response=await request(r.url),bytes=Buffer.from(await response.arrayBuffer());
 assert.match(response.headers.get('content-type')||'',/image\/png/);
 assert.equal(hash(bytes),r.sha256);assert.equal(bytes.length,r.bytes);assert.equal(bytes.readUInt32BE(16),r.width);assert.equal(bytes.readUInt32BE(20),r.height);assert.equal(bytes[24],r.bitDepth);
}
for(const [route,x] of Object.entries(tm.routes)){
 const html=await (await request(route)).text();assert.ok(html.includes('id="worked-example"')&&html.includes('/tool-examples/manifest.json'));
 for(const id of x.ids)assert.ok(html.includes('src="'+tm.records[id].url+'"')&&html.includes('href="'+tm.records[id].url+'"'));
}
const pm=await (await request('/material-previews/manifest.json')).json();
assert.equal(Object.keys(pm).length,84);
for(const [id,r] of Object.entries(pm)){
 assert.ok(catalog.recipes.some(x=>x.id===id));assert.match(r.algorithmFingerprint,/^[a-f0-9]{64}$/);
 assert.ok(r.license&&r.source);
 for(const key of ['flat','sphere','flatSmall','sphereSmall'])assert.match(r[key],/^\/material-previews\/[a-z0-9-]+\.png$/);
}
console.log('Live preview: '+allPaths.length+' HTML paths, all public source assets, 8 guide and 52 tool-example PNG payloads, 28 worked examples, 84 material manifest records and index safety. No browser or production certification.');


// Check the external hosts independently of the existing ad-free fallback.
// They are not readiness gates for the fallback and this does not exercise CMP/ads.
async function auditHostingEndpoints(outer,workspaceValue){
 const path='/normal-map-generator/?alias_probe=1';
 const alias=new URL(path,'https://www.'+outer.hostname);
 const target=new URL(path,outer);
 const probe=async url=>fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'cache-control':'no-cache'}});
 const reason=(e)=>typeof e.cause?.code==='string'?e.cause.code:(e.name||'FETCH_FAILED');
 await Promise.all([
  (async()=>{
   try{
    const r=await probe(alias),location=r.headers.get('location');
    const permanent=[301,308].includes(r.status)&&Boolean(location)&&new URL(location,alias).href===target.href;
    console.log('Apex www probe:',r.status,permanent?'PERMANENT_PATH_AND_QUERY_MATCH':'NOT_VERIFIED');
    if(r.body)await r.body.cancel();
   }catch(e){console.log('Apex www probe: NOT_VERIFIED',reason(e))}
  })(),
  (async()=>{
   if(!workspaceValue){console.log('Workspace HTTPS probe: NOT_CONFIGURED');return}
   try{
    const workspace=new URL(workspaceValue);
    if(workspace.protocol!=='https:'||workspace.origin===outer.origin){console.log('Workspace HTTPS probe: INVALID_DISTINCT_HTTPS_ORIGIN');return}
    const r=await probe(new URL('/build-revision.json',workspace));
    const reached=r.status===200;let same=false;
    if(reached){try{await requirePreviewRevision(r,expectedCommit);same=true}catch{}}
    else if(r.body)await r.body.cancel();
    console.log('Workspace HTTPS probe:',r.status,same?'MATCHING_BUILD_REVISION':'NOT_VERIFIED','(not isolation, advertising, or CMP evidence)');
   }catch(e){console.log('Workspace HTTPS probe: NOT_VERIFIED',reason(e))}
  })()
 ]);
}

if(configuredApex){
 const home=await request('/',configuredApex),html=await home.text();
 if(publicIndex)assert.doesNotMatch(home.headers.get('x-robots-tag')||'',/noindex/i);else assert.match(home.headers.get('x-robots-tag')||'',/noindex/i);
 assert.ok(html.includes('rel="canonical" href="'+configuredApex.origin+'/"')&&html.includes('Texture Map Tools')&&html.includes('id="hero-spin"'));
 const contact=await request('/contact/',configuredApex);assert.ok((await contact.text()).includes('contact@texturemaptools.com'));
 for(const route of allPaths){const response=await request(route,configuredApex);const row=[...seo.productRoutes,...seo.auxiliaryPaths].find(x=>x.path===route);if(publicIndex)assert.doesNotMatch(response.headers.get('x-robots-tag')||'',/noindex/i);else assert.match(response.headers.get('x-robots-tag')||'',/noindex/i);const h=await response.text();assert.match(h,publicIndex&&row.indexable?/name="robots" content="index,follow"/:/name="robots" content="noindex,follow"/);assert.ok(h.includes('rel="canonical" href="'+configuredApex.origin+route+'"'),route+' apex canonical mismatch')}
 assert.match(await (await request('/robots.txt',configuredApex)).text(),publicIndex?/Allow: \//:/Disallow: \//);
 if(publicIndex){const sitemap=await (await request('/sitemap.xml',configuredApex)).text(),expected=[...seo.productRoutes,...seo.auxiliaryPaths].filter(x=>x.indexable).map(x=>configuredApex.origin+x.path);assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]).sort(),expected.sort());assert.match(sitemap,/<image:image>/);console.log('Ad-free apex index eligibility and sitemap verified; actual Google indexing not certified.')}
 // A matching build revision does not guarantee that the apex serves its new
 // static examples (edge rules can handle files or paths differently).
 await Promise.all(['/ads.txt','/__release-check-missing-route__/'].map(path=>verifyMissing(path,configuredApex)));
 for(const [dir,previewManifest] of [['guide-examples',gm],['tool-examples',tm]]){
  const manifest=await (await request('/'+dir+'/manifest.json',configuredApex)).json();
  assert.deepEqual(manifest,previewManifest,dir+' apex manifest differs from verified preview');
  for(const entry of Object.values(previewManifest.records)){
   const response=await request(entry.url,configuredApex);
   assert.match(response.headers.get('content-type')||'',/^image\/png(?:\s*;|$)/i);
   assert.equal(hash(Buffer.from(await response.arrayBuffer())),entry.sha256,entry.url+' apex PNG does not match its manifest');
  }
 }
 for(const [route,entry] of Object.entries(tm.routes)){
  const body=await (await request(route,configuredApex)).text();
  assert.ok(body.includes('id="worked-example"')&&body.includes('/tool-examples/manifest.json'),route+' apex worked example missing');
  for(const id of entry.ids){
   const url=tm.records[id].url;
   assert.ok(body.includes('src="'+url+'"')&&body.includes('href="'+url+'"'),route+' apex example image or download missing: '+id);
  }
 }
 console.log('Apex HTTP: real 404, no ads.txt, 60 PNG payload checksums and 28 worked-example download pages verified.');
 console.log('Configured apex HTTPS: matching revision/assets, 52 canonical HTML paths, brand, motion control, supplied contact and noindex safety verified. Mail receipt, isolated workspace and production index not certified.');
 await auditHostingEndpoints(configuredApex,release.workspaceOrigin);
}
