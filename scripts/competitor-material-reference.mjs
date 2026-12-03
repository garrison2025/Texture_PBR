import fs from 'node:fs/promises';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const root='competitor-visual-references',sha=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(root,{recursive:true});
const queries={wood:['wood','wood planks'],brick:['bricks','brick paving'],stone:['stone','marble'],metal:['metal','rust'],concrete:['concrete','concrete aggregate'],fabric:['fabric','weave'],grass:['grass','lawn'],carpet:['carpet','rug'],leather:['leather','leather grain'],tile:['tiles','ceramic'],asphalt:['asphalt','road'],plastic:['plastic','plastic surface']};
const report={schema:1,state:'NOT_RUN',source:'ambientCG official public documented API, one-time development-only',license:'CC0 1.0',licenseURL:'https://docs.ambientcg.com/license/',method:'Fixed category and query list, first available popular asset per query, no selection based on local score. Real library assets are visual category references; not same-input generator outputs, material-specific physical measurements or copied production assets.',checkedAt:new Date().toISOString(),rows:[]};
try{for(const [category,qs] of Object.entries(queries)){
 const seen=new Set();for(const query of qs){
  const url=new URL('https://ambientcg.com/api/v2/full_json');for(const [k,v] of Object.entries({type:'Material',q:query,sort:'Popular',limit:'3',include:'previewData,tagData,dimensionsData'}))url.searchParams.set(k,v);
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'user-agent':'TextureStudio one-time material quality reference evaluation'}});assert.equal(r.status,200);
   const j=await r.json(),list=j.foundAssets;assert.ok(Array.isArray(list));
   const a=list.find(x=>!seen.has(x.assetId)&&x.previewImage&&Object.keys(x.previewImage).length);if(!a)throw Error('No distinct public preview for query');
   const id=a.assetId;assert.match(id,/^[a-zA-Z0-9]+$/);seen.add(id);
   const img=a.previewImage['256-PNG']||a.previewImage['512-PNG']||a.previewImage['256-JPG']||Object.values(a.previewImage).find(x=>typeof x==='string'&&/^https:\/\//.test(x));
   const u=new URL(img);assert.ok(u.protocol==='https:'&&(u.hostname==='ambientcg.com'||u.hostname.endsWith('.ambientcg.com')||(['acg-media.struffelproductions.com','f003.backblazeb2.com'].includes(u.hostname)&&u.pathname.startsWith('/file/ambientCG-Web/'))),'Preview host must be official: '+u.hostname+' '+u.pathname);const b=await fetch(u,{signal:AbortSignal.timeout(20000)});assert.equal(b.status,200);const bytes=Buffer.from(await b.arrayBuffer());assert.ok(bytes.length>1000&&bytes.length<5*1024*1024);
   const ext=bytes[0]===137&&bytes[1]===80?'png':bytes[0]===255&&bytes[1]===216?'jpg':null;assert.ok(ext,'Expected PNG/JPEG');
   const name=category+'-'+id+'.'+ext;await fs.writeFile(root+'/'+name,bytes);
   report.rows.push({category,query,id,page:'https://ambientcg.com/a/'+id,preview:u.href,file:name,sha256:sha(bytes),bytes:bytes.length,dimensions:a.dimensions||a.physicalSize||null,tags:a.tags||[]});
  }catch(e){report.rows.push({category,query,error:String(e.message)});}
  await new Promise(r=>setTimeout(r,350));
 }
}report.state=Object.keys(queries).every(c=>report.rows.some(r=>r.category===c&&!r.error))?'OBSERVED_ALL_12_CATEGORY_REFERENCES':'PARTIAL_OR_BLOCKED';
}finally{await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2));console.log('REFERENCE_SNAPSHOT '+JSON.stringify({state:report.state,rows:report.rows.map(r=>({category:r.category,id:r.id,error:r.error}))}));}
