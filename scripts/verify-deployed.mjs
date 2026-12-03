import fs from 'node:fs/promises';
const release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8'));
if(release.publicationApproved===true){
 const {verifyProductionOnline}=await import('./verify-production-online.mjs');
 await verifyProductionOnline(release);
}else{
 await import('./verify-online.mjs');
}
