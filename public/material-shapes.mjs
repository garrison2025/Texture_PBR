import {mod,hash,noise,anisotropicNoise,fbm} from './engine.mjs';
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
 const density=anisotropicNoise(cross,v,salt+181,Math.max(3,Math.round(n*.7)),2);
 const vessel=anisotropicNoise(cross,v,salt+127,n*17,7);
 const pores=Math.max(0,1-vessel*2.1)**3*(.35+.65*earlywood);
 return Math.max(0,Math.min(1,.22+.24*slow+.26*fibre+.32*late*(.43+.47*growth+.10*density)-.32*pores));
}
// Seeded curved fibers and multi-scale growth-band perturbations, continuous within a board.
export function woodFiber(u,v,seed,frequency,variant,idx=0){
 const salt=seed+(idx%4096)*13;
 if(variant===1)return walnutFiber(u,v,salt,frequency);
 const warp=(noise(u,v,salt+3,4)-.5)*.055+(noise(u,v,salt+23,11)-.5)*.019;
 const cross=u+warp;
 if(variant===4||variant===5){
  const ash=variant===4;
  const bands=anisotropicNoise(cross,v,salt+43,Math.round(frequency*.56),ash?3:5);
  const groups=anisotropicNoise(cross,v,salt+87,Math.round(frequency*.24),ash?2:4);
  const phase=frequency*cross+1.35*(bands-.5)+1.15*(groups-.5);
  const latewood=(.5+.5*Math.cos(2*Math.PI*phase))**(ash?4:2);
  const fibers=anisotropicNoise(cross,v,salt+103,frequency*(ash?5:6),ash?9:17);
  const vessels=anisotropicNoise(cross,v,salt+151,frequency*(ash?8:7),ash?13:24);
  const pores=Math.max(0,1-vessels*(ash?2.15:2.75))**3;
  const irregular=anisotropicNoise(cross,v,salt+171,Math.round(frequency*.83),ash?4:7);
  return Math.max(0,Math.min(1,.23+.22*groups+.20*bands+.23*fibers+.04*irregular
   +latewood*(ash?.22:.12)*(.28+.72*bands)-pores*(ash?.40:.15)));
 }
 const streak=anisotropicNoise(u,v,salt+31,96,4),growth=(anisotropicNoise(u,v,salt+43,13,3)-.5)*.18;
 const phase=(cross+growth*.08)*frequency+.17*streak;
 const latewood=(.5+.5*Math.sin(2*Math.PI*phase))**1.65;
 if(variant===3){
  const x=cross+.095*(noise(u,v,salt+81,3)-.5),long=anisotropicNoise(x,v,salt+127,Math.max(4,frequency),2);
  const band=(.5+.5*Math.cos(2*Math.PI*(frequency*x+1.1*(long-.5))))**3;
  const fiber=anisotropicNoise(x,v,salt+103,frequency*5,4),vessel=anisotropicNoise(x,v,salt+151,frequency*9,5),pore=Math.max(0,1-vessel*2.6)**3;
  return Math.max(0,Math.min(1,.19+.38*band*(.45+.55*long)+.29*fiber+.19*long-.20*pore));
 }
 return .14+.72*latewood+.12*streak;
}
// A local neighborhood of deterministic curved blades; no image assets or remote scans.
export function bladeField(u,v,seed,cells=36,variant=0){
 const x=u*cells,y=v*cells,i=Math.floor(x),j=Math.floor(y);let best=0,tone=0;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
 const ix=i+dx,iy=j+dy,a=mod(ix,cells),b=mod(iy,cells),cx=ix+.12+.76*hash(a,b,seed),cy=iy+.12+.76*hash(a,b,seed+11),theta=hash(a,b,seed+27)*Math.PI*2,co=Math.cos(theta),si=Math.sin(theta),X=(x-cx)*co+(y-cy)*si,Y=-(x-cx)*si+(y-cy)*co;
 const organic=variant===1||variant===3||variant===4;
 const length=variant===1||variant===4?.68+1.03*hash(a,b,seed+37)**1.15:organic?.38+1.25*hash(a,b,seed+37)**1.6:(variant===0?.48:variant===5?.86:.64)+(variant===0?.55:.64)*hash(a,b,seed+37),halfWidth=(variant===1||variant===4?.20:organic?.12:variant===5?.105:variant===0?.19:.15)*(organic?.50+1.05*hash(a,b,seed+41):.65+.7*hash(a,b,seed+41)),t=Y/length+.5;
 if(t<0||t>1)continue;const bend=(organic?1.35:variant===5?.88:.36)*(t-.5)**2*(hash(a,b,seed+59)-.5),width=halfWidth*(.28+.72*Math.sin(Math.PI*t)),cross=Math.abs(X-bend)/width,z=Math.max(0,1-cross)*(variant===5?1-.16*Math.min(1,cross*2):1)*Math.sin(Math.PI*t)**.35;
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


// Transverse end grain: nested growth rings about an off-centre pith,
// irregular latewood, open vessels and tapered radial checks. Use a chord
// metric on periodic UVs instead of wrapping an ordinary Cartesian distance;
// the latter produces discontinuous derivative at the nearest-image boundary.
// This is an original procedural approximation, not a measured wood species.
export function endGrainField(u,v,seed,frequency=18){
 const n=Math.max(6,Math.min(96,Math.round(frequency))),tau=2*Math.PI;
 const cx=.15+.16*hash(3,7,seed),cy=.20+.16*hash(9,7,seed);
 const U=u-cx+.045*(noise(u,v,seed+101,4)-.5),V=v-cy+.045*(noise(u,v,seed+113,5)-.5);
 const sx=Math.sin(Math.PI*U),sy=.94*Math.sin(Math.PI*V);
 const radius=Math.sqrt(sx*sx+sy*sy+.00012)/Math.PI;
 const gx=Math.sin(tau*U),gy=.94*.94*Math.sin(tau*V),g=Math.hypot(gx,gy),angle=Math.atan2(gy,gx);
 // Reduce ring contrast at stationary regions opposite the pith, where a
 // periodic radial distance necessarily bends or flattens; never add a second dark pith.
 const support=Math.max(0,Math.min(1,g/.38)),outer=Math.max(0,Math.min(1,(.43-radius)/.09));
 const inner=Math.max(0,Math.min(1,radius/.045)),contrast=(.28+.72*Math.max(support,.8*(1-inner)))*(.30+.70*outer);
 const broad=noise(u,v,seed+67,5),medium=noise(u,v,seed+37,Math.max(5,n)),fine=noise(u,v,seed+41,Math.max(15,n*3));
 const variation=.32*Math.sin(tau*(radius*6+hash(2,4,seed)))+.45*(broad-.5)+.21*(medium-.5);
 const phase=2.35*n*radius+variation;
 const band=.5+.5*Math.cos(tau*phase),late=band**4,earlywood=(1-band)**2;
 const vessel=warpedCell(u,v,seed+151,Math.min(240,n*6),.37),pore=Math.max(0,1-vessel.distance/(.12+.08*earlywood))**2*(.45+.55*vessel.tone);
 // Fine, interrupted radial rays are visible between transverse vessels.
 const rays=Math.max(0,1-Math.abs(Math.sin(angle*Math.max(8,Math.round(n*2.1))+.22*(medium-.5)))/.13)**2*support*inner*outer*(.20+.80*fine);
 const check=materialCell(u,v,seed+97,Math.max(7,Math.round(n*.65)));
 const along=g>1e-8?(check.dx*gx+check.dy*gy)/g:0,across=g>1e-8?(check.dy*gx-check.dx*gy)/g:1;
 let split=check.tone>.87?Math.max(0,1-Math.abs(along)/.39)**2*Math.max(0,1-Math.abs(across)/.035)**2*support:0;
 // A small number of longer tapered drying checks, each ending inside the
 // section. They never cross the periodic boundary as a discontinuity.
 for(let k=0;k<2;k++){
  const phi=tau*hash(5+k,19,seed),a=radius*Math.cos(angle-phi),b=radius*Math.sin(angle-phi);
  const start=.055+.07*hash(11+k,19,seed),length=.13+.06*hash(21+k,19,seed),t=(a-start)/length;
  if(t>0&&t<1){const taper=Math.sin(Math.PI*t)**.55,width=.0018+.004*taper,crack=Math.max(0,1-Math.abs(b+.0025*Math.sin(a*65+phi))/width)**2*taper*support*outer;split=Math.max(split,crack)}
 }
 const grain=.58-(.23+.15*medium)*late*contrast+.13*(fine-.5)+.115*(broad-.5)+.035*rays-.28*pore-.24*split;
 return {grain:Math.max(0,Math.min(1,grain)),split,ringRadius:radius,ringPhase:phase};
}
export function knotField(u,v,seed){
 const n=3,m=3,x=u*n,y=v*m,ix=Math.floor(x),iy=Math.floor(y);let eye=0,bend=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
 const a=mod(ix+i,n),b=mod(iy+j,m);if(hash(a,b,seed+7)<.48)continue;
 const dx=x-ix-i-.13-.74*hash(a,b,seed+23),dy=y-iy-j-.13-.74*hash(a,b,seed+31),angle=(hash(a,b,seed+45)-.5)*.85,co=Math.cos(angle),si=Math.sin(angle);
 const X=dx*co+dy*si,Y=dy*co-dx*si,r=X*X+Y*Y*(.30+.48*hash(a,b,seed+57)),size=.065+.20*hash(a,b,seed+59)**2,t=Math.sqrt(r)/size;
 const support=Math.max(0,1-(dx*dx+dy*dy)/.72),core=Math.max(0,1-t*t),rim=Math.exp(-(((t-1.12)/.24)**2))*support;
 const rings=(.5+.5*Math.cos(2*Math.PI*(t*2.1+.18*noise(u,v,seed+101,17))))*Math.exp(-t*t*.75)*support;
 eye=Math.max(eye,(.45+.50*hash(a,b,seed+61))*(.72*core+.15*rim+.13*rings));bend+=(dx/n)*support**4*(.48+.45*hash(a,b,seed+41));
 }return {eye,bend};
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
 const q=Math.max(1,Math.round(freq/6)),clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 // Mineral aggregations at several scales, instead of a single closed level-set contour.
 const x=u+.18/q*(noise(u,v,seed+12,3*q)-.5)+.07/q*(noise(u,v,seed+33,11*q)-.5),y=v+.15/q*(noise(u,v,seed+23,4*q)-.5)+.07/q*(noise(u,v,seed+35,13*q)-.5);
 const field=.48*anisotropicNoise(x,y,seed+47,5*q,7*q)+.34*noise(x,y,seed+53,13*q)+.18*noise(x,y,seed+55,37*q);
 const fine=.55*noise(x,y,seed+57,41*q)+.45*noise(x,y,seed+61,83*q);
 const band=.52*anisotropicNoise(x,y,seed+71,4*q,7*q)+.31*noise(x,y,seed+73,11*q)+.17*noise(x,y,seed+75,29*q);
 const deposits=smooth(.44,.68,field+.09*(fine-.5)),cloudMass=smooth(.32,.63,band),crystal=smooth(.35,.72,fine);
 const p=.64*anisotropicNoise(x,y,seed+83,7*q,5*q)+.36*noise(x,y,seed+87,19*q),d=Math.abs(p-.52),width=.009+.012*noise(u,v,seed+89,17*q);
 const broken=Math.exp(-((d/width)**2))*smooth(.40,.66,field)*(.38+.62*crystal);
 const secondary=Math.exp(-((Math.abs(band-.52)/.034)**2))*smooth(.46,.71,field)*.30;
 const vein=clamp(.68*deposits*(.30+.70*cloudMass)*(.5+.5*crystal)+.30*broken+secondary);
 const cloud=clamp(.68+.22*(fine-.5)-.28*cloudMass+.18*(noise(x,y,seed+101,23*q)-.5));
 return {vein,cloud};
}
// Dense, overlapping compact-support long-pile tufts. Each clump has
// directional, curved combed fibres; no bright single-pixel scribbles.
export function shagTuftField(u,v,seed,n){
 const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);let weight=0,height=0,tone=0,fiber=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const a=mod(ix+i,n),b=mod(iy+j,n),dx=x-ix-i-.23-.54*hash(a,b,seed),dy=y-iy-j-.23-.54*hash(a,b,seed+9);
  const angle=hash(a,b,seed+23)*Math.PI*2,co=Math.cos(angle),si=Math.sin(angle),X=dx*co+dy*si,Y=-dx*si+dy*co;
  const long=.68+.38*hash(a,b,seed+31),wide=.31+.20*hash(a,b,seed+39),curve=Y-(.12+.15*hash(a,b,seed+63))*Math.sin((2.4+1.4*hash(a,b,seed+65))*X+angle),d=(X/long)**2+(curve/wide)**2;
  if(d>=1)continue;
  const envelope=(1-d)**.72,fringe=.5+.5*Math.cos(2*Math.PI*(curve*(12+5*hash(a,b,seed+47))+.16*Math.sin(X*5+angle)));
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
  const scale=.72+.38*hash(a,b,seed+19);if(dx*dx+dy*dy>.31*scale*scale)continue;
  const angle=hash(a,b,seed+29)*Math.PI*2;
  for(let j=0;j<3;j++){
   const t=angle+j*2*Math.PI/3,co=Math.cos(t),si=Math.sin(t),x=(dx*co+dy*si)/scale,y=(-dx*si+dy*co)/scale;
   const q=(x-.275)/.225,s=y/.175,notch=.65*Math.exp(-115*y*y-210*(x-.47)**2);
   const outline=q*q+s*s+notch,leaf=Math.max(0,Math.min(1,(1-outline)*9));
   const vein=leaf*(.70*Math.exp(-420*y*y)+.30*Math.exp(-180*(Math.abs(y)-.34*Math.max(0,x-.15))**2))*Math.max(0,1-Math.abs(q));
   if(leaf>mask){mask=leaf;rib=vein;tone=hash(a,b,seed+31)}
  }
 }
 return {mask,rib,tone};
}
