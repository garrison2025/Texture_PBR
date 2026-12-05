import {gray,scalar,normalMap,clamp,rgb} from './engine.mjs';
export const SLOTS=['base','height','normal','roughness','metallic','ao'];
const DEPS={base:[],height:['base'],normal:['height'],roughness:['height'],metallic:[],ao:['height']};
function valid(im){return im&&Number.isInteger(im.width)&&Number.isInteger(im.height)&&im.width>0&&im.height>0&&im.width*im.height<=4194304&&im.data?.length===im.width*im.height*4}
// Integer geometry transforms; no interpolation or implicit normal convention.
export function transformProjectImage(im,operation,normalConvention=null){
 if(!valid(im)||!['rotate-cw','mirror-x','mirror-y'].includes(operation))throw Error('Invalid aligned transform');
 if(normalConvention!==null&&!['OpenGL','DirectX'].includes(normalConvention))throw Error('Choose the normal convention before transforming');
 const rotate=operation==='rotate-cw',w=rotate?im.height:im.width,h=rotate?im.width:im.height,out=rgb(w,h);
 const fields=['heightField','roughnessField','aoField','metallicField'].filter(k=>im[k] instanceof Float32Array&&im[k].length===im.width*im.height);
 for(const k of fields)out[k]=new Float32Array(w*h);
 for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
  const X=rotate?im.height-1-y:operation==='mirror-x'?im.width-1-x:x,Y=rotate?x:operation==='mirror-y'?im.height-1-y:y,i=y*im.width+x,j=Y*w+X,src=i*4,dst=j*4;
  out.data.set(im.data.subarray(src,src+4),dst);
  if(normalConvention){const R=im.data[src],G=im.data[src+1];if(rotate){out.data[dst]=normalConvention==='OpenGL'?G:255-G;out.data[dst+1]=normalConvention==='OpenGL'?255-R:R}else if(operation==='mirror-x')out.data[dst]=255-R;else out.data[dst+1]=255-G;}
  for(const k of fields)out[k][j]=im[k][i];
 }
 return out;
}
export class MaterialProject{
 constructor(){this.slots={};this.revision=0;this.normalConvention='OpenGL'}
 sourceNormalConvention(){return this.slots.normal?.source==='imported'?this.normalConvention:'OpenGL'}
 setNormalConvention(convention){if(!['OpenGL','DirectX'].includes(convention))throw Error('Invalid normal convention');if(this.slots.normal?.source==='imported'&&this.slots.normal.locked&&this.normalConvention!==convention)throw Error('Unlock normal before changing its convention');if(this.normalConvention!==convention){this.normalConvention=convention;this.revision++}}
 snapshot(){return Object.fromEntries(Object.entries(this.slots).map(([k,v])=>[k,{...v,inputs:{...v.inputs}}]))}
 replace(slot,image,source='imported',inputs={},force=false){if(!SLOTS.includes(slot)||!valid(image))throw Error('Invalid material map or >4 MP project map');if(this.slots[slot]?.locked&&!force)throw Error('Unlock '+slot+' before replacing it');if(Object.entries(this.slots).some(([k,v])=>k!==slot&&(v.image.width!==image.width||v.image.height!==image.height)))throw Error('All project maps must share dimensions; start a new project for a different size');const rev=++this.revision;this.slots[slot]={image,source,revision:rev,inputs:{...inputs},locked:false,stale:false};this.refresh();return this.slots[slot]}
 refresh(){for(const k of SLOTS){const v=this.slots[k];if(v)v.stale=Object.entries(v.inputs).some(([dep,rev])=>!this.slots[dep]||this.slots[dep].revision!==rev||this.slots[dep].stale)}}
 lock(slot,on){if(!this.slots[slot])throw Error('Missing map');this.slots[slot].locked=!!on}
 newBase(image){this.slots={};this.normalConvention='OpenGL';this.replace('base',image)}
 recalculate(strength=3,selected=null){if(!this.slots.base)throw Error('Import a base map');const base=this.slots.base.image,w=base.width,h=base.height;for(const k of SLOTS.slice(1)){let cur=this.slots[k];if((selected&&!selected.includes(k))||cur?.locked||(!selected&&['imported','manual'].includes(cur?.source)))continue;const height=this.slots.height?.image;const field=height?.heightField||(height?gray(height):gray(base));let image;const inputs={};if(k==='height'){const a=base.heightField||gray(base);image={...scalar(a,w,h),heightField:a}}else if(k==='normal')image=normalMap(field,w,h,strength);else if(k==='roughness')image=scalar(field.map(x=>clamp(.85-.35*x)),w,h);else if(k==='metallic')image=scalar(new Float32Array(w*h),w,h);else if(k==='ao')image=scalar(field.map((x,i)=>{let xx=i%w,y=Math.floor(i/w),sum=0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])sum+=Math.max(0,field[((y+dy+h)%h)*w+(xx+dx+w)%w]-x);return clamp(1-sum*strength/4)}),w,h);for(const dep of DEPS[k]){if(!this.slots[dep])throw Error('Missing dependency '+dep);inputs[dep]=this.slots[dep].revision}this.replace(k,image,'generated',inputs)}}
 transform(operation,normalConvention=this.normalConvention){
  const entries=SLOTS.filter(k=>this.slots[k]);if(!entries.length)throw Error('Import a material before transforming');const locked=entries.filter(k=>this.slots[k].locked);if(locked.length)throw Error('Unlock '+locked.join(', ')+' before transforming all aligned maps');
  const bytes=entries.reduce((sum,k)=>sum+['data','heightField','roughnessField','aoField','metallicField'].reduce((s,f)=>s+(this.slots[k].image[f]?.byteLength||0),0),0);if(bytes>128*1024*1024)throw Error('Aligned transform exceeds the 128 MiB copy budget');
  const old=this.slots,rev=Object.fromEntries(entries.map((k,i)=>[k,this.revision+i+1])),next={};
  for(const k of entries){const v=old[k],image=transformProjectImage(v.image,operation,k==='normal'?(v.source==='imported'?normalConvention:'OpenGL'):null),inputs={};for(const [dep,n] of Object.entries(v.inputs))inputs[dep]=old[dep]?.revision===n?rev[dep]:n;next[k]={...v,image,revision:rev[k],inputs};}
  this.slots=next;this.revision+=entries.length;this.refresh();return this.images();
 }
 images(){return Object.fromEntries(Object.entries(this.slots).map(([k,v])=>[k,v.image]))}
 manifest(){return {version:2,approximate:true,importedNormalConvention:this.normalConvention,sourceNormalConvention:this.sourceNormalConvention(),slots:Object.fromEntries(Object.entries(this.slots).map(([k,v])=>[k,{source:v.source,revision:v.revision,inputs:v.inputs,locked:v.locked,stale:v.stale,width:v.image.width,height:v.image.height,colorSpace:k==='base'?'sRGB':'linear/non-color',sourceBitDepth:v.image.heightField?'Float32 scalar field with RGBA8 preview':'RGBA8',alphaSemantic:'preserved channel; not inferred physical opacity',normalConvention:k==='normal'?this.sourceNormalConvention():null,physicalScale:null}]))}}
 assertComplete(){if(SLOTS.some(k=>!this.slots[k]||this.slots[k].stale))throw Error('Project has missing or stale maps. Recalculate or unlock stale maps before exporting a complete bundle')}
}

// Snapshots retain immutable map buffers, copy mutable metadata and evict oldest states
// by unique retained bytes, so full-size project history cannot grow without bound.
export class ProjectHistory{
 constructor({maxStates=12,maxBytes=128*1024*1024}={}){this.maxStates=maxStates;this.maxBytes=maxBytes;this.states=[];this.index=-1}
 get canUndo(){return this.index>0}
 get canRedo(){return this.index>=0&&this.index<this.states.length-1}
 reset(){this.states=[];this.index=-1}
 capture(project,strength=3,active='normal'){
  if(!project.slots.base)return;
  this.states=this.states.slice(0,this.index+1);
  this.states.push({slots:project.snapshot(),revision:project.revision,strength,active,normalConvention:project.normalConvention});
  const bytes=()=>{const seen=new Set();let n=0;for(const s of this.states)for(const v of Object.values(s.slots))for(const a of [v.image.data,v.image.heightField])if(a&&!seen.has(a.buffer)){seen.add(a.buffer);n+=a.buffer.byteLength}return n};
  while(this.states.length>1&&(this.states.length>this.maxStates||bytes()>this.maxBytes))this.states.shift();
  this.index=this.states.length-1;
 }
 move(project,delta){
  if(delta===-1&&!this.canUndo||delta===1&&!this.canRedo||![-1,1].includes(delta))return null;
  const s=this.states[this.index+=delta];project.slots=Object.fromEntries(Object.entries(s.slots).map(([k,v])=>[k,{...v,inputs:{...v.inputs}}]));project.revision=Math.max(project.revision,s.revision);project.normalConvention=s.normalConvention||'OpenGL';project.refresh();return {strength:s.strength,active:s.active};
 }
}
