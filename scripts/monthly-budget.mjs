import assert from 'node:assert/strict';
// Optional work only: never suppress the mandatory audit to meet a cost target.
export function monthlyRepairDecision({jobs,protection,artifactBytes=null}){
 if(!Array.isArray(jobs)||!jobs.length)return {allow:false,reason:'runner usage unavailable'};
 if(protection!==true)return {allow:false,reason:'main protection unverified or disabled'};
 let seconds=0;
 for(const job of jobs){
  if(job.name==='monthly-repair'||job.name==='monthly-report')continue;
  if(job.conclusion==='skipped')continue;
  if(job.status!=='completed'||!job.started_at||!job.completed_at)return {allow:false,reason:'required job timing incomplete'};
  const a=Date.parse(job.started_at),b=Date.parse(job.completed_at);
  if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return {allow:false,reason:'invalid timing'};
  seconds+=Math.ceil((b-a)/1000);
 }
 if(!Number.isSafeInteger(artifactBytes)||artifactBytes<0)return {allow:false,reason:'artifact budget unverified',seconds};
 if(artifactBytes>=40*1024*1024)return {allow:false,reason:'80% artifact budget reached',seconds,artifactBytes};
 if(seconds>=720)return {allow:false,reason:'80% runner budget reached',seconds,artifactBytes};
 return {allow:true,reason:'repository-level optional budget available; account total remains unverified',seconds,artifactBytes};
}
