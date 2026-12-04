import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const seo=JSON.parse(await fs.readFile('src/seo-decisions.json','utf8')),rows=[...seo.productRoutes,...seo.auxiliaryPaths],apex='https://texturemaptools.com';
const headers=await fs.readFile('dist/_headers','utf8');assert.ok(headers.includes('https://texturemaptools.com/*\n  ! X-Robots-Tag'));assert.ok(headers.includes('https://:version.:project.pages.dev/*'));assert.ok(headers.includes("script-src 'self'"));assert.match(await fs.readFile('dist/robots.txt','utf8'),/Allow: \//);
const sitemap=await fs.readFile('dist/sitemap.xml','utf8');assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]).sort(),rows.filter(x=>x.indexable).map(x=>apex+x.path).sort());
for(const r of rows){const h=await fs.readFile('dist'+r.path+'index.html','utf8');assert.ok(h.includes('content="'+(r.indexable?'index':'noindex')+',follow"'));assert.ok(h.includes('rel="canonical" href="'+apex+r.path+'"'));assert.ok(!/<script[^>]+src=["']https?:\/\//i.test(h))}
console.log('Ad-free index candidate static contract passed; actual Cloudflare header matching still requires live verification.');
