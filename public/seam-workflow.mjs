import {resizeTexture} from './resize.mjs';
import {edgeBalance} from './edge-balance.mjs';
import {seamless,seamScore} from './engine.mjs';
import {graphRepair,graphAligned,chooseOffset,offsetImage,patchBothPlanned,patchAligned} from './graph-repair.mjs';
import {overlapRepair,applyAlignedRepair} from './repair.mjs';
import {preprocessSeam,cropAligned} from './texture-preprocess.mjs';
export function repairCandidates(img,p={},images=[]){
 const prepared=preprocessSeam(img,p);
 const manual=(value,size)=>{const n=Number(value??0);if(!Number.isFinite(n)||!Number.isInteger(n)||Math.abs(n)>size)throw Error('Manual offset must be a whole pixel within the cropped dimension');return n};
 const offset=p.autoOffset?chooseOffset(prepared):{x:manual(p.seamOffsetX,prepared.width),y:manual(p.seamOffsetY,prepared.height)};
 const source=offsetImage(prepared,offset.x,offset.y),maps={},candidateErrors={};
 const run=(key,fn)=>{if(p.seamOnlySelected&&key!==(p.repairMode||'blend'))return;try{maps[key]=fn()}catch(e){candidateErrors[key]=String(e.message||e)}};
 run('blend',()=>{if(p.seamScalar&&source.heightField)throw Error('Fast blend cannot preserve this 16-bit scalar; choose patch, cut or structure');return seamless(source,p.blend)});
 run('edge-balance',()=>{if(p.seamScalar&&source.heightField)throw Error('Edge balance cannot preserve this 16-bit scalar; choose patch, cut or structure');return edgeBalance(source,p.blend)});
 let graph=null,structure=null,patch=null;
 run('cut',()=>{graph=graphRepair(source,p.blend);return graph.out});
 run('structure',()=>{if(source.width<8||source.height<8||source.width*source.height>4194304)throw Error('Structure repair needs 8px minimum and up to 4 MP');structure=overlapRepair(source,p.blend,'structure');return structure.out});
 run('patch',()=>{patch=patchBothPlanned(source,Math.min(.12,p.blend??.15));return patch.out});
 const selected=p.repairMode||'blend';
 if(!maps[selected])throw Error('Selected '+selected+' method unavailable: '+(candidateErrors[selected]||'unknown method')+'. Choose another method or adjust input dimensions.');
 let alignedMethod=null;
 if(images.length){
  if(!['cut','structure','patch'].includes(selected))throw Error('Multiple aligned maps require Graph cut, Gradient-aware overlap, or Local patch repair. Select one of those methods.');
  alignedMethod=selected;
  // Validate all original dimensions before any crop/offset so coordinate
  // correspondence cannot silently be lost.
  for(const [i,im] of images.entries()){
   if(im.width!==img.width||im.height!==img.height)throw Error('Aligned map '+(i+1)+' must match original image dimensions');
   const aligned=offsetImage(cropAligned(im,p),offset.x,offset.y),kind=i===0&&p.alignedNormal?'normal':'data';
   maps['aligned-'+(i+1)]=selected==='cut'?graphAligned(aligned,graph.plan,kind):selected==='structure'?applyAlignedRepair(aligned,structure.plan,kind):patchAligned(aligned,patch.plan,kind);
  }
 }
 return {out:maps[selected],extra:{maps,candidateErrors,score:seamScore(maps[selected]),originalScore:seamScore(img),offset,alignedMethod}};
}

export function repairWorkflow(img,p={},images=[]){
 const started=performance.now(),limit=Number(p.seamPreviewLimit??512),manual=(v,size)=>{const n=Number(v??0);if(!Number.isInteger(n)||Math.abs(n)>size)throw Error('Manual offset must be a whole pixel within the cropped dimension');return n};
 if(![128,256,512,0].includes(limit))throw Error('Invalid seam candidate size');
 if(!img||img.width*img.height>16777216)throw Error('Seam input exceeds 16 MP');
 for(const [i,im] of images.entries())if(im.width!==img.width||im.height!==img.height)throw Error('Aligned map '+(i+1)+' must match original image dimensions');
 if(p.seamScalar&&img.heightField&&p.equalize>0)throw Error('Lighting equalization cannot preserve a 16-bit scalar height field');
 const cropped=['cropLeft','cropRight','cropTop','cropBottom'].every(k=>Number(p[k]??0)===0)?img:cropAligned(img,p),w=cropped.width,h=cropped.height;
 if(p.seamStage==='full'){
  const x=manual(p.seamFullOffset?.x,w),y=manual(p.seamFullOffset?.y,h),method=p.repairMode||'blend';
  if(w*h>4194304){
   if(!['edge-balance','blend','cut','structure','patch'].includes(method)||images.length||cropped.heightField||p.seamScalar||p.equalize>0)throw Error('Above 4 MP, use one RGBA8 image without lighting equalization; aligned maps and 16-bit scalar repair remain limited to 4 MP');
   // At most 16 MP of single-map input. Offset is applied only once. The two
   // professional axis passes use native coordinates rather than transposition.
   // Estimate source + optional crop/offset + intermediate + output RGBA bytes.
   const bufferBytes=img.data.byteLength+(cropped!==img?cropped.data.byteLength:0)+(x||y?cropped.data.byteLength:0)+cropped.data.byteLength*(['cut','structure','patch'].includes(method)?2:1);
   if(bufferBytes>256*1024*1024)throw Error('Full repair exceeds the 256 MiB logical worker buffer budget; reduce crop/offset or input size');
   const source=x||y?offsetImage(cropped,x,y):cropped,offset={x,y};
   const out=method==='edge-balance'?edgeBalance(source,p.blend):method==='blend'?seamless(source,p.blend):method==='cut'?graphRepair(source,p.blend).out:method==='structure'?overlapRepair(source,p.blend,'structure').out:patchBothPlanned(source,Math.min(.12,p.blend??.15)).out;
   return {out,extra:{maps:{[method]:out},candidateErrors:{},score:seamScore(out),originalScore:seamScore(img),offset,alignedMethod:null,seamFull:{method,crop:[w,h],output:[out.width,out.height],offset,elapsedMs:performance.now()-started,sourcePixels:true,logicalWorkerRGBABytes:bufferBytes}}};
  }
  const q=repairCandidates(img,{...p,autoOffset:false,seamOffsetX:x,seamOffsetY:y,seamOnlySelected:true},images);
  q.extra.seamFull={method,crop:[w,h],output:[q.out.width,q.out.height],offset:{x,y},elapsedMs:performance.now()-started,sourcePixels:true};return q;
 }
 if(!limit||Math.max(w,h)<=limit){
  if(w*h>4194304)throw Error('Direct seam computation limited to 4 MP; use bounded candidate preview or explicitly crop');
  return repairCandidates(img,p,images);
 }
 const W=Math.max(1,Math.round(w*limit/Math.max(w,h))),H=Math.max(1,Math.round(h*limit/Math.max(w,h)));
 const prepared=p.equalize>0?preprocessSeam(img,p):cropped,small=resizeTexture(prepared,{width:W,height:H,fit:'stretch',kind:prepared.heightField?'height':'color'}).image;
 const offset=p.autoOffset?chooseOffset(small):{x:Math.round(manual(p.seamOffsetX,w)*W/w),y:Math.round(manual(p.seamOffsetY,h)*H/h)};
 const fullOffset=p.autoOffset?{x:Math.round(offset.x*w/W),y:Math.round(offset.y*h/H)}:{x:manual(p.seamOffsetX,w),y:manual(p.seamOffsetY,h)};
 const q=repairCandidates(small,{...p,cropLeft:0,cropRight:0,cropTop:0,cropBottom:0,equalize:0,autoOffset:false,seamOffsetX:offset.x,seamOffsetY:offset.y},[]);
 q.extra.seamPreview={crop:[w,h],preview:[W,H],previewOffset:offset,fullOffset,elapsedMs:performance.now()-started,alignedCount:images.length,sourcePixels:false};
 return q;
}
