import {test} from 'node:test';import assert from 'node:assert/strict';
import {endGrainField} from '../public/material-shapes.mjs';
import {hash} from '../public/engine.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
test('end-grain field contains nested radial growth coordinates rather than a linear winding, and wraps both axes',()=>{
 for(const seed of [42,137]){
  const cx=.15+.16*hash(3,7,seed),cy=.20+.16*hash(9,7,seed);
  const center=endGrainField(cx,cy,seed),near=endGrainField(cx+.09,cy,seed),far=endGrainField(cx+.20,cy,seed),other=endGrainField(cx,cy+.20,seed);
  assert.ok(center.ringRadius<.04);assert.ok(near.ringRadius>center.ringRadius+.03);assert.ok(far.ringRadius>near.ringRadius+.045);assert.ok(other.ringRadius>near.ringRadius+.045);
  assert.ok(Math.abs(far.ringRadius-other.ringRadius)<.05);assert.ok(far.ringPhase>near.ringPhase+1.4);
  for(const [u,v] of [[.13,.78],[.49,.17],[.94,.95],[cx+.13,cy+.15]]){const a=endGrainField(u,v,seed);for(const b of [endGrainField(u+1,v,seed),endGrainField(u,v+1,seed)])for(const k of ['grain','split','ringRadius','ringPhase'])assert.ok(Math.abs(a[k]-b[k])<1e-8,k)}
  const im=structuredMaterial('wood',96,112,seed,2),maps=structuredMaps(im);assert.equal(Object.keys(maps).length,6);assert.ok(im.heightField.every(x=>x>=0&&x<=1));assert.ok(im.radialGrowth.nominalCenterPitchMm>0);
 }
});
