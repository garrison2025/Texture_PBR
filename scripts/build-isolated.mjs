// Build separate static origins. Existing npm run build remains the safe ad-free preview.
import fs from 'node:fs/promises';
import path from 'node:path';
const role=process.env.BUILD_ROLE,outer=new URL(process.env.OUTER_ORIGIN||'https://invalid.invalid'),workspace=new URL(process.env.WORKSPACE_ORIGIN||'https://invalid.invalid');
if(!['outer','workspace'].includes(role))throw Error('Set BUILD_ROLE to outer or workspace');
const test=process.env.ISOLATION_TEST==='1';
function valid(u){return !u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash&&(u.protocol==='https:'||test&&u.protocol==='http:'&&u.hostname==='127.0.0.1')}
if(!valid(outer)||!valid(workspace)||outer.origin===workspace.origin)throw Error('Two distinct approved origins are required');
const catalog=JSON.parse(await fs.readFile('src/catalog.json','utf8'));const product=new Set(catalog.routes.map(r=>r.path));
const dest=role==='outer'?'dist-outer':'dist-workspace';await fs.rm(dest,{recursive:true,force:true});await fs.cp('dist',dest,{recursive:true});
const asset=/^\/[a-z0-9-]+\/$/;
if(role==='outer'){
 // No private editor, codecs or storage modules on the ad-bearing origin.
 const allowed=new Set(['shell.mjs','engine.mjs']);for(const name of await fs.readdir(dest)){if(name.endsWith('.mjs')&&!allowed.has(name))await fs.rm(path.join(dest,name))}
 await fs.rm(path.join(dest,'catalog.json'),{force:true});
 for(const route of product){const file=dest+route+'index.html';let h=await fs.readFile(file,'utf8');h=h.replace('<script type="module" src="/editor.mjs"></script>','');const marker=/<div id="editor"[^>]*><div class="loading" role="status">Loading local editor…<\/div><\/div>/;if(!marker.test(h))throw Error('Missing editor wrapper '+route);h=h.replace(marker,'<section id="editor"><p class="help">Private workspace · local files stay on the separate workspace origin. <a href="'+workspace.origin+route+'" target="_blank" rel="noopener noreferrer">Open ad-free workspace directly</a></p><iframe title="Private material editor" class="private-frame" sandbox="allow-scripts allow-same-origin allow-downloads" src="'+workspace.origin+route+'" referrerpolicy="no-referrer"></iframe></section>');await fs.writeFile(file,h)}
 await fs.appendFile(dest+'/studio.css','\n.private-frame{display:block;width:100%;height:1150px;border:1px solid var(--border);border-radius:14px;background:var(--surface)}@media(max-width:800px){.private-frame{height:1450px}}\n');
 await fs.writeFile(dest+'/_headers',"/*\n  X-Robots-Tag: noindex, follow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Origin-Agent-Cluster: ?1\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-src "+workspace.origin+"; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'\n");
}else{
 // Only product paths and their static runtime; no public SEO/advertising shell.
 for(const name of ['tools','guides','about','privacy','terms','contact','licenses','material-previews'])await fs.rm(dest+'/'+name,{recursive:true,force:true});
 await fs.rm(dest+'/textures/index.html',{force:true});await fs.rm(dest+'/catalog.json',{force:true});await fs.rm(dest+'/routes.json',{force:true});
 for(const route of product){let file=dest+route+'index.html',h=await fs.readFile(file,'utf8');const match=h.match(/<div id="editor"[^>]*><div class="loading" role="status">Loading local editor…<\/div><\/div>/);if(!match)throw Error('Missing workspace editor '+route);let head=h.slice(0,h.indexOf('</head>')+7).replace(/<link rel="canonical"[^>]*>/g,'').replace(/<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g,'').replace(/<script type="application\/ld\+json">[^<]*<\/script>/g,'').replace('<script type="module" src="/shell.mjs"></script>','');await fs.writeFile(file,head+'<body><main><div class="eyebrow">PRIVATE · AD-FREE WORKSPACE</div><p class="help">Files stay on this origin. Download a project archive before clearing storage.</p>'+match[0]+'</main></body></html>')}
 await fs.writeFile(dest+'/index.html','<!doctype html><html lang="en"><meta name="robots" content="noindex"><title>Private material workspace</title><link rel="stylesheet" href="/studio.css"><body><main><h1>Private workspace</h1><p>Choose a tool on <a href="'+outer.origin+'/">the main website</a>. No ads or accounts.</p></main></body></html>');
 await fs.writeFile(dest+'/_headers',"/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Origin-Agent-Cluster: ?1\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors "+outer.origin+"; form-action 'none'; frame-src 'none'\n");
}
console.log('Isolated '+role+' build at '+dest+'; ads remain disabled. Actual HTTPS origins and browser tests are required before enabling ads.');
