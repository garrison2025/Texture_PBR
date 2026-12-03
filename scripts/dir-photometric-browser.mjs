import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {pngRGBA8,decodeRGBA8} from '../public/codecs.mjs';
import {calibratedNormal} from '../public/photometric.mjs';
const root='dir-photometric-inputs',dir='dir-photometric-results',m=JSON.parse(await fs.readFile(root+'/manifest.json','utf8'));
const images=await Promise.all(Array.from({length:4},async(_,i)=>({width:m.width,height:m.height,data:new Uint8ClampedArray(await fs.readFile(root+'/light'+i+'.rgba'))})));
const files=await Promise.all(images.map(async(im,i)=>({name:'dir-'+m.decoded[i].file,mimeType:'image/png',buffer:Buffer.from(await pngRGBA8(im))})));
const server=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit'});let browser;
const hash=b=>createHash('sha256').update(b).digest('hex');
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});const requests=[],errors=[];
 p.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))requests.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4173/normal-map-generator/');await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();await p.locator('#inputMode').selectOption('multi');
 await p.locator('#light-calibration').evaluate(x=>x.open=true);
 const settings={...m.params,lightEncoding:'linear'};
 for(const [key,val] of Object.entries(m.params))await p.locator('#'+key).fill(String(val));
 await p.locator('#lightEncoding').selectOption('linear');
 await p.locator('#file').setInputFiles(files);await p.getByRole('button',{name:'Export four-light calibration report (JSON)'}).waitFor();
 await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();
 const result=calibratedNormal(images,settings);
 const download=async locator=>{const [d]=await Promise.all([p.waitForEvent('download'),locator.click()]);return fs.readFile(await d.path())};
 const bytes=await download(p.locator('#download')),actual=await decodeRGBA8(bytes);assert.ok(actual);assert.equal(actual.width,m.width);assert.equal(actual.height,m.height);assert.deepEqual(actual.data,result.out.data,'Actual browser exported normal payload differs');
 const evidence=JSON.parse(await download(p.getByRole('button',{name:'Export four-light calibration report (JSON)'})));assert.equal(evidence.intensityEncoding,'linear');assert.deepEqual(evidence.counts,result.report.counts);assert.deepEqual(evidence.calibration,result.report.calibration);assert.equal(evidence.synthetic,false);
 await p.locator('#light-sample').click();await p.locator('#status').filter({hasText:'Preview ready'}).waitFor();assert.equal(await p.locator('#lightEncoding').inputValue(),'srgb');assert.equal(await p.locator('#bottomAzimuth').inputValue(),'270');assert.equal(await p.locator('#bottomAngle').inputValue(),'45');
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 const report={schema:1,commit:process.env.GITHUB_SHA||null,browser:browser.version(),state:'PASS_BROWSER_REAL_PHOTO_INPUT_EXPORT',scope:'Exact RGB8 decoded source samples repacked into original-value RGBA8 PNG for browser import; no gamma change. Actual controls, worker and decoded normal PNG exact direct solver parity; calibration JSON and default sample reset. No external request observed. Not raw RGB PNG decoder equivalence or quality certification.',sourceImageHashes:m.files,outputSHA256:hash(bytes),calibration:evidence};
 await fs.writeFile(dir+'/browser-report.json',JSON.stringify(report,null,2));console.log('DIR_BROWSER_PASS '+JSON.stringify({outputSHA256:report.outputSHA256,counts:evidence.counts,encoding:evidence.intensityEncoding,width:m.width,height:m.height}));
}finally{await browser?.close();server.kill()}
