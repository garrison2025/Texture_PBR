import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyRepairDecision} from '../scripts/monthly-budget.mjs';
const job=(seconds)=>({name:'validate',status:'completed',conclusion:'success',started_at:'2026-12-01T00:00:00Z',completed_at:new Date(Date.parse('2026-12-01T00:00:00Z')+seconds*1000).toISOString()});
test('stop only optional maintenance at 80% or unknown scope',()=>{
 assert.equal(monthlyRepairDecision({jobs:[job(719)],protection:true,artifactBytes:1024}).allow,true);
 assert.equal(monthlyRepairDecision({jobs:[job(720)],protection:true,artifactBytes:1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(1)],protection:false,artifactBytes:1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(1)],protection:true}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[job(1)],protection:true,artifactBytes:40*1024*1024}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[],protection:true,artifactBytes:0}).allow,false);
 assert.equal(monthlyRepairDecision({jobs:[{...job(1),status:'in_progress'}],protection:true,artifactBytes:1}).allow,false);
});