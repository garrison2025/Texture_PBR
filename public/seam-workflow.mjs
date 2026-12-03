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
 const run=(key,fn)=>{try{maps[key]=fn()}catch(e){candidateErrors[key]=String(e.message||e)}};
 run('blend',()=>seamless(source,p.blend));
 run('edge-balance',()=>edgeBalance(source,p.blend));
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
