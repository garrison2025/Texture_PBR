import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {requirePreviewRevision} from './preview-revision.mjs';
export function approvedOrigins(release){
 assert.equal(release.publicationApproved,true);
 return validateOrigins(release.productionDomain,release.workspaceOrigin);
}
function validateOrigins(outerUrl,workspaceUrl){
 const outer=new URL(outerUrl),workspace=new URL(workspaceUrl);
 for(const origin of [outer,workspace])assert.ok(origin.protocol==='https:'&&origin.pathname==='/'&&!origin.search&&!origin.hash&&!origin.username&&!origin.password&&!origin.hostname.endsWith('.invalid')&&!origin.hostname.endsWith('.pages.dev'),'Invalid production origin');
 assert.equal(workspace.hostname,'studio.'+outer.hostname);
 assert.notEqual(outer.origin,workspace.origin);
 return {outer,workspace};
}
export function verifyRouteHTML({outerHTML,workspaceHTML,outerHeaders,workspaceHeaders,route,indexable,outer,workspace}){
 assert.ok(outerHTML.includes('rel="canonical" href="'+outer.origin+route+'"'),'Invalid canonical '+route);
 assert.ok(outerHTML.includes('src="'+workspace.origin+route+'"'),'Missing private iframe '+route);
 assert.ok(outerHTML.includes('sandbox="allow-scripts allow-same-origin allow-downloads"'));
 assert.ok(!outerHTML.includes('src="/editor.mjs"'),'Editor leaked to outer origin');
 assert.ok(workspaceHTML.includes('src="/editor.mjs"')&&!workspaceHTML.includes('class="private-frame"'));
 assert.match(workspaceHeaders.get('x-robots-tag')||'',/noindex/i);
 assert.ok((workspaceHeaders.get('content-security-policy')||'').includes("connect-src 'none'"));
 assert.ok((workspaceHeaders.get('content-security-policy')||'').includes('frame-ancestors '+outer.origin));
 assert.ok((outerHeaders.get('content-security-policy')||'').includes('frame-src '+workspace.origin));
 const outerNoindex= /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(outerHTML)||/noindex/i.test(outerHeaders.get('x-robots-tag')||'');
 assert.equal(outerNoindex,!indexable,'Index directive mismatch '+route);
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function verifyProductionOnline(release,{candidate=false}={}){
 const {outer,workspace}=candidate
  ?validateOrigins(process.env.OUTER_ORIGIN||release.productionDomain,process.env.WORKSPACE_ORIGIN||release.workspaceOrigin)
  :approvedOrigins(release);
 const expected=process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8'));
 const entries=[...seo.productRoutes,...seo.auxiliaryPaths];
 if(!candidate){
  assert.equal(seo.productionIndexApproved,true);
  assert.ok(entries.every(x=>typeof x.indexable==='boolean'));
 }
 const get=(origin,path)=>fetch(new URL(path,origin),{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});
 const ok=async(origin,path)=>{const r=await get(origin,path);assert.equal(r.status,200,origin.origin+path+' HTTP '+r.status);return r};
 for(let attempt=0;;attempt++){
  try{await Promise.all([outer,workspace].map(async origin=>requirePreviewRevision(await ok(origin,'/build-revision.json'),expected)));break}
  catch(e){if(attempt>=9)throw e;console.log('Waiting for matching production builds:',e.message);await new Promise(r=>setTimeout(r,15000))}
 }
 const robots=await (await ok(outer,'/robots.txt')).text(),privateRobots=await (await ok(workspace,'/robots.txt')).text();
 assert.match(privateRobots,/Disallow: \//);
 if(candidate){
  assert.match(robots,/Disallow: \//);
  assert.equal((await get(outer,'/sitemap.xml')).status,404);
 }else{
  assert.match(robots,/Allow: \//);
  assert.ok(robots.includes(outer.origin+'/sitemap.xml'));
  const sitemap=await (await ok(outer,'/sitemap.xml')).text();
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]).sort();
  assert.deepEqual(urls,entries.filter(x=>x.indexable).map(x=>outer.origin+x.path).sort());
 }
 assert.equal((await get(workspace,'/sitemap.xml')).status,404);
 assert.equal((await get(workspace,'/guide-examples/manifest.json')).status,404);
 const examples=await (await ok(outer,'/guide-examples/manifest.json')).json();assert.equal(Object.keys(examples.records).length,8);
 for(const r of Object.values(examples.records))assert.equal(sha(Buffer.from(await (await ok(outer,r.url)).arrayBuffer())),r.sha256);
 const tm=await (await ok(outer,'/tool-examples/manifest.json')).json();assert.equal(Object.keys(tm.routes).length,28);assert.equal(Object.keys(tm.records).length,52);
 for(const r of Object.values(tm.records))assert.equal(sha(Buffer.from(await (await ok(outer,r.url)).arrayBuffer())),r.sha256);
 const publicModules=(await fs.readdir('public')).filter(x=>x.endsWith('.mjs')&&!['shell.mjs','engine.mjs'].includes(x));
 for(const name of [...publicModules,'catalog.mjs']){
  assert.equal((await get(outer,'/'+name)).status,404,'Private source leaked: '+name);
  if(name!=='catalog.mjs')assert.equal(sha(Buffer.from(await (await ok(workspace,'/'+name)).arrayBuffer())),sha(await fs.readFile('public/'+name)));
 }
 for(const r of seo.productRoutes){
  const [o,w]=await Promise.all([ok(outer,r.path),ok(workspace,r.path)]);
  verifyRouteHTML({outerHTML:await o.text(),workspaceHTML:await w.text(),outerHeaders:o.headers,workspaceHeaders:w.headers,route:r.path,indexable:!candidate&&r.indexable,outer,workspace});
 }
 if(candidate){
  for(const route of seo.auxiliaryPaths){
   const response=await ok(outer,route.path);
   assert.match(response.headers.get('x-robots-tag')||'',/noindex/i);
   assert.match(await response.text(),/name="robots" content="noindex,follow"/);
  }
  assert.equal((await get(outer,'/ads.txt')).status,404);
  console.log('HTTPS release candidate: matching revisions, 40 isolated routes, private assets, noindex and no sitemap verified.');
  return;
 }
 const aliases=[new URL('https://www.'+outer.hostname),new URL('https://texture-pbr.pages.dev')];
 for(const alias of aliases){
  for(const target of ['/','/normal-map-generator/','/textures/wood/?recipe=wood-01']){
   const response=await get(alias,target);
   assert.ok([301,308].includes(response.status),alias.origin+target+' permanent redirect missing');
   assert.equal(new URL(response.headers.get('location')||'',alias).href,new URL(target,outer).href);
  }
 }
 console.log('Current production revision, 40 dual-origin routes, sitemap, robots, private assets and permanent host redirects verified. This is an HTTP audit, not a real-device, CMP or advertising security certification.');
}
