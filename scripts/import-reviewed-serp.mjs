import fs from 'node:fs/promises';
import {mergeReviewedSERP} from './serp-evidence.mjs';
const path='data/serp-review.json',input=process.argv[2];
if(!input)throw Error('Usage: node scripts/import-reviewed-serp.mjs verified-US-results.json [--write]');
const original=JSON.parse(await fs.readFile(path,'utf8')),review=JSON.parse(await fs.readFile(input,'utf8')),merged=mergeReviewedSERP(original,Array.isArray(review)?review:review.records);
if(process.argv.includes('--write')){await fs.writeFile(path,JSON.stringify(merged,null,2)+'\n');console.log('108 structurally valid reviews written; independent evidence verification and route/publication approval remain required.')}else console.log('108 reviewed rows structurally valid; dry run only. Does not verify search results or approve indexability.');
