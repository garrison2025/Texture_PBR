import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {requirePreviewRevision} from './preview-revision.mjs';
const expectedCommit=process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const base=new URL('https://texture-pbr.pages.dev/');
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const request=async path=>{const r=await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});assert.equal(r.status,200,path+' HTTP '+r.status);return r};
const assets=['editor.mjs','engine.mjs','worker.mjs','recipes.mjs','recipes-extra.mjs','project-store.mjs','desktop-codecs.mjs','studio.css','atlas.mjs','advanced.mjs','local-store.mjs','graph-repair.mjs','presets.mjs','preview.mjs','patterns.mjs','geometry.mjs','highres.mjs','highres-worker.mjs','sprite.mjs','image-dimensions.mjs','texture-preprocess.mjs','material-shapes.mjs','seam-workflow.mjs','repair.mjs','codecs.mjs','shell.mjs','project.mjs','resize.mjs','resize-worker.mjs','channel-custom.mjs','display-image.mjs','edge-balance.mjs','seam-samples.mjs','scalar-controls.mjs','view-settings.mjs','preview-cpu.mjs','photometric.mjs','normal-diagnostics.mjs','workflow-conversion.mjs','encoding-policy.mjs'];
// Wait for the complete deployment, not only an unchanged editor entry point.
const expected=new Map(await Promise.all(assets.map(async name=>[name,hash(await fs.readFile('public/'+name))])));
const verifyMissing=async path=>{
 const r=await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});
 assert.equal(r.status,404,path+' should return a real HTTP 404');
 assert.match(await r.text(),/<h1>Page not found<\/h1>/);
};
for(let attempt=0;;attempt++){
 try{
  await requirePreviewRevision(await request('/build-revision.json'),expectedCommit);
  await Promise.all(assets.map(async name=>{const remote=await request('/'+name);assert.equal(hash(Buffer.from(await remote.arrayBuffer())),expected.get(name),name+' version mismatch')}));
  await Promise.all(['/sitemap.xml','/ads.txt','/__release-check-missing-route__/'].map(verifyMissing));
  for(const name of assets)console.log('Asset matches repository:',name);
  break;
 }catch(e){if(attempt>=9)throw e;console.log('Deployment not yet consistent:',e.message);await new Promise(r=>setTimeout(r,15000))}
}
for(const path of ['/',...catalog.routes.map(r=>r.path)]){
 const r=await request(path),body=await r.text();assert.match(r.headers.get('content-type')||'',/text\/html/);
 assert.match(r.headers.get('x-robots-tag')||'',/noindex/i);assert.match(body,/name="robots" content="noindex,follow"/);
 if(path!=='/')assert.ok(body.includes('data-route="'+path+'"')&&body.includes('id="editor"'),path+' route mismatch');
 assert.match(r.headers.get('content-security-policy')||'',/connect-src 'self'/);console.log('HTTP 200, preview headers:',path)
}
const robots=await request('/robots.txt');assert.match(await robots.text(),/Disallow: \//);
console.log('Live preview HTTP and asset checks passed: 40 product routes plus home. No browser rendering or production release claim.');
