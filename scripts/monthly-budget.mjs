// Mandatory checks are never suppressed; only optional repairs are budget-limited.
export function completedRunnerUsage(jobs,{exclude=['monthly-report']}={}){
 if(!Array.isArray(jobs)||!jobs.length)return {state:'UNVERIFIED',reason:'runner usage unavailable'};
 let seconds=0,billedMinuteEstimate=0,count=0;
 for(const job of jobs){
  if(exclude.includes(job.name)||job.conclusion==='skipped')continue;
  if(job.status!=='completed'||!job.started_at||!job.completed_at)return {state:'UNVERIFIED',reason:'required job timing incomplete'};
  const a=Date.parse(job.started_at),b=Date.parse(job.completed_at);
  if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return {state:'UNVERIFIED',reason:'invalid timing'};
  const duration=Math.ceil((b-a)/1000);seconds+=duration;billedMinuteEstimate+=Math.ceil(duration/60);count++;
 }
 if(!count)return {state:'UNVERIFIED',reason:'no completed runner jobs'};
 return {state:'OBSERVED',seconds,billedMinuteEstimate,count};
}
export function monthlyRepairDecision({jobs,protection,artifactBytes=null}){
 if(protection!==true)return {allow:false,reason:'main protection unverified or disabled'};
 const usage=completedRunnerUsage(jobs,{exclude:['monthly-repair','monthly-report']});
 if(usage.state!=='OBSERVED')return {allow:false,reason:usage.reason};
 const {seconds,billedMinuteEstimate}=usage;
 if(!Number.isSafeInteger(artifactBytes)||artifactBytes<0)return {allow:false,reason:'artifact budget unverified',seconds,billedMinuteEstimate};
 if(artifactBytes>=40*1024*1024)return {allow:false,reason:'80% artifact budget reached',seconds,billedMinuteEstimate,artifactBytes};
 if(seconds>=720||billedMinuteEstimate>=12)return {allow:false,reason:'80% runner budget reached',seconds,billedMinuteEstimate,artifactBytes};
 return {allow:true,reason:'repository-level optional budget available; account total remains unverified',seconds,billedMinuteEstimate,artifactBytes};
}
