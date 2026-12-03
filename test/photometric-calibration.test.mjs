import {test} from 'node:test';import assert from 'node:assert/strict';import {rgb} from '../public/engine.mjs';import {calibratedNormal,lightCalibration,syntheticFourLights} from '../public/photometric.mjs';
test('calibrated unequal exposures and light angles reconstruct known vector, with partial and invalid masks',()=>{const p={topAngle:38,rightAngle:50,bottomAngle:42,leftAngle:57,topGain:.8,rightGain:1.15,bottomGain:1.2,leftGain:.9},cal=lightCalibration(p),n=[.2,-.3,Math.sqrt(.87)],imgs=cal.map(q=>{const im=rgb(3,1),z=.38*q.relativeExposure*q.vector.reduce((s,v,i)=>s+v*n[i],0),val=Math.round(255*(z<=.0031308?12.92*z:1.055*z**(1/2.4)-.055));for(let i=0;i<3;i++)im.data.set([val,val,val,255],4*i);return im});imgs[0].data[7]=0;imgs[0].data[11]=0;imgs[1].data[11]=0;const r=calibratedNormal(imgs,p);assert.deepEqual(r.report.counts,{full:1,partial:1,invalid:1});assert.deepEqual([r.confidence.data[0],r.confidence.data[4],r.confidence.data[8]],[255,128,0]);assert.equal(r.out.data[11],0);for(let i=0;i<2;i++){const a=[0,1,2].map(k=>r.out.data[i*4+k]/127.5-1),d=a.reduce((s,v,j)=>s+v*n[j],0)/Math.hypot(...a);assert.ok(Math.acos(Math.min(1,d))*180/Math.PI<1.5)}});
test('manual integer alignment and image mapping crop common area; rejects degenerate input',()=>{const a=syntheticFourLights(48,32),p={rightDX:2,bottomDY:-3};const r=calibratedNormal(a,p);assert.deepEqual(r.report.crop,{x:0,y:3,width:46,height:29});assert.throws(()=>calibratedNormal(a,{topIndex:2}),/distinct/);assert.throws(()=>calibratedNormal(a,{topGain:0}),/exposure/);assert.throws(()=>calibratedNormal(a,{leftDX:128}),/insufficient/);assert.throws(()=>calibratedNormal(a.slice(0,3)),/exactly four/);const base=calibratedNormal(a,{lightSynthetic:true});assert.equal(base.report.counts.full,48*32);assert.ok(base.report.synthetic);assert.deepEqual(calibratedNormal([a[1],a[0],a[2],a[3]],{topIndex:2,rightIndex:1}).out.data,base.out.data)});

test('precise non-cardinal illumination and explicit linear encoding reconstruct independent normal',()=>{
 const p={topAngle:41,topAzimuth:78,rightAngle:52,rightAzimuth:12,bottomAngle:12,bottomAzimuth:250,leftAngle:47,leftAzimuth:166,topGain:.6,rightGain:1.1,bottomGain:1.2,leftGain:.9,lightEncoding:'linear'};
 const n=[.14,-.19,Math.sqrt(1-.14**2-.19**2)],cal=lightCalibration(p);
 const imgs=cal.map(q=>{const im=rgb(5,3),d=q.vector.reduce((a,v,j)=>a+v*n[j],0);const x=Math.round(255*.38*q.relativeExposure*d);for(let i=0;i<15;i++)im.data.set([x,x,x,255],4*i);return im});
 const r=calibratedNormal(imgs,p);assert.equal(r.report.counts.full,15);assert.equal(r.report.intensityEncoding,'linear');assert.equal(r.report.calibration[0].azimuthDegrees,78);assert.ok(r.report.normalEquationCondition<400);
 const v=[0,1,2].map(k=>r.out.data[k]/127.5-1);const dot=v.reduce((s,x,i)=>s+x*n[i],0)/Math.hypot(...v);assert.ok(Math.acos(Math.min(1,dot))*180/Math.PI<2);
 const a=syntheticFourLights(20,16);assert.throws(()=>calibratedNormal(a,{topAngle:0,rightAngle:0,bottomAngle:0,leftAngle:0}),/poorly conditioned/);
 assert.throws(()=>calibratedNormal(a,{lightEncoding:'unknown'}),/encoding/);assert.throws(()=>lightCalibration({rightAzimuth:361}),/azimuth/);
});
test('independently measured black levels correct additive camera pedestal before exposure normalization',()=>{
 const p={lightEncoding:'linear',topGain:.8,rightGain:1.15,bottomGain:.9,leftGain:1.2,topBlack:.075,rightBlack:.012,bottomBlack:.018,leftBlack:.068};
 const n=[.24,-.29,Math.sqrt(1-.24**2-.29**2)],cal=lightCalibration(p);
 const imgs=cal.map(q=>{const im=rgb(5,3),z=.38*q.relativeExposure*q.vector.reduce((s,v,i)=>s+v*n[i],0)+q.linearBlackLevel,val=Math.round(z*255);for(let i=0;i<15;i++)im.data.set([val,val,val,255],i*4);return im});
 const angle=r=>{const a=[0,1,2].map(j=>r.out.data[j]/127.5-1),d=a.reduce((s,v,j)=>s+v*n[j],0)/Math.hypot(...a);return Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI};
 const corrected=calibratedNormal(imgs,p),uncorrected=calibratedNormal(imgs,{...p,topBlack:0,rightBlack:0,bottomBlack:0,leftBlack:0});
 assert.equal(corrected.report.counts.full,15);assert.ok(angle(corrected)<1.5);assert.ok(angle(corrected)<angle(uncorrected));
 assert.equal(corrected.report.calibration[0].linearBlackLevel,.075);
 const blank=imgs.map(()=>rgb(1,1));for(let k=0;k<4;k++){const v=Math.round(cal[k].linearBlackLevel*255);blank[k].data.set([v,v,v,255])}
 const rejected=calibratedNormal(blank,p);assert.equal(rejected.report.counts.invalid,1);assert.equal(rejected.out.data[3],0);
 assert.throws(()=>lightCalibration({topBlack:.21}),/black level/);
 const example=syntheticFourLights(20,16);assert.deepEqual(calibratedNormal(example).out.data,calibratedNormal(example,{topBlack:0,rightBlack:0,bottomBlack:0,leftBlack:0}).out.data);
});
