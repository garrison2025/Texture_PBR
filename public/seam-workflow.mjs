import {resizeTexture} from './resize.mjs';
import {edgeBalance} from './edge-balance.mjs';
import {seamless} from './engine.mjs';
import {graphRepair,graphAligned,chooseOffset,offsetImage,patchBothPlanned,patchAligned} from './graph-repair.mjs';
import {overlapRepair,applyAlignedRepair,seamSampleScore} from './repair.mjs';
import {preprocessSeam,cropAligned,cropBounds} from './texture-preprocess.mjs';
const professional=['cut','structure','patch'];
const bytes=im=>im.data.byteLength+(im.heightField?.byteLength||0);
const croppedBytes=(im,pixels)=>pixels*(im.heightField?8:4);
function validateInputs(img,images,p){
 const all=[img,...images];let pixels=0;
 for(const im of all){
  if(!im||!Number.isInteger(im.width)||!Number.isInteger(im.height)||im.width<1||im.height<1||im.width*im.height>16777216||im.data?.length!==im.width*im.height*4||im.heightField&&im.heightField.length!==im.width*im.height)throw Error('Seam input exceeds 16 MP or has invalid pixel buffers');
  pixels+=im.width*im.height;
 }
 if(pixels>33554432||all.reduce((s,im)=>s+bytes(im),0)>192*1024*1024)throw Error('Aligned input exceeds 32 MP or 192 MiB decoded pixel budget');
 if(images.length&&p.alignedNormal&&images[0].heightField)throw Error('16-bit scalar height cannot be interpreted as a normal map');
}
function fullRepairBudget(img,images,w,h,method,x,y){
 const all=[img,...images],base=all.reduce((s,im)=>s+bytes(im),0),pixels=w*h;
 let retained=0,peak=base;
 for(const [index,im] of all.entries()){
  const unit=croppedBytes(im,pixels),crop=im.width===w&&im.height===h?0:unit,offset=x||y?unit:0;
  // Conservative logical buffer accounting: inputs, previous outputs,
  // crop/offset, one intermediate and one final output. Overlap path storage
  // and browser/encoder allocations are additional; not a RAM measurement.
  peak=Math.max(peak,base+retained+crop+offset+unit*(professional.includes(method)?2:1));
  retained+=unit+(index===0?crop+offset:0);
 }
 return peak;
}
export function repairCandidates(img,p={},images=[]){
 const prepared=preprocessSeam(img,p);
 const manual=(value,size)=>{const n=Number(value??0);if(!Number.isFinite(n)||!Number.isInteger(n)||Math.abs(n)>size)throw Error('Manual offset must be a whole pixel within the cropped dimension');return n};
 const offset=p.autoOffset?chooseOffset(prepared):{x:manual(p.seamOffsetX,prepared.width),y:manual(p.seamOffsetY,prepared.height)};
 const source=offsetImage(prepared,offset.x,offset.y),maps={},candidateErrors={};
 const run=(key,fn)=>{if(p.seamOnlySelected&&key!==(p.repairMode||'blend'))return;try{maps[key]=fn()}catch(e){candidateErrors[key]=String(e.message||e)}};
 run('blend',()=>{if(source.heightField)throw Error('Fast blend cannot preserve this 16-bit scalar; choose patch, cut or structure');return seamless(source,p.blend)});
 run('edge-balance',()=>{if(source.heightField)throw Error('Edge balance cannot preserve this 16-bit scalar; choose patch, cut or structure');return edgeBalance(source,p.blend)});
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
 return {out:maps[selected],extra:{maps,candidateErrors,score:seamSampleScore(maps[selected]),originalScore:seamSampleScore(img),offset,alignedMethod}};
}

// White mask pixels retain original samples. This is a constrained, same-coordinate
// post-repair protection operation, not an unconstrained graph-cut mask.
export function protectedPatch(img,mask,p={}){
 if(!mask||mask.width!==img.width||mask.height!==img.height||mask.heightField)throw Error('Protection requires a same-size 8-bit grayscale mask as the second image');
 if(img.width*img.height>4194304)throw Error('Protected patch is limited to 4 MP');
 const {out:result,plan}=patchBothPlanned(img,Math.min(.12,p.blend??.15));
 const {width:w,height:h,data:input,heightField:inputHeight}=img,{data:output,heightField:outputHeight}=result,weights=mask.data;
 const rx=plan.x.r,ry=plan.y.r;
 let protectedPixels=0;
 // The patch passes only write the wrapped border bands. Count the full
 // mask for the report, but blend only where the result can differ.
 for(let y=0,j=0;y<h;y++){
  const borderRow=y<ry||y>h-ry;
  for(let x=0;x<w;x++,j++){
   const i=j*4,gray=weights[i],alpha=weights[i+3];
   if(gray===255&&alpha===255)protectedPixels++;
   if(!gray||!alpha||!borderRow&&x>=rx&&x<=w-rx)continue;
   const t=gray/255*alpha/255;
   for(let k=0;k<4;k++)output[i+k]=Math.round(output[i+k]*(1-t)+input[i+k]*t);
   if(outputHeight)outputHeight[j]=outputHeight[j]*(1-t)+inputHeight[j]*t;
  }
 }
 return {out:result,extra:{maps:{patch:result},score:seamSampleScore(result),originalScore:seamSampleScore(img),protection:{protectedPixels,total:img.width*img.height}}};
}
export function repairWorkflow(img,p={},images=[]){
 const started=performance.now(),limit=Number(p.seamPreviewLimit??512),manual=(v,size)=>{const n=Number(v??0);if(!Number.isInteger(n)||Math.abs(n)>size)throw Error('Manual offset must be a whole pixel within the cropped dimension');return n};
 if(![128,256,512,0].includes(limit))throw Error('Invalid seam candidate size');
 validateInputs(img,images,p);
 if(p.seamProtect){
  if(images.length!==1)throw Error('Import exactly two files: texture first, grayscale protection mask second');
  if(p.repairMode!=='patch'||p.autoOffset||p.seamOffsetX||p.seamOffsetY||p.cropLeft||p.cropRight||p.cropTop||p.cropBottom||p.equalize||p.alignedNormal)throw Error('Protected patch requires Local patch, no crop, offsets, lighting equalization or aligned normal');
  return protectedPatch(img,images[0],p);
 }
 for(const [i,im] of images.entries())if(im.width!==img.width||im.height!==img.height)throw Error('Aligned map '+(i+1)+' must match original image dimensions');
 if(img.heightField&&p.equalize>0)throw Error('Lighting equalization cannot preserve a 16-bit scalar height field');
 const {w,h}=cropBounds(img,p),needsCrop=w!==img.width||h!==img.height;
 if(p.seamStage==='full'){
  const x=manual(p.seamFullOffset?.x,w),y=manual(p.seamFullOffset?.y,h),method=p.repairMode||'blend';
  const bufferBytes=fullRepairBudget(img,images,w,h,method,x,y);
  if(bufferBytes>384*1024*1024)throw Error('Full repair exceeds the 384 MiB logical worker pixel buffer budget; reduce crop/offset or input size');
  if(w*h>4194304){
   if(!['edge-balance','blend',...professional].includes(method)||p.equalize>0)throw Error('Above 4 MP, use staged repair without lighting equalization');
   if((images.length||img.heightField)&&!professional.includes(method))throw Error('Above 4 MP, aligned maps and 16-bit scalar require Graph cut, Gradient-aware overlap or Local patch');
   const cropped=needsCrop?cropAligned(img,p):img,source=x||y?offsetImage(cropped,x,y):cropped,offset={x,y};
   let result=null,out;
   if(method==='edge-balance')out=edgeBalance(source,p.blend);
   else if(method==='blend')out=seamless(source,p.blend);
   else {result=method==='cut'?graphRepair(source,p.blend):method==='structure'?overlapRepair(source,p.blend,'structure'):patchBothPlanned(source,Math.min(.12,p.blend??.15));out=result.out}
   const maps={[method]:out};
   for(const [i,im] of images.entries()){
    const c=w===im.width&&h===im.height?im:cropAligned(im,p),a=x||y?offsetImage(c,x,y):c,kind=i===0&&p.alignedNormal?'normal':'data';
    maps['aligned-'+(i+1)]=method==='cut'?graphAligned(a,result.plan,kind):method==='structure'?applyAlignedRepair(a,result.plan,kind):patchAligned(a,result.plan,kind);
   }
   return {out,extra:{maps,candidateErrors:{},score:seamSampleScore(out),originalScore:seamSampleScore(img),offset,alignedMethod:images.length?method:null,seamFull:{method,crop:[w,h],output:[out.width,out.height],offset,elapsedMs:performance.now()-started,sourcePixels:true,logicalWorkerRGBABytes:bufferBytes,logicalWorkerPixelBytes:bufferBytes,scalarCount:[img,...images].filter(v=>v.heightField).length,alignedCount:images.length}}};
  }
  const q=repairCandidates(img,{...p,autoOffset:false,seamOffsetX:x,seamOffsetY:y,seamOnlySelected:true},images);
  q.extra.seamFull={method,crop:[w,h],output:[q.out.width,q.out.height],offset:{x,y},elapsedMs:performance.now()-started,sourcePixels:true,logicalWorkerPixelBytes:bufferBytes,scalarCount:[img,...images].filter(v=>v.heightField).length,alignedCount:images.length};return q;
 }
 if(!limit||Math.max(w,h)<=limit){
  if(w*h>4194304)throw Error('Direct seam computation limited to 4 MP; use bounded candidate preview or explicitly crop');
  return repairCandidates(img,p,images);
 }
 const W=Math.max(1,Math.round(w*limit/Math.max(w,h))),H=Math.max(1,Math.round(h*limit/Math.max(w,h)));
 const cropped=needsCrop?cropAligned(img,p):img,prepared=p.equalize>0?preprocessSeam(img,p):cropped,small=resizeTexture(prepared,{width:W,height:H,fit:'stretch',kind:prepared.heightField?'height':'color'}).image;
 const offset=p.autoOffset?chooseOffset(small):{x:Math.round(manual(p.seamOffsetX,w)*W/w),y:Math.round(manual(p.seamOffsetY,h)*H/h)};
 const fullOffset=p.autoOffset?{x:Math.round(offset.x*w/W),y:Math.round(offset.y*h/H)}:{x:manual(p.seamOffsetX,w),y:manual(p.seamOffsetY,h)};
 const q=repairCandidates(small,{...p,cropLeft:0,cropRight:0,cropTop:0,cropBottom:0,equalize:0,autoOffset:false,seamOffsetX:offset.x,seamOffsetY:offset.y},[]);
 q.extra.seamPreview={crop:[w,h],preview:[W,H],previewOffset:offset,fullOffset,elapsedMs:performance.now()-started,alignedCount:images.length,sourcePixels:false};
 return q;
}
