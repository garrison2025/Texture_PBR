import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const name=process.argv[2],browser=await ({chromium,webkit}[name]).launch(name==='chromium'?{headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']}:{headless:true});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const requests=[],errors=[];
 p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(process.cwd()+'/offline-device-artifact/device-acceptance.html').href);await p.locator('#quick').click();await p.locator('#save').waitFor({state:'visible'});
 await p.waitForFunction(()=>!document.querySelector('#save').disabled,{},{timeout:120000});
 const report=JSON.parse(await p.locator('#result').textContent());console.log('OFFLINE_DIAGNOSTIC '+JSON.stringify(report));
 assert.equal(report.state,'PASS_OFFLINE_DIAGNOSTIC_SCOPE_ONLY');assert.equal(report.normal.length,3);assert.equal(report.bundles.length,2);assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#save').click()]);assert.deepEqual(JSON.parse(await fs.readFile(await d.path(),'utf8')),report);
 await fs.writeFile('offline-device-artifact/smoke-'+name+'.json',JSON.stringify({report,browser:browser.version(),networkRequests:requests,errors,scope:'Hosted quick test of standalone artifact; not physical device'},null,2));
}finally{await browser.close()}
