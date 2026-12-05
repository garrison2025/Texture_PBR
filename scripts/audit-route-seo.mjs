import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=async path=>JSON.parse(await fs.readFile(path,'utf8'));
const catalog=await read('src/catalog.json'),seo=await read('src/seo-decisions.json'),serp=await read('data/serp-review.json');
const hash=s=>createHash('sha256').update(s).digest('hex');
const strip=s=>s.replace(/<[^>]*>/g,'').trim();
const records=[],supplemental=await read('data/keyword-expansion-20261205.json');
for(const r of catalog.routes){
 const html=await fs.readFile('dist'+r.path+'index.html','utf8'),decision=seo.productRoutes.find(x=>x.path===r.path);
 const capture=(rx,label)=>{const matches=[...html.matchAll(rx)];assert.equal(matches.length,1,r.path+' requires one '+label);const value=strip(matches[0][1]);assert.ok(value.length>0);return value};
 const title=capture(/<title>([^<]+)<\/title>/g,'title'),h1=capture(/<h1>([^<]+)<\/h1>/g,'H1'),description=capture(/<meta name="description" content="([^"]+)">/g,'description');
 const steps=[...html.matchAll(/<section class="workflow-section" id="step-(\d+)"><h3>([^<]+)<\/h3><p>([^<]+)<\/p>/g)].map(m=>({step:Number(m[1]),heading:strip(m[2]),body:strip(m[3])}));
 assert.deepEqual(steps.map(x=>x.step),[1,2,3]);assert.ok(steps.every(x=>x.heading&&x.body.length>=25),r.path+' incomplete instructions');
 assert.match(html,/<html lang="en"/);assert.match(html,/<meta name="robots" content="noindex,follow">/);
 assert.ok(html.includes('id="editor"')&&html.includes('data-related-tools'));
 const img=[...html.matchAll(/<img\b[^>]*>/g)].map(x=>x[0]);
 for(const tag of img){assert.match(tag,/\balt="[^"]+"/);assert.match(tag,/\bwidth="\d+"/);assert.match(tag,/\bheight="\d+"/)}
 const og=capture(/<meta property="og:image" content="([^"]+)">/g,'OG image'),ogAlt=capture(/<meta property="og:image:alt" content="([^"]+)">/g,'OG image alt'),twitter=capture(/<meta name="twitter:image" content="([^"]+)">/g,'Twitter image');
 assert.equal(twitter,og,r.path+' social image mismatch');
 assert.notEqual(ogAlt,'undefined');
 const previewURL=new URL(og);
 assert.equal(previewURL.origin,new URL(process.env.SITE_URL||'https://texturemaptools.com').origin);
 assert.match(previewURL.pathname,/^\/(?:material-previews|tool-examples|guide-examples)\/[a-z0-9-]+\.png$/);
 assert.ok((await fs.stat('dist'+previewURL.pathname)).isFile(),r.path+' social image missing');
 if(r.path.startsWith('/textures/'))assert.ok(previewURL.pathname.includes('/'+r.path.split('/')[2]+'-'),r.path+' wrong material preview');
 const candidate=serp.filter(s=>s.route===r.path);
 records.push({path:r.path,featureIds:r.ids,title,h1,description,steps,staticImages:img.length,ogImage:og,ogImageAlt:ogAlt,htmlSHA256:hash(html),staticTechnicalState:'PASS',highValueKeywords:candidate.length,verifiedDeviceSERP:candidate.filter(s=>['PASS','HOLD','EXCLUDED'].includes(s.state)&&s.device&&s.checkedAt&&s.organicResults.length>=10).length,indexable:decision.indexable,intentReview:decision.intentReview,actualIndexEligibility:'NOT_CERTIFIED'});
}
assert.equal(supplemental.records.length,13);for(const target of supplemental.records){const row=records.find(x=>x.path===target.path),html=await fs.readFile('dist'+target.path+'index.html','utf8');assert.ok(row&&row.title.includes(target.title.replaceAll('&','&amp;'))&&row.h1===target.h1&&html.includes('id="specific-task"')&&html.includes('href="'+target.related+'"'),target.path+' missing task intent content');assert.ok(['searchVolume','kd','cpcUSD','actualUSRank'].every(k=>target[k]===null));assert.equal(row.indexable,['KEEP_INDEXABLE_TASK_TARGET','OPEN_DIRECT_TASK_UNMEASURED'].includes(target.decision));if(target.decision==='OPEN_DIRECT_TASK_UNMEASURED'){const d=seo.productRoutes.find(x=>x.path===target.path);assert.equal(d.supplementaryTaskReview?.target,target.primary);assert.deepEqual(d.supplementaryTaskReview.references,target.references);if(target.path==='/textures/plastic/'){assert.match(html,/Explore plastic materials/);assert.match(html,/4 original recipes/);assert.match(html,/not scanned/)}else assert.match(html,/Reproduce a worked example/);}}
assert.equal(records.length,40);for(const field of ['title','h1','description'])assert.equal(new Set(records.map(x=>x[field])).size,40,'Duplicate '+field);
const byRoute=Object.fromEntries(records.map(r=>[r.path,r.ogImage]));
for(const [route,expected] of [['/normal-map-generator/','/tool-examples/'],['/height-map-generator/','/tool-examples/height-wave.png'],['/pbr-texture-generator/','/tool-examples/pbr-example-normal.png']])assert.ok(byRoute[route].includes(expected),route+' missing relevant social preview');
assert.ok(new Set(records.map(r=>r.ogImage)).size>=25,'Too many repeated generic social images');
const about=await fs.readFile('dist/about/index.html','utf8');
for(const heading of ['Who the tools are for','Original procedural materials and exports','Local processing and privacy','Understand the output','Usage rights and contact'])assert.ok(about.includes('<h2>'+heading+'</h2>'),'Incomplete About section '+heading);
await fs.mkdir('seo-results',{recursive:true});
await fs.writeFile('seo-results/route-audit.json',JSON.stringify({schema:1,commit:process.env.GITHUB_SHA||null,scope:'Static build metadata, headings, instructions, images, and route evidence. No SERP, production domain, content quality or actual indexing certification.',records},null,2));
console.log('40/40 static SEO checks passed. Actual intent and index eligibility remain separately gated.');
