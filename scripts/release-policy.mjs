// User-approved 2026-12-02 policy amendment: only the four actual-engine
// observations are non-blocking. Export correctness is mandatory.
import assert from 'node:assert/strict';
export const OPTIONAL_ENGINE_IMPORTS=Object.freeze(['unityStandard','unityURP','unityHDRP','unreal']);
export const REQUIRED_STATES=Object.freeze(['materialNumerical','materialVisual','coreCompetitors','US108SERP','productionHttpsIsolation','productionRollback','physicalMobile','webkit','phaser','engineExportContract','rightsReview']);
export function classifyReleaseStates(states){
 assert.ok(states&&typeof states==='object'&&!Array.isArray(states));
 const problems=[],advisories=[];
 for(const key of REQUIRED_STATES)if(states[key]!=='PASS')problems.push(key+': '+(states[key]??'MISSING'));
 for(const key of OPTIONAL_ENGINE_IMPORTS){
  const state=states[key];
  assert.ok(['PASS','NOT_RUN','BLOCKED','FAIL'].includes(state),'Invalid or missing actual engine status: '+key);
  if(state!=='PASS')advisories.push(key+': '+state+' (P1 actual import; not a verified engine compatibility claim)');
 }
 for(const [key,value] of Object.entries(states))if(!REQUIRED_STATES.includes(key)&&!OPTIONAL_ENGINE_IMPORTS.includes(key)&&value!=='PASS')problems.push(key+': '+value);
 return {problems,advisories};
}
