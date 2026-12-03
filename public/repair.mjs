import {rgb,clamp,mod,seamScore} from './engine.mjs';
import {alignedImage,copySample,mixSamples,axisView,normalizeAligned} from './seam-samples.mjs';
// Overlap quilting with a minimum-cost monotone path, not a general graph-cut.
// Output is cropped by the overlap amount. The same coordinates can be reused on aligned maps.
export function planOverlap(im,fraction=.15,method='cut',vertical=false){
 const {w,h,at}=axisView(im,vertical),a=im.data;if(w<8||h<1)throw Error('Overlap repair needs at least 8 pixels per axis');
 const k=Math.max(2,Math.min(Math.floor(w/3),Math.round(w*clamp(fraction,.03,.33)))),W=w-k;
 if(k*h>6000000)throw Error('Overlap search exceeds its working budget; resize input or reduce overlap');
 const parents=new Int8Array(k*h),prev=new Float64Array(k),next=new Float64Array(k);
 const lum=(x,y)=>{let i=at(x,mod(y,h));return im.heightField?255*im.heightField[i/4]:.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]};
 const cost=(x,y)=>{let i=at(x,y),j=at(x+W,y),d=0;if(im.heightField)d=765*Math.abs(im.heightField[i/4]-im.heightField[j/4])+Math.abs(a[i+3]-a[j+3]);else for(let c=0;c<4;c++)d+=Math.abs(a[i+c]-a[j+c]);let g=Math.abs((lum(x,y+1)-lum(x,y-1))-(lum(x+W,y+1)-lum(x+W,y-1)));return d+(method==='structure'?2.5*g:.3*g)+.05*Math.abs(x-k/2)};
 for(let y=0;y<h;y++){for(let x=0;x<k;x++){let best=prev[x],step=0;if(x>0&&prev[x-1]+1<best){best=prev[x-1]+1;step=-1}if(x+1<k&&prev[x+1]+1<best){best=prev[x+1]+1;step=1}next[x]=cost(x,y)+best;parents[y*k+x]=step}prev.set(next)}
 let end=0;for(let x=1;x<k;x++)if(prev[x]<prev[end])end=x;
 const path=new Int32Array(h);for(let y=h-1;y>=0;y--){path[y]=end;end+=parents[y*k+end]}
 return {width:w,height:h,vertical,overlap:k,path,feather:method==='structure'?Math.max(1,Math.min(4,k/8)):1};
}
export function applyOverlap(im,plan,kind='color'){const {w,h,at,allocate}=axisView(im,plan.vertical);if(w!==plan.width||h!==plan.height)throw Error('Aligned maps must have identical dimensions');const k=plan.overlap,W=w-k,o=allocate(W,h),dest=axisView(o,plan.vertical).at;for(let y=0;y<h;y++)for(let x=0;x<W;x++){const j=dest(x,y),i=at(x,y);if(x>=k){copySample(im,o,i,j);continue}const q=at(x+W,y);let t=clamp((x-plan.path[y]+plan.feather)/(2*plan.feather));if(x===0)t=0;if(x===k-1)t=1;mixSamples(im,o,j,[q,i],[1-t,t],kind)}return o}
export function overlapRepair(im,fraction=.15,method='cut'){const x=planOverlap(im,fraction,method),mid=applyOverlap(im,x),y=planOverlap(mid,fraction,method,true);return {out:applyOverlap(mid,y),plan:{x,y}}}
export function applyAlignedRepair(im,plan,kind='data'){return normalizeAligned(applyOverlap(applyOverlap(im,plan.x,kind),plan.y,kind),kind)}
// Preserve original scalar precision in numerical scores. RGBA previews
// may quantize a real 16-bit height discontinuity to zero.
export function seamSampleScore(im){
 if(!im.heightField)return seamScore(im);
 const {width:w,height:h,heightField:a}=im;if(a.length!==w*h)throw Error('Invalid original scalar field');
 let sum=0;for(let y=0;y<h;y++)sum+=Math.abs(a[y*w]-a[y*w+w-1]);
 for(let x=0;x<w;x++)sum+=Math.abs(a[x]-a[(h-1)*w+x]);
 return sum/(w+h);
}
// Diagnostic only: compare the wrap step to the two neighboring interior
// steps, with raw RGB and independent alpha. No arbitrary identical-edge rule.
export function edgeDiagnostics(im,threshold=.1){
 const {width:w,height:h,data:a,heightField:field}=im;if(field&&field.length!==w*h)throw Error('Invalid original scalar field');const scalar=!!field,channels=scalar?1:3,sample=(p,c)=>scalar?field[p/4]:a[p+c]/255;if(!Number.isFinite(threshold)||threshold<=0||threshold>1)throw Error('Threshold must be between 0 and 1');
 const out=rgb(w,h);out.data.set(a);
 const corners=new Map();const paint=(p,severity)=>{const corner=(p/4%w===0||p/4%w===w-1)&&(Math.floor(p/4/w)===0||Math.floor(p/4/w)===h-1);if(corner){severity=Math.max(corners.get(p)||0,severity);corners.set(p,severity)}const t=Math.min(1,severity/threshold),hot=severity>=threshold;out.data.set(hot?[255,Math.round(160*(1-t)),20,255]:[Math.round(60+160*t),Math.round(180-90*t),80,255],p)};
 function axis(horizontal){
  const n=horizontal?w:h,m=horizontal?h:w;
  let jump=0,grad=0,neighbor=0,alpha=0,above=0,gradSamples=0;
  const pos=(x,y)=>(horizontal?(y*w+x):(x*w+y))*4;
  for(let y=0;y<m;y++){
   const first=pos(0,y),last=pos(n-1,y),next=pos(Math.min(n-1,1),y),prev=pos(Math.max(0,n-2),y);let j=0,g=0,b=0;
   for(let c=0;c<channels;c++){
    const cross=sample(first,c)-sample(last,c);j+=Math.abs(cross);
    if(n>=3){const left=sample(next,c)-sample(first,c),right=sample(last,c)-sample(prev,c);g+=Math.abs(cross-(left+right)*.5);b+=(Math.abs(left)+Math.abs(right))*.5}
   }
   j/=channels;g/=channels;b/=channels;const al=Math.abs(a[first+3]-a[last+3])/255;
   const severity=Math.max(j,g,al);jump+=j;alpha+=al;if(n>=3){grad+=g;neighbor+=b;gradSamples++}if(severity>=threshold)above++;paint(first,severity);paint(last,severity);
  }
  return {samples:m,meanSampleJump:jump/m,meanRGBJump:scalar?null:jump/m,meanScalarJump:scalar?jump/m:null,meanGradientResidual:gradSamples?grad/gradSamples:null,meanNeighborStep:gradSamples?neighbor/gradSamples:null,relativeJump:gradSamples&&neighbor>1e-9?jump/neighbor:null,meanAlphaJump:alpha/m,aboveThreshold:above,aboveThresholdFraction:above/m};
 }
 const horizontal=axis(true),vertical=axis(false),total=w+h;
 const mean=(horizontal.meanSampleJump*h+vertical.meanSampleJump*w)/total;
 const stats={schema:2,width:w,height:h,threshold,sampleDomain:scalar?'original-linear-scalar':'encoded-rgb8',previewBitDepth:8,horizontal,vertical,meanSampleJump:mean,meanRGBJump:scalar?null:mean,meanScalarJump:scalar?mean:null,aboveThresholdFraction:(horizontal.aboveThreshold+vertical.aboveThreshold)/total,method:(scalar?'Original scalar field (no 8-bit preview quantization)':'Raw encoded RGB8')+' wrap differences and signed continuation residual; independent alpha, relative jump divided by neighboring interior step. Null means no stable denominator or insufficient samples. Diagnostic only, not perceptual certification.'};
 return {out,stats};
}
export function edgeHeatmap(im){return edgeDiagnostics(im).out}
