import {rgb,clamp,mod} from './engine.mjs';
const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,enc=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
// Bounded s-t min-cut of a downsampled periodic overlap. Edges carry color/gradient disagreement.
function minCut(gw,gh,cost){let N=gw*gh,S=N,T=N+1,g=Array.from({length:N+2},()=>[]);const link=(u,v,c)=>{let a={v,c,rev:g[v].length},b={v:u,c:0,rev:g[u].length};g[u].push(a);g[v].push(b)};for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let i=y*gw+x;if(x===0)link(S,i,1e9);if(x===gw-1)link(i,T,1e9);for(const j of [...(x+1<gw?[i+1]:[]),...((y+1<gh||gh>2)?[((y+1)%gh)*gw+x]:[])]){let c=1+(cost[i]+cost[j])*.5;link(i,j,c);link(j,i,c)}}const level=new Int32Array(N+2),ptr=new Int32Array(N+2),queue=new Int32Array(N+2);function bfs(){level.fill(-1);level[S]=0;let r=0,n=1;queue[0]=S;while(r<n){let u=queue[r++];for(const e of g[u])if(e.c>1e-7&&level[e.v]<0){level[e.v]=level[u]+1;queue[n++]=e.v}}return level[T]>=0}function dfs(u,f){if(u===T)return f;while(ptr[u]<g[u].length){let e=g[u][ptr[u]];if(e.c>1e-7&&level[e.v]===level[u]+1){let v=dfs(e.v,Math.min(f,e.c));if(v>1e-7){e.c-=v;g[e.v][e.rev].c+=v;return v}}ptr[u]++}return 0}let rounds=0;while(bfs()){if(++rounds>2048)throw Error('Graph cut exceeded iteration budget');ptr.fill(0);while(dfs(S,1e9)>1e-7){}}return Uint8Array.from({length:N},(_,i)=>level[i]>=0?0:1)}
function transpose(im){let o=rgb(im.height,im.width);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)o.data.set(im.data.subarray((y*im.width+x)*4,(y*im.width+x+1)*4),(x*im.height+y)*4);return o}
export function graphPlan(im,fraction=.15){const {width:w,height:h,data:a}=im;if(w<8||h<8||w*h>4194304)throw Error('Graph cut needs 8px minimum and up to 4 MP');const k=Math.max(2,Math.min(Math.floor(w/3),Math.round(w*clamp(fraction,.03,.33)))),W=w-k,gw=Math.min(32,k),gh=Math.min(48,h),cost=new Float64Array(gw*gh);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let xx=Math.round(x*(k-1)/(gw-1)),yy=Math.round(y*(h-1)/(gh-1)),p=(yy*w+xx)*4,q=(yy*w+xx+W)*4,d=0;for(let c=0;c<4;c++){d+=Math.abs(a[p+c]-a[q+c]);const pn=(mod(yy+1,h)*w+xx)*4,qn=pn+W*4;d+=.5*Math.abs(a[pn+c]-a[p+c]-a[qn+c]+a[q+c])}cost[y*gw+x]=d}return {width:w,height:h,k,gw,gh,mask:minCut(gw,gh,cost)}}
function apply(im,p,kind='color'){const {width:w,height:h,data:a}=im;if(w!==p.width||h!==p.height)throw Error('Aligned texture dimensions differ');let W=w-p.k,o=rgb(W,h);for(let y=0;y<h;y++)for(let x=0;x<W;x++){let i=(y*w+x)*4,j=(y*W+x)*4;if(x>=p.k){o.data.set(a.subarray(i,i+4),j);continue}let q=i+W*4,X=Math.round(x*(p.gw-1)/(p.k-1)),Y=Math.round(y*(p.gh-1)/(h-1)),t=p.mask[Y*p.gw+X];if(x===0)t=0;if(x===p.k-1)t=1;for(let c=0;c<4;c++){let L=a[q+c]/255,R=a[i+c]/255;o.data[j+c]=255*(kind==='color'&&c<3?enc(lin(L)*(1-t)+lin(R)*t):L*(1-t)+R*t)}}return o}
export function graphRepair(im,fraction){const x=graphPlan(im,fraction),mid=apply(im,x),y=graphPlan(transpose(mid),fraction);return {out:transpose(apply(transpose(mid),y)),plan:{x,y}}}
export function graphAligned(im,plan,kind='data'){let out=transpose(apply(transpose(apply(im,plan.x,kind)),plan.y,kind));if(kind==='normal'){for(let i=0;i<out.data.length;i+=4){let x=out.data[i]/127.5-1,y=out.data[i+1]/127.5-1,z=out.data[i+2]/127.5-1,l=Math.hypot(x,y,z);if(l<.01){x=y=0;z=1;l=1}out.data[i]=(x/l*.5+.5)*255;out.data[i+1]=(y/l*.5+.5)*255;out.data[i+2]=(z/l*.5+.5)*255}}return out}
export function offsetImage(im,dx,dy){let o=rgb(im.width,im.height);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){let i=(mod(y+dy,im.height)*im.width+mod(x+dx,im.width))*4;o.data.set(im.data.subarray(i,i+4),(y*im.width+x)*4)}return o}
export function chooseOffset(im){const {width:w,height:h,data:a}=im;let best={x:0,y:0,score:Infinity};for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){let X=Math.floor(dx*w/8),Y=Math.floor(dy*h/8),score=0;for(let k=0;k<64;k++){let y=Math.floor(k*h/64),x=Math.floor(k*w/64);for(let c=0;c<3;c++){score+=Math.abs(a[(y*w+X)*4+c]-a[(y*w+mod(X-1,w))*4+c]);score+=Math.abs(a[(Y*w+x)*4+c]-a[(mod(Y-1,h)*w+x)*4+c])}}if(score<best.score)best={x:X,y:Y,score}}return best}
// Bounded overlap-add seam repair. Match gradient as well as color at both
// edges of each local donor window; interpolate neighbouring windows to avoid
// transverse discontinuities caused by non-overlapping patch blocks.
export function patchRepair(im,band=.08){
 const {width:w,height:h,data:a}=im;if(w<16||h<16||w*h>4194304)throw Error('Patch repair needs 16px minimum and up to 4 MP');
 const out=rgb(w,h);out.data.set(a);
 const r=Math.max(2,Math.min(12,Math.floor((w-2)/4),Math.round(Math.min(w,h)*clamp(band,.02,.12))));
 const count=Math.ceil(h/r),centres=Array.from({length:count},(_,i)=>Math.floor(i*h/count)),donors=[];
 const idx=(x,y)=>(mod(y,h)*w+mod(x,w))*4;
 const lum=i=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
 const stride=Math.max(1,Math.floor(r/3)),left=2*r,right=w-1-2*r;
 for(const cy of centres){
  let best=null;
  for(let k=0;k<9;k++)for(let dy=-2;dy<=2;dy++){
   const sx=Math.round(left+(right-left)*k/8),sy=mod(cy+dy*r,h);let cost=0;
   for(let j=-r;j<=r;j+=stride)for(const side of [-1,1]){
    const x=side*r,p=idx(x,cy+j),q=idx(sx+x,sy+j);
    const alpha=Math.min(a[p+3],a[q+3])/255;
    for(let c=0;c<3;c++)cost+=alpha*Math.abs(a[p+c]-a[q+c]);
    cost+=Math.abs(a[p+3]-a[q+3]);
    cost+=alpha*(Math.abs((lum(idx(x,cy+j+1))-lum(idx(x,cy+j-1)))-(lum(idx(sx+x,sy+j+1))-lum(idx(sx+x,sy+j-1))))+.7*Math.abs((lum(idx(x+1,cy+j))-lum(idx(x-1,cy+j)))-(lum(idx(sx+x+1,sy+j))-lum(idx(sx+x-1,sy+j)))));
   }
   if(!best||cost<best.cost)best={sx,sy,cy,cost};
  }
  donors.push(best);
 }
 let row=0;
 for(let y=0;y<h;y++){
  while(row+1<count&&centres[row+1]<=y)row++;
  const next=(row+1)%count,p=donors[row],q=donors[next],end=next===0?h:centres[next];
  const u=(y-p.cy)/(end-p.cy),v=u*u*(3-2*u),yq=q.sy+y-end;
  for(let dx=-r+1;dx<r;dx++){
   const i=idx(dx,y),j=idx(p.sx+dx,p.sy+y-p.cy),k=idx(q.sx+dx,yq);
   const t0=1-Math.abs(dx)/r,t=t0*t0*(3-2*t0);
   const weights=[1-t,t*(1-v),t*v],indices=[i,j,k];
   let alpha=0;for(let m=0;m<3;m++)alpha+=weights[m]*a[indices[m]+3]/255;
   out.data[i+3]=alpha*255;
   for(let c=0;c<3;c++){
    let color=0;for(let m=0;m<3;m++)color+=weights[m]*a[indices[m]+3]/255*lin(a[indices[m]+c]/255);
    out.data[i+c]=alpha>0?255*enc(clamp(color/alpha)):a[i+c];
   }
  }
 }
 return out;
}
export function patchBoth(im,f){return transpose(patchRepair(transpose(patchRepair(im,f)),f))}
