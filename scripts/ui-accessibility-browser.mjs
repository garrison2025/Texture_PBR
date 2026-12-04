import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
const cat=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8'));
const paths=[...new Set([...cat.routes.map(x=>x.path),...seo.auxiliaryPaths.map(x=>x.path)])];
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const dir='test-results/ui-accessibility',rows=[];
await fs.mkdir(dir,{recursive:true});
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 p.setDefaultTimeout(15000);
 const go=async path=>{await p.goto('http://127.0.0.1:4173'+path,{waitUntil:'domcontentloaded'});if(cat.routes.some(x=>x.path===path))await p.locator('.studio').waitFor();else await p.locator('h1').waitFor();};
 const rgbLuminance=hex=>{let color=hex.trim();if(/^#[a-f0-9]{3}$/i.test(color))color='#'+[...color.slice(1)].map(x=>x+x).join('');const rgb=color.match(/^#([a-f0-9]{6})$/i);assert.ok(rgb,hex);return [0,2,4].map(i=>parseInt(rgb[1].slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)};
 const ratio=(a,b)=>{const x=rgbLuminance(a),y=rgbLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 await go('/');
 await p.keyboard.press('Tab');assert.equal(await p.locator(':focus').textContent(),'Skip to content');
 await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'main');
 const themes=[];
 for(const mode of ['dark','light']){
  if(await p.locator('html').getAttribute('data-theme')!==mode)await p.locator('#theme').click();
  assert.equal(await p.locator('#theme').getAttribute('aria-pressed'),String(mode==='light'));
  const tokens=await p.evaluate(()=>{const s=getComputedStyle(document.documentElement);return Object.fromEntries(['text','muted','error','accent','accent-bg','accent-ink','bg','surface','panel','raised'].map(k=>[k,s.getPropertyValue('--'+k).trim()]))});
  const contrasts={};
  for(const bg of ['bg','surface','panel','raised'])for(const ink of ['text','muted','error','accent']){
   const value=ratio(tokens[ink],tokens[bg]);contrasts[ink+'/'+bg]=value;
   assert.ok(value>=4.5,mode+' '+ink+'/'+bg+' '+value.toFixed(2));
  }
  assert.ok(ratio(tokens['accent-bg'],tokens['accent-ink'])>=4.5);
  await p.reload();assert.equal(await p.locator('html').getAttribute('data-theme'),mode);
  await p.screenshot({path:dir+'/home-'+mode+'.png'});
  themes.push({mode,contrasts});
 }
 await p.locator('#theme').click();
 for(const route of paths){
  await go(route);
  const entry={route,viewports:[],state:'PASS'};
  assert.equal(await p.locator('h1').count(),1,route+' requires one H1');
  assert.equal(await p.locator('main').count(),1,route+' requires one main landmark');
  for(const width of [1440,768,390,320]){
   await p.setViewportSize({width,height:width===1440?960:844});
   const sizes=await p.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth,theme:getComputedStyle(document.querySelector('#theme')).minHeight}));
   entry.viewports.push(sizes);
   // 390px is the supported mobile acceptance width. 320px is a diagnostic;
   // record any additional overflow as a remaining narrow-device issue.
   if(width!==320)assert.ok(sizes.document<=width+1,route+' '+width+' horizontal overflow '+sizes.document);
   else if(sizes.document>width+1){entry.state='NARROW_320_OVERFLOW';await p.screenshot({path:dir+'/'+(route.replace(/[^a-z0-9]+/g,'-')||'home')+'-320-diagnostic.png'});}
  }
  await p.setViewportSize({width:390,height:844});
  const panels=p.getByRole('navigation',{name:'Workspace panels'});
  if(await panels.count()){
   for(const [label,target] of [['Settings','input-settings-panel'],['Canvas','texture-canvas-panel'],['Preview & export','surface-preview-panel']]){
    const button=panels.getByRole('button',{name:label,exact:true});
    assert.equal(await button.getAttribute('aria-controls'),target,route);
    await button.focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),target,route+' keyboard panel focus');
   }
   entry.panelKeyboardFocus='PASS';
  }
  rows.push(entry);
 }
 await go('/tools/');
 const search=p.getByRole('searchbox',{name:'Search tools'});
 await search.fill('normal generator');
 assert.ok(await p.getByRole('link',{name:/Normal Map Generator/}).isVisible());
 await search.fill('zz-no-such-texture');
 assert.equal(await p.locator('#tool-search-status').textContent(),'No tools found. Try a shorter search.');
 assert.equal(await p.locator('[data-tool-group]:visible').count(),0);
 await search.fill('');
 assert.equal(await p.locator('[data-tool-group]:visible').count(),6);
 await go('/normal-map-generator/');
 await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const canvasPosition=()=>p.locator('#canvasarea canvas').first().evaluate(canvas=>({
  top:canvas.getBoundingClientRect().top,
  visible:Math.min(innerHeight,canvas.getBoundingClientRect().bottom)-Math.max(0,canvas.getBoundingClientRect().top)
 }));
 assert.ok((await canvasPosition()).visible>=180,'Mobile result must be visible above the fold');
 assert.equal(await p.locator('.workspace-actions').evaluate(details=>details.open),false);
 const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.locator('#toolbar-import').click()]);
 assert.equal(await chooser.element().getAttribute('id'),'file');
 await p.locator('.workspace-actions summary').focus();
 await p.keyboard.press('Enter');
 assert.equal(await p.locator('.workspace-actions').evaluate(details=>details.open),true);
 await p.locator('#file').focus();assert.equal(await p.evaluate(()=>document.activeElement.id),'file');
 await p.locator('#advanced').focus();await p.keyboard.press('Enter');assert.equal(await p.locator('#advanced').getAttribute('aria-pressed'),'true');
 await p.keyboard.press('Enter');assert.equal(await p.locator('#advanced').getAttribute('aria-pressed'),'false');
 assert.equal(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
 const quick=p.getByRole('button',{name:'Export current result',exact:true});assert.ok(await quick.isVisible());assert.equal(await quick.isEnabled(),await p.locator('#download').isEnabled());
 await p.getByRole('navigation',{name:'Workspace panels'}).getByRole('button',{name:'Settings',exact:true}).click();
 const stickyNav=await panelsTop();
 async function panelsTop(){return p.getByRole('navigation',{name:'Workspace panels'}).evaluate(x=>x.getBoundingClientRect().top)}
 assert.ok(stickyNav>=-2&&stickyNav<=2,'Mobile shortcuts must remain at top after panel jump: '+stickyNav);
 const [shortcutDownload]=await Promise.all([p.waitForEvent('download'),quick.click()]);assert.ok(shortcutDownload.suggestedFilename().endsWith('.png'));assert.equal(await shortcutDownload.failure(),null);
 await p.screenshot({path:dir+'/normal-mobile.png'});
 await p.setViewportSize({width:1440,height:960});await p.locator('#theme').click();await p.screenshot({path:dir+'/normal-light-desktop.png'});
 await p.locator('#theme').click();await p.screenshot({path:dir+'/normal-dark-desktop.png'});
 await go('/normal-map-generator/');
 await p.locator('#inputMode').selectOption('multi');
 const lightTip=p.getByText('Four-light capture checklist',{exact:true});await lightTip.click();assert.ok(await p.getByText('PNG bit depth alone does not determine encoding.',{exact:false}).isVisible());
 await go('/seamless-texture-generator/');
 await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 assert.equal(await p.locator('.studio-grid .viewport').evaluate(x=>getComputedStyle(x).position),'sticky');
 const sticky=await p.locator('.studio-grid .viewport').evaluate(x=>{const y=x.getBoundingClientRect().top+scrollY;window.scrollTo(0,y+60);return y});
 await p.waitForFunction(()=>Math.abs(document.querySelector('.studio-grid .viewport').getBoundingClientRect().top-12)<2);
 await p.evaluate(()=>window.scrollTo(0,0));
 const repairTip=p.getByText('Choose a repair method and width',{exact:true});await repairTip.click();assert.ok(await p.getByText('One fabric sample favored 15%',{exact:false}).isVisible());await repairTip.click();
 assert.ok((await canvasPosition()).top<520,'Long inspectors must not push the desktop result below the fold');
 await p.getByRole('button',{name:'Compare',exact:true}).click();
 assert.equal(await p.locator('#canvasarea canvas').count(),2);assert.equal(await p.getByRole('img',{name:'Original texture comparison',exact:true}).count(),1);assert.equal(await p.getByRole('img',{name:'Processed texture comparison',exact:true}).count(),1);
 await p.locator('.seam-tools summary').click();
 assert.equal(await p.locator('#diagZoom').isVisible(),false);
 await p.locator('.seam-tools summary').click();
 assert.equal(await p.locator('#diagZoom').isVisible(),true);
 const result={commit:process.env.GITHUB_SHA||null,browser:browser.version(),scope:'Chromium virtual viewport at 1440/768/390/320 widths, headings and main landmarks, CSS token contrast and all editor panel keyboard navigation, representative control and comparison labels. Not manual accessibility, physical device, real user Web Vitals or visual acceptance.',themes,routes:rows,narrowOverflow:rows.filter(x=>x.state!=='PASS').map(x=>x.route),keyboard:'PASS',reducedMotion:'PASS'};
 await fs.writeFile(dir+'/report.json',JSON.stringify(result,null,2));console.log('UI audit: '+rows.length+' paths at 1440/768/390px, 320px diagnostic '+result.narrowOverflow.length+' overflow paths; contrast and representative keyboard passed.');
}finally{await browser?.close();server.kill()}
