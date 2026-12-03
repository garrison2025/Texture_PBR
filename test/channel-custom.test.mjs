import {test} from 'node:test';import assert from 'node:assert/strict';import {rgb} from '../public/engine.mjs';import {customChannels} from '../public/channel-custom.mjs';import {splitChannels} from '../public/advanced.mjs';import {pngRGBA8,decodeRGBA8} from '../public/codecs.mjs';
test('custom RGBA source mappings preserve every byte including hidden transparent colors',async()=>{
 const a=rgb(2,1);a.data.set([13,87,231,0,9,78,66,37]);const sources=Array.from('RGBA',c=>({source:'1:'+c}));const b=customChannels([a],2,1,sources);assert.deepEqual(b.data,a.data);assert.deepEqual((await decodeRGBA8(await pngRGBA8(b))).data,a.data);
 const split=Object.values(splitChannels(b));for(let i=0;i<2;i++)for(let c=0;c<4;c++)assert.equal(split[c].data[i*4],a.data[i*4+c]);
 const packed=customChannels(split,2,1,Array.from({length:4},(_,i)=>({source:(i+1)+':R'})));assert.deepEqual(packed.data,a.data);
});
test('arbitrary source ordering, constants and missing source failures',()=>{
 const a=rgb(1,1),b=rgb(1,1);a.data.set([13,87,231,5]);b.data.set([71,22,33,44]);
 const m=[{source:'2:B'},{source:'1:A'},{source:'constant',constant:173},{source:'1:G'}];
 assert.deepEqual([...customChannels([a,b],1,1,m).data],[33,5,173,87]);
 assert.throws(()=>customChannels([a],1,1,m),/missing/);
 assert.throws(()=>customChannels([a,rgb(2,2)],1,1,m),/dimensions/);
 assert.throws(()=>customChannels([a,b],1,1,m.map((x,i)=>i===2?{source:'constant',constant:256}:x)),/integer/);
});
