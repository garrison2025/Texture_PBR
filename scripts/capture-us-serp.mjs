// One-time local capture. Not a ranking review, runtime service or scheduled crawler.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const hash=x=>createHash('sha256').update(x).digest('hex');
const clean=x=>typeof x==='string'&&x.trim().length>0;
export function freeAllowance(a,limit){
 if(a?.plan_monthly_price!==0||!['searches_per_month','plan_searches_left','account_rate_limit_per_hour','last_hour_searches'].every(k=>Number.isInteger(a[k])&&a[k]>=0))throw Error('Cannot verify zero-price plan and quota');
 return Math.max(0,Math.min(a.plan_searches_left,a.account_rate_limit_per_hour-a.last_hour_searches,limit));
}
export function observedPage(j,{keyword,device,start,now=Date.now()}){
 const p=j?.search_parameters,m=j?.search_metadata;
 if(j?.error||m?.status!=='Success'||!clean(m.id)||p?.engine!=='google_light'||p.q!==keyword||p.gl!=='us'||p.hl!=='en'||p.device!==device||p.google_domain!=='google.com'||Number(p.start??0)!==start)throw Error('Provider did not confirm exact query, engine, US, device and offset');
 const checkedAt=new Date((m.created_at||'').replace(' UTC','Z').replace(' ','T'));
 if(!Number.isFinite(+checkedAt)||+checkedAt>now+60000||now-+checkedAt>7200000)throw Error('Invalid or stale provider timestamp');
 if(!Array.isArray(j.organic_results)||!j.organic_results.length)throw Error('No organic results');
 const observed=j.organic_results.map(x=>{
  if(!Number.isInteger(x.position)||x.position<1||!clean(x.title)||!clean(x.link))throw Error('Missing rank, title or URL');
  const u=new URL(x.link);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||(['google.com','www.google.com'].includes(u.hostname)&&['/goto','/url'].includes(u.pathname)))throw Error('Invalid or unresolved result URL');
  u.hash='';return {providerPosition:x.position,title:x.title,url:u.href};
 });
 if(new Set(observed.map(x=>x.url)).size!==observed.length||observed.some((x,i)=>i>0&&x.providerPosition!==observed[i-1].providerPosition+1))throw Error('Duplicate or nonconsecutive positions');
 if(![1,start+1].includes(observed[0].providerPosition))throw Error('Unexpected first position');
 return {searchId:m.id,checkedAt:checkedAt.toISOString(),query:keyword,engine:'Google',providerEngine:'google_light',country:'US',device,start,observed};
}
export function assemblePages(keyword,route,device,pages){
 if(!Array.isArray(pages)||!pages.length||pages.length>2||pages.some((p,i)=>p.query!==keyword||p.device!==device||p.country!=='US'||p.engine!=='Google'||p.start!==i*10))throw Error('Invalid capture sequence');
 const list=pages.flatMap(p=>p.observed.map(x=>({...x,sourcePageStart:p.start,searchId:p.searchId})));
 if(list.length<10||new Set(list.map(x=>x.url)).size!==list.length)throw Error('Fewer than 10 distinct observed results or duplicate pages');
 return {keyword,route,country:'US',device,searchEngine:'Google',checkedAt:pages[0].checkedAt,provider:'SerpApi google_light',evidenceRef:'SerpApi search IDs '+pages.map(p=>p.searchId).join(', '),pages,organicResults:list.slice(0,20).map((x,i)=>({rank:i+1,title:x.title,url:x.url,providerPosition:x.providerPosition,sourcePageStart:x.sourcePageStart,searchId:x.searchId,type:null})),state:'CAPTURED_UNREVIEWED',decision:'HOLD',actualTask:null,reason:'Actual organic capture only; page type and task match remain unreviewed.'};
}
async function main(){
 const [outDir,device='desktop',limitText='25']=process.argv.slice(2),limit=Number(limitText);
 if(!outDir||!['desktop','mobile'].includes(device)||!Number.isInteger(limit)||limit<1||limit>50)throw Error('Usage: node scripts/capture-us-serp.mjs <outside-repo directory> [desktop|mobile] [1–50 requests]');
 const key=process.env.SERPAPI_API_KEY;if(!key)throw Error('Authorized Free account key missing; configure SERPAPI_API_KEY locally; never commit it or paste it in chat');
 const root=path.resolve(outDir),rel=path.relative(process.cwd(),root);
 if(!rel||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('Output must be outside repository');
 const baseline=JSON.parse(await fs.readFile('data/serp-review.json','utf8'));
 if(baseline.length!==108||new Set(baseline.map(x=>x.keyword)).size!==108)throw Error('Frozen 108 keyword inventory changed');
 const query=async(endpoint,args)=>{
  const u=new URL(endpoint,'https://serpapi.com');for(const [k,v] of Object.entries({...args,api_key:key}))u.searchParams.set(k,String(v));
  let response;try{response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(45000),headers:{accept:'application/json'}})}catch{throw Error('Provider connection failed; key not logged')}
  if(!response.ok)throw Error('Provider HTTP '+response.status+'; stopped without retry');
  try{return await response.json()}catch{throw Error('Invalid provider JSON')}
 };
 await fs.mkdir(root,{recursive:true,mode:0o700});
 const account=()=>query('/account.json',{});
 let remaining=freeAllowance(await account(),limit),requests=0,completed=0,missing=0;
 if(!remaining)throw Error('No verified free search capacity this hour');
 const ordered=[...baseline].sort((a,b)=>({A:0,B:1,M:2}[a.originalIntent]??3)-({A:0,B:1,M:2}[b.originalIntent]??3)||b.historicalUSVolume-a.historicalUSVolume||a.keyword.localeCompare(b.keyword));
 for(const r of ordered){
  if(!remaining||requests>=limit)break;
  const file=path.join(root,device+'-'+hash(r.keyword).slice(0,20)+'.json');
  try{const old=JSON.parse(await fs.readFile(file,'utf8'));if(old.keyword===r.keyword&&old.route===r.route&&old.device===device&&old.state==='CAPTURED_UNREVIEWED')continue;throw Error('Unexpected existing file; review manually')}catch(e){if(e.code!=='ENOENT')throw e}
  const pages=[];
  for(const start of [0,10]){
   remaining=Math.min(remaining,freeAllowance(await account(),limit-requests));if(!remaining)break;
   requests++;remaining--;
   pages.push(observedPage(await query('/search.json',{engine:'google_light',q:r.keyword,google_domain:'google.com',gl:'us',hl:'en',device,start,nfpr:1,no_cache:true}),{keyword:r.keyword,device,start}));
   if(pages.reduce((n,x)=>n+x.observed.length,0)>=10)break;
  }
  try{const entry=assemblePages(r.keyword,r.route,device,pages);await fs.writeFile(file,JSON.stringify(entry,null,2)+'\n',{mode:0o600,flag:'wx'});completed++}
  catch(e){missing++;await fs.writeFile(file+'.partial-'+Date.now(),JSON.stringify({keyword:r.keyword,route:r.route,device,pages,state:'INCOMPLETE',reason:e.message},null,2)+'\n',{mode:0o600})}
 }
 console.log(JSON.stringify({requests,completed,missing,state:'CAPTURE_ONLY_NOT_REVIEWED',scope:'No ranking or intent approval, no monthly schedule or paid plan'}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
