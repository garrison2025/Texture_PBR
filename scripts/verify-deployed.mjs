import fs from 'node:fs/promises';
const release=JSON.parse(await fs.readFile('reports/release-evidence.json','utf8'));
const candidate=process.argv.includes('--candidate');
if(candidate||release.publicationApproved===true){
 const {verifyProductionOnline}=await import('./verify-production-online.mjs');
 await verifyProductionOnline(release,{candidate});
}else{
 await import('./verify-online.mjs');
}
