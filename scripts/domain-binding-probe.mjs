import fs from 'node:fs/promises';
import dns from 'node:dns/promises';
const hosts=['texturemaptools.com','www.texturemaptools.com','studio.texturemaptools.com','texture-pbr.pages.dev'];
const observations=await Promise.all(hosts.map(async host=>{
 const lookup=await Promise.allSettled([dns.resolve4(host),dns.resolve6(host),dns.resolveCname(host)]);
 const records=lookup.map((v,i)=>({type:['A','AAAA','CNAME'][i],...(v.status==='fulfilled'?{records:v.value}:{error:v.reason?.code||String(v.reason)})}));
 const responses=[];
 for(const pathname of ['/','/build-revision.json','/robots.txt','/contact/']){
  try{
   const r=await fetch('https://'+host+pathname,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'cache-control':'no-cache'}});
   const body=await r.text();responses.push({path:pathname,status:r.status,location:r.headers.get('location'),robots:r.headers.get('x-robots-tag'),contentType:r.headers.get('content-type'),brand:body.includes('Texture Map Tools'),contact:body.includes('contact@texturemaptools.com'),revision:pathname==='/build-revision.json'&&r.ok?JSON.parse(body):null});
  }catch(e){responses.push({path:pathname,error:e.cause?.code||e.message})}
 }
 return {host,records,responses};
}));
let mx;try{mx=await dns.resolveMx('texturemaptools.com')}catch(e){mx={error:e.code||e.message}}
const report={checkedAt:new Date().toISOString(),scope:'DNS and public HTTPS observations only; MX is not mailbox delivery verification, no account changes, no actual paired production rollback.',observations,mx};
await fs.mkdir('test-results',{recursive:true});await fs.writeFile('test-results/domain-binding.json',JSON.stringify(report,null,2)+'\n');console.log('DOMAIN_BINDING '+JSON.stringify(report));
