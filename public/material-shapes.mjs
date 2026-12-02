import {mod,hash,noise,anisotropicNoise} from './engine.mjs';
// Orthogonal herringbone: diagonal bands of L horizontal and L vertical unit cells.
// The repeat grid is an integer multiple of 2L on both axes. Coordinates describe
// the true rectangular board; this is a normalized pattern, not physical layout sizing.
export function herringboneCell(u,v,count=12,L=3){
 L=Math.max(2,Math.min(4,Math.round(L)));const period=2*L,n=Math.max(period,Math.round(count/period)*period);
 const x=mod(u,1)*n,y=mod(v,1)*n,i=Math.floor(x),j=Math.floor(y),d=mod(i-j,period),fx=x-i,fy=y-j;
 let short,long,sx,sy,vertical;
 if(d<L){short=fy;long=fx+d;sx=i-d;sy=j;vertical=false}else{short=fx;long=fy+(period-1-d);sx=i;sy=j-(period-1-d);vertical=true}
 return {short,long:long/L,edge:Math.min(short,1-short,long,L-long),vertical,index:mod(sx,n)+n*mod(sy,n),repeat:n,aspect:L};
}
// Seeded curved fibers and multi-scale growth-band perturbations, continuous within a board.
export function woodFiber(u,v,seed,frequency,variant,idx=0){
 const salt=seed+(idx%4096)*13,warp=(noise(u,v,salt+3,4)-.5)*.055+(noise(u,v,salt+23,11)-.5)*.019;
 const streak=anisotropicNoise(u,v,salt+31,96,4),growth=(anisotropicNoise(u,v,salt+43,13,3)-.5)*.18;
 const phase=(u+warp+growth*.08)*frequency+.17*streak;
 const band=.5+.5*Math.sin(2*Math.PI*phase);
 const latewood=Math.pow(band,variant===1?2.3:1.65);
 return .14+.72*latewood+.12*streak;
}
// A local neighborhood of deterministic curved blades; no image assets or remote scans.
export function bladeField(u,v,seed,cells=36,variant=0){
 const x=u*cells,y=v*cells,i=Math.floor(x),j=Math.floor(y);let best=0,tone=0;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
 const ix=i+dx,iy=j+dy,a=mod(ix,cells),b=mod(iy,cells),cx=ix+.12+.76*hash(a,b,seed),cy=iy+.12+.76*hash(a,b,seed+11),theta=hash(a,b,seed+27)*Math.PI*2,co=Math.cos(theta),si=Math.sin(theta),X=(x-cx)*co+(y-cy)*si,Y=-(x-cx)*si+(y-cy)*co;
 const length=.42+.6*hash(a,b,seed+37),halfWidth=(variant===5?.055:.12)*(.65+.7*hash(a,b,seed+41)),t=Y/length+.5;
 if(t<0||t>1)continue;const bend=.22*(t-.5)**2*(hash(a,b,seed+59)-.5),width=halfWidth*(.28+.72*Math.sin(Math.PI*t)),z=Math.max(0,1-Math.abs(X-bend)/width)*Math.sin(Math.PI*t)**.35;
 if(z>best){best=z;tone=hash(a,b,seed+67)}
 }return {blade:best,tone};
}