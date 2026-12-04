import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;const dir='test-results/competitor-polish';await fs.mkdir(dir,{recursive:true});
try{for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto('http://127.0.0.1:4173/');await p.locator('#hero-material').selectOption('metal');const a=await p.locator('#hero-surface').evaluate(c=>c.toDataURL());await p.locator('#hero-material').selectOption('wood');assert.notEqual(await p.locator('#hero-surface').evaluate(c=>c.toDataURL()),a);
 await p.screenshot({path:dir+'/home.png'});
 await p.goto('http://127.0.0.1:4173/textures/');await p.getByRole('searchbox',{name:'Filter materials'}).fill('wood');assert.equal(await p.locator('.materialcard:visible').count(),1);
 await p.goto('http://127.0.0.1:4173/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const canvas=p.locator('#canvasarea canvas').first(),before=await canvas.evaluate(c=>c.toDataURL());
 await p.locator('#zoom-in').click();assert.equal(await p.locator('#zoom-reset').textContent(),'125%');await p.locator('#canvas-expand').click();assert.equal(await p.locator('#canvas-expand').getAttribute('aria-pressed'),'true');await p.keyboard.press('Escape');assert.equal(await p.locator('#canvas-expand').getAttribute('aria-pressed'),'false');assert.equal(await canvas.evaluate(c=>c.toDataURL()),before);
 await p.screenshot({path:dir+'/editor.png'});await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:dir+'/mobile.png',fullPage:true});assert.deepEqual(errors,[]);
 await fs.writeFile(dir+'/report.json',JSON.stringify({state:'PASS_HOSTED',scope:'Hero material switching, search, canvas zoom/expand/Escape, unchanged output pixels, mobile overflow. Not native hardware performance.'},null,2));
}finally{await browser?.close();server.kill()}
