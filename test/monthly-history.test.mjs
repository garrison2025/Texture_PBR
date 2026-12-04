import test from 'node:test';
import assert from 'node:assert/strict';
import {previousMonthlySuccess} from '../scripts/monthly-history.mjs';
const r=(id,event='schedule',conclusion='success')=>({id,event,conclusion,status:'completed',head_branch:'main',head_sha:'a'.repeat(40),updated_at:'2026-12-01T00:10:00Z'});
const j={name:'monthly-report',status:'completed',conclusion:'success',completed_at:'2026-12-01T00:09:00Z'};
test('preserve prior actual success, exclude push/failed/current/skipped reports',()=>{
 const rows=[r(1),r(2,'push'),r(3,'schedule','failure'),r(4),r(5,'workflow_dispatch')];
 const out=previousMonthlySuccess(rows,id=>id===1?[j]:[{...j,conclusion:'skipped'}],5,'2026-12-04T00:00:00Z');
 assert.equal(out.at,j.completed_at);assert.equal(out.run,1);
 assert.equal(previousMonthlySuccess([],()=>[],5,'2026-12-04T00:00:00Z').state,'NO_VERIFIED_PREVIOUS_SUCCESS');
});
