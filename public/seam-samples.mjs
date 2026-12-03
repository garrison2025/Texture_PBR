import {rgb,clamp} from './engine.mjs';
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,encoded=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function alignedImage(im,w,h){const out=rgb(w,h);if(im.heightField)out.heightField=new Float32Array(w*h);return out}
export function copySample(im,out,p,q){out.data[q]=im.data[p];out.data[q+1]=im.data[p+1];out.data[q+2]=im.data[p+2];out.data[q+3]=im.data[p+3];if(out.heightField)out.heightField[q/4]=im.heightField[p/4]}
export function mixSamples(im,out,q,indices,weights,kind='color'){
 const a=im.data,b=out.data;
 const single=weights.findIndex(t=>t===1);if(single>=0){copySample(im,out,indices[single],q);return}
 let alpha=0;for(let k=0;k<indices.length;k++)alpha+=weights[k]*a[indices[k]+3]/255;b[q+3]=alpha*255;
 if(out.heightField){let height=0;for(let k=0;k<indices.length;k++)height+=weights[k]*im.heightField[indices[k]/4];out.heightField[q/4]=clamp(height);b[q]=b[q+1]=b[q+2]=clamp(height)*255;return}
 for(let c=0;c<3;c++){let value=0;for(let k=0;k<indices.length;k++){const p=indices[k],x=a[p+c]/255;value+=weights[k]*(kind==='color'?linear(x)*a[p+3]/255:x)}b[q+c]=kind==='color'?(alpha>0?255*encoded(clamp(value/alpha)):a[indices[0]+c]):255*clamp(value)}
}
export function transposeAligned(im){const out=alignedImage(im,im.height,im.width);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)copySample(im,out,(y*im.width+x)*4,(x*im.height+y)*4);return out}
export function normalizeAligned(out,kind){if(kind!=='normal')return out;if(out.heightField)throw Error('A 16-bit scalar height cannot be interpreted as a normal map');for(let i=0;i<out.data.length;i+=4){let x=out.data[i]/127.5-1,y=out.data[i+1]/127.5-1,z=out.data[i+2]/127.5-1,n=Math.hypot(x,y,z);if(n<.01){x=y=0;z=1;n=1}out.data[i]=(x/n*.5+.5)*255;out.data[i+1]=(y/n*.5+.5)*255;out.data[i+2]=(z/n*.5+.5)*255}return out}

// An axis view maps logical overlap coordinates to native image pixels. The
// second pass never needs full-sized transposed copies.
export function axisView(im,vertical=false){const w=vertical?im.height:im.width,h=vertical?im.width:im.height;return {w,h,at:vertical?(x,y)=>(x*im.width+y)*4:(x,y)=>(y*im.width+x)*4,allocate:(W,H)=>alignedImage(im,vertical?H:W,vertical?W:H)}}
