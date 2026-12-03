import {test} from 'node:test';import assert from 'node:assert/strict';import {rgb} from '../public/engine.mjs';import {edgeDiagnostics} from '../public/repair.mjs';
const make=(fn)=>{const im=rgb(64,48);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)im.data.set(fn(x,y),4*(y*im.width+x));return im};
test('constant field: zero wrap/gradient, undefined ratio, independent alpha',()=>{const im=make(()=>[120,70,20,255]),r=edgeDiagnostics(im,.1);assert.equal(r.stats.meanRGBJump,0);assert.equal(r.stats.horizontal.meanGradientResidual,0);assert.equal(r.stats.horizontal.relativeJump,null);assert.equal(r.stats.aboveThresholdFraction,0);assert.deepEqual(r.out.data.slice((10*64+10)*4,(10*64+10)*4+4),im.data.slice((10*64+10)*4,(10*64+10)*4+4))});
test('periodic sine can have a nonzero wrap step but a small continuation residual',()=>{const im=make((x,y)=>{const v=Math.round(128+70*Math.sin(2*Math.PI*x/64));return [v,v,v,255]});const {stats}=edgeDiagnostics(im,.1);assert.ok(stats.horizontal.meanRGBJump>0);assert.ok(stats.horizontal.meanGradientResidual<.005);assert.ok(stats.horizontal.relativeJump>.8&&stats.horizontal.relativeJump<1.2);assert.equal(stats.aboveThresholdFraction,0)});
test('directional ramp and independent alpha produce flagged samples and threshold response',()=>{const im=make((x,y)=>{const v=Math.round(x*80/63);return [v,v,v,y===0?200:255]});const lo=edgeDiagnostics(im,.1).stats,hi=edgeDiagnostics(im,.5).stats;assert.ok(lo.horizontal.meanRGBJump>.3);assert.ok(lo.horizontal.meanGradientResidual>.3);assert.ok(lo.vertical.meanAlphaJump>.2);assert.ok(lo.aboveThresholdFraction>hi.aboveThresholdFraction);assert.throws(()=>edgeDiagnostics(im,0),/Threshold/)});

import {seamSampleScore} from '../public/repair.mjs';
test('sub-8-bit scalar discontinuities are measured from original height samples, not identical preview RGB',()=>{
 const im=make(()=>[128,128,128,255]);im.heightField=new Float32Array(im.width*im.height).fill(32896/65535);for(let y=0;y<im.height;y++)im.heightField[y*im.width+im.width-1]=32912/65535;
 const r=edgeDiagnostics(im,.0001),delta=16/65535;
 assert.equal(r.stats.sampleDomain,'original-linear-scalar');assert.equal(r.stats.meanRGBJump,null);assert.equal(r.stats.horizontal.meanRGBJump,null);
 assert.ok(Math.abs(r.stats.horizontal.meanScalarJump-delta)<1e-7);assert.ok(r.stats.horizontal.meanGradientResidual>.0003);assert.equal(r.stats.horizontal.aboveThreshold,48);
 assert.ok(Math.abs(r.stats.meanSampleJump-delta*48/112)<1e-7);assert.ok(Math.abs(seamSampleScore(im)-r.stats.meanSampleJump)<1e-12);
 assert.equal(edgeDiagnostics({...im,heightField:undefined},.0001).stats.meanRGBJump,0);
 assert.equal(r.stats.previewBitDepth,8);assert.ok(!r.out.heightField);assert.equal(im.data[0],128);
 assert.throws(()=>edgeDiagnostics({...im,heightField:new Float32Array(3)}),/Invalid original scalar/);
});
