import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyHealth,notificationPlan,applyNotice} from '../scripts/monthly-notification.mjs';
const good={validate:'success',browser:'success',online:'success',repair:'skipped',mainProtection:'PROTECTED',budgetState:'WITHIN_RUN_TARGET'};
test('monthly technical health fails closed on required checks and budget, branch protection is advisory',()=>{
 assert.equal(monthlyHealth(good),true);
 assert.equal(monthlyHealth({...good,mainProtection:'UNPROTECTED'}),true);assert.equal(monthlyHealth({...good,mainProtection:'UNVERIFIED'}),true);
 for(const k of Object.keys(good)){assert.equal(monthlyHealth({...good,[k]:undefined}),false,k);assert.equal(monthlyHealth({...good,[k]:'failure'}),false,k)}
});
test('exact issue dedup, recovery and duplicate rejection',()=>{
 const title='Monthly texture audit requires attention',one={title,state:'open',number:4};
 assert.deepEqual(notificationPlan([],title,false),{action:'create'});
 assert.deepEqual(notificationPlan([one],title,false),{action:'comment',number:4});
 assert.deepEqual(notificationPlan([one],title,true),{action:'close',number:4});
 assert.deepEqual(notificationPlan([],title,true),{action:'none'});
 assert.deepEqual(notificationPlan([{...one,pull_request:{}}],title,false),{action:'create'});
 assert.throws(()=>notificationPlan([one,{...one,number:8}],title,false),/Duplicate/);
});
test('notification adapter invokes scoped gh operations without search indexing',()=>{
 const title='Test',repo='owner/project',calls=[],run=args=>{calls.push(args);return args[0]==='api'?JSON.stringify([[{title,state:'open',number:7}]]):'ok'};
 assert.equal(applyNotice({repo,title,healthy:false,body:'test'},run).action,'comment');
 assert.deepEqual(calls[1],['issue','comment','7','--repo',repo,'--body','test']);
});
