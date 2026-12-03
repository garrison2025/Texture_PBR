import {rgb,clamp,mod} from './engine.mjs';
import {alignedImage,copySample,mixSamples,axisView,normalizeAligned} from './seam-samples.mjs';
// Bounded s-t min-cut of a downsampled periodic overlap. Edges carry color/gradient disagreement.
function minCut(gw,gh,cost){let N=gw*gh,S=N,T=N+1,g=Array.from({length:N+2},()=>[]);const link=(u,v,c)=>{let a={v,c,rev:g[v].length},b={v:u,c:0,rev:g[u].length};g[u].push(a);g[v].push(b)};for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let i=y*gw+x;if(x===0)link(S,i,1e9);if(x===gw-1)link(i,T,1e9);for(const j of [...(x+1<gw?[i+1]:[]),...((y+1<gh||gh>2)?[((y+1)%gh)*gw+x]:[])]){let c=1+(cost[i]+cost[j])*.5;link(i,j,c);link(j,i,c)}}const level=new Int32Array(N+2),ptr=new Int32Array(N+2),queue=new Int32Array(N+2);function bfs(){level.fill(-1);level[S]=0;let r=0,n=1;queue[0]=S;while(r<n){let u=queue[r++];for(const e of g[u])if(e.c>1e-7&&level[e.v]<0){level[e.v]=level[u]+1;queue[n++]=e.v}}return level[T]>=0}function dfs(u,f){if(u===T)return f;while(ptr[u]<g[u].length){let e=g[u][ptr[u]];if(e.c>1e-7&&level[e.v]===level[u]+1){let v=dfs(e.v,Math.min(f,e.c));if(v>1e-7){e.c-=v;g[e.v][e.rev].c+=v;return v}}ptr[u]++}return 0}let rounds=0;while(bfs()){if(++rounds>2048)throw Error('Graph cut exceeded iteration budget');ptr.fill(0);while(dfs(S,1e9)>1e-7){}}return Uint8Array.from({length:N},(_,i)=>level[i]>=0?0:1)}
export function graphPlan(im,fraction=.15,vertical=false){const {w,h,at}=axisView(im,vertical),a=im.data;if(w<8||h<8||w*h>16777216)throw Error('Graph cut needs 8px minimum, up to 4096² pixels');const k=Math.max(2,Math.min(Math.floor(w/3),Math.round(w*clamp(fraction,.03,.33)))),W=w-k,gw=Math.min(32,k),gh=Math.min(48,h),cost=new Float64Array(gw*gh);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let xx=Math.round(x*(k-1)/(gw-1)),yy=Math.round(y*(h-1)/(gh-1)),p=at(xx,yy),q=at(xx+W,yy),d=0;for(let c=0;c<4;c++){const pn=at(xx,mod(yy+1,h)),qn=at(xx+W,mod(yy+1,h));if(im.heightField&&c<3){const f=im.heightField;d+=255*(Math.abs(f[p/4]-f[q/4])+.5*Math.abs(f[pn/4]-f[p/4]-f[qn/4]+f[q/4]))}else{d+=Math.abs(a[p+c]-a[q+c]);d+=.5*Math.abs(a[pn+c]-a[p+c]-a[qn+c]+a[q+c])}}cost[y*gw+x]=d}return {width:w,height:h,vertical,k,gw,gh,mask:minCut(gw,gh,cost)}}
function apply(im,p,kind='color'){const {w,h,at,allocate}=axisView(im,p.vertical);if(w!==p.width||h!==p.height)throw Error('Aligned texture dimensions differ');const W=w-p.k,o=allocate(W,h),dest=axisView(o,p.vertical).at;for(let y=0;y<h;y++)for(let x=0;x<W;x++){const i=at(x,y),j=dest(x,y);if(x>=p.k){copySample(im,o,i,j);continue}const q=at(x+W,y),X=Math.round(x*(p.gw-1)/(p.k-1)),Y=Math.round(y*(p.gh-1)/(h-1));let t=p.mask[Y*p.gw+X];if(x===0)t=0;if(x===p.k-1)t=1;mixSamples(im,o,j,[q,i],[1-t,t],kind)}return o}
export function graphRepair(im,fraction){const x=graphPlan(im,fraction),mid=apply(im,x),y=graphPlan(mid,fraction,true);return {out:apply(mid,y),plan:{x,y}}}
export function graphAligned(im,plan,kind='data'){return normalizeAligned(apply(apply(im,plan.x,kind),plan.y,kind),kind)}
export function offsetImage(im,dx,dy){const o=alignedImage(im,im.width,im.height);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)copySample(im,o,(mod(y+dy,im.height)*im.width+mod(x+dx,im.width))*4,(y*im.width+x)*4);return o}
export function chooseOffset(im){const {width:w,height:h,data:a}=im;let best={x:0,y:0,score:Infinity};for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){let X=Math.floor(dx*w/8),Y=Math.floor(dy*h/8),score=0;for(let k=0;k<64;k++){let y=Math.floor(k*h/64),x=Math.floor(k*w/64);for(let c=0;c<3;c++){score+=Math.abs(a[(y*w+X)*4+c]-a[(y*w+mod(X-1,w))*4+c]);score+=Math.abs(a[(Y*w+x)*4+c]-a[(mod(Y-1,h)*w+x)*4+c])}}if(score<best.score)best={x:X,y:Y,score}}return best}
// Bounded overlap-add seam repair. Match gradient as well as color at both
// edges of each local donor window; interpolate neighbouring windows to avoid
// transverse discontinuities caused by non-overlapping patch blocks.
export function patchPlan(im,band=.08,vertical=false){
 const {w,h,at}=axisView(im,vertical),a=im.data;if(w<16||h<16||w*h>16777216)throw Error('Patch repair needs 16px minimum, up to 4096² pixels');
 const r=Math.max(2,Math.min(12,Math.floor((w-2)/4),Math.round(Math.min(w,h)*clamp(band,.02,.12))));
 const count=Math.ceil(h/r),centres=Array.from({length:count},(_,i)=>Math.floor(i*h/count)),donors=[];
 const idx=(x,y)=>at(mod(x,w),mod(y,h));
 const lum=i=>im.heightField?255*im.heightField[i/4]:.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
 const stride=Math.max(1,Math.floor(r/3)),left=2*r,right=w-1-2*r;
 for(const cy of centres){
  let best=null;
  for(let k=0;k<9;k++)for(let dy=-2;dy<=2;dy++){
   const sx=Math.round(left+(right-left)*k/8),sy=mod(cy+dy*r,h);let cost=0;
   for(let j=-r;j<=r;j+=stride)for(const side of [-1,1]){
    const x=side*r,p=idx(x,cy+j),q=idx(sx+x,sy+j);
    const alpha=Math.min(a[p+3],a[q+3])/255;
    if(im.heightField)cost+=alpha*765*Math.abs(im.heightField[p/4]-im.heightField[q/4]);else for(let c=0;c<3;c++)cost+=alpha*Math.abs(a[p+c]-a[q+c]);
    cost+=Math.abs(a[p+3]-a[q+3]);
    cost+=alpha*(Math.abs((lum(idx(x,cy+j+1))-lum(idx(x,cy+j-1)))-(lum(idx(sx+x,sy+j+1))-lum(idx(sx+x,sy+j-1))))+.7*Math.abs((lum(idx(x+1,cy+j))-lum(idx(x-1,cy+j)))-(lum(idx(sx+x+1,sy+j))-lum(idx(sx+x-1,sy+j)))));
   }
   if(!best||cost<best.cost)best={sx,sy,cy,cost};
  }
  donors.push(best);
 }
 return {width:w,height:h,vertical,r,centres,donors};
}
export function applyPatch(im,plan,kind='color'){
 const {w,h,at,allocate}=axisView(im,plan.vertical),a=im.data;if(w!==plan.width||h!==plan.height)throw Error('Aligned patch dimensions differ');const {r,centres,donors}=plan,count=centres.length,out=allocate(w,h);out.data.set(a);if(out.heightField)out.heightField.set(im.heightField);
 const idx=(x,y)=>at(mod(x,w),mod(y,h));
 let row=0;
 for(let y=0;y<h;y++){
  while(row+1<count&&centres[row+1]<=y)row++;
  const next=(row+1)%count,p=donors[row],q=donors[next],end=next===0?h:centres[next];
  const u=(y-p.cy)/(end-p.cy),v=u*u*(3-2*u),yq=q.sy+y-end;
  for(let dx=-r+1;dx<r;dx++){
   const i=idx(dx,y),j=idx(p.sx+dx,p.sy+y-p.cy),k=idx(q.sx+dx,yq);
   const t0=1-Math.abs(dx)/r,t=t0*t0*(3-2*t0);
   const weights=[1-t,t*(1-v),t*v],indices=[i,j,k];
   mixSamples(im,out,i,indices,weights,kind);
  }
 }
 return out;
}
export function patchRepair(im,f){return applyPatch(im,patchPlan(im,f))}
export function patchBothPlanned(im,f){const x=patchPlan(im,f),mid=applyPatch(im,x),y=patchPlan(mid,f,true);return {out:applyPatch(mid,y),plan:{x,y}}}
export function patchAligned(im,plan,kind='data'){return normalizeAligned(applyPatch(applyPatch(im,plan.x,kind),plan.y,kind),kind)}
export function patchBoth(im,f){return patchBothPlanned(im,f).out}
