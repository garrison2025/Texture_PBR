import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {readMonthlyHistory} from './monthly-history.mjs';

export function monthlyHealth({validate,browser,online,repair,mainProtection,budgetState}){
 return validate==='success'&&browser==='success'&&online==='success'&&['success','skipped'].includes(repair)&&['PROTECTED','UNPROTECTED','UNVERIFIED'].includes(mainProtection)&&budgetState==='WITHIN_RUN_TARGET';
}
// One exact title, not GitHub search indexing (which may lag after creation).
export function notificationPlan(issues,title,healthy){
 const matches=issues.filter(x=>!x.pull_request&&x.state==='open'&&x.title===title);
 if(matches.length>1)throw Error('Duplicate open audit issues; human review required');
 const issue=matches[0];
 return healthy?(issue?{action:'close',number:issue.number}:{action:'none'}):(issue?{action:'comment',number:issue.number}:{action:'create'});
}
export function gh(args){return execFileSync('gh',args,{encoding:'utf8',maxBuffer:16*1024*1024,timeout:30000}).trim()}
export function applyNotice({repo,title,healthy,body},run=gh){
 assert.match(repo,/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);
 const pages=JSON.parse(run(['api','--paginate','--slurp','repos/'+repo+'/issues?state=open&per_page=100']));
 assert.ok(Array.isArray(pages)&&pages.every(Array.isArray));
 const plan=notificationPlan(pages.flat(),title,healthy);
 let result=null;
 if(plan.action==='create')result=run(['issue','create','--repo',repo,'--title',title,'--body',body]);
 if(plan.action==='comment')result=run(['issue','comment',String(plan.number),'--repo',repo,'--body',body]);
 if(plan.action==='close')result=run(['issue','close',String(plan.number),'--repo',repo,'--comment',body]);
 return {...plan,result};
}
async function main(){
 const report=JSON.parse(await fs.readFile('monthly-status/report.json','utf8'));
 const env=process.env,repo=env.GH_REPO||env.GITHUB_REPOSITORY,run=env.GITHUB_SERVER_URL+'/'+repo+'/actions/runs/'+env.GITHUB_RUN_ID;
 const healthy=monthlyHealth(report),title='Monthly texture audit requires attention';
 report.health=healthy?'PASS':'ATTENTION_REQUIRED';
 report.administrativeAdvisories=[...(report.mainProtection==='PROTECTED'?[]:['Main protection '+report.mainProtection+'; optional repair remains suppressed without verified protection.']), 'Account-wide quota controls remain unified administrative task; not verified by repository workflow.'];
 let prior;
 try{prior=readMonthlyHistory(repo,env.GITHUB_RUN_ID,report.checkedAt,gh)}catch(e){prior={state:'UNVERIFIED',at:null,run:null,error:String(e.message).slice(0,500)}}
 report.previousSuccess=prior;report.lastSuccessfulAt=prior.at;report.lastSuccessfulRun=prior.run;
 report.lastSuccessfulAtScope='Successful main monthly-report job history; no inference from push or branch rehearsal';
 const body='Monthly audit: validate='+report.validate+' browser='+report.browser+' online='+report.online+' repair='+report.repair+' mainProtection='+report.mainProtection+' budget='+report.budgetState+'. '+run;
 try{report.notice=applyNotice({repo,title,healthy,body:healthy?'Monthly technical audit passed; mainProtection='+report.mainProtection+', accountWideUsage=UNVERIFIED (administrative advisories). '+run:body});if(healthy){report.lastSuccessfulAt=report.checkedAt;report.lastSuccessfulRun=Number(env.GITHUB_RUN_ID)}}catch(error){report.notice={action:'FAILED',error:String(error.message).slice(0,1000)};throw error}finally{await fs.writeFile('monthly-status/report.json',JSON.stringify(report,null,2)+'\n')}
 if(!healthy)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
