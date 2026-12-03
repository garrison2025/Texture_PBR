import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {rgb} from '../public/engine.mjs';
import {encodePNG} from './preview-png.mjs';
import {png16} from '../public/codecs.mjs';
import {syntheticFourLights} from '../public/photometric.mjs';
const cat=JSON.parse(await fs.readFile('src/catalog.json','utf8')),dir='feature-acceptance-results',hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(dir,{recursive:true});
const W=41,H=31,im=rgb(W,H),layer=rgb(W,H),normal=rgb(W,H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;im.data.set([Math.round(40+180*x/(W-1)),Math.round(30+180*y/(H-1)),(x*17+y*23)%256,255],i);layer.data.set([30,200,110,255],i);normal.data.set([Math.round(127.5*(1+.35*Math.sin(x*.4))),Math.round(127.5*(1+.3*Math.cos(y*.5))),245,255],i)}
const fixtures={a:encodePNG(im),b:encodePNG(layer),n:encodePNG(normal),h:await png16(Float32Array.from({length:W*H},(_,i)=>(i%W)/(W-1)*.7+.15),W,H),bad:Buffer.from('Not an image')};
syntheticFourLights(W,H).forEach((v,i)=>fixtures['light'+i]=encodePNG(v));
for(const [k,bytes] of Object.entries(fixtures))await fs.writeFile(dir+'/'+k+'.png',bytes);
const F=k=>dir+'/'+k+'.png';
const cfg={
 '01':{files:['light0','light1','light2','light3'],initial:{inputMode:'multi'},change:{topGain:1.2}},
 '02':{initial:{inputMode:'image'},change:{strength:6}},
 '03':{files:['h'],initial:{inputMode:'height'},change:{strength:8}},
 '04':{files:['n'],change:{flip:false}},
 '05':{files:['n'],initial:{normalMode:'normalize'},change:{normalMode:'edge'}},
 '06':{change:{invert:true}},'07':{files:['h'],change:{invert:true}},
 '08':{files:['n'],initial:{displaceMode:'integrate'},change:{strength:5}},
 '09':{change:{roughMode:'smoothness'}},'10':{change:{metalMode:'metal'}},'11':{change:{specMode:'dielectric',specLevel:.15}},
 '12':{change:{strength:7}},'13':{change:{emissionColor:'#ff0000',threshold:.1}},'14':{change:{strength:.1}},
 '27':{change:{repairMode:'patch'}},'28':{change:{repeat:2,repeatY:4}},'29':{change:{seamThreshold:.45}},
 '30':{files:['a','b'],change:{threshold:.8}},'31':{change:{radius:2}},
 '32':{files:['a','b'],initial:{blendMode:'correction'},change:{gamma:1.8}},
 '33':{change:{target:23}},'34':{files:['a','b'],change:{target:27}},
 '35':{initial:{mode:'perlin'},change:{perlinOctaves:3}},'36':{initial:{mode:'simplex'},change:{simplexOctaves:3}},
 '37':{change:{cellMode:'f2',metric:'manhattan'}},'38':{initial:{mode:'fractal'},change:{mode:'ridged'}},
 '39':{change:{seed:137}},'40':{initial:{mode:'checker'},change:{rotation:31}},'41':{initial:{mode:'grid'},change:{transparent:true}},
 '42':{change:{mat:'metal',seed:137}},'43':{files:['a','b'],initial:{channelMode:'custom'},change:{channelR:'1:G',channelG:'2:B'}},
 '44':{initial:{channelMode:'split'},change:{selectedMap:'G'}},
 '45':{files:['a','b'],change:{atlasPadding:5}},'46':{files:['a','b'],change:{spriteCols:1}},
 '47':{change:{format:'jpeg'}},'49':{change:{strength:6}},'50':{change:{lightPreset:'contrast'},viewOnly:true}
};
for(let i=15;i<=26;i++)cfg[String(i)]={change:{seed:137,recipe:1}};
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const records=[],screenshots=new Set(),monthly=process.argv.includes('--monthly');
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});p.setDefaultTimeout(12000);
 const ready=()=>p.waitForFunction(()=>{const d=document.querySelector('#download'),s=document.querySelector('#status');return d&&!d.disabled&&s&&!s.classList.contains('error')&&/Preview ready|Atlas ready|Grid sheet ready|Encoded/.test(s.textContent)});
 const set=async changes=>{for(const [k,v] of Object.entries(changes||{})){if(k==='selectedMap')continue;await p.locator('#'+k).evaluate((n,v)=>{if(n.type==='checkbox')n.checked=v;else n.value=String(v)},v)}};
 const generate=async()=>{await p.locator('#generate').click();await ready()};
 const exportMap=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const bytes=await fs.readFile(await d.path());assert.ok(bytes.length>20);return {name:d.suggestedFilename(),bytes:bytes.length,sha256:hash(bytes),header:bytes.subarray(0,24).toString('hex')}};
 const surface=()=>p.evaluate(()=>{const c=document.querySelector('#sphere-fallback'),a=document.querySelector('#sphere');return (c&&c.style.display!=='none'?c:a).toDataURL()});
 const recover=async f=>{await p.locator('#file').setInputFiles(f.map(F));await ready()};
 for(const feature of cat.features){
  const id=feature.id,record={id,path:feature.path,name:feature.name,state:'NOT_RUN',checks:{}};records.push(record);
  try{
   await p.goto('http://127.0.0.1:4173'+feature.path,{waitUntil:'domcontentloaded'});await p.setViewportSize({width:1440,height:960});
   if(id==='48'){
    await p.locator('#bytes').filter({hasText:'4 MiB'}).waitFor();await p.locator('#w').fill('2048');await p.locator('#bytes').filter({hasText:'8 MiB'}).waitFor();await p.locator('#w').fill('0');await p.locator('#bytes').filter({hasText:'Dimensions and layers'}).waitFor();await p.locator('#w').fill('1024');await p.locator('#bytes').filter({hasText:'4 MiB'}).waitFor();
    record.checks={input:true,parameter:true,output:true,invalid:true,reset:true,resetMethod:'restore original width'};
   }else{
    const c=cfg[id];assert.ok(c,'Missing dedicated case');const files=c.files||['a'];
    // ID30 starts without a second layer, so import is the first successful result.
    await p.locator('#file').waitFor();await p.waitForFunction(()=>!document.querySelector('#generate').disabled);
    await set(c.initial);await recover(files);record.checks.input=true;
    const before=await exportMap();record.before=before;
    if(c.viewOnly){const first=await surface();await p.locator('#lightPreset').selectOption('contrast');assert.notEqual(await surface(),first);const after=await exportMap();assert.equal(after.sha256,before.sha256);record.after=after;record.checks.viewOnly=true}
    else if(c.change.selectedMap){await p.getByRole('button',{name:c.change.selectedMap,exact:true}).click();record.after=await exportMap();assert.notEqual(record.after.sha256,before.sha256)}
    else{await set(c.change);await generate();record.after=await exportMap();assert.notEqual(record.after.sha256,before.sha256,'Selected parameter did not change the actual exported result')}
    record.checks.parameter=true;record.checks.output=true;
    if(!screenshots.has(feature.path)){const stem=id+'-'+feature.path.replaceAll('/','-').replace(/^-|-$/g,'');if(!monthly)await p.screenshot({path:dir+'/'+stem+'-desktop.png'});await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(!monthly)await p.screenshot({path:dir+'/'+stem+'-mobile.png'});await p.setViewportSize({width:1440,height:960});screenshots.add(feature.path)}
    // A rejected selection must disable the real download and must not restore the previous input on Generate.
    await p.locator('#file').setInputFiles(F('bad'));await p.locator('#status.error').waitFor();assert.ok(await p.locator('#download').isDisabled());await p.locator('#generate').click();await p.locator('#status.error').waitFor();assert.ok(await p.locator('#download').isDisabled());record.checks.invalid=true;
    // Explicit recovery using the valid fixture, then reset. Layer blending retains its two inputs.
    await set(c.initial);await recover(files);await p.locator('#reset').click();await ready();record.reset=await exportMap();record.checks.reset=true;
    // Quick/Advanced toggle must retain settings and the output bytes.
    await p.locator('#advanced').click();await p.locator('#advanced').click();assert.equal((await exportMap()).sha256,record.reset.sha256);record.checks.modePreserved=true;
   }
   if(id==='48'&&!screenshots.has(feature.path)){if(!monthly)await p.screenshot({path:dir+'/48-desktop.png'});await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(!monthly)await p.screenshot({path:dir+'/48-mobile.png'});screenshots.add(feature.path)}
   record.state='REPRESENTATIVE_CONTRACT_PASS';
  }catch(e){record.state='FAIL';record.error=String(e.message).slice(0,1800);record.statusText=await p.locator('#status').textContent({timeout:1000}).catch(()=>null);await p.screenshot({path:dir+'/'+id+'-failure.png'}).catch(()=>{});}
  await fs.writeFile(dir+'/report.json',JSON.stringify({schema:1,commit:process.env.GITHUB_SHA||null,browser:browser.version(),scope:'Representative input, selected parameter, actual export, malformed file rejection/recovery and reset per feature; not every submode, physical device or visual/competitor certification',fixtureSHA256:Object.fromEntries(Object.entries(fixtures).map(([k,v])=>[k,hash(v)])),viewportCheckedRoutes:[...screenshots],screenshots:monthly?[]:[...screenshots],monthly,records},null,2));console.log(id,record.state,record.error||'');
 }
 assert.equal(records.length,50);assert.equal(screenshots.size,40);assert.equal(records.filter(x=>x.state==='REPRESENTATIVE_CONTRACT_PASS').length,50);
}finally{await browser?.close();server.kill()}
