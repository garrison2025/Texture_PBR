// Operator-approved actual-engine advisory and scoped Android/iOS waiver.
// Physical observations remain truthful; export and other P0 gates remain mandatory.
import assert from 'node:assert/strict';
export const OPTIONAL_ENGINE_IMPORTS=Object.freeze(['unityStandard','unityURP','unityHDRP','unreal']);
export const REQUIRED_STATES=Object.freeze(['materialNumerical','materialVisual','coreCompetitors','US108SERP','productionHttpsIsolation','productionRollback','physicalMobile','webkit','phaser','engineExportContract','rightsReview']);
export function classifyReleaseStates(states,{mobileWaiverApproved=false,practicalCloseoutApproved=false}={}){
 assert.ok(states&&typeof states==='object'&&!Array.isArray(states));
 const problems=[],advisories=[];
 for(const key of REQUIRED_STATES){
  if(key==='US108SERP'&&states[key]==='NOT_RUN'&&practicalCloseoutApproved){advisories.push('US108SERP: NOT_RUN (full current US ranking review waived by operator; historical data only)');continue;}
  if(key==='physicalMobile'&&states[key]==='NOT_RUN'&&mobileWaiverApproved){advisories.push('physicalMobile: NOT_RUN (Android/iOS physical-device acceptance waived by operator; hosted evidence only)');advisories.push('physicalDesktopGPU: NOT_RUN (P1 real desktop browser/adapter performance remains unverified; '+(practicalCloseoutApproved?'optional under approved closeout':'not waived')+')');continue;}
  if(states[key]!=='PASS')problems.push(key+': '+(states[key]??'MISSING'));
 }
 for(const key of OPTIONAL_ENGINE_IMPORTS){
  const state=states[key];
  assert.ok(['PASS','NOT_RUN','BLOCKED','FAIL'].includes(state),'Invalid or missing actual engine status: '+key);
  if(state!=='PASS')advisories.push(key+': '+state+' (P1 actual import; not a verified engine compatibility claim)');
 }
 for(const [key,value] of Object.entries(states))if(!REQUIRED_STATES.includes(key)&&!OPTIONAL_ENGINE_IMPORTS.includes(key)&&value!=='PASS')problems.push(key+': '+value);
 return {problems,advisories};
}
