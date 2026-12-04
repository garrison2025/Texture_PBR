import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyRepairDecision,completedRunnerUsage} from '../scripts/monthly-budget.mjs';
const job=(seconds)=>({name:'validate',status:'completed',conclusion:'success',started_at:'2026-12-01T00:00:00Z',completed_at:new Date(Date.parse('2026-12-01T00:00:00Z')+seconds*1000).toISOString()});
test('stop only optional maintenance at 80% or unknown scope',()=>{
 assert.equal(monthlyRepairDecision({jobs:[job(660)],protection:true,artifactBytes:1024}).allow,true);
 assert.equal(monthlyRepairDecision({jobs:[job(661)],protection:true,artifactBytes:1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(720)],protection:true,artifactBytes:1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(1)],protection:false,artifactBytes:1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(1)],protection:true}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(1)],protection:true,artifactBytes:40*1024*1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[],protection:true,artifactBytes:0}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[{...job(1),status:'in_progress'}],protection:true,artifactBytes:1}).allow,false);
});
test('usage excludes skipped timestamps and reports rounded minutes without billing claims',()=>{
 const skipped={...job(0),name:'monthly-repair',conclusion:'skipped',started_at:'2026-12-01T00:00:01Z',completed_at:'2026-12-01T00:00:00Z'};
 assert.deepEqual(completedRunnerUsage([job(61),{...job(1),name:'browser-smoke'},skipped,{...job(12),name:'monthly-report',status:'in_progress'}]),{state:'OBSERVED',seconds:62,billedMinuteEstimate:3,count:2});
 assert.equal(completedRunnerUsage([{...job(0),completed_at:'2026-11-30T00:00:00Z'}]).state,'UNVERIFIED');
 assert.equal(completedRunnerUsage([skipped]).state,'UNVERIFIED');
});
