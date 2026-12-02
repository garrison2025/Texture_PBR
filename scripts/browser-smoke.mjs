import {chromium} from 'playwright';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import fs from 'node:fs/promises';
const proc=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
try{for(let n=0;n<30;n++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,300))}
browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});const p=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));await fs.mkdir('test-results',{recursive:true});
const go=path=>p.goto('http://127.0.0.1:4173'+path);
await go('/');await p.screenshot({path:'test-results/home.png',fullPage:true});assert.ok(await p.locator('h1').isVisible());
await go('/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.ok(await p.locator('#download').isEnabled());await p.screenshot({path:'test-results/normal-desktop.png',fullPage:true});
const dl=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);assert.ok(dl[0].suggestedFilename().endsWith('.png'));
await p.locator('#advanced').click();assert.equal(await p.locator('#advanced').getAttribute('aria-pressed'),'true');await p.locator('[data-view="compare"]').click();assert.equal(await p.locator('#canvasarea canvas').count(),2);
await go('/height-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();const d=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);await d[0].saveAs('test-results/height.png');assert.equal((await fs.readFile('test-results/height.png'))[24],16);
await go('/texture-memory-calculator/');assert.match(await p.locator('#bytes').textContent(),/4 MiB/);
await go('/textures/wood/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.equal(await p.locator('#recipe option').count(),12);await p.screenshot({path:'test-results/wood.png',fullPage:true});
await go('/pbr-texture-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();const z=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Export map bundle (ZIP)'}).click()]);await z[0].saveAs('test-results/maps.zip');assert.equal((await fs.readFile('test-results/maps.zip')).readUInt32LE(0),0x04034b50);
await p.setViewportSize({width:390,height:844});await go('/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile horizontal overflow');await p.screenshot({path:'test-results/normal-mobile.png',fullPage:true});
assert.deepEqual(errors,[]);console.log('Browser flows passed; not full real-device acceptance.');
}finally{await browser?.close();proc.kill()}
