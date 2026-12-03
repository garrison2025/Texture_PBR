import {rgb,clamp,mod,seamScore} from './engine.mjs';
// Low-frequency seam compensation in original coordinates. Unlike mirror blending,
// this adds a smooth, bounded correction and does not copy or flip image detail.
// Aim for the local continuation gradient, not identical opposing edge pixels.
function balanceAxis(im,band,vertical,adaptive=false,inPlace=false,compact=false){
 const {width:w,height:h,data:a}=im,n=vertical?h:w,m=vertical?w:h,o=inPlace?im:rgb(w,h);if(!inPlace)o.data.set(a);
 // All edge corrections are calculated before writing. Opposite bands never overlap.
 if(n<8||m<2)return o;
 const k=Math.max(2,Math.min(Math.floor(n/3),Math.round(n*clamp(band,.03,.33)))),radius=Math.min(4,Math.floor(m/8));
 const at=(x,y)=>vertical?(x*w+y)*4:(y*w+x)*4;
 const raw=new Float32Array(m*3),valid=new Uint8Array(m);
 for(let y=0;y<m;y++){
  const i=at(0,y),j=at(n-1,y),i1=at(1,y),j1=at(n-2,y);
  if([i,j,i1,j1].some(p=>a[p+3]<250))continue;valid[y]=1;
  for(let c=0;c<3;c++){
   let expected=(a[i1+c]-a[i+c]+a[j+c]-a[j1+c])*.5;
   const actual=a[i+c]-a[j+c];
   // Guard against trying to extrapolate a noisy interior derivative into a larger seam.
   if(adaptive)expected=Math.sign(expected)*Math.min(Math.abs(expected),Math.abs(actual)*.30+1);
   raw[y*3+c]=clamp(expected-actual,-96,96);
  }
 }
 for(let y=0;y<m;y++){
  if(!valid[y])continue;const d=[0,0,0];let sum=0;
  for(let t=-radius;t<=radius;t++){const z=mod(y+t,m);if(!valid[z])continue;const weight=radius+1-Math.abs(t);sum+=weight;for(let c=0;c<3;c++)d[c]+=raw[z*3+c]*weight}
  for(let x=0;x<k;x++){const t=1-x/(k-1),f=.5*t*t*(3-2*t),short=Math.max(2,Math.round(k*.28)),u=Math.max(0,1-x/(short-1)),near=.5*u*u*(3-2*u);
   for(const side of [0,1]){const p=at(side?n-1-x:x,y);if(a[p+3]<250)continue;for(let c=0;c<3;c++)o.data[p+c]=clamp(a[p+c]+(side?-1:1)*(compact?f*d[c]/sum+.78*near*(raw[y*3+c]-d[c]/sum):f*(adaptive?.78*raw[y*3+c]+.22*d[c]/sum:d[c]/sum)),0,255)}
  }
 }
 return o;
}
function boundaryResidual(im){
 const {width:w,height:h,data:a}=im;let d=0,n=0;
 for(const vertical of [false,true]){
  const len=vertical?h:w,m=vertical?w:h,at=(x,y)=>vertical?(x*w+y)*4:(y*w+x)*4;
  for(let y=0;y<m;y++){const i=at(0,y),j=at(len-1,y),p=at(1,y),q=at(len-2,y);for(let c=0;c<3;c++){d+=Math.abs((a[i+c]-a[j+c])-.5*(a[p+c]-a[i+c]+a[j+c]-a[q+c]));n++}}
 }return d/(n*255);
}
// Measure change to the original *interior* gradients, independent of seam error.
// Sum only the affected edge strips (interior-to-interior differences are zero).
// No temporary image or per-pixel arrays, including 4K inputs.
function gradientChange(source,out,band){
 const {width:w,height:h,data:a}=source,b=out.data,kx=Math.max(2,Math.min(Math.floor(w/3),Math.round(w*clamp(band,.03,.33)))),ky=Math.max(2,Math.min(Math.floor(h/3),Math.round(h*clamp(band,.03,.33))));
 let total=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(x>kx&&x<w-kx-1&&y>ky&&y<h-ky-1)continue;
  const i=(y*w+x)*4;
  if(x+1<w)for(let c=0;c<3;c++)total+=Math.abs((b[i+4+c]-b[i+c])-(a[i+4+c]-a[i+c]));
  if(y+1<h)for(let c=0;c<3;c++)total+=Math.abs((b[i+w*4+c]-b[i+c])-(a[i+w*4+c]-a[i+c]));
 }
 return total;
}
export function edgeBalance(im,band=.15,legacyOnly=false){
 if(!Number.isInteger(im.width)||!Number.isInteger(im.height)||im.width<8||im.height<8||im.width*im.height>16777216||im.data?.length!==im.width*im.height*4)throw Error('Edge balance needs valid RGBA pixels, 8px minimum and up to 4096² pixels');
 if(im.width*im.height>4194304){
  // For full-size inputs reuse one scratch buffer for both candidates. Never retain
  // both full-resolution candidates or mutate the supplied image. No preview upscale.
  const scratch=rgb(im.width,im.height),start=seamScore(im),residual=boundaryResidual(im);
  let best=null,objective=start+.6*residual;
  const run=(adaptive,compact=false)=>{scratch.data.set(im.data);balanceAxis(scratch,band,false,adaptive,true,compact);balanceAxis(scratch,band,true,adaptive,true,compact);return scratch};
  for(const adaptive of [false,true]){const c=run(adaptive),jump=seamScore(c),score=jump+.6*boundaryResidual(c);if(jump<=start&&score<objective){best=adaptive;objective=score}}
  if(best===null)return im;
  const previous=best?scratch:run(false);
  if(legacyOnly)return previous;
  const previousJump=seamScore(previous),previousResidual=boundaryResidual(previous),previousGradient=gradientChange(im,previous,band);
  const candidate=run(true,true),jump=seamScore(candidate),r=boundaryResidual(candidate);
  // Keep previous result unless the new one is Pareto-safe on BOTH boundary
  // metrics and strictly preserves more interior gradient information.
  if(jump<=previousJump&&r<=previousResidual&&gradientChange(im,candidate,band)<previousGradient)return candidate;
  return run(best);
 }
 // Keep the prior smooth candidate as an option. A more local correction
 // better handles high-frequency fabric; choose only a candidate that lowers
 // BOTH wrap difference and the combined diagnostic objective.
 const start=seamScore(im),residual=boundaryResidual(im);
 let best=im,objective=start+.6*residual;
 for(const adaptive of [false,true]){
  const candidate=balanceAxis(balanceAxis(im,band,false,adaptive),band,true,adaptive),jump=seamScore(candidate),r=boundaryResidual(candidate),score=jump+.6*r;
  if(jump<=start&&score<objective){best=candidate;objective=score}
 }
 if(legacyOnly||best===im)return best;
 const compact=balanceAxis(balanceAxis(im,band,false,true,false,true),band,true,true,false,true);
 if(seamScore(compact)<=seamScore(best)&&boundaryResidual(compact)<=boundaryResidual(best)&&gradientChange(im,compact,band)<gradientChange(im,best,band))return compact;
 return best;
}
// Same-coordinate metrics, independent of a single boundary score. Interior
// absolute changes and gradients flag excessive correction or new transitions.
export function correctionMetrics(source,out,band=.15){
 if(source.width!==out.width||source.height!==out.height)throw Error('Expected equal dimensions');
 const {width:w,height:h,data:a}=source,b=out.data,kx=Math.max(2,Math.min(Math.floor(w/3),Math.round(w*clamp(band,.03,.33)))),ky=Math.max(2,Math.min(Math.floor(h/3),Math.round(h*clamp(band,.03,.33))));
 let absolute=0,interior=0,interiorCount=0,gradientDelta=0,gradCount=0,alphaMismatch=0,changedPixels=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y*w+x)*4;let changed=false;if(a[p+3]!==b[p+3])alphaMismatch++;
  for(let c=0;c<3;c++){const d=Math.abs(a[p+c]-b[p+c]);absolute+=d;if(d)changed=true;if(x>=kx&&x<w-kx&&y>=ky&&y<h-ky){interior+=d;interiorCount++}
   for(const q of [...(x+1<w?[p+4]:[]),...(y+1<h?[p+w*4]:[])]){gradientDelta+=Math.abs((b[q+c]-b[p+c])-(a[q+c]-a[p+c]));gradCount++}
  }if(changed)changedPixels++;
 }
 return {meanAbsoluteRGBChange:absolute/(w*h*3*255),interiorMeanAbsoluteRGBChange:interiorCount?interior/(interiorCount*255):null,meanInteriorGradientChange:gradCount?gradientDelta/(gradCount*255):0,alphaMismatch,changedPixels};
}
