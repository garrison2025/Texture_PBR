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
// Walnut face grain: broad growth groups, finer longitudinal vessels and
// a local bend that varies by group instead of evenly spaced sine stripes.
function walnutFiber(u,v,salt,frequency){
 const tau=2*Math.PI,n=Math.max(4,Math.round(frequency));
 // Tangential-sawn cathedral grain: curvature changes smoothly across the board,
 // while nested growth bands vary in width and vessel density.
 const arch=.024*Math.cos(tau*v)*Math.sin(tau*2*u+.7)+.012*Math.cos(tau*2*v+.4);
 const broad=(noise(u,v,salt+3,3)-.5)*.075,local=(noise(u,v,salt+31,7)-.5)*.015;
 const cross=u+arch+broad+local;
 const growth=anisotropicNoise(cross,v,salt+43,Math.max(5,n-3),3);
 const slow=anisotropicNoise(cross,v,salt+67,Math.max(3,Math.round(n*.5)),2);
 const phase=tau*(n*cross+.72*(slow-.5)+.18*(growth-.5));
 const band=.5+.5*Math.sin(phase),late=band**5,earlywood=(1-band)**2;
 const fibre=anisotropicNoise(cross,v,salt+103,n*10,4);
 const vessel=anisotropicNoise(cross,v,salt+127,n*17,7);
 const pores=Math.max(0,1-vessel*2.1)**3*(.35+.65*earlywood);
 return Math.max(0,Math.min(1,.22+.24*slow+.26*fibre+.32*late*(.48+.52*growth)-.32*pores));
}
// Growth groups have different spacing and contrast; earlywood vessels are elongated
// but interrupted, unlike uniformly wavy sine stripes. All frequencies are integers.
function faceGrain(u,v,salt,n,variant){
 const ash=variant===4,birch=variant===5;
 const drift=(anisotropicNoise(u,v,salt+3,4,2)-.5)*(birch?.011:ash?.017:.024)+(anisotropicNoise(u,v,salt+23,9,3)-.5)*.008;
 const x=u+drift,growth=anisotropicNoise(x,v,salt+41,Math.max(4,n/2|0),2),group=anisotropicNoise(x,v,salt+45,Math.max(5,n),3);
 const phase=n*x+.78*(growth-.5)+.24*(group-.5);
 const band=.5+.5*Math.cos(2*Math.PI*phase),late=band**(birch?3.4:ash?5.5:3),early=(1-band)**2;
 const fibres=anisotropicNoise(x,v,salt+103,n*7,6),vessels=anisotropicNoise(x,v,salt+127,n*13,Math.max(8,n/2|0));
 const pore=Math.max(0,1-vessels*(ash?1.85:2.45))**2.7;
 const streak=anisotropicNoise(x,v,salt+157,n*3,3),micro=anisotropicNoise(x,v,salt+161,n*19,Math.max(12,n));
 const z=.43+(birch?.14:ash?.24:.36)*(late-.3)*(.48+.75*growth)+.19*(group-.5)+.22*(fibres-.5)+.15*(streak-.5)+.07*(micro-.5)-(ash?.35:birch?.12:.15)*pore*(ash?.25+.75*early:.65+.35*early);
 return Math.max(0,Math.min(1,z));
}
// Seeded curved fibers and multi-scale growth-band perturbations, continuous within a board.
export function woodFiber(u,v,seed,frequency,variant,idx=0){
 const salt=seed+(idx%4096)*13;
 if(variant===1)return walnutFiber(u,v,salt,frequency);
 if(variant===3||variant===4||variant===5)return faceGrain(u,v,salt,frequency,variant);
 const warp=(noise(u,v,salt+3,4)-.5)*(variant===5?.065:.055)+(noise(u,v,salt+23,11)-.5)*.019;
 const streak=anisotropicNoise(u,v,salt+31,96,4),growth=(anisotropicNoise(u,v,salt+43,13,3)-.5)*.18;
 const phase=(u+warp+growth*.08)*frequency+.17*streak+(variant===4?.85:variant===5?.32:0)*(anisotropicNoise(u,v,salt+87,8,2)-.5);
 const band=.5+.5*Math.sin(2*Math.PI*phase);
 const latewood=Math.pow(band,1.65);
 if([3,4,5].includes(variant)){const fiber=anisotropicNoise(u+warp,v,salt+103,frequency*(variant===5?6:4),variant===5?7:4),long=anisotropicNoise(u+warp,v,salt+127,Math.max(4,frequency),2),vessel=anisotropicNoise(u+warp,v,salt+151,frequency*8,variant===4?11:5),pore=Math.max(0,1-vessel*(variant===4?1.9:2.6))**3;return Math.max(0,Math.min(1,.19+(variant===5?.20:.31)*latewood+.33*fiber+.19*long-(variant===4?.34:.20)*pore))}return .14+.72*latewood+.12*streak;
}
// A local neighborhood of deterministic curved blades; no image assets or remote scans.
export function bladeField(u,v,seed,cells=36,variant=0){
 const x=u*cells,y=v*cells,i=Math.floor(x),j=Math.floor(y);let best=0,tone=0;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
 const ix=i+dx,iy=j+dy,a=mod(ix,cells),b=mod(iy,cells),cx=ix+.12+.76*hash(a,b,seed),cy=iy+.12+.76*hash(a,b,seed+11),theta=hash(a,b,seed+27)*Math.PI*2,co=Math.cos(theta),si=Math.sin(theta),X=(x-cx)*co+(y-cy)*si,Y=-(x-cx)*si+(y-cy)*co;
 const length=(variant===0?.48:variant===1||variant===5?.86:.64)+(variant===0?.55:.64)*hash(a,b,seed+37),halfWidth=(variant===5?.105:variant===0?.19:.15)*(.65+.7*hash(a,b,seed+41)),t=Y/length+.5;
 if(t<0||t>1)continue;const bend=(variant===5?.88:.36)*(t-.5)**2*(hash(a,b,seed+59)-.5),width=halfWidth*(.28+.72*Math.sin(Math.PI*t)),cross=Math.abs(X-bend)/width,z=Math.max(0,1-cross)*(variant===5?1-.16*Math.min(1,cross*2):1)*Math.sin(Math.PI*t)**.35;
 if(z>best){best=z;tone=hash(a,b,seed+67)}
 }return {blade:best,tone};
}

// Periodic jittered cells with a stable material identity, distance to the center,
// and an approximate cell boundary. Suitable for irregular aggregate and pores.
export function materialCell(u,v,seed,cells){
 const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y);let best=Infinity,second=Infinity,tone=0,dx=0,dy=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const a=mod(ix+i,cells),b=mod(iy+j,cells),X=x-(ix+i+.12+.76*hash(a,b,seed)),Y=y-(iy+j+.12+.76*hash(a,b,seed+9)),d=X*X+Y*Y;
  if(d<best){second=best;best=d;tone=hash(a,b,seed+31);dx=X;dy=Y}else if(d<second)second=d;
 }
 return {distance:Math.sqrt(best),edge:Math.sqrt(second)-Math.sqrt(best),tone,dx,dy};
}
export function warpedCell(u,v,seed,cells,amount=.23){
 return materialCell(u+(noise(u,v,seed+77,Math.max(2,Math.round(cells/3)))-.5)*amount/cells,v+(noise(u,v,seed+89,Math.max(2,Math.round(cells/3)))-.5)*amount/cells,seed,cells);
}
export function shrinkageCrack(u,v,seed,cells){
 const c=warpedCell(u,v,seed,cells,.9),detail=noise(u,v,seed+111,cells*5);
 const width=.012+.035*detail;
 return Math.max(0,1-c.edge/width)*(.35+.65*noise(u,v,seed+45,cells*2));
}
// Seeded staggered raised oblong tread; alternating diagonal orientation, not intersecting sinusoids.
export function treadField(u,v,seed,cells){
 const n=Math.max(2,Math.round(cells/2)*2),x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);let z=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const a=ix+i,b=iy+j,dx=x-a-.5,dy=y-b-.5,sign=mod(a+b,2)?1:-1;
  const along=(dx+sign*dy)*Math.SQRT1_2,across=(dy-sign*dx)*Math.SQRT1_2;
  const d=Math.hypot(Math.max(0,Math.abs(along)-.26),across),h=Math.max(0,1-d/.13);
  z=Math.max(z,h*h*(3-2*h));
 }return z;
}


// Dry stone wall: jittered horizontal courses with independently varied stone widths.
// Boundary identities use wrapped integer indices; no row is stretched or cut at the texture seam.
export function dryStoneCell(u,v,seed,cols,rows=cols*2){
 const x=u*cols,y=v*rows,jitterY=j=>.28*(hash(mod(j,rows),19,seed)-.5),boundaryY=j=>j+jitterY(j);
 let row=Math.floor(y);if(y<boundaryY(row))row--;else if(y>=boundaryY(row+1))row++;
 const low=boundaryY(row),high=boundaryY(row+1),phase=hash(mod(row,rows),31,seed),xx=x+phase+.14*(noise(u,v,seed+111,cols*2)-.5);
 const jitterX=i=>.68*(hash(mod(i,cols),mod(row,rows),seed+27)-.5),boundaryX=i=>i+jitterX(i);
 let col=Math.floor(xx);if(xx<boundaryX(col))col--;else if(xx>=boundaryX(col+1))col++;
 const left=boundaryX(col),right=boundaryX(col+1),cx=(xx-left)/(right-left),cy=(y-low)/(high-low);
 const corner=.10+.18*hash(mod(col,cols),mod(row,rows),seed+77),a=(xx-left)*rows/cols,b=(right-xx)*rows/cols,c=y-low,d=high-y;const round=(p,q)=>Math.hypot(Math.max(0,corner-p),Math.max(0,corner-q));const edge=Math.min(a,b,c,d,corner-round(a,c),corner-round(a,d),corner-round(b,c),corner-round(b,d));
 return {edge,tone:hash(mod(col,cols),mod(row,rows),seed+61),cx,cy,col:mod(col,cols),row:mod(row,rows)};
}


export function endGrainField(u,v,seed){
 const dx=mod(u-.5-.14*(hash(3,7,seed)-.5)+.5,1)-.5,dy=mod(v-.5-.14*(hash(9,7,seed)-.5)+.5,1)-.5;
 const x=dx+.045*(noise(u,v,seed+101,5)-.5),y=dy*(.98+.24*hash(1,8,seed))+.047*(noise(u,v,seed+113,5)-.5),r=Math.hypot(x,y),a=Math.atan2(y,x);
 const n=noise(u,v,seed+37,7),j=noise(u,v,seed+41,29),edge=Math.min(.5-Math.abs(dx),.5-Math.abs(dy)),t=Math.max(0,Math.min(1,edge/.13)),window=t*t*(3-2*t);
 const phase=r*23+.43*Math.sin(r*29+1.5)+.58*noise(u,v,seed+67,4)+.22*n+.12*j+.36*r*Math.sin(a*3+.8);
 const band=.5+.5*Math.cos(Math.PI*2*phase),late=band**6;
 // Four non-equidistant tapered radial checks rather than a regular star.
 let split=0;
 for(let k=0;k<4;k++){
  const angle=(k+hash(k,13,seed)*.78)*Math.PI*.5+.4;
  const d=Math.abs(Math.atan2(Math.sin(a-angle-.12*Math.sin(r*17+k)),Math.cos(a-angle-.12*Math.sin(r*17+k))));
  const len=.12+.35*hash(k,17,seed),tip=Math.max(0,1-r/len),root=Math.max(0,Math.min(1,r/.065));
  split=Math.max(split,Math.exp(-d*d/((.011+.055*tip)**2))*tip**.45*root*window);
 }
 const pores=Math.max(0,1-2.2*noise(u,v,seed+151,115))**3;
 const ring=.62-.37*late+.12*j+.11*n-.18*pores,outer=.48+.20*noise(u,v,seed+81,37)+.09*noise(u,v,seed+91,12)-.12*pores;
 return {grain:Math.max(0,Math.min(1,outer+(ring-outer)*window-.36*split)),split};
}
// Irregular tapered branch knots. Offset the nearby growth bands in UV space,
 // not whole grid-cell units: the grain bends into the eye without global waviness.
export function knotField(u,v,seed){
 const n=3,m=2,x=u*n,y=v*m,ix=Math.floor(x),iy=Math.floor(y);let eye=0,rim=0,bend=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
 const a=mod(ix+i,n),b=mod(iy+j,m);if(hash(a,b,seed+7)<.46)continue;
 const dx=x-ix-i-.13-.74*hash(a,b,seed+23),dy=y-iy-j-.16-.68*hash(a,b,seed+31),size=.075+.105*hash(a,b,seed+59);
 const tilt=(hash(a,b,seed+19)-.5)*.8,X=dx-tilt*dy,Y=dy*(.53+.27*hash(a,b,seed+29));
 const r=Math.hypot(X,Y),t=r/size,core=Math.max(0,1-t*t),envelope=Math.exp(-((r/(size*2.9))**2));
 const variation=.9+.18*noise(u,v,seed+83,39);
 eye=Math.max(eye,.68*core*variation);
 rim=Math.max(rim,Math.exp(-(((t-1.02)/.16)**2))*.8*(.55+.45*hash(a,b,seed+51)));
 bend+=X*envelope*(.67+.24*hash(a,b,seed+41))/n;
 }return {eye,rim,bend};
}
// Tileable stockinette/Rib cross-section. Each stitch has converging legs and
// a rounded head, with continuous yarn tone and a smooth rib between columns.
export function knitField(u,v,seed,n,rib=false){
 const cols=Math.max(4,Math.round(n/3)*2),rows=Math.max(4,Math.round(n/2)),X=u*cols,Y=v*rows;
 const wave=noise(u,v,seed+29,7),x=mod(X+.075*(wave-.5),1)-.5,y=mod(Y,1);
 const sn=Math.sin(2*Math.PI*y),cs=Math.cos(2*Math.PI*y);
 const spread=.067+.169*(.5-.5*cs),scale=Math.hypot(1,.169*Math.PI*sn*rows/cols);
 const leg=Math.abs(Math.abs(x)-spread)/scale;
 const headY=mod(y+.5,1)-.5;
 const head=.128*Math.abs(Math.hypot(x/.135,headY/.176)-1);
 const mask=.5+.5*cs;
 const headGate=Math.min(1,Math.max(0,(mask-.81)/.19));
 const radius=.092+.018*wave;
 const legMask=Math.max(0,1-(leg/radius)**2),headMask=Math.max(0,1-(head/(radius*.82))**2)*headGate;
 const yarn=Math.sqrt(Math.max(legMask,headMask));
 const micro=anisotropicNoise(u,v,seed+35,Math.max(8,cols*3),rows),back=anisotropicNoise(u,v,seed+71,Math.max(3,cols),Math.max(3,rows));
 const ribMix=rib?.5+.5*Math.cos(Math.PI*(X-.5)):.5;
 const height=.18+.545*yarn+.048*micro+(rib?.17*(ribMix-.5):0);
 const tone=.76+.215*yarn+.105*(micro-.5)+.12*(back-.5)+(rib?.13*(ribMix-.5):0);
 return {height,tone,yarn};
}
export function pileField(u,v,seed,n,shag=false){
 const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);let best=0,tone=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
 const a=mod(ix+i,n),b=mod(iy+j,n),dx=x-ix-i-.12-.76*hash(a,b,seed),dy=y-iy-j-.12-.76*hash(a,b,seed+9),angle=hash(a,b,seed+23)*Math.PI*2;
 const X=dx*Math.cos(angle)+dy*Math.sin(angle),Y=-dx*Math.sin(angle)+dy*Math.cos(angle),radius=.19+.13*hash(a,b,seed+31);
 const bend=shag?.14*Math.sin(4*X+angle):0,d=shag?Math.hypot(Math.max(0,Math.abs(X)-.48), (Y-bend)*2.8):Math.abs(Math.hypot(X,Y*.8)-radius);
 const z=Math.max(0,1-d/(shag?.28:.18));
 if(z>best){best=z;tone=hash(a,b,seed+51)}
 }return {height:best,tone};
}


// A flowing, bifurcating mineral vein field; not a closed Voronoi polygon network.
// Integer-period phases keep the texture tileable; narrow vein widths vary along the flow.
export function marbleVeins(u,v,seed,freq){
 const q=Math.max(1,Math.round(freq/3)),warpX=(noise(u,v,seed+12,3*q)-.5)*.26/q+(noise(u,v,seed+33,7*q)-.5)*.11/q,warpY=(noise(u,v,seed+23,4*q)-.5)*.24/q+(noise(u,v,seed+39,9*q)-.5)*.09/q;
 const x=u+warpX,y=v+warpY;
 const a=anisotropicNoise(x+y,y,seed+47,3*q,2*q),b=anisotropicNoise(x+y,y,seed+53,7*q,5*q),c=anisotropicNoise(x,y,seed+61,17*q,13*q);
 const field=.62*a+.29*b+.09*noise(x,y,seed+67,5*q);
 const level=.49+.14*(noise(u,v,seed+71,3*q)-.5),d=Math.abs(field-level);
 const mask=.19+.81*noise(u,v,seed+79,3*q)**1.45,wide=.018+.041*noise(u,v,seed+73,5*q);
 const broad=Math.exp(-((d/wide)**2))*mask;
 const core=Math.exp(-((d/(.0035+.009*noise(u,v,seed+83,11*q)))**2))*mask;
 // Secondary fissures only close to primary mineral bands, with uneven termination.
 const side=Math.abs(.55*b+.31*a+.14*c-.51),thread=Math.exp(-((side/.012)**2))*Math.min(1,broad*2)*noise(u,v,seed+91,7*q);
 return {vein:Math.min(1,.52*broad+.37*core+.25*thread),cloud:.50*noise(u,v,seed+101,3*q)+.34*noise(x,y,seed+103,8*q)+.16*c};
}
// Dense, overlapping compact-support long-pile tufts. Each clump has
// directional, curved combed fibres; no bright single-pixel scribbles.
export function shagTuftField(u,v,seed,n){
 const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);let weight=0,height=0,tone=0,fiber=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const a=mod(ix+i,n),b=mod(iy+j,n),dx=x-ix-i-.23-.54*hash(a,b,seed),dy=y-iy-j-.23-.54*hash(a,b,seed+9);
  const angle=hash(a,b,seed+23)*Math.PI*2,co=Math.cos(angle),si=Math.sin(angle),X=dx*co+dy*si,Y=-dx*si+dy*co;
  const long=.76+.23*hash(a,b,seed+31),wide=.22+.25*hash(a,b,seed+39),curve=Y-(.10+.15*hash(a,b,seed+63))*Math.sin((2.4+1.4*hash(a,b,seed+65))*X+angle),d=(X/long)**2+(curve/wide)**2;
  if(d>=1)continue;
  const envelope=(1-d)**1.5,fringe=.5+.5*Math.cos(2*Math.PI*(curve*(8+4*hash(a,b,seed+47))+.10*Math.sin(X*5)));
  const strength=.65+.35*hash(a,b,seed+59);
  height=Math.max(height,envelope*strength*(.77+.23*fringe));tone+=envelope*hash(a,b,seed+51);fiber+=envelope*fringe;weight+=envelope;
 }
 return {height,tone:weight?tone/weight:.5,fiber:weight?fiber/weight:.5};
}
// Leaflets have a midrib and a shallow heart-shaped outer notch.
export function cloverField(u,v,seed,n){
 const X=u*n,Y=v*n,ix=Math.floor(X),iy=Math.floor(Y);let mask=0,rib=0,tone=.5;
 for(let cy=-1;cy<=1;cy++)for(let cx=-1;cx<=1;cx++){
  const a=mod(ix+cx,n),b=mod(iy+cy,n),density=hash(a,b,seed+3);if(density<.28)continue;
  const dx=X-ix-cx-.28-.44*hash(a,b,seed+7),dy=Y-iy-cy-.28-.44*hash(a,b,seed+11);
  const scale=.82+.28*hash(a,b,seed+19);if(dx*dx+dy*dy>.25*scale*scale)continue;
  const angle=hash(a,b,seed+29)*Math.PI*2;
  for(let j=0;j<3;j++){
   const t=angle+j*2*Math.PI/3,co=Math.cos(t),si=Math.sin(t),x=(dx*co+dy*si)/scale,y=(-dx*si+dy*co)/scale;
   const q=(x-.245)/.205,s=y/.167,notch=.48*Math.exp(-105*y*y-175*(x-.43)**2);
   const outline=q*q+s*s+notch,leaf=Math.max(0,Math.min(1,(1-outline)*9));
   const vein=leaf*Math.exp(-420*y*y)*Math.max(0,1-Math.abs(q));
   if(leaf>mask){mask=leaf;rib=vein;tone=hash(a,b,seed+31)}
  }
 }
 return {mask,rib,tone};
}
