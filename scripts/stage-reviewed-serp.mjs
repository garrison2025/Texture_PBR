// One-time local evidence staging; never accesses search engines or writes data/serp-review.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import {stageReviewedSERP} from './serp-evidence.mjs';
const [input,previous,output]=process.argv.slice(2);
if(!input||!previous||!output)throw Error('Usage: node scripts/stage-reviewed-serp.mjs batch.json previous.json|- output.json');
const baseline=JSON.parse(await fs.readFile('data/serp-review.json','utf8'));
const read=async file=>{const v=JSON.parse(await fs.readFile(file,'utf8'));return Array.isArray(v)?v:v.records};
const staged=stageReviewedSERP(baseline,previous==='-'?[]:await read(previous),await read(input));
// Exclusive creation: no overwriting any existing file, including the authoritative baseline.
const destination=path.resolve(output);
await fs.writeFile(destination,JSON.stringify(staged,null,2)+'\n',{flag:'wx'});
console.log(staged.records.length+'/108 structurally valid staged rows; '+staged.pending.length+' pending. No release approval.');
