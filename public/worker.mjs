import {MaterialProject,SLOTS} from './project.mjs';
import {convertWorkflow} from './workflow-conversion.mjs';
import {normalDiagnostics} from './normal-diagnostics.mjs';
import {calibratedNormal} from './photometric.mjs';
import {roughnessMaps,metallicMap,emissionMap} from './scalar-controls.mjs';
import {customChannels} from './channel-custom.mjs';
import {repairWorkflow} from './seam-workflow.mjs';
import {gray,scalar,normalMap,convertNormal,material,pattern,seamless,seamScore,tile,maps,packChannels,clamp,reconstructFour} from './engine.mjs';
import {overlapRepair,edgeDiagnostics} from './repair.mjs';
import {structuredMaterial,structuredMaps} from './recipes.mjs';
import {heightInput,normalAdvanced,editNormal,curvature,integrateNormal,remap,bumpField,ambient,delightImage,colorCorrect,blendImages,splitChannels,channels,noiseImage,tileTransform} from './advanced.mjs';
import {rgb} from './engine.mjs';
import {graphRepair,graphAligned,chooseOffset,offsetImage,patchBoth} from './graph-repair.mjs';
import {patternAdvanced,specularImage} from './patterns.mjs';
import {cropAligned,preprocessSeam,batchMapSet} from './texture-preprocess.mjs';
self.onmessage=e=>{const {job,id,img,params,category,images}=e.data;try{
if(id==='project-recalculate'){
 const request=e.data.project,model=new MaterialProject();
 model.slots=request.slots;model.revision=request.revision;model.normalConvention=request.normalConvention;
 const selected=params.selected||null,tune=params.tune,targets=tune?[tune.slot]:SLOTS.slice(1).filter(k=>!(selected&&!selected.includes(k))&&!model.slots[k]?.locked&&(selected||!['imported','manual'].includes(model.slots[k]?.source)));
 const changes={},transfers=new Set();
 function tuneMap(t){
  const base=model.slots.base.image,w=base.width,h=base.height,field=model.slots.height?.image||base,a=field.heightField||gray(field),p={...t,flip:false,flipX:false};
  const bounded=(key,min,max,fallback)=>Number.isFinite(t[key])?Math.min(max,Math.max(min,t[key])):fallback;
  if(!SLOTS.includes(t.slot)||model.slots[t.slot]?.locked)throw Error('Unlock the selected map before adjustment');
  const gamma=bounded('gamma',.1,4,1),black=bounded('black',0,.98,0),white=bounded('white',.02,1,1),strength=bounded('strength',.1,12,3),radius=bounded('radius',1,32,8);
  let image;
  if(t.slot==='base'){const amount=bounded('delight',0,1,0),source=amount?delightImage(base,radius,amount):base;image=colorCorrect(source,{correctionSpace:'color',gamma,black,white,saturation:bounded('saturation',0,2,1)})}
  else if(t.slot==='height'){const f=remap(a,{gamma,black,white,strength:1,midlevel:.5,invert:!!t.invert});image={...scalar(f,w,h,field.data),heightField:f}}
  else if(t.slot==='normal')image=normalAdvanced(a,w,h,{strength,normalDetail:bounded('detail',0,2,0),kernel:t.kernel==='sobel'?'sobel':'scharr',boundary:'repeat'},field.data);
  else if(t.slot==='roughness'){image=roughnessMaps(field,{strength:bounded('strength',.1,2,1),roughMode:t.mode==='constant'?'manual':'roughness',threshold:bounded('threshold',0,1,.5),invert:!!t.invert}).roughness}
  else if(t.slot==='metallic'){image=metallicMap(base,{metalMode:['dielectric','metal','constant','threshold'].includes(t.mode)?t.mode:'dielectric',threshold:bounded('threshold',0,1,.5)})}
  else image=scalar(ambient(a,w,h,radius,strength),w,h,field.data);
  const deps=t.slot==='height'&&model.slots.height?{...model.slots.height.inputs}:t.slot==='height'?{base:model.slots.base.revision}:['normal','ao'].includes(t.slot)||t.slot==='roughness'&&t.mode!=='constant'?{[model.slots.height?'height':'base']:model.slots.height?.revision||model.slots.base.revision}:t.slot==='metallic'&&t.mode==='threshold'?{base:model.slots.base.revision}:{};
  model.replace(t.slot,image,'manual',deps);
 }
 for(const [index,slot] of targets.entries()){
  if(tune)tuneMap(tune);else model.recalculate(params.strength,[slot]);
  const v=model.slots[slot];changes[slot]=v;
  for(const field of ['data','heightField','roughnessField','metallicField','aoField'])if(v.image[field])transfers.add(v.image[field].buffer);
  self.postMessage({job,progress:(index+1)/targets.length,slot});
 }
 self.postMessage({job,project:{changes,revision:model.revision,normalConvention:model.normalConvention}},[...transfers]);return;
}
let out,extra={};const p=params,s=p.strength||1,w=img?.width||p.size,h=img?.height||p.size,a=img&&id!=='27'?(img.heightField||gray(img)):null;switch(id){case'01':if(p.inputMode==='batch'){extra.maps=batchMapSet(img,p);out=extra.maps.normal;extra.normalOutputConvention=p.flip?'DirectX':'OpenGL'}else if(p.inputMode==='multi'){const result=calibratedNormal(images,p);out=result.out;if(p.flip)out=convertNormal(out,false,true);extra.maps={normal:out,confidence:result.confidence};extra.low=result.low;extra.photometric={...result.report,outputNormalConvention:p.flip?'DirectX':'OpenGL'};extra.normalOutputConvention=extra.photometric.outputNormalConvention}else if(p.inputMode==='existing'){const r=normalDiagnostics(img,p.existingConvention||'OpenGL',p.flip,p.flipX);out=r.out;extra.maps={normal:out,diagnostic:r.diagnostic};extra.normalDiagnostics=r.report;extra.normalOutputConvention=r.report.outputConvention}else{out=normalAdvanced(heightInput(img,p.inputMode,p.delight,p.heightChannel),w,h,p,img.data);extra.normalOutputConvention=p.flip?'DirectX':'OpenGL';extra.normalScale=p.physicalHeight?{coverageMm:[p.normalCoverageW,p.normalCoverageH],reliefMm:p.normalRelief,pixelSpacingMm:[p.normalCoverageW/w,p.normalCoverageH/h],strength:p.strength}:null}break;case'04':{if(p.normalMode==='flip')out=convertNormal(img,p.flipX,p.flip);else{const layout=p.normalLayerLayout||'detail',detail=layout==='mask'?null:images?.[0],mask=layout==='mask'?images?.[0]:layout==='detail-mask'?images?.[1]:null;if(layout==='mask'&&!mask||layout==='detail-mask'&&(!detail||!mask))throw Error('Import the required equal-size normal and mask layers');const r=editNormal(img,p,detail,mask);out=r.out;extra.invalidNormal=r.bad;if(mask)extra.maskedNormal=r.masked}const sourceConvention=p.existingConvention==='DirectX'?'DirectX':'OpenGL';
extra.normalOutputConvention=p.normalMode==='flip'&&p.flip?(sourceConvention==='OpenGL'?'DirectX':'OpenGL'):sourceConvention;
const canonical=extra.normalOutputConvention==='DirectX'?convertNormal(out,false,true):out;
extra.maps={normal:out,...curvature(canonical,s,p.threshold)};if(p.normalMode==='curvature')out=extra.maps.curvature;if(p.normalMode==='edge')out=extra.maps.edge;break}case'06':case'07':case'08':{let f;if(id==='08'&&p.displaceMode==='integrate'){const r=integrateNormal(img,p.iterations,s,p.flip);f=r.field;extra.residual=r.residual}else f=id==='06'?bumpField(a,w,h,p):remap(a,p);out=scalar(f,w,h,img.data);out.heightField=f;break}case'09':extra.maps=roughnessMaps(img,p,images?.[0]);out=p.roughMode==='smoothness'?extra.maps.smoothness:extra.maps.roughness;break;case'10':out=metallicMap(img,p,images?.[0]);break;case'11':if(['metal-rough-to-spec-gloss','spec-gloss-to-metal-rough'].includes(p.specMode)){const q=convertWorkflow(img,images,p);extra.maps=q.maps;extra.workflowSources=q.sources;extra.workflowReport=q.report;out=q.maps.specular||q.maps.base}else out=specularImage(img,p);break;case'12':out=scalar(ambient(a,w,h,p.radius,s),w,h,img.data);break;case'13':out=emissionMap(img,p);break;case'14':out=delightImage(img,p.radius,Math.min(1,s));if(p.albedoCorrection)out=colorCorrect(out,{...p,correctionSpace:'color'});break;case'27':{const result=repairWorkflow(img,p,images||[]);out=result.out;extra=result.extra;break}case'28':out=tileTransform(img,p);break;case'29':{const result=edgeDiagnostics(img,p.seamThreshold??.1);out=result.out;extra.maps={heatmap:out,original:img};extra.score=result.stats.meanSampleJump;extra.seamDiagnostics=result.stats;break}case'30':out=p.blendMode==='correction'?colorCorrect(img,p):blendImages(img,images||[],{...p,masked:p.blendMode==='masked'});break;case'35':out=noiseImage(p.size,p.size,p);break;case'37':case'39':case'40':out=patternAdvanced(p.size,p.size,p,id==='37'?'voronoi':id==='39'?'camo':p.mode);break;case'42':out=structuredMaterial(p.material,p.size,p.size,p.seed,p.variant,p.frequency/8,p)||material(p.material,p.size,p.size,p.seed,p.variant,p.frequency/8);break;case'43':if(p.channelMode==='split'){extra.maps=splitChannels(img);out=extra.maps.R}else if(p.channelMode==='custom')out=customChannels(images?.length?images:[img],w,h,Array.from('RGBA',k=>({source:p['channel'+k],constant:p['constant'+k]})));else out=channels(images,w,h,p.channelMode);break;case'49':case'50':extra.maps=maps(img,s);out=extra.maps.normal;break;default:if(category){const structured=structuredMaterial(category,p.size,p.previewHeight||p.size,p.seed,p.variant,p.frequency/8,p);out=structured||material(category,p.size,p.previewHeight||p.size,p.seed,p.variant,p.frequency/8);extra.maps=structured?structuredMaps(out,s):maps(out,s);
if((p.variantHue||0)!==0||(p.variantSaturation??1)!==1){
 const hue=Math.max(-180,Math.min(180,p.variantHue||0)),saturation=Math.max(0,Math.min(2,p.variantSaturation??1)),tint=colorCorrect(out,{correctionSpace:'color',hue,saturation});
 out={...out,data:tint.data};extra.maps.base=out;
}
if(structured){extra.actualUnitMm=structured.actualUnitMm;extra.geometry=structured.geometry;extra.coverageMm=structured.coverageMm;extra.featureScale=structured.featureScale}}else throw Error('This capability is not implemented in this preview');}if(id==='27'&&extra.seamFull&&extra.seamFull.crop[0]*extra.seamFull.crop[1]>4194304){const transfers=new Set();for(const v of Object.values(extra.maps)){transfers.add(v.data.buffer);if(v.heightField)transfers.add(v.heightField.buffer)}self.postMessage({job,out,extra},[...transfers])}else self.postMessage({job,out,extra})}catch(err){self.postMessage({job,error:err.message})}};