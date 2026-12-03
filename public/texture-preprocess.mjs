import {rgb,scalar,clamp} from './engine.mjs';
import {heightInput,normalAdvanced,ambient,delightImage} from './advanced.mjs';
import {specularImage} from './patterns.mjs';
export function cropBounds(im,p={}){const [l,t,r,b]=['cropLeft','cropTop','cropRight','cropBottom'].map(k=>Number(p[k]??0));if(![l,t,r,b].every(n=>Number.isInteger(n)&&n>=0))throw Error('Crop margins must be non-negative whole pixels');let w=im.width-l-r,h=im.height-t-b;if(w<1||h<1)throw Error('Crop removes entire image');return {l,t,r,b,w,h}}
export function cropAligned(im,p={}){const {l,t,w,h}=cropBounds(im,p);const o=rgb(w,h);if(im.heightField)o.heightField=new Float32Array(w*h);for(let y=0;y<h;y++){o.data.set(im.data.subarray(((y+t)*im.width+l)*4,((y+t)*im.width+l+w)*4),y*w*4);if(o.heightField)o.heightField.set(im.heightField.subarray((y+t)*im.width+l,(y+t)*im.width+l+w),y*w)}return o}
// Robust plane fit in log luminance; remove smooth directional illumination without
// blurring the weave / masonry detail or imposing wraparound illumination.
export function equalizePlane(im,amount=1){
 const {width:w,height:h,data:d}=im;if(w<3||h<3||!(amount>0))return im;
 const samples=[],gx=Math.min(w,32),gy=Math.min(h,32);
 for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){let total=0,n=0;const l=Math.floor(i*w/gx),r=Math.floor((i+1)*w/gx),t=Math.floor(j*h/gy),b=Math.floor((j+1)*h/gy);for(let y=t;y<b;y++)for(let x=l;x<r;x++){const k=(y*w+x)*4;if(d[k+3]<64)continue;total+=Math.log(Math.max(5,.2126*d[k]+.7152*d[k+1]+.0722*d[k+2]));n++}if(n)samples.push([(l+r-1)/(2*(w-1))-.5,(t+b-1)/(2*(h-1))-.5,total/n]);}
 if(samples.length<9)return im;let coeff=[samples.reduce((a,s)=>a+s[2],0)/samples.length,0,0];
 for(let iteration=0;iteration<3;iteration++){const M=Array.from({length:3},()=>[0,0,0,0]);for(const [x,y,z] of samples){const v=[1,x,y],res=z-coeff[0]-coeff[1]*x-coeff[2]*y,weight=iteration===0?1:Math.min(1,.18/Math.max(.00001,Math.abs(res)));for(let i=0;i<3;i++){for(let j=0;j<3;j++)M[i][j]+=weight*v[i]*v[j];M[i][3]+=weight*v[i]*z}}let valid=true;for(let c=0;c<3;c++){let p=c;for(let j=c+1;j<3;j++)if(Math.abs(M[j][c])>Math.abs(M[p][c]))p=j;if(Math.abs(M[p][c])<1e-9){valid=false;break}[M[p],M[c]]=[M[c],M[p]];const div=M[c][c];for(let j=c;j<4;j++)M[c][j]/=div;for(let i=0;i<3;i++)if(i!==c){const k=M[i][c];for(let j=c;j<4;j++)M[i][j]-=k*M[c][j]}}if(!valid)return im;coeff=M.map(a=>a[3])}
 const o=rgb(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const trend=coeff[1]*(x/(w-1)-.5)+coeff[2]*(y/(h-1)-.5),gain=Math.exp(-clamp(trend,-.55,.55)*clamp(amount)),i=(y*w+x)*4;for(let c=0;c<3;c++)o.data[i+c]=clamp(d[i+c]*gain,0,255);o.data[i+3]=d[i+3]}return o;
}
export function preprocessSeam(im,p){let out=cropAligned(im,p);if(p.equalize>0){out=equalizePlane(out,p.equalize);const residual=Math.min(.30,p.equalize*.25);out=delightImage(out,p.equalizeRadius||16,residual)}return out}
export function batchMapSet(im,p={}){const a=heightInput(im,'height',false),{width:w,height:h}=im;return {normal:normalAdvanced(a,w,h,p,im.data),height:{...scalar(a,w,h,im.data),heightField:a},ao:scalar(ambient(a,w,h,p.radius||4,p.strength||3),w,h,im.data),specular:specularImage(im,{specMode:'estimate',specLevel:.25,strength:1})}}
