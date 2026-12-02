import {rgb,scalar,clamp} from './engine.mjs';
import {heightInput,normalAdvanced,ambient,delightImage} from './advanced.mjs';
import {specularImage} from './patterns.mjs';
export function cropAligned(im,p={}){const [l,t,r,b]=['cropLeft','cropTop','cropRight','cropBottom'].map(k=>Number(p[k]??0));if(![l,t,r,b].every(n=>Number.isInteger(n)&&n>=0))throw Error('Crop margins must be non-negative whole pixels');let w=im.width-l-r,h=im.height-t-b;if(w<1||h<1)throw Error('Crop removes entire image');const o=rgb(w,h);for(let y=0;y<h;y++)o.data.set(im.data.subarray(((y+t)*im.width+l)*4,((y+t)*im.width+l+w)*4),y*w*4);return o}
export function preprocessSeam(im,p){let out=cropAligned(im,p);if(p.equalize>0)out=delightImage(out,p.equalizeRadius||16,p.equalize);return out}
export function batchMapSet(im,p={}){const a=heightInput(im,'height',false),{width:w,height:h}=im;return {normal:normalAdvanced(a,w,h,p),height:{...scalar(a,w,h),heightField:a},ao:scalar(ambient(a,w,h,p.radius||4,p.strength||3),w,h),specular:specularImage(im,{specMode:'estimate',specLevel:.25,strength:1})}}
