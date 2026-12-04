// V2.3 §6.1: ad-free same-origin fallback; separate from monetized isolated release.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const read=p=>fs.readFile(p,'utf8').then(JSON.parse),apex='https://texturemaptools.com';
const xml=x=>x.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export async function applyAdFreeIndex(){
 const seo=await read('src/seo-decisions.json'),release=await read('reports/release-evidence.json');
 assert.equal(release.productionDomain,apex);assert.equal(release.adsEnabled,false);assert.equal(seo.productRoutes.length,40);assert.equal(seo.auxiliaryPaths.length,12);
 const rows=[...seo.productRoutes,...seo.auxiliaryPaths];assert.ok(rows.every(x=>typeof x.indexable==='boolean'&&x.reason));
 const preview=await read('dist/material-previews/manifest.json'),guide=await read('dist/guide-examples/manifest.json'),tool=await read('dist/tool-examples/manifest.json');
 const imageURLs=new Set([...Object.values(preview).flatMap(x=>[x.flat,x.sphere,x.flatSmall,x.sphereSmall]),...Object.values(guide.records).map(x=>x.url),...Object.values(tool.records).map(x=>x.url)]);
 const urls=[];
 for(const row of rows){
  const file='dist'+row.path+'index.html';let h=await fs.readFile(file,'utf8');assert.ok(h.includes('rel="canonical" href="'+apex+row.path+'"'));
  assert.ok(!/<script[^>]+src=["']https?:\/\//i.test(h),'No external scripts allowed in fallback');
  if(row.indexable)h=h.replace('content="noindex,follow"','content="index,follow"');
  h=h.replaceAll('DEVELOPMENT PREVIEW','LOCAL WORKSPACE').replace('Development preview: the complete V2.3 feature and quality gates are not yet satisfied. Indexing and advertising are disabled.','Free local tools. Advertising is disabled.').replace('No uploads. Development preview.','No uploads. Ad-free.');
  await fs.writeFile(file,h);
  if(row.indexable){const images=[...new Set([...h.matchAll(/<img[^>]+src="([^"]+)"/g)].map(x=>x[1]).filter(x=>imageURLs.has(x)))];urls.push('<url><loc>'+xml(apex+row.path)+'</loc>'+images.map(x=>'<image:image><image:loc>'+xml(apex+x)+'</image:loc></image:image>').join('')+'</url>')}
 }
 const headers=await fs.readFile('dist/_headers','utf8');assert.ok(headers.includes('  X-Robots-Tag: noindex, follow\n'));
 // Keep security policy. Noindex globally, detach on apex only; held paths use HTML meta noindex.
 await fs.writeFile('dist/_headers',headers+'\nhttps://texturemaptools.com/*\n  ! X-Robots-Tag\n\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\n\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n');
 await fs.writeFile('dist/robots.txt','User-agent: *\nAllow: /\nSitemap: '+apex+'/sitemap.xml\n');
 await fs.writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+urls.join('\n')+'\n</urlset>\n');
 await fs.writeFile('dist/publication-mode.json',JSON.stringify({mode:'AD_FREE_PUBLIC_INDEX',ads:false,isolatedProduction:false,indexable:rows.filter(x=>x.indexable).map(x=>x.path)},null,2));
 console.log('Ad-free public index: '+urls.length+' canonical URLs; non-apex HTTP noindex; no ads or isolation certification.');
}
