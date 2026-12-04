import fs from 'node:fs/promises';
const APPROVAL='docs/mobile-device-waiver-20261204.md';
export function checkMobileWaiver(release,fingerprint,bundle,approvalExists){
 const a=release?.evidence?.operatorMobileWaiver20261204;
 if(!a)return false;
 if(a.state!=='WAIVED_BY_OPERATOR'||a.approvedAt!=='2026-12-04'||a.approvalEvidence!==APPROVAL||!approvalExists||a.operatorReply!=='Android 和 iOS 真机测试算了，这个算通过了，还有其他什么问题吗'||a.sourceFingerprint!==fingerprint||!(/^[a-f0-9]{64}$/).test(fingerprint||'')||a.physicalTestState!=='NOT_RUN'||a.desktopGPUWaived!==false||a.physicalCertification!==false||JSON.stringify(a.platforms)!==JSON.stringify(['Android','iOS'])||release.states.physicalMobile!=='NOT_RUN')return false;
 return ['firefox','webkit'].every(key=>{
  const q=bundle?.bundle?.[key],v=q?.report;
  return q?.run===47278961454&&v?.state==='PASS_HOSTED_FULL_BUNDLE_NOT_PHYSICAL_DEVICE'&&v.after?.workers===0&&v.after?.urls===0&&v.cases?.length===2&&v.cases.every(x=>x.repeatStable===true&&x.runs?.length===3&&x.runs.every(y=>y.maps?.length===7&&y.maps.every(z=>z.payloadVerified===true)&&y.maps.find(z=>z.key==='height')?.bitDepth===16));
 });
}
export async function mobileWaiverApproved(release,fingerprint){
 if(!release?.evidence?.operatorMobileWaiver20261204)return false;
 try{await fs.access(APPROVAL);return checkMobileWaiver(release,fingerprint,JSON.parse(await fs.readFile('reports/four-task-deep-acceptance-20261204.json','utf8')),true)}catch{return false}
}
