import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {structuredMaterial} from '../public/recipes.mjs';
import {rgb,shadePBRSphere} from '../public/engine.mjs';
import {MaterialProject} from '../public/project.mjs';
import {png16} from '../public/codecs.mjs';
import {zipBlobs} from '../public/highres.mjs';
import {inspectExportZIP} from './export-integrity.mjs';
import {encodePNG} from './preview-png.mjs';
const binary=process.argv[2],root='materialize-cli-results',pin='807ca8663feb665b569919b03334e1ccc7753e7f';
assert.ok(binary&&path.isAbsolute(binary));
await fs.mkdir(root,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const decode=p=>{const raw=execFileSync(process.env.PYTHON||'python3',['-c','from PIL import Image; import sys,struct; im=Image.open(sys.argv[1]); im.load(); im=im.convert("RGBA"); sys.stdout.buffer.write(struct.pack("<II",*im.size)+im.tobytes())',p],{maxBuffer:8*1024*1024});return {width:raw.readUInt32LE(0),height:raw.readUInt32LE(4),data:new Uint8ClampedArray(raw.subarray(8))}};
const hashImage=im=>sha(encodePNG(im));
const report={schema:1,commit:process.env.GITHUB_SHA||null,reference:{name:'Materialize CLI (independent MIT reimplementation, not original Windows Materialize)',source:'https://github.com/maikramer/Materialize-CLI',commit:pin,license:'MIT'},state:'NOT_RUN',environment:'Mesa CPU Vulkan adapter requested; not real GPU',scope:'Three repetitions each on three original procedural base-color images, independent actual reference executable. Default algorithms/parameters and output channels differ; supplementary evidence only. No original Materialize or Vextrude PASS implied.',cases:[]};
const w=257,h=263;
try{
 for(const category of ['brick','stone','metal']){
  const dir=path.resolve(root,category);await fs.mkdir(dir,{recursive:true});
  const gen=structuredMaterial(category,w,h,42,0),input=rgb(w,h);
  input.data.set(gen.data); // Same RGBA pixels, no hidden height/metallic fields supplied to either product.
  const png=encodePNG(input),source=path.join(dir,'input.png');await fs.writeFile(source,png);
  const row={category,width:w,height:h,inputSHA256:sha(png),ours:[],reference:[]};report.cases.push(row);
  for(let rep=0;rep<3;rep++){
   const ours=path.join(dir,'ours-'+rep),ref=path.join(dir,'reference-'+rep);await fs.mkdir(ours);await fs.mkdir(ref);
   const start=performance.now(),project=new MaterialProject();project.newBase(input);project.recalculate(3);project.assertComplete();
   const maps=project.images(),files=[],entries=[];
   for(const [key,im] of Object.entries(maps)){
    const bytes=key==='height'?Buffer.from(await png16(im.heightField,w,h)):encodePNG(im);
    const p=path.join(ours,key+'.png');await fs.writeFile(p,bytes);const d=decode(p);assert.deepEqual([d.width,d.height],[w,h]);
    entries.push([key+'.png',new Blob([bytes])]);files.push({key,sha256:sha(bytes),width:d.width,height:d.height});
   }
   const zip=await zipBlobs(entries);await inspectExportZIP(zip,entries);const zb=Buffer.from(await zip.arrayBuffer());await fs.writeFile(path.join(ours,'material.zip'),zb);
   const elapsed=performance.now()-start;
   const normal=hashImage(maps.normal);project.lock('normal',true);project.recalculate(5);assert.equal(hashImage(project.images().normal),normal);
   project.lock('normal',false);project.recalculate(3);assert.equal(hashImage(project.images().normal),normal);project.assertComplete();
   row.ours.push({rep,elapsedMs:elapsed,files,zipSHA256:sha(zb),lockAndRestore:true});
   const t=performance.now();execFileSync(binary,[source,'-o',ref,'--format','png'],{timeout:120000,stdio:'pipe',env:{PATH:process.env.PATH,HOME:process.env.HOME,XDG_RUNTIME_DIR:process.env.XDG_RUNTIME_DIR||'/tmp',WGPU_BACKEND:'vulkan',VK_ICD_FILENAMES:process.env.VK_ICD_FILENAMES||'',LIBGL_ALWAYS_SOFTWARE:'1'}});const refElapsed=performance.now()-t;
   const refMaps={base:input},out=[];
   for(const key of ['height','normal','metallic','smoothness','edge','ao']){
    const p=path.join(ref,'input_'+key+'.png'),bytes=await fs.readFile(p),d=decode(p);assert.deepEqual([d.width,d.height],[w,h]);
    out.push({key,sha256:sha(bytes),width:d.width,height:d.height});
    if(key==='smoothness'){const rough=rgb(w,h);for(let i=0;i<d.data.length;i+=4)rough.data.set([255-d.data[i],255-d.data[i],255-d.data[i],255],i);refMaps.roughness=rough;}else if(key!=='edge')refMaps[key]=d;
   }
   row.reference.push({rep,elapsedMs:refElapsed,files:out});
   // Same local diagnostic renderer, reference smoothness converted to roughness.
   // Do not infer reference normal convention or claim physical equivalence.
   if(rep===0){await fs.writeFile(path.join(dir,'ours-sphere.png'),encodePNG(shadePBRSphere(maps,256,256)));await fs.writeFile(path.join(dir,'reference-sphere-assumed-gl.png'),encodePNG(shadePBRSphere(refMaps,256,256)));}
  }
  for(const kind of ['ours','reference'])row[kind+'RepeatStable']=row[kind].every(x=>JSON.stringify(x.files.map(y=>y.sha256))===JSON.stringify(row[kind][0].files.map(y=>y.sha256)));
 }
 report.state='OBSERVED_SUPPLEMENTAL_NOT_EQUIVALENT';
}catch(e){report.state='FAIL';report.error=String(e.stack||e);throw e}
finally{await fs.writeFile(root+'/report.json',JSON.stringify(report,null,2)+'\n')}
