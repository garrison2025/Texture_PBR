import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8')),rows=[...seo.productRoutes,...seo.auxiliaryPaths],apex='https://texturemaptools.com';
const headers=await fs.readFile('dist/_headers','utf8');assert.ok(headers.includes('https://texturemaptools.com/*\n  ! X-Robots-Tag'));assert.ok(headers.includes('https://:version.:project.pages.dev/*'));assert.ok(headers.includes("script-src 'self'"));assert.match(await fs.readFile('dist/robots.txt','utf8'),/Allow: \//);
const sitemap=await fs.readFile('dist/sitemap.xml','utf8');assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]).sort(),rows.filter(x=>x.indexable).map(x=>apex+x.path).sort());
for(const r of rows){const h=await fs.readFile('dist'+r.path+'index.html','utf8');assert.ok(h.includes('content="'+(r.indexable?'index':'noindex')+',follow"'));assert.ok(h.includes('rel="canonical" href="'+apex+r.path+'"'));assert.ok(!/<script[^>]+src=["']https?:\/\//i.test(h))}
const previews=JSON.parse(await fs.readFile('dist/material-previews/manifest.json','utf8'));assert.equal(Object.keys(previews).length,84);
const entries=new Map([...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)].map(m=>[m[1],m[2]]));
let eligible=0,held=0;
for(const im of Object.values(previews)){
 const owner=rows.find(x=>x.path===im.parent),html=await fs.readFile('dist'+im.parent+'index.html','utf8');assert.ok(owner&&im.alt&&im.sphereAlt&&im.seed===42);
 for(const url of [im.flat,im.sphere]){
  assert.ok(html.includes('src="'+url+'"'),im.recipeId+' missing visible preview');
  if(owner.indexable){assert.ok(entries.get(apex+im.parent)?.includes('<image:loc>'+apex+url+'</image:loc>'),im.recipeId+' missing image sitemap entry');eligible++}
  else{assert.ok(!entries.has(apex+im.parent),im.recipeId+' held page incorrectly indexed');held++}
 }
}
assert.equal(eligible+held,168);console.log('Original material image index: '+eligible+' eligible previews; '+held+' previews on held canonical pages.');
console.log('Ad-free index candidate static contract passed; actual Cloudflare header matching still requires live verification.');
