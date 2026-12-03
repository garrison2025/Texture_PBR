import {test} from 'node:test';import assert from 'node:assert/strict';import {rgb,seamScore} from '../public/engine.mjs';import {edgeBalance,correctionMetrics} from '../public/edge-balance.mjs';import {zoomPreview} from '../public/display-image.mjs';
test('adaptive edge correction never increases raw wrap error, preserves center and alpha on a high-frequency color field',()=>{const im=rgb(103,79);for(let y=0;y<79;y++)for(let x=0;x<103;x++){const a=Math.round(115+42*Math.sin(x*1.3+y*.4)+36*x/102);im.data.set([a,Math.min(255,a+15),Math.max(0,a-20),y===10?160:255],(y*103+x)*4)}const o=edgeBalance(im,.15),m=correctionMetrics(im,o,.15);assert.ok(seamScore(o)<=seamScore(im));assert.equal(m.interiorMeanAbsoluteRGBChange,0);assert.equal(m.alphaMismatch,0);assert.deepEqual(o.data,edgeBalance(im,.15).data)});
test('diagnostic crop samples the selected normalized source region and never changes source bytes',()=>{const im=rgb(16,8);for(let y=0;y<8;y++)for(let x=0;x<16;x++)im.data.set([x,y,0,255],(y*16+x)*4);const a=zoomPreview(im,4,1,0);assert.deepEqual([a.width,a.height],[4,2]);assert.deepEqual([...a.data.slice(0,4)],[12,0,0,255]);assert.deepEqual([...im.data.slice(0,4)],[0,0,0,255]);assert.throws(()=>zoomPreview(im,3),/Invalid/);});

test('compact correction is Pareto-safe compared with the original edge-balance algorithm on deterministic gradients and texture fields',()=>{
 for(const [w,h] of [[73,99],[251,193],[512,128],[8,8]])for(const seed of [17,91]){
  const im=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const q=Math.round(110+36*Math.sin(x*.8+y*.3+seed)+23*Math.cos(y*.7-x*.21)+45*x/(w-1)),i=(y*w+x)*4;im.data.set([q,Math.min(255,q+12),Math.max(0,q-19),y===5?180:255],i)}
  const saved=im.data.slice(),baseline=edgeBalance(im,.15,true),current=edgeBalance(im,.15),old=correctionMetrics(im,baseline),now=correctionMetrics(im,current);
  assert.ok(seamScore(current)<=seamScore(baseline));assert.ok(now.meanInteriorGradientChange<=old.meanInteriorGradientChange);assert.equal(now.interiorMeanAbsoluteRGBChange,0);assert.equal(now.alphaMismatch,0);assert.deepEqual(im.data,saved);assert.deepEqual(edgeBalance(im,.15).data,current.data);
 }
});
