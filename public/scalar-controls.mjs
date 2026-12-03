import {rgb,clamp,gray,scalar} from './engine.mjs';
const unit=x=>clamp(Number(x),0,1);
function maskField(im,mask){
 if(!mask)throw Error('Import a same-size mask as the second image');
 if(im.width!==mask.width||im.height!==mask.height)throw Error('Mask dimensions must match the original input');
 const values=mask.heightField||gray(mask);
 return Float32Array.from(values,(v,i)=>unit(v)*mask.data[i*4+3]/255);
}
function cover(im,f,p,mask){if(!p.useScalarMask)return f;const m=maskField(im,mask),value=unit(p.maskValue??.5);return f.map((v,i)=>v+(value-v)*m[i])}
export function roughnessMaps(im,p,mask){
 const a=im.heightField||gray(im),strength=p.strength??1;
 let f=a.map(x=>p.roughMode==='manual'?unit(p.threshold??.5):unit((1-x)*strength));
 if(p.invert)f=f.map(x=>1-x);f=cover(im,f,p,mask);
 return {roughness:scalar(f,im.width,im.height,im.data),smoothness:scalar(f.map(x=>1-x),im.width,im.height,im.data)};
}
export function metallicMap(im,p,mask){
 const a=im.heightField||gray(im),f=a.map(x=>p.metalMode==='dielectric'?0:p.metalMode==='metal'?1:p.metalMode==='constant'?unit(p.threshold??.5):x>(p.threshold??.5)?1:0);
 return scalar(cover(im,f,p,mask),im.width,im.height,im.data);
}
function hue(r,g,b){
 const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;if(d===0)return {angle:0,saturation:0};
 let h=max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;
 return {angle:h,saturation:d/max};
}
export function emissionMap(im,p){
 const {width:w,height:h,data:a}=im,o=rgb(w,h),color=p.emissionColor||'#ffffff';
 if(!/^#[a-f0-9]{6}$/i.test(color))throw Error('Invalid emission color');
 const tint=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),aHeight=im.heightField||gray(im),threshold=unit(p.threshold??.5),target=Number(p.emissionHue??0),tol=Number(p.hueTolerance??30),minSat=unit(p.minSaturation??.2);
 if(!Number.isFinite(target)||!Number.isFinite(tol)||tol<0||tol>180)throw Error('Invalid hue selector');
 for(let i=0;i<aHeight.length;i++){const j=i*4,H=hue(a[j],a[j+1],a[j+2]),d=Math.abs(((H.angle-target+540)%360)-180),lit=p.emissionMode==='hue'?H.saturation>=minSat&&d<=tol:aHeight[i]>threshold,v=lit?unit(aHeight[i]*(p.strength??1)):0;o.data.set([...tint.map(c=>c*v),a[j+3]],j)}
 return o;
}
