import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.txt':'text/plain'};
async function serve(dir,port){const root=path.resolve(dir),headers={};for(const line of (await fs.readFile(root+'/_headers','utf8')).split('\n')){const m=line.match(/^\s+([^:]+):\s*(.+)$/);if(m)headers[m[1]]=m[2]}const server=http.createServer(async(req,res)=>{try{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep)&&f!==root)throw Error('path');if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{...headers,'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(await fs.readFile(f))}catch{res.writeHead(404,headers);res.end('Not found')}});await new Promise(r=>server.listen(port,'127.0.0.1',r));return server}
const outer=await serve('dist-outer',4173),privateServer=await serve('dist-workspace',4174);let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({acceptDownloads:true});await p.goto('http://127.0.0.1:4173/normal-map-generator/');
 const f=p.frameLocator('iframe.private-frame');await f.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 assert.equal(await p.evaluate(()=>{try{return !!document.querySelector('iframe').contentWindow.document.querySelector('#editor')}catch{return false}}),false);
 const frame=p.frames().find(f=>f.url().startsWith('http://127.0.0.1:4174'));assert.ok(frame);
 await f.locator('#theme').click();assert.equal(await frame.evaluate(()=>document.documentElement.dataset.theme),'light');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark','Private theme must not change outer theme');assert.equal(await f.locator('#theme').getAttribute('aria-pressed'),'true');await f.locator('#theme').click();
 assert.equal((await fetch('http://127.0.0.1:4174/guide-examples/manifest.json')).status,404);
 assert.equal(await frame.evaluate(async()=>{try{await fetch('/studio.css');return true}catch{return false}}),false,'CSP must block fetch to workspace itself');
 assert.equal(await frame.evaluate(async()=>{try{await fetch('http://127.0.0.1:4173/');return true}catch{return false}}),false,'CSP must block outer fetch');
 const dl=await Promise.all([p.waitForEvent('download'),f.locator('#download').click()]);assert.ok(dl[0].suggestedFilename().endsWith('.png'));
 await f.locator('#copy-handoff').click();await f.locator('#status').filter({hasText:'Result kept locally'}).waitFor();
 const keys=await p.evaluate(async()=>await indexedDB.databases());assert.ok(!keys.some(x=>x.name==='texture-studio-private-v1'),'Outer origin must not see private database');
 await p.goto('http://127.0.0.1:4173/normal-map-converter/');const next=p.frameLocator('iframe.private-frame');await next.locator('#status').filter({hasText:'Preview ready'}).waitFor();await next.locator('#load-handoff').click();await next.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 await next.locator('#clear-handoff').click();await next.locator('#status').filter({hasText:'Kept result cleared'}).waitFor();
 await p.goto('http://127.0.0.1:4173/textures/fabric/');
 const recipeLink=p.locator('a[href="http://127.0.0.1:4174/textures/fabric/?recipe=fabric-08#editor"]');
 const [recipePage]=await Promise.all([p.waitForEvent('popup'),recipeLink.click()]);
 await recipePage.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 assert.equal(await recipePage.locator('#recipe').inputValue(),'7','Selected recipe must open in private editor');
 await recipePage.close();
 assert.ok(p.url().endsWith('/textures/fabric/'),'Parent must not navigate away from its existing workspace');
 await fs.mkdir('test-results',{recursive:true});await p.screenshot({path:'test-results/two-origin-preview.png',fullPage:true});
 console.log('Local two-origin browser: parent DOM isolation, private IndexedDB separation, blocked fetch, iframe PNG download, private handoff passed. Production HTTPS/CMP and third-party ads NOT_RUN.');
}finally{await browser?.close();outer.close();privateServer.close()}
