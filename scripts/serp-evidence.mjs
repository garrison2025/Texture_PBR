// One-time reviewed SERP evidence, not a search crawler or ranking provider.
const clean=x=>typeof x==='string'&&x.trim().length>0;
const approvedStates=new Set(['PASS','HOLD','EXCLUDED']);
const engines=new Set(['Google','Bing']);
export function validateSERPRecord(r){
 if(!approvedStates.has(r.state))return 'pending';
 if(r.country!=='US'||!['desktop','mobile'].includes(r.device)||!engines.has(r.searchEngine)||!/^\d{4}-\d{2}-\d{2}(?:T[^ ]+)?$/.test(r.checkedAt||'')||!Number.isFinite(Date.parse(r.checkedAt))||!clean(r.evidenceRef)||!clean(r.reason)||!clean(r.actualTask)||r.decision!==r.state)return 'Missing actual search engine, US device/date, evidence reference, task or decision';
 if(!Array.isArray(r.organicResults)||r.organicResults.length<10||r.organicResults.length>20)return 'Require 10–20 observed organic results';
 const urls=new Set();
 for(const [i,item] of r.organicResults.entries()){
  if(item.rank!==i+1||!clean(item.type)||!clean(item.title))return 'Missing ordered organic rank, title or page type';
  let url;try{url=new URL(item.url)}catch{return 'Invalid observed URL'}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return 'Invalid observed URL';
  url.hash='';if(urls.has(url.href))return 'Duplicate organic URL';urls.add(url.href);
 }
 return null;
}
export function serpEvidenceProblems(rows){
 if(!Array.isArray(rows)||rows.length!==108||new Set(rows.map(r=>r.keyword)).size!==108)return ['SERP evidence does not match the frozen 108-keyword inventory'];
 const pending=rows.filter(r=>validateSERPRecord(r)==='pending').length,invalid=rows.filter(r=>{const e=validateSERPRecord(r);return e&&e!=='pending'}).length;
 return pending||invalid?['108 US-specific SERP decisions incomplete: '+pending+' pending, '+invalid+' invalid']:[]; 
}
export function mergeReviewedSERP(baseline,review){
 if(!Array.isArray(baseline)||baseline.length!==108||!Array.isArray(review)||review.length!==108||new Set(review.map(r=>r.keyword)).size!==108)throw Error('Expected exact 108-keyword inventory');
 const out=baseline.map(r=>{
  const v=review.find(x=>x.keyword===r.keyword);if(!v||v.route!==r.route)throw Error('Frozen keyword/route mismatch: '+r.keyword);
  for(const key of ['historicalUSVolume','historicalKD','historicalCPCUSD','originalIntent','source'])if(key in v&&v[key]!==r[key])throw Error('Frozen source data changed: '+r.keyword+' '+key);
  const candidate={...r,...Object.fromEntries(['country','device','checkedAt','searchEngine','organicResults','state','decision','reason','actualTask','evidenceRef'].map(k=>[k,v[k]]))};
  const problem=validateSERPRecord(candidate);if(problem)throw Error(r.keyword+': '+problem);return candidate;
 });
 if(serpEvidenceProblems(out).length)throw Error('Incomplete review');return out;
}

// Collect evidence incrementally without writing the authoritative baseline.
// Every supplied row still needs the same evidence as a full import.
export function stageReviewedSERP(baseline,previous,batch){
 if(!Array.isArray(baseline)||baseline.length!==108||new Set(baseline.map(r=>r.keyword)).size!==108)throw Error('Expected exact frozen baseline');
 if(!Array.isArray(previous)||!Array.isArray(batch)||!batch.length)throw Error('Provide a nonempty reviewed batch and prior staged array');
 const all=[...previous,...batch];
 if(all.length>108||new Set(all.map(r=>r.keyword)).size!==all.length)throw Error('Duplicate staged keyword or excess rows; review conflicting evidence explicitly');
 const byKey=new Map(baseline.map(r=>[r.keyword,r]));
 const keys=['country','device','checkedAt','searchEngine','organicResults','state','decision','reason','actualTask','evidenceRef'];
 const staged=all.map(v=>{
  const r=byKey.get(v.keyword);if(!r||v.route!==r.route)throw Error('Frozen keyword/route mismatch: '+v.keyword);
  for(const k of ['historicalUSVolume','historicalKD','historicalCPCUSD','originalIntent','source'])if(k in v&&v[k]!==r[k])throw Error('Frozen source data changed: '+v.keyword+' '+k);
  const candidate={...r,...Object.fromEntries(keys.map(k=>[k,v[k]]))};
  const problem=validateSERPRecord(candidate);if(problem)throw Error(v.keyword+': '+problem);
  return candidate;
 });
 const set=new Set(staged.map(r=>r.keyword));
 return {records:staged,pending:baseline.filter(r=>!set.has(r.keyword)).map(r=>({keyword:r.keyword,route:r.route})),scope:'STRUCTURAL_STAGING_ONLY; independent verification, full import, route and publication approvals required'};
}
