// Workflow history survives the 14-day report artifact retention interval.
// Accept only completed successful main monthly runs with a successful reporting job.
export function previousMonthlySuccess(runs,lookup,currentRun,currentCheckedAt){
 const now=Date.parse(currentCheckedAt);
 if(!Number.isFinite(now))throw Error('Invalid current audit date');
 const candidates=runs.filter(r=>r.id!==Number(currentRun)&&r.head_branch==='main'&&r.status==='completed'&&r.conclusion==='success'&&['schedule','workflow_dispatch'].includes(r.event)&&Date.parse(r.updated_at)<=now).sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
 for(const run of candidates){
  const jobs=lookup(run.id),report=jobs.find(j=>j.name==='monthly-report'&&j.status==='completed'&&j.conclusion==='success'&&Number.isFinite(Date.parse(j.completed_at))&&Date.parse(j.completed_at)<=now);
  if(report)return {state:'OBSERVED',at:report.completed_at,run:run.id,commit:run.head_sha};
 }
 return {state:'NO_VERIFIED_PREVIOUS_SUCCESS',at:null,run:null,commit:null};
}
export function readMonthlyHistory(repo,currentRun,currentCheckedAt,run){
 const rows=[];
 for(const event of ['schedule','workflow_dispatch']){
  const pages=JSON.parse(run(['api','--paginate','--slurp','repos/'+repo+'/actions/workflows/validate.yml/runs?branch=main&status=success&event='+event+'&per_page=100']));
  if(!Array.isArray(pages)||!pages.every(p=>Array.isArray(p.workflow_runs)))throw Error('Malformed workflow history');
  rows.push(...pages.flatMap(p=>p.workflow_runs));
 }
 return previousMonthlySuccess(rows,id=>{
  const pages=JSON.parse(run(['api','--paginate','--slurp','repos/'+repo+'/actions/runs/'+id+'/jobs?per_page=100']));
  if(!Array.isArray(pages)||!pages.every(p=>Array.isArray(p.jobs)))throw Error('Malformed job history');
  return pages.flatMap(p=>p.jobs);
 },currentRun,currentCheckedAt);
}
