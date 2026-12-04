import {rgb,mod,hash,noise,fbm,voronoi,clamp,anisotropicNoise} from './engine.mjs';
import {herringboneCell,bladeField,warpedCell,shrinkageCrack,treadField,dryStoneCell,knitField,pileField,marbleVeins,cloverField,shagTuftField} from './material-shapes.mjs';
import {normalizedPattern,normalizedPatternSample} from './geometry.mjs';
const f=x=>mod(x,1),T=2*Math.PI;
const wave=x=>.5+.5*Math.sin(T*x);
// Nominal modelling pitch, not a measured grain/aggregate diameter. Integer
// cell count makes the same physical coverage tile and strip deterministic.
export function nominalOrganicPitch(category,variant,coverage,scale=1){
 const target=category==='leather'&&variant===1?3:category==='asphalt'&&variant===2?10:null;
 if(target===null)return null;
 const cells=Math.max(8,Math.min(256,Math.round(coverage*scale/target)));
 return {cells,pitchMm:coverage/cells,targetPitchMm:target,measured:false};
}
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const counts={stone:8,metal:8,concrete:6,fabric:8,grass:6,carpet:6,leather:6,tile:8,asphalt:4,plastic:4};
const palettes={stone:[[142,143,136],[145,142,139],[77,85,91],[194,186,153],[181,145,99],[223,222,213],[139,137,125],[126,119,104]],metal:[[155,167,180],[126,75,42],[155,151,142],[191,199,210],[173,182,190],[94,145,123],[119,123,125],[135,143,149]],concrete:[[151,150,144],[181,178,168],[143,138,125],[146,139,129],[172,165,151],[132,131,125]],fabric:[[150,137,166],[96,116,151],[166,136,120],[194,177,143],[119,89,149],[137,123,97],[172,158,127],[109,132,122]],grass:[[74,111,39],[91,121,49],[151,132,69],[69,121,56],[89,112,59],[54,96,39]],carpet:[[153,119,85],[126,115,124],[153,121,77],[170,152,133],[99,119,123],[151,101,73]],leather:[[145,88,49],[106,65,39],[118,73,50],[164,132,104],[110,59,44],[153,91,53]],tile:[[211,204,186],[172,187,185],[180,194,189],[206,197,176],[168,180,184],[199,177,145],[211,200,180],[205,191,163]],asphalt:[[66,66,67],[85,84,82],[95,91,86],[66,69,68]],plastic:[[65,113,137],[82,121,146],[111,135,125],[86,115,134]]};
export function additionalMaterial(category,w,h,seed=42,k=0,scale=1,options={}){
 if(!counts[category])return null;if(!Number.isInteger(k)||k<0||k>=counts[category])throw Error('Unknown recipe');
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4194304)throw Error('Material preview limited to 4 MP');
 const out=rgb(w,h),height=new Float32Array(w*h),roughness=new Float32Array(w*h),ao=new Float32Array(w*h),metallic=new Float32Array(w*h);
 const defaults={stone:1000,metal:500,concrete:1000,fabric:200,grass:1000,carpet:500,leather:300,tile:1000,asphalt:1000,plastic:300};
 const coverage=clamp(options.coverage||defaults[category],100,10000),freq=Math.max(2,Math.min(48,Math.round(6*scale*coverage/defaults[category]))),density=Math.max(4,Math.min(160,freq*12)),joint=clamp((options.joint??3)/Math.max(1,coverage/freq),.004,.18);
 const base=palettes[category][k],featurePitch=nominalOrganicPitch(category,k,coverage,scale);
 const tilePattern=category==='tile'?({2:'hexagonal',4:'chevron',5:'basketweave',7:'octagon-dot'}[k]||null):null;
 const layout=tilePattern?normalizedPattern(tilePattern,freq,joint):null;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let u=x/w,v=mod(y+(options.startY||0),options.fullHeight||h)/(options.fullHeight||h),n=fbm(u,v,seed,freq),fine=noise(u,v,seed+51,density),z=.5,r=.65,m=0,o=1,c=base,shade=1;
 const grain=noise(u,v,seed+3,density*2);
 switch(category){
 case 'stone': {
 if(k===0||k===6||k===7){
  const cell=k===7?dryStoneCell(u,v,seed,Math.max(3,freq),Math.max(6,freq*3)):warpedCell(u,v,seed,k===6?Math.max(2,Math.round(freq*.55)):freq,.65),face=smooth(.018,k===0?.25:.09,cell.edge),round=k===0?Math.max(0,1-cell.distance*cell.distance*.55):1;
  z=.15+face*(.56*round+.09*fine);o=.42+.58*face;r=.8;
  c=base.map((b,j)=>b*(.82+.35*cell.tone+.12*(grain-.5))*face+[81,76,68][j]*(1-face));
  if(k===7){const roughFace=anisotropicNoise(u,v,seed+88,freq*3,freq*9);z=.13+face*(.53+.10*(roughFace-.5)+.07*(grain-.5));shade=.87+.22*cell.tone+.1*roughFace}
 }else if(k===1){
  const mineral=warpedCell(u,v,seed+12,Math.max(12,density),.5),chip=smooth(.055,.16,mineral.edge),tone=mineral.tone,crystal=tone<.23?[55,56,53]:tone>.76?[210,207,198]:base;
  z=.48+.12*chip+.07*(grain-.5);c=crystal.map(v=>v*(.82+.28*chip+.14*(fine-.5)));r=.72;
 }else if(k===2||k===4){
  const flow=anisotropicNoise(u,v,seed+41,3,freq*5),breaks=noise(u,v,seed+52,freq*2),warp=v+.11*(noise(u,v,seed+56,freq)-.5)+.045*(noise(u,v,seed+59,freq*3)-.5),phase=warp*freq*(k===2?3:2)+.72*flow+.45*breaks,layer=wave(phase),ridge=Math.pow(layer,k===2?7:3)*(.25+.75*noise(u,v,seed+93,freq*4)),micro=anisotropicNoise(u,warp,seed+97,Math.max(4,freq),density);
  z=.40+(k===2?.23:.15)*ridge+.11*grain+.11*n+.06*micro;shade=.76+.23*ridge+.24*n+.10*(fine-.5)+.13*(micro-.5);r=.72+.09*(1-ridge);
 }else if(k===3){const pore=Math.pow(1-fine,5);z=.58-.28*pore+.17*n;shade=.8+.31*n-.16*pore;r=.78}
 else if(k===5){
  const field=marbleVeins(u,v,seed,freq),mask=field.vein;
  z=.56+.009*(grain-.5)-.010*mask;c=base.map((b,j)=>b*(1-.70*mask)+[97,105,111][j]*.70*mask);shade=.86+.25*field.cloud+.035*(grain-.5);r=.22+.10*mask;
 }
 o=Math.min(o,.64+.36*z);break}
 case 'metal': {
 const scratch=anisotropicNoise(u,v,seed+81,Math.max(2,Math.round(freq/2)),density),cross=anisotropicNoise(u,v,seed+91,density,Math.max(2,Math.round(freq/2))),oxide=smooth(.38,.64,n+.12*(fine-.5));m=1;r=.28;
 if(k===0){z=.55+.16*(scratch-.5)+.025*grain;shade=.9+.18*scratch;r=.25+.14*scratch}
 if(k===1){z=.48+.25*oxide+.10*fine-.12*Math.pow(1-grain,7)*oxide;m=1-oxide;r=.25+.65*oxide;c=[155-45*oxide,162-104*oxide,172-136*oxide]}
 if(k===2){const dent=warpedCell(u,v,seed,freq*2,.55);z=.73-.43*Math.exp(-7*dent.distance**2)+.035*fine;r=.38+.2*dent.tone;shade=.85+.22*dent.tone}
 if(k===3){z=.55+.016*(scratch-.5)+.006*grain;r=.095+.035*fine}
 if(k===4){z=.52+.10*(scratch-.5)+.10*(cross-.5);shade=.92+.12*(scratch+cross)/2;r=.27+.12*cross}
 if(k===5){const X=u+.065*(noise(u,v,seed+171,4)-.5),Y=v+.062*(noise(u,v,seed+173,5)-.5),corrosion=.32*noise(X,Y,seed+181,Math.max(3,freq))+.34*noise(X,Y,seed+183,freq*3)+.23*noise(X,Y,seed+191,freq*7)+.11*noise(X,Y,seed+199,freq*17),micro=noise(u,v,seed+193,density),mottle=fbm(X,Y,seed+203,11),patina=smooth(.40,.60,corrosion),deep=smooth(.30,.49,corrosion)*(1-patina),grainTone=smooth(.28,.72,mottle),cu=[167,110,79],black=[57,49,39],oxidized=[72+30*grainTone,103+30*grainTone,89+23*grainTone];z=.49+.12*patina+.06*(micro-.5)+.045*deep;m=1-patina;r=.28+.48*patina+.10*deep;c=cu.map((v,i)=>((v*(1-.60*deep)+black[i]*.60*deep)*(1-patina)+oxidized[i]*patina)*(.88+.23*micro))}
 if(k===6){const pit=Math.pow(1-grain,5);z=.44+.25*fine-.24*pit;r=.59+.23*pit;shade=.9+.18*fine-.14*pit}
 if(k===7){const tread=treadField(u,v,seed,freq*2);z=.31+.55*tread+.025*fine;r=.48-.12*tread;shade=.88+.18*tread;o=.75+.25*tread}
 break}
 case 'concrete':{
 const pore=Math.pow(1-fine,7);z=.53+.16*n-.28*pore;r=.78;
 if(k===1){z=.55+.035*fine+.018*grain;r=.29+.12*fine;shade=.87+.24*grain}
 if(k===2){const chip=warpedCell(u,v,seed+11,Math.max(8,freq*5),.55),face=smooth(.025,.17,chip.edge),stone=smooth(.22,.45,chip.tone)*face;z=.26+.48*stone+.09*grain;c=base.map((v,j)=>v*(1-stone)+[109+65*chip.tone,105+60*chip.tone,98+56*chip.tone][j]*stone)}
 if(k===3){const N=Math.max(2,Math.round(coverage/160)),X=f(u*N),board=Math.floor(u*N),s=seed+Math.floor(mod(board,N))*19,edge=Math.min(X,1-X),jointMask=1-smooth(.014,.063,edge),wood=anisotropicNoise(X+.045*(noise(X,v,s+53,4)-.5),v,s,18,3),fineGrain=anisotropicNoise(X,v,s+17,54,7),bolt=warpedCell(u,v,seed+45,Math.max(3,N),.3),pinhole=1-smooth(.018,.065,bolt.distance),cement=noise(u,v,seed+107,Math.max(6,freq*3)),imprint=smooth(.06,.17,edge);z=.48+imprint*(.16*(wood-.5)+.10*(fineGrain-.5))+.09*(cement-.5)+.065*fine-.22*jointMask-.13*pinhole;shade=.88+.13*wood*imprint+.10*fineGrain*imprint+.13*(cement-.5)+.11*hash(mod(board,N),0,seed)-.19*jointMask-.13*pinhole}
 if(k===4){const x=u+.14*(noise(u,v,seed+19,3)-.5),y=v+.15*(noise(u,v,seed+23,4)-.5),a=noise(x,y,seed+21,freq),b=anisotropicNoise(x+y,y,seed+37,freq*2,Math.max(3,freq)),trowel=.65*a+.35*b;z=.53+.07*(trowel-.5)+.035*fine;r=.45+.19*trowel;shade=.86+.24*trowel}
 if(k===5){const crack=shrinkageCrack(u,v,seed,freq);z=.56+.16*fine-.48*crack;shade=1-.5*crack}
 o=.6+.4*z;break}
 case 'fabric':{
 const period=k===4?5:[1,5].includes(k)?4:2;let N=Math.max(period*2,Math.round(density/period)*period),i=Math.floor(u*N),j=Math.floor(v*N),X=f(u*N),Y=f(v*N),warp=Math.sin(Math.PI*X),weft=Math.sin(Math.PI*Y),over=(i+j)%2===0,knitYarn=null;
 if(k===1)over=mod(i-j,4)<2;
 if(k===4)over=mod(i+2*j,5)!==0;
 if(k===5)over=(Math.floor(i/2)+Math.floor(j/2))%2===0;
 if(k===2||k===7){const loop=knitField(u,v,seed,N,k===7);z=loop.height;shade=loop.tone;knitYarn=loop.yarn}
 else if(k===3){const a=anisotropicNoise(u,v,seed+74,N,Math.max(3,Math.round(N/14))),b=anisotropicNoise(u,v,seed+91,Math.max(3,Math.round(N/14)),N),sx=.28+.19*a,sy=.28+.19*b,wx=Math.sqrt(Math.max(0,1-((X-.5)/sx)**2)),wy=Math.sqrt(Math.max(0,1-((Y-.5)/sy)**2)),thread=over?wx:wy,other=over?wy:wx,slub=over?a:b,tone=over?hash(mod(i,N),0,seed+41):hash(0,mod(j,N),seed+61);z=.14+.50*thread+.14*other*(1-thread)+.09*slub*thread;shade=.75+.22*thread+.14*(slub-.5)+.10*(tone-.5)}else if(k===5){const groupX=Math.floor(i/2),groupY=Math.floor(j/2),a=over?warp:weft,thread=hash(mod(groupX,N/2),mod(groupY,N/2),seed+61),bundle=over?Math.sin(Math.PI*f(u*N/2)):Math.sin(Math.PI*f(v*N/2));z=.17+.42*a**.68+.18*bundle+.045*grain;shade=.74+.20*a+.13*thread+.09*bundle}else if(k===6){z=.18+.58*(over?warp**.38:weft**.38)+.08*grain;shade=.82+.20*(over?warp:weft)}else z=.18+.55*(over?warp:weft);
 z+=.08*fine;r=k===4?.4:knitYarn===null?.82:.89-.13*knitYarn+.035*(fine-.5);o=.5+.5*z;break}
 case 'grass':{
 const cells=Math.max(16,Math.min(64,freq*(k===0?7:k===5?6:k===1||k===4?5:4))),blades=bladeField(u,v,seed,cells,k),dense=k===0||k===5||k===1||k===3||k===4,under=dense?bladeField(u+.37/cells,v+.51/cells,seed+157,cells,k):null,blade=Math.max(blades.blade,under?.blade||0),patch=k===2?.50*noise(u,v,seed+33,Math.max(5,freq*2))+.32*noise(u,v,seed+95,Math.max(9,freq*3))+.18*noise(u,v,seed+137,cells):k===4?.27*noise(u+.06*(noise(u,v,seed+143,3)-.5),v+.06*(noise(u,v,seed+145,4)-.5),seed+33,Math.max(4,freq))+.43*noise(u,v,seed+95,Math.max(9,freq*3))+.30*noise(u,v,seed+137,cells):k===1||k===3?.60*noise(u,v,seed+33,Math.max(3,freq))+.40*noise(u,v,seed+139,Math.max(5,freq*3)):noise(u,v,seed+33,Math.max(3,freq)),cover=k===2?smooth(.31,.69,patch):k===4?smooth(.20,.73,patch):1;
 const foliage=k===1?.38+.31*patch:k===3?.17+.22*patch:k===4?.23+.43*cover:dense?.64+.22*patch:k===2?.12+.32*cover:0,leaf=clamp(foliage+(1-foliage)*blade*1.8*cover),soil=k===2?[114,89,54]:[66,58,37],tone=(blades.blade>=(under?.blade||0)?blades.tone:under.tone),green=base.map(v=>v*(.72+.30*tone+.3*n+.12*fine));
 z=.19+.13*fine+.30*leaf+.25*blade*cover;c=soil.map((v,j)=>v*(1-leaf)+green[j]*leaf);
 if(k===1){z+=.09*leaf*n;c=c.map((v,j)=>v*(.85+.27*patch))}
 if(k===3){const clover=cloverField(u,v,seed+80,Math.max(4,Math.round(freq*1.05))),mask=clover.mask;z=Math.max(z,.25+.52*mask+.06*clover.rib);const tint=[66,113,48].map(a=>a*(.79+.38*clover.tone)+24*clover.rib);c=c.map((v,j)=>v*(1-mask)+tint[j]*mask)}
 if(k===5){const long=bladeField(u+.13/cells,v+.61/cells,seed+211,cells,5).blade;z+=.20*long+.09*leaf*grain;c=c.map((v,j)=>v*(.91+.19*long+.09*blade+.06*(grain-.5)))}
 r=.87;o=.45+.55*clamp(z+.15);break}
 case 'carpet':{
 let loop=wave(u*density)*wave(v*density),rib=wave(u*freq*4);
 if(k===0){const p=pileField(u,v,seed,Math.max(12,Math.round(density*.7)));z=.23+.55*p.height+.09*fine;shade=.8+.24*p.tone+.13*p.height}
 if(k===1)z=.35+.40*fine+.13*grain;
 if(k===2)z=.32+.30*wave(u*density+v*density)+.17*loop;
 if(k===3){const p=shagTuftField(u,v,seed,Math.max(10,Math.round(density*.25))),cluster=.65*noise(u,v,seed+137,Math.max(11,freq*3))+.35*noise(u,v,seed+139,Math.max(19,freq*5)),nap=anisotropicNoise(u,v,seed+151,density*2,density);z=.29+.48*p.height+.07*p.fiber*p.height+.09*nap+.045*cluster;shade=.79+.22*p.height+.15*p.tone*p.height+.10*p.fiber*p.height+.09*cluster+.065*nap}
 if(k===4)z=.25+.50*rib+.13*fine;
 if(k===5){const X=f(u*freq),Y=f(v*freq),band=Math.min(Math.abs(X-Y),1-Math.abs(X-Y)),motif=1-smooth(.13,.22,band),pile=anisotropicNoise(u,v,seed+51,density,density*2),tuft=clamp(.28*grain+.32*pile+.40*pileField(u,v,seed+37,Math.max(12,Math.round(density*.6)),true).height);z=.25+.20*motif+.31*tuft+.06*fine;c=base.map((v,j)=>v*(.82+.19*motif+.18*tuft));o=.66+.34*z;}
 r=.88;o=.5+.5*z;break}
 case 'leather':{
 let warp=(noise(u,v,seed+11,9)-.5)*(k===1?.008:.025),warpY=(noise(u,v,seed+31,9)-.5)*(k===1?.008:.025);const cell=warpedCell(u+warp,v+warpY,seed,featurePitch?.cells??freq*8,.5),face=smooth(.025,k===1?.25:.12,cell.edge);
 z=.33+.40*face+.09*fine;shade=.8+.23*face+.12*cell.tone+.13*n;r=.55+.15*(1-face);
 if(k===2){const folds=anisotropicNoise(u,v,seed+92,freq*4,3),crease=Math.pow(1-folds,5);z-=.32*crease;shade-=.2*crease}
 if(k===1){const dome=Math.max(0,1-cell.distance**2*.87),roundFace=smooth(.012,.18,cell.edge)*dome;z=.32+.42*roundFace+.085*fine;shade=.77+.29*roundFace+.11*cell.tone+.08*n;r=.59+.14*(1-roundFace)}
 if(k===3){const u2=u+.06*(noise(u,v,seed+29,5)-.5),nap=anisotropicNoise(u2,v,seed+81,density*2,Math.max(3,freq*3)),cross=anisotropicNoise(u2+v,v,seed+87,density,Math.max(3,freq*4)),mottle=noise(u,v,seed+33,freq*3);z=.48+.10*(nap-.5)+.07*(cross-.5)+.11*grain;shade=.73+.20*nap+.13*cross+.17*mottle+.08*n;r=.92}
 if(k===4){const X=f(u*freq*2)-.5,Y=f(v*freq*2)-.5,stamp=1-smooth(.035,.095,Math.abs(Math.abs(X)+Math.abs(Y)-.36));z=.37+.31*stamp+.14*face;r=.48+.09*(1-stamp);shade=.85+.18*stamp+.08*cell.tone}
 if(k===5){const crack=shrinkageCrack(u,v,seed+55,freq*2),big=warpedCell(u,v,seed+123,freq,.65),split=1-smooth(.01,.065,big.edge);z-=.35*crack+.22*split;shade-=.30*crack+.24*split;r=.72;}
 o=.6+.4*z;break}
 case 'tile':{
 let X=u*freq,Y=v*freq,ex=f(X),ey=f(Y),e=Math.min(ex,1-ex,ey,1-ey);
 if(k===1){const h=herringboneCell(u,v,Math.max(12,freq*2),3);e=h.edge}else if(k===4){ex=f((u+v)*freq);ey=f((v-u)*freq+Math.abs(ex-.5)*2);e=Math.min(ex,1-ex,ey,1-ey)}
 if(k===2){let d=1;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){let dx=(X-Math.floor(X)-i-(mod(Math.floor(Y)+j,2)*.5)),dy=(Y-Math.floor(Y)-j)*.866;d=Math.min(d,Math.max(Math.abs(dx),Math.abs(.5*dx+.866*dy),Math.abs(.5*dx-.866*dy)))}e=.5-d}
 if(k===3){const n=Math.max(2,Math.round(freq/2)*2);ex=f(u*n*.5+Math.floor(v*n)%2*.5);ey=f(v*n);e=Math.min(ex,1-ex,ey,1-ey)}
 if(k===5){let swap=(Math.floor(X)+Math.floor(Y))%2;let xx=swap?f(ey*2):f(ex*2);e=Math.min(e,xx,1-xx)}
 if(k===7)e=Math.min(e,Math.abs(Math.min(ex,1-ex)+Math.min(ey,1-ey)-.25));
 const cell=layout?normalizedPatternSample(layout,u,v):null;if(cell)e=cell.edge+joint/2;
 const face=smooth(joint*.5,joint*1.5,e);z=.12+.72*face+.04*fine;r=.78-.48*face;o=.42+.58*face;
 const tint=cell?.dot?[78,86,90]:base;c=tint.map((b,j)=>b*face+[103,100,93][j]*(1-face));if(k===6){const chip=warpedCell(u,v,seed+151,Math.max(18,density),.8),mask=smooth(.025,.12,chip.edge)*smooth(.54,.77,chip.tone)*face;const mineral=chip.tone>.84?[91,108,107]:[151,127,99];c=c.map((b,j)=>b*(1-mask)+mineral[j]*mask);z-=.025*mask;r+=.15*mask;}break}
 case 'asphalt':{
 const chip=warpedCell(u,v,seed,featurePitch?.cells??(k===1?freq*5:freq*12),.4),aggregate=smooth(.025,.19,chip.edge)*smooth(.18,.42,chip.tone);z=.24+.46*aggregate+.09*grain;r=.9;
 c=base.map((v,j)=>v*(1-aggregate)+[112,109,101][j]*aggregate*(.65+.6*chip.tone));
 if(k===2){const crackCells=Math.max(4,Math.min(128,Math.round(coverage*scale/90))),microCells=Math.max(8,Math.min(256,Math.round(coverage*scale/32))),crack=shrinkageCrack(u,v,seed+31,crackCells)*smooth(.18,.65,noise(u,v,seed+69,crackCells*2)),edge=warpedCell(u,v,seed+57,microCells,1.15),network=(1-smooth(.003,.038,edge.edge))*smooth(.30,.65,noise(u,v,seed+65,microCells));z-=.24*crack+.15*network;shade=.86+.18*n-.31*crack-.21*network}
 if(k===3){const field=.46*noise(u,v,seed+67,Math.max(4,freq))+.34*noise(u,v,seed+83,freq*2)+.20*noise(u,v,seed+91,freq*4),patch=smooth(.35,.60,field),lip=(1-smooth(.008,.038,Math.abs(field-.475)))*smooth(.2,.65,noise(u,v,seed+103,freq*3));z=.23+.45*aggregate*(.80+.20*patch)+.04*patch-.04*lip;shade=.88+.12*patch-.07*lip}o=.6+.4*z;break}
 case 'plastic':{
 z=.55+.1*fine;r=.65;
 if(k===1){z=.55+.035*wave(u*freq+n);r=.14}
 if(k===2){let speckle=smooth(.72,.9,fine);z=.46+.16*speckle;c=base.map((v,j)=>v*(1-speckle)+[212,177,123][j]*speckle)}
 if(k===3){const warp=u+.17*(noise(u,v,seed+71,freq)-.5),phase=warp*freq*2+.95*noise(u,v,seed+77,freq*2),flow=wave(phase)**5,scratch=Math.pow(1-anisotropicNoise(warp,v,seed+73,density,4),8),patch=smooth(.32,.7,noise(u,v,seed+101,freq));z=.55+.024*flow*patch+.045*grain-.06*scratch;r=.36+.06*flow*patch+.08*patch;shade=.93+.036*flow*patch-.08*scratch}break}
 }
 z=clamp(z);height[y*w+x]=z;roughness[y*w+x]=clamp(r);ao[y*w+x]=clamp(o);metallic[y*w+x]=clamp(m);out.data.set([...c.map(v=>clamp(v*shade*(.78+.28*z+.10*(fine-.5)),0,255)),255],(y*w+x)*4);
 }
 return {...out,heightField:height,roughnessField:roughness,aoField:ao,metallicField:metallic,coverageMm:coverage,...(featurePitch?{nominalFeaturePitchMm:featurePitch.pitchMm,featureScale:{...featurePitch}}:{})};
}