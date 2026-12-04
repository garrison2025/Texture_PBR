import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {applyNotice,gh} from './monthly-notification.mjs';
const repo=process.env.GITHUB_REPOSITORY,id=process.env.GITHUB_RUN_ID,title='[Maintenance rehearsal] notification '+id,body='One-time simulated failure/recovery verification; not an actual service failure. '+process.env.GITHUB_SERVER_URL+'/'+repo+'/actions/runs/'+id;
const read=()=>JSON.parse(gh(['api','--paginate','--slurp','repos/'+repo+'/issues?state=open&per_page=100'])).flat().filter(x=>!x.pull_request&&x.title===title);
const evidence={state:'NOT_RUN',run:id,title,scope:'Actual GitHub issue create, update/deduplicate, close; simulated failure only, no production incident and no email delivery claim.'};
await fs.mkdir('notification-rehearsal',{recursive:true});
let issue;
try{
 const a=applyNotice({repo,title,healthy:false,body});assert.equal(a.action,'create');issue=Number(a.result.match(/\/issues\/(\d+)$/)?.[1]);assert.ok(Number.isInteger(issue)&&issue>0);
 assert.equal(read().length,1);
 const b=applyNotice({repo,title,healthy:false,body:body+' — dedup check'});assert.equal(b.action,'comment');assert.equal(b.number,issue);assert.equal(read().length,1);
 const c=applyNotice({repo,title,healthy:true,body:body+' — recovery'});assert.equal(c.action,'close');assert.equal(c.number,issue);assert.equal(read().length,0);
 const d=applyNotice({repo,title,healthy:true,body});assert.equal(d.action,'none');
 const item=JSON.parse(gh(['api','repos/'+repo+'/issues/'+issue]));assert.equal(item.state,'closed');
 const comments=JSON.parse(gh(['api','repos/'+repo+'/issues/'+issue+'/comments']));assert.ok(comments.some(x=>x.body.includes('dedup check'))&&comments.some(x=>x.body.includes('recovery')));
 evidence.state='PASS_ACTUAL_ISSUE_LIFECYCLE';evidence.issue=issue;evidence.url=item.html_url;evidence.actions=[a.action,b.action,c.action,d.action];evidence.comments=comments.length;
}catch(e){evidence.state='FAIL';evidence.error=String(e.stack||e);if(issue)try{gh(['issue','close',String(issue),'--repo',repo,'--comment','Rehearsal cleanup after failure.'])}catch{}throw e}finally{await fs.writeFile('notification-rehearsal/report.json',JSON.stringify(evidence,null,2)+'\n')}
