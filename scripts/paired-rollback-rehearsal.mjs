// Local rollback rehearsal using two genuine Git revisions and their own build artifacts.
// This does not contact Cloudflare, change DNS, publish, or enable advertising.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {requirePreviewRevision} from './preview-revision.mjs';
const oldCommit=process.argv[2],currentCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.match(oldCommit||'',/^[a-f0-9]{40}$/);assert.notEqual(oldCommit,currentCommit);
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'texture-pair-rollback-')),old=path.join(temp,'previous'),current=process.cwd();
const outerURL='http://127.0.0.1:4173',workspaceURL='http://127.0.0.1:4174',log=[];
const exec=(cmd,args,cwd,env={})=>execFileSync(cmd,args,{cwd,env:{...process.env,...env},stdio:'inherit'});
const sha=b=>createHash('sha256').update(b).digest('hex');
let browser,servers=[],roots={};
async function build(root,commit){
 const env={GITHUB_SHA:commit,CF_PAGES_COMMIT_SHA:commit,SITE_URL:outerURL,ISOLATION_TEST:'1',OUTER_ORIGIN:outerURL,WORKSPACE_ORIGIN:workspaceURL};
 exec(process.execPath,['scripts/build.mjs'],root,env);
 for(const role of ['outer','workspace'])exec(process.execPath,['scripts/build-isolated.mjs'],root,{...env,BUILD_ROLE:role});
 return {outer:path.join(root,'dist-outer'),workspace:path.join(root,'dist-workspace'),commit};
}
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.txt':'text/plain'};
async function serve(role,port){
 const server=http.createServer(async(req,res)=>{
  try{
   const root=roots[role],headers={'Cache-Control':'no-store'};
   for(const line of (await fs.readFile(path.join(root,'_headers'),'utf8')).split('\n')){const m=line.match(/^\s+([^:]+):\s*(.+)$/);if(m)headers[m[1]]=m[2]}
   let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+path.sep))throw Error('Invalid path');
   if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');
   const body=await fs.readFile(f);res.writeHead(200,{...headers,'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(body);
  }catch{res.writeHead(404,{'Cache-Control':'no-store'});res.end('Not found')}
 });
 await new Promise(r=>server.listen(port,'127.0.0.1',r));servers.push(server);
}
const fetchLocal=(origin,p)=>fetch(origin+p,{redirect:'manual',signal:AbortSignal.timeout(10000)});
const checkPair=async commit=>Promise.all([outerURL,workspaceURL].map(async origin=>requirePreviewRevision(await fetchLocal(origin,'/build-revision.json'),commit)));
async function checkAll(pair){
 await checkPair(pair.commit);
 const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
 assert.equal(catalog.routes.length,40);
 const results=[];
 for(const r of catalog.routes){
  const [a,b]=await Promise.all([fetchLocal(outerURL,r.path),fetchLocal(workspaceURL,r.path)]);
  assert.equal(a.status,200);assert.equal(b.status,200);
  const [aBytes,bBytes]=await Promise.all([a.arrayBuffer(),b.arrayBuffer()]);
  const aBody=Buffer.from(aBytes),bBody=Buffer.from(bBytes);
  assert.equal(sha(aBody),sha(await fs.readFile(pair.outer+r.path+'index.html')));
  assert.equal(sha(bBody),sha(await fs.readFile(pair.workspace+r.path+'index.html')));
  assert.match(a.headers.get('x-robots-tag')||'',/noindex/);assert.match(b.headers.get('x-robots-tag')||'',/noindex/);
  assert.ok((a.headers.get('content-security-policy')||'').includes('frame-src '+workspaceURL));
  assert.ok((b.headers.get('content-security-policy')||'').includes("connect-src 'none'"));
  results.push({path:r.path,outerSHA256:sha(aBody),workspaceSHA256:sha(bBody)});
 }
 for(const origin of [outerURL,workspaceURL])assert.equal((await fetchLocal(origin,'/sitemap.xml')).status,404);
 for(const name of (await fs.readdir(pair.workspace)).filter(n=>n.endsWith('.mjs')&&!['shell.mjs','engine.mjs'].includes(n)))assert.equal((await fetchLocal(outerURL,'/'+name)).status,404,'Private runtime leak '+name);
 return results;
}
try{
 exec('git',['worktree','add','--detach',old,oldCommit],current);
 const before=await build(old,oldCommit),after=await build(current,currentCommit);
 roots={outer:before.outer,workspace:before.workspace};await serve('outer',4173);await serve('workspace',4174);
 const baseline=await checkAll(before);log.push({stage:'previous_pair',state:'PASS',routes:baseline.length});
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({acceptDownloads:true});
 const open=async()=>{await page.goto(outerURL+'/pbr-texture-generator/');const f=page.frameLocator('iframe.private-frame');await f.locator('#status').filter({hasText:'Preview ready'}).waitFor();return f};
 let f=await open();await f.getByRole('button',{name:'Lock normal',exact:true}).click();await f.locator('#autosave').check();await f.locator('#draft-status').filter({hasText:'Draft saved'}).waitFor();log.push({stage:'previous_local_draft',state:'PASS'});
 // Deploy workspace first. A mismatch must be detected rather than announced successful.
 roots.workspace=after.workspace;await assert.rejects(()=>checkPair(currentCommit));await assert.rejects(()=>checkPair(oldCommit));log.push({stage:'mixed_revision_detected',state:'PASS'});
 roots.outer=after.outer;const updated=await checkAll(after);log.push({stage:'new_pair',state:'PASS',routes:updated.length});
 f=await open();await f.locator('#recover-draft').click();await f.locator('#status').filter({hasText:'Project restored'}).waitFor();assert.ok(await f.getByRole('button',{name:'Unlock normal',exact:true}).isVisible());log.push({stage:'new_revision_recovers_previous_draft',state:'PASS'});
 // Inject a deployment failure and restore the exact old pair, not regenerated data from the new code.
 roots.outer=path.join(temp,'missing');await assert.rejects(()=>checkPair(currentCommit));log.push({stage:'failure_detected',state:'PASS'});
 roots={outer:before.outer,workspace:before.workspace};const restored=await checkAll(before);assert.deepEqual(restored,baseline);log.push({stage:'previous_pair_rollback',state:'PASS',routes:restored.length,identicalRouteHashes:true});
 f=await open();await f.locator('#recover-draft').click();await f.locator('#status').filter({hasText:'Project restored'}).waitFor();assert.ok(await f.getByRole('button',{name:'Unlock normal',exact:true}).isVisible());const [dl]=await Promise.all([page.waitForEvent('download'),f.locator('#save-project').click()]);assert.ok(dl.suggestedFilename().endsWith('.zip'));log.push({stage:'rollback_recovers_draft_and_zip',state:'PASS'});
 await fs.mkdir('rollback-results',{recursive:true});await page.screenshot({path:'rollback-results/restored.png',fullPage:true});
 console.log('Two genuine Git revisions; 40/40 paired HTTP route hashes verified before, after and restored. Mixed version and missing deploy detected. IndexedDB draft and ZIP preserved. Local HTTP only.');
}finally{
 await fs.mkdir('rollback-results',{recursive:true});await fs.writeFile('rollback-results/report.json',JSON.stringify({schema:1,previousCommit:oldCommit,currentCommit,environment:'local Chromium / two local HTTP origins',productionHTTPS:false,cloudflareRollback:false,ads:false,log,state:log.some(x=>x.stage==='rollback_recovers_draft_and_zip')?'PASS_LOCAL_REHEARSAL':'INCOMPLETE'},null,2));
 await browser?.close();for(const server of servers)await new Promise(r=>server.close(r));
 try{exec('git',['worktree','remove','--force',old],current)}catch{}await fs.rm(temp,{recursive:true,force:true});
}
