import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {rgb,tile,seamScore} from '../public/engine.mjs';
import {edgeBalance,correctionMetrics} from '../public/edge-balance.mjs';
import {edgeDiagnostics} from '../public/repair.mjs';
import {repairWorkflow} from '../public/seam-workflow.mjs';
import {decodeRGBA8} from '../public/codecs.mjs';
import {encodePNG} from './preview-png.mjs';
const out='seam-gegl-results',root='retrieved-seam',hash=b=>createHash('sha256').update(b).digest('hex');
await fs.mkdir(out,{recursive:true});
const manifest=JSON.parse(await fs.readFile('reports/photoderived-imgonline-20261203.json','utf8'));
const report={schema:1,commit:process.env.GITHUB_SHA,reference:'GEGL tile-seamless (GIMP filter), independent executable; no reference source distributed',version:execFileSync('dpkg-query',['-W','gegl'],{encoding:'utf8'}).trim(),scope:'Actual photo-derived crops (CC0), controlled broken image, existing tools/options only. Not raw self-captured photo or original restricted competitors. Metrics not perceptual equivalence.',rows:[],state:'NOT_RUN'};
const decode=p=>{const bytes=execFileSync('/usr/bin/python3',['-c','from PIL import Image;import sys,struct;im=Image.open(sys.argv[1]).convert("RGBA");sys.stdout.buffer.write(struct.pack("<II",*im.size)+im.tobytes())',p],{maxBuffer:16*1024*1024});return {width:bytes.readUInt32LE(0),height:bytes.readUInt32LE(4),data:new Uint8ClampedArray(bytes.subarray(8))}};
const score=(source,im)=>{const same=im.width===source.width&&im.height===source.height;const d=edgeDiagnostics(im,.1).stats;return {outputSize:[im.width,im.height],equalCoordinates:same,wrap:seamScore(im),residual:d.horizontal.meanGradientResidual+d.vertical.meanGradientResidual,...(same?correctionMetrics(source,im):{coordinateComparison:'NOT_COMPARABLE_CROPPED_OVERLAP'})}};
try{
 const broken=rgb(127,83);for(let y=0;y<83;y++)for(let x=0;x<127;x++){let g=x>=119?200:100;broken.data.set([g,g,g,y>=76?128:255],(y*127+x)*4)}
 const d=edgeDiagnostics(broken,.1),repeated=tile(broken,3,2);assert.equal(d.stats.horizontal.aboveThreshold,83);assert.equal(d.stats.vertical.aboveThreshold,127);assert.deepEqual([repeated.width,repeated.height],[381,166]);for(let y=0;y<166;y++)for(let x=0;x<381;x++){const a=(y*381+x)*4,b=((y%83)*127+x%127)*4;assert.deepEqual(repeated.data.subarray(a,a+4),broken.data.subarray(b,b+4))}
 await fs.writeFile(out+'/broken-input.png',encodePNG(broken));await fs.writeFile(out+'/broken-heatmap.png',encodePNG(d.out));await fs.writeFile(out+'/broken-tiled.png',encodePNG(repeated));report.broken={stats:d.stats,tile:[381,166],exactPixels:true};
 for(const fixture of manifest.records){
 const category=fixture.category,bytes=await fs.readFile(path.join(root,'photoderived-'+category,'imgonline-photo-results',category,'input.png'));assert.equal(hash(bytes),fixture.inputSHA256);const src=await decodeRGBA8(bytes);assert.ok(src);const input=path.resolve(out,category+'-input.png');await fs.writeFile(input,bytes);
 const row={category,inputSHA256:hash(bytes),source:score(src,src),default:score(src,edgeBalance(src)),candidates:[],reference:[]};report.rows.push(row);
 for(const band of [.08,.10,.12,.15,.18,.21,.24,.30]){const im=edgeBalance(src,band);const m=score(src,im);row.candidates.push({band,...m,sha256:hash(encodePNG(im))});}
 const base=row.default;const eligible=row.candidates.filter(x=>x.wrap<=base.wrap&&x.residual<=base.residual&&x.meanInteriorGradientChange<base.meanInteriorGradientChange&&x.alphaMismatch===0&&x.interiorMeanAbsoluteRGBChange===0).sort((a,b)=>a.meanInteriorGradientChange-b.meanInteriorGradientChange);row.recommendedExistingBand=eligible[0]?.band??.15;
 const chosen=edgeBalance(src,row.recommendedExistingBand);await fs.writeFile(out+'/'+category+'-selected.png',encodePNG(chosen));await fs.writeFile(out+'/'+category+'-selected-3x3.png',encodePNG(tile(chosen,3,3)));
 for(let i=0;i<3;i++){
 const t=performance.now(),local=repairWorkflow(src,{seamPreviewLimit:0,repairMode:'structure',blend:row.recommendedExistingBand},[]);const elapsedMs=performance.now()-t;for(const key of ['blend','cut','structure','patch'])assert.ok(local.extra.maps[key],key);if(i===0)for(const key of ['blend','cut','structure','patch'])await fs.writeFile(out+'/'+category+'-'+key+'.png',encodePNG(local.extra.maps[key]));(row.workflow??=[]).push({elapsedMs,maps:Object.fromEntries(Object.entries(local.extra.maps).map(([k,v])=>[k,{...score(src,v),sha256:hash(encodePNG(v))}]))});
 const file=path.resolve(out,category+'-gegl-'+i+'.png'),start=performance.now();execFileSync('gegl',[input,'-o',file,'--','gegl:tile-seamless'],{timeout:60000,stdio:'pipe'});const elapsed=performance.now()-start;const ref=decode(file);assert.deepEqual([ref.width,ref.height],[src.width,src.height]);row.reference.push({elapsedMs:elapsed,sha256:hash(await fs.readFile(file)),...score(src,ref)});if(i===0)await fs.writeFile(out+'/'+category+'-gegl-3x3.png',encodePNG(tile(ref,3,3)));
 }
 }
 assert.equal(report.rows.length,5);report.state='OBSERVED_SUPPLEMENTAL';
}catch(e){report.state='FAIL';report.error=String(e.stack||e);throw e}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))}
