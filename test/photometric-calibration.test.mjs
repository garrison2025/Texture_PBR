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

test('subpixel linear-luminance registration improves a displaced independent analytic surface without inventing edge samples',()=>{
 const w=64,h=48,p={lightEncoding:'linear',rightDX:2.35,bottomDY:-1.6,leftDX:-.75,leftDY:.55},cal=lightCalibration(p);
 const truth=(x,y)=>{const nx=.24*Math.sin(x*.19),ny=.21*Math.cos(y*.23);return [nx,ny,Math.sqrt(1-nx*nx-ny*ny)]};
 const imgs=cal.map(q=>{const im=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const xx=x-q.offset[0],yy=y-q.offset[1],n=truth(xx,yy),z=Math.round(255*(.39+.06*Math.sin(xx*.15+yy*.12))*q.vector.reduce((a,v,i)=>a+v*n[i],0));im.data.set([z,z,z,255],(y*w+x)*4)}return im});
 const r=calibratedNormal(imgs,p),bad=calibratedNormal(imgs,{...p,rightDX:0,bottomDY:0,leftDX:0,leftDY:0});assert.deepEqual(r.report.crop,{x:1,y:2,width:60,height:45});assert.equal(r.report.registration.fractional,true);assert.equal(r.report.counts.full,60*45);
 function error(q){let total=0,N=0;const {x,y,width,height}=q.report.crop;for(let j=0;j<height;j++)for(let i=0;i<width;i++){const k=(j*width+i)*4;if(!q.out.data[k+3])continue;const n=truth(x+i,y+j),v=[0,1,2].map(c=>q.out.data[k+c]/127.5-1);total+=Math.acos(Math.max(-1,Math.min(1,n.reduce((a,z,c)=>a+z*v[c],0)/Math.hypot(...v))))*180/Math.PI;N++}return total/N}
 assert.ok(error(r)<1.2);assert.ok(error(r)<error(bad)*.5);
 // A contributing clipped texel must not become valid through averaging.
 imgs[1].data.set([255,255,255,255],((12)*w+12)*4);
 const q=calibratedNormal(imgs,p);assert.ok(q.report.rejectionReasons.right.clipped>0);
 const strict=calibratedNormal(imgs,{...p,lightRequireFour:true});assert.equal(strict.report.counts.partial,0);assert.ok(strict.report.strictRejected>0);assert.equal(strict.report.minimumObservations,4);
});

test('original grayscale16 samples survive a four-light solve and retain sub-8-bit intensity differences',()=>{
 const p={lightEncoding:'linear'},cal=lightCalibration(p),normal=[.018,-.015,Math.sqrt(1-.018**2-.015**2)],imgs=cal.map(q=>{
  const im=rgb(8,4),v=.035*q.vector.reduce((s,a,j)=>s+a*normal[j],0),code=Math.round(v*65535);
  im.heightField=new Float32Array(32).fill(code/65535);
  const b=Math.round(code/65535*255);for(let i=0;i<32;i++)im.data.set([b,b,b,255],i*4);
  return im
 });
 const r=calibratedNormal(imgs,p),old=calibratedNormal(imgs.map(({heightField,...im})=>im),p);
 const err=q=>{const v=[0,1,2].map(i=>q.out.data[i]/127.5-1);return Math.acos(Math.max(-1,Math.min(1,v.reduce((s,x,j)=>s+x*normal[j],0)/Math.hypot(...v))))*180/Math.PI};
 assert.equal(r.report.sourceSampleBitDepth,16);assert.equal(r.report.counts.full,32);
 assert.ok(err(r)<.5);assert.ok(err(r)<err(old));
 assert.throws(()=>calibratedNormal([imgs[0],...imgs.slice(1).map(({heightField,...im})=>im)],p),/Do not mix/);
 assert.throws(()=>calibratedNormal(imgs,{...p,lightChannel:'green'}),/grayscale/);
});
test('fixed calibrated color channel excludes unrelated clipped channels and counts every invalid outcome',()=>{
 const p={lightEncoding:'linear'},n=[.2,-.17,Math.sqrt(1-.2**2-.17**2)],imgs=lightCalibration(p).map(q=>{const a=rgb(3,1),g=Math.round(255*.35*q.vector.reduce((s,v,i)=>s+v*n[i],0));for(let i=0;i<3;i++)a.data.set([255,g,70,255],4*i);return a});
 const l=calibratedNormal(imgs,p);assert.equal(l.report.counts.invalid,3);assert.equal(l.report.invalidReasons.insufficientOrIllConditioned,3);
 const g=calibratedNormal(imgs,{...p,lightChannel:'green'});assert.equal(g.report.counts.full,3);assert.equal(g.report.intensityChannel,'green');
 const v=[0,1,2].map(i=>g.out.data[i]/127.5-1);assert.ok(Math.acos(Math.min(1,v.reduce((s,x,i)=>s+x*n[i],0)/Math.hypot(...v)))*180/Math.PI<1.5);
 imgs[0].data[7]=0;imgs[0].data[11]=0;imgs[1].data[11]=0;
 const q=calibratedNormal(imgs,{...p,lightChannel:'green',lightRequireFour:true});assert.equal(q.report.counts.invalid,2);assert.equal(q.report.invalidReasons.strictFourRequired,1);assert.equal(Object.values(q.report.invalidReasons).reduce((a,b)=>a+b,0),q.report.counts.invalid);
});

test('exposure-weighted solve matches independently known additive-noise model and does not relax rejection',()=>{
 const p={lightEncoding:'linear',topGain:.28,rightGain:1.8,bottomGain:1.8,leftGain:1.8},n=[.12,.23,Math.sqrt(1-.12**2-.23**2)],cal=lightCalibration(p),imgs=cal.map((q,k)=>{const im=rgb(1,1),v=Math.round(255*(.35*q.relativeExposure*q.vector.reduce((s,x,j)=>s+x*n[j],0)+(k===0?.01:0)));im.data.set([v,v,v,255]);return im});
 const a=calibratedNormal(imgs,p),b=calibratedNormal(imgs,{...p,lightWeighting:'measured'}),err=r=>{assert.equal(r.out.data[3],255);const v=[0,1,2].map(i=>r.out.data[i]/127.5-1);return Math.acos(Math.max(-1,Math.min(1,v.reduce((s,x,j)=>s+x*n[j],0)/Math.hypot(...v))))};
 assert.ok(err(b)<err(a));assert.equal(b.report.lightWeighting,'measured');assert.ok(b.report.meanRelativeResidual<=.20);
 assert.throws(()=>calibratedNormal(imgs,{...p,lightWeighting:'auto-fit'}),/weighting/);
 const equal=syntheticFourLights(32,24);assert.deepEqual(calibratedNormal(equal).out.data,calibratedNormal(equal,{lightWeighting:'measured'}).out.data);
});
