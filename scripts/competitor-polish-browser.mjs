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
 await recipe.locator('.recipe-exports a').filter({hasText:'1K'}).click();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.equal(await p.locator('#exportSize').inputValue(),'1024');assert.equal(await p.locator('#exportMap').inputValue(),'bundle');assert.equal(await p.locator('#exportHeight').inputValue(),'0');
 await p.goto('http://127.0.0.1:4173/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const canvas=p.locator('#canvasarea canvas').first(),before=await canvas.evaluate(c=>c.toDataURL());
 await p.locator('#zoom-in').click();assert.equal(await p.locator('#zoom-reset').textContent(),'125%');await p.locator('#canvas-expand').click();assert.equal(await p.locator('#canvas-expand').getAttribute('aria-pressed'),'true');await p.keyboard.press('Escape');assert.equal(await p.locator('#canvas-expand').getAttribute('aria-pressed'),'false');assert.equal(await canvas.evaluate(c=>c.toDataURL()),before);
 // A native clipboard event must preserve text entry and ignore unsupported inputs.
 const ignoredClipboard=await p.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=19;c.height=13;const bitmap=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
  const dispatch=(target,add)=>{const data=new DataTransfer();add(data);const event=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true});return target.dispatchEvent(event)&&!event.defaultPrevented};
  const field=document.querySelector('#export-prefix');field.focus();
  const inField=dispatch(field,data=>data.items.add(new File([bitmap],'text-field-image.png',{type:'image/png'})));
  field.blur();
  const text=dispatch(document.body,data=>data.setData('text/plain','plain clipboard text'));
  const unsupported=dispatch(document.body,data=>data.items.add(new File(['GIF89a'],'unsupported.gif',{type:'image/gif'})));
  return {inField,text,unsupported};
 });
 assert.deepEqual(ignoredClipboard,{inField:true,text:true,unsupported:true});
 assert.equal(await canvas.evaluate(c=>c.toDataURL()),before);
 await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=19;c.height=13;const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,19,0);g.addColorStop(0,'black');g.addColorStop(1,'white');ctx.fillStyle=g;ctx.fillRect(0,0,19,13);const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'clipboard-fixture.png',{type:'image/png'}));return document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}).then(handled=>assert.equal(handled,false,'supported explicit image paste and negative clipboard boundaries must be handled once'));
 await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.waitForFunction(()=>document.querySelector('#canvasarea canvas')?.width===19);
 const normalBefore=await p.locator('#canvasarea canvas').first().evaluate(c=>c.toDataURL());await p.locator('#advanced').click();await p.locator('#normalMidDetail').evaluate(e=>{e.value='1.5';e.dispatchEvent(new Event('change',{bubbles:true}))});await p.waitForFunction(before=>document.querySelector('#canvasarea canvas')?.toDataURL()!==before,normalBefore);await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 await p.getByRole('button',{name:'Save preset',exact:true}).click();await p.reload();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.getByRole('button',{name:'Load preset',exact:true}).click();assert.equal(await p.locator('#normalMidDetail').inputValue(),'1.5');await p.getByRole('button',{name:'Clear preset',exact:true}).click();if(!(await p.locator('#normalMapSet').isVisible()))await p.locator('#advanced').click();await p.locator('#normalMapSet').check();await p.locator('[data-view="map-grid"]').waitFor();await p.waitForFunction(()=>!document.querySelector('[data-view="map-grid"]').disabled);await p.locator('[data-view="map-grid"]').click();assert.equal(await p.locator('#canvasarea figure').count(),4);await p.locator('#export-prefix').fill('test-material');const [named]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);assert.match(named.suggestedFilename(),/^test-material-/);await p.locator('#status').filter({hasText:'Export requested'}).waitFor();
 await p.screenshot({path:dir+'/editor.png'});
 await p.locator('.workflow-next summary').click();await p.locator('#handoff-next').selectOption('/texture-tiler/');await p.locator('#handoff-open').click();await p.waitForURL('**/texture-tiler/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('.workflow-next summary').click();await p.locator('#workflow-load').click();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.ok((await p.locator('#export-summary').textContent()).includes('px'));
 await p.goto('http://127.0.0.1:4173/texture-atlas-packer/');await p.locator('.atlas-stats progress').waitFor();assert.ok(Number(await p.locator('.atlas-stats progress').getAttribute('value'))>0);assert.match(await p.locator('.atlas-stats').textContent(),/RGBA8 storage:/);await p.screenshot({path:dir+'/atlas.png'});await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const touchRows=await p.evaluate(()=>['rotateAtlas','potAtlas','atlasTrim','atlasDedup','atlasInputOrder'].map(id=>{const input=document.getElementById(id),r=input.closest('label').getBoundingClientRect();return {id,width:r.width,height:r.height,top:r.top,bottom:r.bottom};}));assert.ok(touchRows.every(r=>r.width>=270&&r.height>=44),'Atlas mobile labels must have full-width touch targets');assert.ok(touchRows.every((r,i)=>i===0||r.top>=touchRows[i-1].bottom),'Atlas mobile options must not share a row');await fs.writeFile(dir+'/atlas-mobile-touch-targets.json',JSON.stringify({viewport:390,rows:touchRows},null,2));await p.screenshot({path:dir+'/mobile.png',fullPage:true});await p.setViewportSize({width:1440,height:960});await p.goto('http://127.0.0.1:4173/seamless-texture-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();const scores=await p.locator('.seam-candidate small').allTextContents();assert.ok(scores.length>1);const numbers=scores.map(s=>parseFloat(s));assert.deepEqual(numbers,[...numbers].sort((a,b)=>a-b));await p.locator('#seamProtect').check();await p.evaluate(async()=>{const make=async(color,name)=>{const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,32,32);return new File([await new Promise(r=>c.toBlob(r,'image/png'))],name,{type:'image/png'})};const dt=new DataTransfer();dt.items.add(await make('#a85937','protected-texture.png'));dt.items.add(await make('#ffffff','mask.png'));const input=document.querySelector('#file');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}))});await p.locator('#maplist').filter({hasText:'1024 fully protected pixels of 1024'}).waitFor();await p.goto('http://127.0.0.1:4173/pbr-texture-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.getByRole('combobox',{name:'Surface study'}).selectOption('wall');assert.equal(await p.locator('#shape').inputValue(),'1');assert.equal(await p.locator('#uvrepeat').inputValue(),'3');assert.match(await p.locator('.export-preflight').textContent(),/Bundle ready/);
 await p.goto('http://127.0.0.1:4173/textures/wood/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.match(await p.locator('.coverage-study').textContent(),/3 m × 2.5 m surface study/);
 await p.goto('http://127.0.0.1:4173/texture-atlas-packer/');await p.locator('#status').filter({hasText:'Atlas ready'}).waitFor();
 await p.evaluate(async()=>{const dt=new DataTransfer();for(const [name,color] of [['first.png','#ab3322'],['second.png','#2288aa']]){const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').fillStyle=color;c.getContext('2d').fillRect(0,0,32,32);dt.items.add(new File([await new Promise(r=>c.toBlob(r,'image/png'))],name,{type:'image/png'}))}const input=document.querySelector('#file');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}))});
 await p.getByRole('button',{name:'Move second.png up',exact:true}).click();await p.locator('#status').filter({hasText:'Atlas ready'}).waitFor();assert.match(await p.locator('.atlas-order-row').first().textContent(),/1\. second\.png/);assert.ok(await p.locator('#atlasInputOrder').isChecked());assert.deepEqual(errors,[]);
 // Warm-loaded editor must process and download a new local image without a server.
 const offline=await browser.newPage({acceptDownloads:true,reducedMotion:'reduce'});const offContext=offline.context(),offHttp=[];
 try{
  await offline.goto('http://127.0.0.1:4173/normal-map-generator/');
  await offline.locator('#status').filter({hasText:'Preview ready'}).waitFor();
  await offline.waitForLoadState('networkidle');
  offContext.on('request',r=>{if(/^https?:/.test(r.url()))offHttp.push(r.method()+' '+new URL(r.url()).pathname)});
  await offContext.setOffline(true);
  await offline.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=23;c.height=17;
   const cx=c.getContext('2d'),ramp=cx.createLinearGradient(0,0,23,17);
   ramp.addColorStop(0,'#000');ramp.addColorStop(1,'#fff');cx.fillStyle=ramp;cx.fillRect(0,0,23,17);
   const input=document.querySelector('#file'),transfer=new DataTransfer();
   transfer.items.add(new File([await new Promise(resolve=>c.toBlob(resolve,'image/png'))],'offline-height.png',{type:'image/png'}));
   input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await offline.waitForFunction(()=>{const c=document.querySelector('#canvasarea canvas');return c?.width===23&&c.height===17});
  const [dl]=await Promise.all([offline.waitForEvent('download'),offline.locator('#download').click()]);
  const output=await fs.readFile(await dl.path());
  assert.equal(output.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(output.readUInt32BE(16),23);assert.equal(output.readUInt32BE(20),17);
  assert.deepEqual(offHttp,[],'No HTTP request after loaded editor went offline');
  // Hard cancel still kills the active normal worker. A later online job must
  // allocate a fresh worker and must never surface the cancelled result.
  const measuredOfflineHttp=[...offHttp];
  await offContext.setOffline(false);
  await offline.evaluate(()=>{
   const generate=document.querySelector('#generate'),cancel=document.querySelector('#cancel');
   generate.click();
   if(cancel.disabled)throw Error('Expected an active normal compute before cancellation');
   cancel.click();
  });
  await offline.locator('#status').filter({hasText:'Cancelled'}).waitFor();
  assert.ok(await offline.locator('#download').isDisabled());
  assert.equal(await offline.locator('#canvasarea canvas').count(),0);
  const freshWorker=offline.waitForEvent('worker');
  await offline.locator('#generate').click();
  assert.match((await freshWorker).url(),/\/worker\.mjs$/);
  await offline.locator('#status').filter({hasText:'Preview ready'}).waitFor();
  assert.ok(await offline.locator('#download').isEnabled());
  assert.equal(await offline.locator('#canvasarea canvas').first().evaluate(c=>c.width),23);
  await fs.writeFile(dir+'/offline-file-export.json',JSON.stringify({state:'PASS',width:23,height:17,httpRequests:measuredOfflineHttp,normalCancellationRecovery:'PASS',scope:'Warm-loaded editor only; no offline page load claimed'},null,2));
 }finally{await offContext.close()}
 await fs.writeFile(dir+'/report.json',JSON.stringify({state:'PASS_HOSTED',scope:'Hero material switching, search, saved recipe persistence and filtering, 3D-only preview, explicit image paste, ignored clipboard boundaries, warm-loaded offline file import/export, gallery PBR ZIP settings and mid-frequency normal controls, local presets, numerical seam ordering, PBR surface study and bundle readiness, four-map comparison, filename prefix and protected patch, canvas zoom/expand/Escape, unchanged output pixels, explicit local handoff between tools, actual atlas utilization and storage stats, mobile overflow. Not native hardware performance.'},null,2));
}finally{await browser?.close();server.kill()}
