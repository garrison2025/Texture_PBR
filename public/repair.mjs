import {rgb,clamp,mod,seamScore} from './engine.mjs';
// Overlap quilting with a minimum-cost monotone path, not a general graph-cut.
// Output is cropped by the overlap amount. The same coordinates can be reused on aligned maps.
function transpose(im){let o=rgb(im.height,im.width);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){let i=(y*im.width+x)*4,j=(x*im.height+y)*4;o.data.set(im.data.subarray(i,i+4),j)}return o}
export function planOverlap(im,fraction=.15,method='cut'){
 const {width:w,height:h,data:a}=im;if(w<8||h<1)throw Error('Overlap repair needs at least 8 pixels per axis');
 const k=Math.max(2,Math.min(Math.floor(w/3),Math.round(w*clamp(fraction,.03,.33)))),W=w-k;
 if(k*h>6000000)throw Error('Overlap search exceeds its working budget; resize input or reduce overlap');
 const parents=new Int8Array(k*h),prev=new Float64Array(k),next=new Float64Array(k);
 const lum=(x,y)=>{let i=(mod(y,h)*w+x)*4;return .2126*a[i]+.7152*a[i+1]+.0722*a[i+2]};
 const cost=(x,y)=>{let i=(y*w+x)*4,j=(y*w+x+W)*4,d=0;for(let c=0;c<4;c++)d+=Math.abs(a[i+c]-a[j+c]);let g=Math.abs((lum(x,y+1)-lum(x,y-1))-(lum(x+W,y+1)-lum(x+W,y-1)));return d+(method==='structure'?2.5*g:.3*g)+.05*Math.abs(x-k/2)};
 for(let y=0;y<h;y++){for(let x=0;x<k;x++){let best=prev[x],step=0;if(x>0&&prev[x-1]+1<best){best=prev[x-1]+1;step=-1}if(x+1<k&&prev[x+1]+1<best){best=prev[x+1]+1;step=1}next[x]=cost(x,y)+best;parents[y*k+x]=step}prev.set(next)}
 let end=0;for(let x=1;x<k;x++)if(prev[x]<prev[end])end=x;
 const path=new Int32Array(h);for(let y=h-1;y>=0;y--){path[y]=end;end+=parents[y*k+end]}
 return {width:w,height:h,overlap:k,path,feather:method==='structure'?Math.max(1,Math.min(4,k/8)):1};
}
export function applyOverlap(im,plan){const {width:w,height:h,data:a}=im;if(w!==plan.width||h!==plan.height)throw Error('Aligned maps must have identical dimensions');let k=plan.overlap,W=w-k,o=rgb(W,h);for(let y=0;y<h;y++)for(let x=0;x<W;x++){let j=(y*W+x)*4,i=(y*w+x)*4;if(x>=k){o.data.set(a.subarray(i,i+4),j);continue}let q=(y*w+x+W)*4;let t=clamp((x-plan.path[y]+plan.feather)/(2*plan.feather));if(x===0)t=0;if(x===k-1)t=1;for(let c=0;c<4;c++)o.data[j+c]=a[q+c]*(1-t)+a[i+c]*t}return o}
export function overlapRepair(im,fraction=.15,method='cut'){const x=planOverlap(im,fraction,method),mid=applyOverlap(im,x),tr=transpose(mid),y=planOverlap(tr,fraction,method);return {out:transpose(applyOverlap(tr,y)),plan:{x,y}}}
export function applyAlignedRepair(im,plan){return transpose(applyOverlap(transpose(applyOverlap(im,plan.x)),plan.y))}
export function edgeHeatmap(im){const {width:w,height:h,data:a}=im,o=rgb(w,h);o.data.set(a);const diff=(i,j)=>{let d=0;for(let c=0;c<3;c++)d+=Math.abs(a[i+c]-a[j+c]);return d/765};for(let y=0;y<h;y++){let i=y*w*4,j=(y*w+w-1)*4,d=diff(i,j);for(const p of [i,j])o.data.set([255*d,40*(1-d),20,255],p)}for(let x=0;x<w;x++){let i=x*4,j=((h-1)*w+x)*4,d=diff(i,j);for(const p of [i,j])o.data.set([255*d,40*(1-d),20,255],p)}return o}
