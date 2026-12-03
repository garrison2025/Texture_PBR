import {rgb} from './engine.mjs';
// Explicit byte source or constant per output channel; no color transform.
export function customChannels(images,w,h,mapping){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>16777216)throw Error('Invalid channel dimensions');
 if(!Array.isArray(images)||images.length>4||images.some(im=>im.width!==w||im.height!==h||im.data.length!==w*h*4))throw Error('Channel dimensions differ');
 if(!Array.isArray(mapping)||mapping.length!==4)throw Error('Four output channel mappings required');
 const keys='RGBA',selected=mapping.map(({source,constant},i)=>{
  if(source==='constant'){if(!Number.isInteger(constant)||constant<0||constant>255)throw Error('Constant '+keys[i]+' must be an integer from 0 to 255');return {constant}}
  const match=/^([1-4]):([RGBA])$/.exec(source);if(!match)throw Error('Invalid channel source '+source);
  const im=images[Number(match[1])-1];if(!im)throw Error('Selected source '+match[1]+' is missing');
  return {data:im.data,channel:keys.indexOf(match[2])}
 });
 const out=rgb(w,h);
 for(let p=0;p<w*h*4;p+=4)for(let c=0;c<4;c++){const m=selected[c];out.data[p+c]=m.data?m.data[p+m.channel]:m.constant}
 return out;
}
