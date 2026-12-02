import {rgb,mod,clamp,noise,hash} from './engine.mjs';
import {herringboneCell} from './material-shapes.mjs';
export const unitFactor={mm:1,cm:10,m:1000,in:25.4};
export function toMM(value,unit='mm'){const n=Number(value)*unitFactor[unit];if(!Number.isFinite(n)||n<=0)throw Error('Length must be positive');return n}
export function layoutGeometry({width=1206,height=606,bodyW=600,bodyH=300,joint=3,offset=false,fit=true}={}){
 if(![width,height,bodyW,bodyH,joint].every(Number.isFinite)||Math.min(width,height,bodyW,bodyH)<=0||joint<0||joint>Math.min(bodyW,bodyH)*.25)throw Error('Invalid coverage, body size or joint');
 const px=bodyW+joint,py=bodyH+joint,periodY=py*(offset?2:1),cols=Math.max(1,Math.round(width/px)),cycles=Math.max(1,Math.round(height/periodY)),rows=cycles*(offset?2:1);
 if(fit){width=cols*px;height=rows*py}
 const periodic=Math.abs(width/px-Math.round(width/px))<1e-8&&Math.abs(height/periodY-Math.round(height/periodY))<1e-8;
 return {widthMm:width,heightMm:height,bodyW,bodyH,joint,pitchX:px,pitchY:py,cols,rows,offset,periodic,fit};
}

 // Physical repeat periods for supported non-rectangular arrangements.
export function complexLayoutGeometry({width=1206,height=606,bodyW=600,bodyH=300,joint=3,fit=true,pattern}={}){
 if(![width,height,bodyW,bodyH,joint].every(Number.isFinite)||Math.min(width,height,bodyW,bodyH)<=0||joint<0||joint>Math.min(bodyW,bodyH)*.25)throw Error('Invalid coverage, body size or joint');
 let pitchX,pitchY,aspect=null,shortPitch=null;
 if(pattern==='herringbone'){
  shortPitch=bodyH+joint;aspect=Math.round((bodyW+joint)/shortPitch);
  if(aspect<2||aspect>4||Math.abs(bodyW+joint-aspect*shortPitch)>1e-6*shortPitch)throw Error('Exact herringbone requires long body + joint = 2, 3 or 4 × (short body + joint). Adjust body width; dimensions are never stretched.');
  pitchX=pitchY=2*aspect*shortPitch;
 }else if(pattern==='hexagonal'){
  // Point-up regular hexagon: bodyW is horizontal flat-to-flat width.
  bodyH=2*bodyW/Math.sqrt(3);pitchX=bodyW+joint;pitchY=Math.sqrt(3)*pitchX;
 }else throw Error('Unknown complex layout');
 const cols=Math.max(1,Math.round(width/pitchX)),rows=Math.max(1,Math.round(height/pitchY));
 if(fit){width=cols*pitchX;height=rows*pitchY}
 const periodic=Math.abs(width/pitchX-Math.round(width/pitchX))<1e-8&&Math.abs(height/pitchY-Math.round(height/pitchY))<1e-8;
 return {pattern,widthMm:width,heightMm:height,bodyW,bodyH,joint,pitchX,pitchY,cols,rows,periodic,fit,aspect,shortPitch};
}
export function complexLayoutSample(g,x,y){
 if(g.pattern==='herringbone'){
  const h=herringboneCell(x/g.pitchX,y/g.pitchY,2*g.aspect,g.aspect);
  return {edge:h.edge*g.shortPitch-g.joint/2,col:h.index,row:0,vertical:h.vertical};
 }
 const p=g.pitchX,step=g.pitchY/2,baseRow=Math.floor(y/step);let best=Infinity,col=0,row=0;
 for(let r=baseRow-1;r<=baseRow+1;r++){
  const shift=mod(r,2)*p/2,baseCol=Math.floor((x-shift)/p);
  for(let c=baseCol-1;c<=baseCol+1;c++){
   const dx=x-(c*p+shift),dy=y-r*step,d=Math.max(Math.abs(dx),Math.abs(.5*dx+Math.sqrt(3)/2*dy),Math.abs(.5*dx-Math.sqrt(3)/2*dy));
   if(d<best){best=d;col=c;row=r}
  }
 }
 return {edge:g.bodyW/2-best,col:g.periodic?mod(col,g.cols):col,row:g.periodic?mod(row,2*g.rows):row};
}

export function exactLayout(category,variant,w,h,seed,options){
 const pattern=category==='tile'&&variant===2?'hexagonal':(category==='tile'&&variant===1||category==='brick'&&variant===7)?'herringbone':null;
 const supported=pattern||category==='tile'&&[0,3].includes(variant)||category==='brick'&&[0,2,3].includes(variant);
 if(!supported)throw Error('Exact layout is available for square/subway/herringbone/hexagonal tile and running/worn/stacked/herringbone brick recipes only');
 const g=(pattern?complexLayoutGeometry:layoutGeometry)({pattern,width:options.coverage,height:options.coverageH,bodyW:options.unit,bodyH:options.unitH,joint:options.joint,fit:options.fitLayout!==false,offset:category==='tile'?variant===3:variant!==3});
 const fullH=options.fullHeight||h,startY=options.startY||0,out=rgb(w,h),height=new Float32Array(w*h),rough=new Float32Array(w*h),ao=new Float32Array(w*h),metallic=new Float32Array(w*h),depth=clamp(options.jointDepth??.2,0,1),bevel=Math.min(g.bodyW/4,g.bodyH/4,Math.max(0,options.bevel??2));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const u=(x+.5)/w,v=((g.periodic?mod(startY+y,fullH):Math.max(0,Math.min(fullH-1,startY+y)))+.5)/fullH,mmX=u*g.widthMm,mmY=v*g.heightMm,row=Math.floor(mmY/g.pitchY),sx=mmX+(g.offset&&row%2?g.pitchX/2:0),col=Math.floor(sx/g.pitchX),X=mod(sx,g.pitchX),Y=mod(mmY,g.pitchY),edge=Math.min(X-g.joint/2,g.pitchX-X-g.joint/2,Y-g.joint/2,g.pitchY-Y-g.joint/2);
 const cell=pattern?complexLayoutSample(g,mmX,mmY):{edge,col:g.periodic?mod(col,g.cols):col,row:g.periodic?mod(row,g.rows):row};
 const mask=bevel?clamp(cell.edge/bevel):+(cell.edge>=0),mix=mask*mask*(3-2*mask),fine=noise(u,v,seed+7,96),n=noise(u,v,seed,16),i=y*w+x,tint=hash(cell.col,cell.row,seed);
 const color=category==='brick'?[170,82,54]:[212,205,189],mortar=[112,109,101],shade=.82+.28*tint+.1*(fine-.5);
 height[i]=clamp(.65-depth*(1-mix)+mix*(category==='brick'?.1*(n-.5):.025*(fine-.5)));rough[i]=.82*(1-mix)+(category==='brick'?.76:.32)*mix;ao[i]=.6+.4*mix;
 out.data.set([...color.map((c,j)=>clamp(c*shade*mix+mortar[j]*(1-mix),0,255)),255],i*4);
 }return {...out,heightField:height,roughnessField:rough,aoField:ao,metallicField:metallic,geometry:{...g,mmPerPixelX:g.widthMm/w,mmPerPixelY:g.heightMm/fullH}};
}