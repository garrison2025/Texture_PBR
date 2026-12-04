import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;const dir='test-results/competitor-polish';await fs.mkdir(dir,{recursive:true});
try{for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto('http://127.0.0.1:4173/');await p.locator('#hero-material').selectOption('metal');const a=await p.locator('#hero-surface').evaluate(c=>c.toDataURL());await p.locator('#hero-material').selectOption('wood');assert.notEqual(await p.locator('#hero-surface').evaluate(c=>c.toDataURL()),a);
 await p.screenshot({path:dir+'/home.png'});
 await p.goto('http://127.0.0.1:4173/textures/');await p.getByRole('searchbox',{name:'Filter materials'}).fill('wood');assert.equal(await p.locator('.materialcard:visible').count(),1);
 await p.goto('http://127.0.0.1:4173/textures/wood/');
 const recipe=p.locator('.recipe-card').first(),save=recipe.locator('.recipe-save');await save.click();assert.equal(await save.getAttribute('aria-pressed'),'true');
 await p.getByRole('button',{name:'Saved only',exact:true}).click();assert.equal(await p.locator('.recipe-card:visible').count(),1);
 await p.getByRole('combobox',{name:'Material preview view'}).selectOption('sphere');assert.equal(await recipe.locator('.recipe-pair img:visible').count(),1);assert.equal(await recipe.locator('.recipe-pair img').first().isVisible(),false);
 await p.reload();assert.equal(await save.getAttribute('aria-pressed'),'true');await save.click();assert.equal(await save.getAttribute('aria-pressed'),'false');
 await p.goto('http://127.0.0.1:4173/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const canvas=p.locator('#canvasarea canvas').first(),before=await canvas.evaluate(c=>c.toDataURL());
 await p.locator('#zoom-in').click();assert.equal(await p.locator('#zoom-reset').textContent(),'125%');await p.locator('#canvas-expand').click();assert.equal(await p.locator('#canvas-expand').getAttribute('aria-pressed'),'true');await p.keyboard.press('Escape');assert.equal(await p.locator('#canvas-expand').getAttribute('aria-pressed'),'false');assert.equal(await canvas.evaluate(c=>c.toDataURL()),before);
 await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=19;c.height=13;const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,19,0);g.addColorStop(0,'black');g.addColorStop(1,'white');ctx.fillStyle=g;ctx.fillRect(0,0,19,13);const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'clipboard-fixture.png',{type:'image/png'}));document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))});
 await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.waitForFunction(()=>document.querySelector('#canvasarea canvas')?.width===19);
 await p.screenshot({path:dir+'/editor.png'});await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:dir+'/mobile.png',fullPage:true});assert.deepEqual(errors,[]);
 await fs.writeFile(dir+'/report.json',JSON.stringify({state:'PASS_HOSTED',scope:'Hero material switching, search, saved recipe persistence and filtering, 3D-only preview, explicit image paste, canvas zoom/expand/Escape, unchanged output pixels, mobile overflow. Not native hardware performance.'},null,2));
}finally{await browser?.close();server.kill()}
