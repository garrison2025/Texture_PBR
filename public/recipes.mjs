// Independent periodic material structures. Original procedural approximations.
// Each wood/brick recipe changes geometric or surface structure, not just its seed.
import {rgb,mod,hash,noise,fbm,clamp,normalMap,scalar,anisotropicNoise} from './engine.mjs';
import {additionalMaterial} from './recipes-extra.mjs';
import {exactLayout,normalizedPattern,normalizedPatternSample} from './geometry.mjs';
import {herringboneCell,woodFiber,endGrainField,knotField} from './material-shapes.mjs';
const fract=x=>mod(x,1),pi=Math.PI;
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const colors=[[176,124,75],[93,58,35],[165,112,62],[199,156,94],[193,166,126],[216,191,158],[119,111,95],[158,108,65],[174,128,76],[159,102,58],[165,118,78],[151,99,58]];
function plank(u,v,n,m,style){let x=u*n,y=v*m,row=Math.floor(y),xx=fract(x+(style===1?row%2*.5:0)),yy=fract(y);return {x:xx,y:yy,edge:Math.min(xx,1-xx,yy,1-yy),index:Math.floor(x+(style===1?row%2*.5:0))+row*n}}
function weave(u,v,n){let i=Math.floor(u*n),j=Math.floor(v*n),x=fract(u*n),y=fract(v*n),rot=(i+j)%2;return {x:rot?y:x,y:rot?x:y,edge:Math.min(x,1-x,y,1-y),index:i+j*n,rot}}
export function structuredMaterial(category,w,h,seed=42,variant=0,scale=1,options={}){
 if(options.exactLayout)return exactLayout(category,variant,w,h,seed,options);
 if(!['wood','brick'].includes(category))return additionalMaterial(category,w,h,seed,variant,scale,options);
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4194304)throw Error('Structured recipe preview limited to 4 MP');
 const out=rgb(w,h),height=new Float32Array(w*h),rough=new Float32Array(w*h),ao=new Float32Array(w*h);
 let coverage=clamp(options.coverage||1000,100,10000),unit=clamp(options.unit|| (category==='wood'?180:215),20,1000),joint=clamp(options.joint??(category==='wood'?2:10),.1,30);
 let count=Math.max(2,Math.min(40,Math.round(coverage/unit*scale))),rows=Math.max(2,Math.min(60,Math.round(coverage/(category==='brick'?75:unit*2))));if(rows%2)rows++;const gap=clamp(joint/(coverage/count),.002,.22);
 const pattern=category==='wood'&&variant===9?'chevron':category==='brick'?({1:'flemish',4:'english',5:'header',6:'basketweave'}[variant]||null):null;
 const layout=pattern?normalizedPattern(pattern,count,gap,rows):null;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=mod(y+(options.startY||0),options.fullHeight||h)/(options.fullHeight||h),n=fbm(u,v,seed,5),fine=noise(u,v,seed+71,96),i=y*w+x;let z=.5,col,r=.6,oc=1;
  if(category==='wood'){
   let U=u,V=v,edge=1,index=0,grid;
   if([0,6,10,11].includes(variant)){grid=plank(u,v,count,variant===10?rows:2,variant===10?1:0);U=grid.x;V=grid.y;edge=grid.edge;index=grid.index}
   if(variant===7){grid=weave(u,v,Math.max(2,Math.round(count/2)*2));U=grid.x;V=grid.y;edge=grid.edge;index=grid.index}
   if(variant===8){const h=herringboneCell(u,v,Math.max(12,count*2),3);U=h.short;V=h.long;edge=h.edge;index=h.index}if(variant===9){const cell=normalizedPatternSample(layout,u,v);U=cell.short;V=cell.long;edge=cell.edge+gap/2;index=cell.col+cell.row*layout.cols*2}
   const f0=[24,12,18,20,32,46,16,25,24,24,24,20][variant]||24;let f=Math.max(4,Math.min(96,Math.round(f0*scale*([1,2,3,4,5].includes(variant)?coverage/1000:1))));
   let warp=(variant===1?.24:variant===5?.045:.09)*(noise(u,v,seed+3,4)-.5);
   let grain=variant===2?0:woodFiber(U,V,seed,f,variant,index),eye=0,radialSplit=0;
   if(variant===2){const field=endGrainField(u,v,seed,f);grain=field.grain;radialSplit=field.split}
   if(variant===3){const k=knotField(u,v,seed);eye=k.eye;const streak=woodFiber(U+k.bend,V,seed,f,variant,index);grain=streak*(1-.32*eye)+.14*eye*noise(u,v,seed+97,38);}
   let pores=variant===4?Math.pow(1-woodFiber(U,V,seed+139,54,4,index),3)*(.4+.6*grain):variant===5?Math.pow(fine,10):Math.pow(1-fine,10);if(variant===4)grain=.73*grain+.27*noise(u,v,seed+56,19);if(variant===5)grain=.76*grain+.24*noise(u,v,seed+37,9);
   let crack=variant===6?Math.pow(Math.abs(Math.sin(2*pi*(u*9+n*.6))),30):0;
   let saw=variant===11?.15*Math.sin(2*pi*v*72):0;
   z=clamp(.48+(variant===1||variant===2?.32:.24)*grain+.16*(n-.5)-.22*pores-.3*crack-.24*eye-.22*radialSplit+saw);col=colors[variant]||colors[0];
   let seam=smooth(gap*.5,gap*1.4,edge);z*=.22+.78*seam;oc=.45+.55*seam;r=clamp(.53+.23*(1-grain)+.1*crack);
   const tint=(hash(mod(index,Math.max(1,count*rows*16)),1,seed)-.5)*.16;
   let pigment=0;
   if([1,3,4,5].includes(variant)){
    const bend=.018*(noise(u,v,seed+203,4)-.5)+.008*(noise(u,v,seed+207,9)-.5);
    const X=u+bend+(variant===3?knotField(u,v,seed).bend:0);
    const band=anisotropicNoise(X,v,seed+211,Math.max(5,Math.round(f*.78)),3);
    const fineVessel=anisotropicNoise(X,v,seed+223,Math.max(20,f*(variant===5?5:4)),variant===5?13:7);
    const longPore=Math.max(0,1-fineVessel*2.8)**2;
    pigment=(variant===1?.25:variant===3?.17:variant===4?.24:.14)*(band-.5)+(variant===4?.19:.12)*(fineVessel-.5)-(variant===4?.15:.065)*longPore;
    if(variant===1){
     const broad=anisotropicNoise(u,v,seed+301,3,2)-.5,local=anisotropicNoise(u,v,seed+303,5,3)-.5,bow=anisotropicNoise(u,v,seed+305,2,4)-.5;
     const x=u+.11*broad+.055*local+.045*bow,phase=f*x+2.6*(anisotropicNoise(x,v,seed+307,Math.max(3,Math.round(f*.45)),2)-.5)+.43*(anisotropicNoise(x,v,seed+309,f,3)-.5);
     const dist=Math.abs(fract(phase+.5)-.5),band=Math.exp(-((dist/(.055+.07*anisotropicNoise(x,v,seed+311,Math.max(4,Math.round(f*.6)),3)))**2));
     const growth=anisotropicNoise(x,v,seed+313,Math.max(5,f),3),micro=anisotropicNoise(x,v,seed+317,f*7,7),vessel=anisotropicNoise(x,v,seed+319,f*13,9),pore=Math.max(0,1-2.6*vessel)**2;
     const face=.47+.32*(growth-.5)+.22*(micro-.5)-(.19+.17*broad)*band-.16*pore+.12*local;
     pigment=.55*pigment+.70*(face-.47);z=clamp(z+.055*(face-.47));
    }
    z=clamp(z+.16*pigment);
   }
   col=col.map(c=>c*((variant===1?.59:variant===2?.63:.72)+(variant===1?.69:variant===2?.60:.42)*grain+tint+.18*(n-.5)+pigment)*(.35+.65*seam)*(1-.64*eye-.20*radialSplit));
  }else{
   let row=Math.floor(v*rows),X=u*count,Y=v*rows,rot=0;let mode=variant;
   if(mode===0||mode===2)X+=row%2*.5;
   else if(mode===1){X*=2;const cell=Math.floor(X),pair=mod(cell,3);X=pair===0?X:Math.floor(X/3)+fract((X-1)/2);X+=row%2*.5}
   else if(mode===4){if(row%2)X*=2;else X+=.5}
   else if(mode===5)X*=2;
   else if(mode===6){let g=weave(u,v,Math.max(2,Math.round(count/2)*2));X=g.x*2;Y=g.y;rot=g.rot}
   else if(mode===7){X=(u+v)*count;Y=(v-u)*count*2}
   let xx=fract(X),yy=fract(Y),edge=Math.min(xx,1-xx,yy,1-yy);if(mode===7){const h=herringboneCell(u,v,Math.max(12,count*2),3);edge=h.edge;X=h.index;row=0}let wear=mode===2?(.018+.035*n):0;
   const cell=layout?normalizedPatternSample(layout,u,v):null;if(cell){edge=cell.edge+gap/2;X=cell.col;row=cell.row}
   let mask=smooth(gap*.5,gap*1.4+wear,edge),brickNoise=hash(cell?cell.col:mod(Math.floor(X),mode===5?count*2:count),cell?cell.row:mod(row,rows),seed);
   let pits=Math.pow(1-fine,6),faceNoise=noise(u,v,seed+111,Math.max(16,count*7));z=clamp(.12+mask*(.58+.22*(n-.5)+.07*(faceNoise-.5)-.19*pits));oc=.4+.6*mask;r=clamp(.76+.13*(1-mask)+.06*(faceNoise-.5));let brick=(cell?.header?[153,72,46]:[169,83,53]).map(c=>c*(.83+.34*brickNoise+.24*(n-.5)+.10*(faceNoise-.5)-.09*pits));col=brick.map((c,j)=>c*mask+[112,107,98][j]*(1-mask));
  }
  height[i]=z;rough[i]=r;ao[i]=oc;out.data.set([...col.map(c=>clamp(c,0,255)),255],i*4);
 }
 return {...out,heightField:height,roughnessField:rough,aoField:ao,coverageMm:coverage,...((category==='brick'||[0,6,7,8,9,10,11].includes(variant))?{actualUnitMm:coverage/count}:{}),...(category==='wood'&&variant===2?{radialGrowth:{nominalCenterPitchMm:coverage/(2.35*Math.max(6,Math.min(96,Math.round(18*scale*coverage/1000)))),model:'periodic transverse growth arcs; local pitch varies'}}:{})};
}
// Strength is defined at a 512px reference UV tile; strips use full height, not halo height.
export function structuredMaps(im,strength=3,fullHeight=im.height){const {width:w,height:h,heightField:a}=im;return {base:im,height:{...scalar(a,w,h),heightField:a},normal:normalMap(a,w,h,strength,false,im.geometry?.periodic===false?'clamp':'repeat',[w/512,fullHeight/512]),roughness:scalar(im.roughnessField,w,h),metallic:scalar(im.metallicField||new Float32Array(w*h),w,h),ao:scalar(im.aoField,w,h)}}
