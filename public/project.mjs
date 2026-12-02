import {gray,scalar,normalMap,clamp} from './engine.mjs';
export const SLOTS=['base','height','normal','roughness','metallic','ao'];
const DEPS={base:[],height:['base'],normal:['height'],roughness:['height'],metallic:[],ao:['height']};
function valid(im){return im&&Number.isInteger(im.width)&&Number.isInteger(im.height)&&im.width>0&&im.height>0&&im.width*im.height<=4194304&&im.data?.length===im.width*im.height*4}
export class MaterialProject{
 constructor(){this.slots={};this.revision=0}
 snapshot(){return Object.fromEntries(Object.entries(this.slots).map(([k,v])=>[k,{...v,inputs:{...v.inputs}}]))}
 replace(slot,image,source='imported',inputs={},force=false){if(!SLOTS.includes(slot)||!valid(image))throw Error('Invalid material map or >4 MP project map');if(this.slots[slot]?.locked&&!force)throw Error('Unlock '+slot+' before replacing it');if(Object.entries(this.slots).some(([k,v])=>k!==slot&&(v.image.width!==image.width||v.image.height!==image.height)))throw Error('All project maps must share dimensions; start a new project for a different size');const rev=++this.revision;this.slots[slot]={image,source,revision:rev,inputs:{...inputs},locked:false,stale:false};this.refresh();return this.slots[slot]}
 refresh(){for(const k of SLOTS){const v=this.slots[k];if(v)v.stale=Object.entries(v.inputs).some(([dep,rev])=>!this.slots[dep]||this.slots[dep].revision!==rev||this.slots[dep].stale)}}
 lock(slot,on){if(!this.slots[slot])throw Error('Missing map');this.slots[slot].locked=!!on}
 newBase(image){this.slots={};this.replace('base',image)}
 recalculate(strength=3,selected=null){if(!this.slots.base)throw Error('Import a base map');const base=this.slots.base.image,w=base.width,h=base.height;for(const k of SLOTS.slice(1)){let cur=this.slots[k];if((selected&&!selected.includes(k))||cur?.locked||(!selected&&cur?.source==='imported'))continue;const height=this.slots.height?.image;const field=height?.heightField||(height?gray(height):gray(base));let image;const inputs={};if(k==='height'){const a=base.heightField||gray(base);image={...scalar(a,w,h),heightField:a}}else if(k==='normal')image=normalMap(field,w,h,strength);else if(k==='roughness')image=scalar(field.map(x=>clamp(.85-.35*x)),w,h);else if(k==='metallic')image=scalar(new Float32Array(w*h),w,h);else if(k==='ao')image=scalar(field.map((x,i)=>{let xx=i%w,y=Math.floor(i/w),sum=0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])sum+=Math.max(0,field[((y+dy+h)%h)*w+(xx+dx+w)%w]-x);return clamp(1-sum*strength/4)}),w,h);for(const dep of DEPS[k]){if(!this.slots[dep])throw Error('Missing dependency '+dep);inputs[dep]=this.slots[dep].revision}this.replace(k,image,'generated',inputs)}}
 images(){return Object.fromEntries(Object.entries(this.slots).map(([k,v])=>[k,v.image]))}
 manifest(){return {version:2,approximate:true,slots:Object.fromEntries(Object.entries(this.slots).map(([k,v])=>[k,{source:v.source,revision:v.revision,inputs:v.inputs,locked:v.locked,stale:v.stale,width:v.image.width,height:v.image.height}]))}}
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
  this.states.push({slots:project.snapshot(),revision:project.revision,strength,active});
  const bytes=()=>{const seen=new Set();let n=0;for(const s of this.states)for(const v of Object.values(s.slots))for(const a of [v.image.data,v.image.heightField])if(a&&!seen.has(a.buffer)){seen.add(a.buffer);n+=a.buffer.byteLength}return n};
  while(this.states.length>1&&(this.states.length>this.maxStates||bytes()>this.maxBytes))this.states.shift();
  this.index=this.states.length-1;
 }
 move(project,delta){
  if(delta===-1&&!this.canUndo||delta===1&&!this.canRedo||![-1,1].includes(delta))return null;
  const s=this.states[this.index+=delta];project.slots=Object.fromEntries(Object.entries(s.slots).map(([k,v])=>[k,{...v,inputs:{...v.inputs}}]));project.revision=Math.max(project.revision,s.revision);project.refresh();return {strength:s.strength,active:s.active};
 }
}
