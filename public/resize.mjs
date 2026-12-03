import {rgb,clamp} from './engine.mjs';
const LIMIT=16777216;
export function resizePlan(w,h,{width=0,height=0,power='exact',fit='contain'}={}){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>LIMIT)throw Error('Invalid source dimensions');
 if(![width,height].every(n=>Number.isInteger(n)&&n>=0&&n<=4096))throw Error('Target dimensions must be whole numbers from 0 to 4096');
 if(!['exact','up','down'].includes(power)||!['contain','crop','stretch'].includes(fit))throw Error('Unsupported resize option');
 let W=width||Math.max(1,Math.round(height*w/h))||w,H=height||Math.max(1,Math.round(width*h/w))||h;
 if(!width&&!height){W=w;H=h}
 if(power!=='exact'){const snap=n=>2**(power==='up'?Math.ceil(Math.log2(n)):Math.floor(Math.log2(n)));W=snap(W);H=snap(H)}
 if(W<1||H<1||W*H>LIMIT||((width||height||power!=='exact')&&(W>4096||H>4096)))throw Error('Resize exceeds 4096px axis or 16 MP budget');
 // A derived axis is rounded to whole pixels, not treated as transparent padding.
 const derivedAxis=power==='exact'&&Boolean(width)!==Boolean(height);
 let sx=W/w,sy=H/h;if(fit!=='stretch'&&!derivedAxis)sx=sy=fit==='crop'?Math.max(sx,sy):Math.min(sx,sy);
 return {width:W,height:H,scaleX:sx,scaleY:sy,offsetX:(W-w*sx)/2,offsetY:(H-h*sy)/2,fit,power,padded:fit==='contain'&&(Math.abs(W-w*sx)>.00001||Math.abs(H-h*sy)>.00001)};
}
const lin=Array.from({length:256},(_,i)=>{const x=i/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
const enc=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
export function resizeTexture(im,options={}){
 const {width:w,height:h,data}=im,plan=resizePlan(w,h,options),W=plan.width,H=plan.height,kind=im.heightField?'height':(options.kind||'color'),filter=options.filter||'linear';
 if(!['color','data','normal','height'].includes(kind)||!['nearest','linear'].includes(filter))throw Error('Unsupported resize sampling');
 if(!data||data.length!==w*h*4||im.heightField&&im.heightField.length!==w*h)throw Error('Invalid image data');
 if(kind==='height'&&plan.padded)throw Error('16-bit height maps cannot encode transparent padding; choose center crop or stretch');
 if(W===w&&H===h&&kind!=='normal'&&!plan.padded)return {image:im,plan};
 const image=rgb(W,H);if(kind==='height')image.heightField=new Float32Array(W*H);
 const sample=(x,y)=>Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x));
 // Use center-of-pixel coordinates. Fit retains aspect; crop removes equal
 // margins. The explicit data path never applies the sRGB transfer curve.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const px=(x+.5-plan.offsetX)/plan.scaleX-.5,py=(y+.5-plan.offsetY)/plan.scaleY-.5,o=y*W+x,k=o*4;
  if(plan.fit==='contain'&&(px<-.5||py<-.5||px>=w-.5||py>=h-.5)){
   image.data.set(kind==='normal'?[128,128,255,0]:[0,0,0,0],k);continue;
  }
  const ax=Math.floor(px),ay=Math.floor(py),tx=px-ax,ty=py-ay;
  const positions=filter==='nearest'?[sample(Math.round(px),Math.round(py))]:[sample(ax,ay),sample(ax+1,ay),sample(ax,ay+1),sample(ax+1,ay+1)];
  const weights=filter==='nearest'?[1]:[(1-tx)*(1-ty),tx*(1-ty),(1-tx)*ty,tx*ty];
  if(kind==='height'){
   let v=0;for(let i=0;i<positions.length;i++)v+=weights[i]*im.heightField[positions[i]];
   image.heightField[o]=clamp(v);const c=255*clamp(v);image.data.set([c,c,c,255],k);continue;
  }
  let alpha=0,r=0,g=0,b=0;
  for(let i=0;i<positions.length;i++){
   const p=positions[i]*4,t=weights[i],a=data[p+3]/255;alpha+=t*a;
   if(kind==='color'){r+=t*a*lin[data[p]];g+=t*a*lin[data[p+1]];b+=t*a*lin[data[p+2]]}
   else{r+=t*data[p];g+=t*data[p+1];b+=t*data[p+2]}
  }
  if(kind==='normal'){r=r/127.5-1;g=g/127.5-1;b=b/127.5-1;const l=Math.hypot(r,g,b);if(l<.01){r=0;g=0;b=1}else{r/=l;g/=l;b/=l}r=(r+1)*127.5;g=(g+1)*127.5;b=(b+1)*127.5}
  else if(kind==='color'){if(alpha>0){r=enc(clamp(r/alpha));g=enc(clamp(g/alpha));b=enc(clamp(b/alpha))}else{r=g=b=0}}
  image.data.set([r,g,b,255*alpha],k);
 }
 return {image,plan};
}
