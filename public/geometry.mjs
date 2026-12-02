import {rgb,mod,clamp,noise,hash} from './engine.mjs';
import {herringboneCell,woodFiber} from './material-shapes.mjs';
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
 let pitchX,pitchY,aspect=null,shortPitch=null,headerWidth=null,dotRadius=null,cornerCut=null,boardPitch=null;
 if(pattern==='herringbone'){
  shortPitch=bodyH+joint;aspect=Math.round((bodyW+joint)/shortPitch);
  if(aspect<2||aspect>4||Math.abs(bodyW+joint-aspect*shortPitch)>1e-6*shortPitch)throw Error('Exact herringbone requires long body + joint = 2, 3 or 4 × (short body + joint). Adjust body width; dimensions are never stretched.');
  pitchX=pitchY=2*aspect*shortPitch;
 }else if(pattern==='hexagonal'){
  // Point-up regular hexagon: bodyW is horizontal flat-to-flat width.
  bodyH=2*bodyW/Math.sqrt(3);pitchX=bodyW+joint;pitchY=Math.sqrt(3)*pitchX;
 }else if(pattern==='basketweave'){
  shortPitch=bodyH+joint;boardPitch=bodyW+joint;
  if(Math.abs(boardPitch-2*shortPitch)>1e-6*shortPitch)throw Error('Basketweave requires long body + joint = 2 × (short body + joint).');
  pitchX=pitchY=2*boardPitch;
 }else if(pattern==='chevron'){
  // Actual long edge length and perpendicular short width; vertical mitre cut at 45 degrees.
  boardPitch=bodyW/Math.sqrt(2)+joint;pitchX=2*boardPitch;pitchY=Math.sqrt(2)*(bodyH+joint);
 }else if(pattern==='octagon-dot'){
  bodyH=bodyW;pitchX=pitchY=bodyW+joint;cornerCut=bodyW/(2+Math.sqrt(2));
  dotRadius=cornerCut+(1-Math.sqrt(2))*joint;
  if(dotRadius<=0)throw Error('Joint is too wide for the derived square dot.');
 }else if(['flemish','english','header'].includes(pattern)){
  const p=bodyW+joint;headerWidth=p/2-joint;
  if(headerWidth<=0)throw Error('Joint is too wide for a half-module header.');
  pitchX=pattern==='flemish'?1.5*p:pattern==='header'?p/2:p;pitchY=2*(bodyH+joint);
 }else throw Error('Unknown complex layout');
 const cols=Math.max(1,Math.round(width/pitchX)),rows=Math.max(1,Math.round(height/pitchY));
 if(fit){width=cols*pitchX;height=rows*pitchY}
 const periodic=Math.abs(width/pitchX-Math.round(width/pitchX))<1e-8&&Math.abs(height/pitchY-Math.round(height/pitchY))<1e-8;
 return {pattern,widthMm:width,heightMm:height,bodyW,bodyH,joint,pitchX,pitchY,cols,rows,periodic,fit,aspect,shortPitch,headerWidth,dotRadius,cornerCut,boardPitch,...(pattern==='octagon-dot'?{dotSideMm:Math.SQRT2*dotRadius}: {})};
}
export function complexLayoutSample(g,x,y){
 if(g.pattern==='herringbone'){
  const h=herringboneCell(x/g.pitchX,y/g.pitchY,2*g.aspect,g.aspect);
  return {edge:h.edge*g.shortPitch-g.joint/2,col:h.index,row:0,vertical:h.vertical,short:h.short,long:h.long};
 }
 const J=g.joint;
 if(g.pattern==='basketweave'){
  const p=g.boardPitch,c=Math.floor(x/p),r=Math.floor(y/p),X=mod(x,p),Y=mod(y,p),vertical=mod(c+r,2)===1,short=vertical?X:Y,long=vertical?Y:X,k=Math.floor(short/g.shortPitch),q=mod(short,g.shortPitch);
  return {edge:Math.min(q,g.shortPitch-q,long,p-long)-J/2,col:2*(g.periodic?mod(c,g.cols*2):c)+k,row:g.periodic?mod(r,g.rows*2):r,vertical};
 }
 if(g.pattern==='chevron'){
  const p=g.boardPitch,c=Math.floor(x/p),X=mod(x,p),vertical=mod(c,2)===1,slope=vertical?p-X:X,Y=y-slope,r=Math.floor(Y/g.pitchY),q=mod(Y,g.pitchY);
  return {short:q/g.pitchY,long:X/p,edge:Math.min(X-J/2,p-X-J/2,q/Math.SQRT2-J/2,(g.pitchY-q)/Math.SQRT2-J/2),col:g.periodic?mod(c,2*g.cols):c,row:g.periodic?mod(r,g.rows):r,vertical};
 }
 if(g.pattern==='octagon-dot'){
  const p=g.pitchX,c=Math.round(x/p),r=Math.round(y/p),X=Math.abs(x-c*p),Y=Math.abs(y-r*p),oct=Math.min(g.bodyW/2-X,g.bodyW/2-Y,(g.bodyW-g.cornerCut-X-Y)/Math.SQRT2);
  const dc=Math.floor(x/p),dr=Math.floor(y/p),dx=Math.abs(x-(dc+.5)*p),dy=Math.abs(y-(dr+.5)*p),dot=(g.dotRadius-dx-dy)/Math.SQRT2;
  if(dot>oct)return {edge:dot,col:g.periodic?mod(dc,g.cols):dc,row:g.periodic?mod(dr,g.rows):dr,dot:true};
  return {edge:oct,col:g.periodic?mod(c,g.cols):c,row:g.periodic?mod(r,g.rows):r,dot:false};
 }
 if(['flemish','english','header'].includes(g.pattern)){
  const p=g.bodyW+J,py=g.bodyH+J,r=Math.floor(y/py),Y=mod(y,py),odd=mod(r,2),shift=g.pattern==='flemish'?odd*g.pitchX/2:g.pattern==='english'?odd*p/4:odd*p/4,X=x+shift;
  let start,span,c,header;
  if(g.pattern==='flemish'){
   const k=Math.floor(X/g.pitchX),q=mod(X,g.pitchX);header=q>=p;start=k*g.pitchX+(header?p:0);span=header?p/2:p;c=2*k+Number(header);
  }else{header=g.pattern==='header'||odd===1;span=header?p/2:p;c=Math.floor(X/span);start=c*span}
  return {edge:Math.min(X-start,start+span-X,Y,py-Y)-J/2,col:g.periodic?mod(c,Math.round(g.widthMm/(g.pattern==='flemish'?g.pitchX/2:span))):c,row:g.periodic?mod(r,2*g.rows):r,header};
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
 const wood=category==='wood',pattern=(category==='tile'?[null,'herringbone','hexagonal',null,'chevron','basketweave',null,'octagon-dot']:category==='brick'?[null,'flemish',null,null,'english','header','basketweave','herringbone']:wood?{8:'herringbone',9:'chevron'}:{})[variant];
 if(!Number.isInteger(variant)||(wood?![0,6,7,8,9,10,11].includes(variant):!['brick','tile'].includes(category)||variant<0||variant>7))throw Error('Exact layout is available for board/parquet wood recipes, brick and tile. Choose a supported paving recipe.');
 const args={pattern,width:options.coverage,height:options.coverageH,bodyW:options.unit,bodyH:options.unitH,joint:options.joint,fit:options.fitLayout!==false,offset:wood?variant===10:category==='tile'?variant===3:variant!==3};
 if(wood&&variant===7&&Math.abs(args.bodyW-args.bodyH)>1e-7)throw Error('Alternating square parquet requires equal body length and width.');
 let g=(pattern?complexLayoutGeometry:layoutGeometry)(args);
 if(wood&&variant===7){const cols=Math.max(1,Math.round(g.widthMm/(2*g.pitchX)))*2,rows=Math.max(1,Math.round(g.heightMm/(2*g.pitchY)))*2,widthMm=args.fit?cols*g.pitchX:args.width,heightMm=args.fit?rows*g.pitchY:args.height;g={...g,widthMm,heightMm,cols,rows,periodic:Math.abs(widthMm/(2*g.pitchX)-Math.round(widthMm/(2*g.pitchX)))<1e-8&&Math.abs(heightMm/(2*g.pitchY)-Math.round(heightMm/(2*g.pitchY)))<1e-8};}

 const fullH=options.fullHeight||h,startY=options.startY||0,out=rgb(w,h),height=new Float32Array(w*h),rough=new Float32Array(w*h),ao=new Float32Array(w*h),metallic=new Float32Array(w*h),depth=clamp(options.jointDepth??.2,0,1),bevel=Math.min(g.bodyW/4,g.bodyH/4,Math.max(0,options.bevel??2));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const u=(x+.5)/w,v=((g.periodic?mod(startY+y,fullH):Math.max(0,Math.min(fullH-1,startY+y)))+.5)/fullH,mmX=u*g.widthMm,mmY=v*g.heightMm,row=Math.floor(mmY/g.pitchY),sx=mmX+(g.offset&&row%2?g.pitchX/2:0),col=Math.floor(sx/g.pitchX),X=mod(sx,g.pitchX),Y=mod(mmY,g.pitchY),edge=Math.min(X-g.joint/2,g.pitchX-X-g.joint/2,Y-g.joint/2,g.pitchY-Y-g.joint/2);
 const cell=pattern?complexLayoutSample(g,mmX,mmY):{edge,col:g.periodic?mod(col,g.cols):col,row:g.periodic?mod(row,g.rows):row};
 const mask=bevel?clamp(cell.edge/bevel):+(cell.edge>=0),mix=mask*mask*(3-2*mask),fine=noise(u,v,seed+7,96),n=noise(u,v,seed,16),i=y*w+x,tint=hash(cell.col,cell.row,seed);
 const color=wood?(variant===6?[121,111,94]:[176,124,75]):category==='brick'?[170,82,54]:cell.dot?[83,89,92]:category==='tile'&&variant===6&&fine>.67?[125,119,112]:[212,205,189],mortar=wood?[58,46,34]:[112,109,101];
 let grain=.5,crack=0,shade=.82+.28*tint+.1*(fine-.5);
 if(wood){
 const turn=variant===7&&mod(cell.col+cell.row,2)===1;
 let short=cell.short??(turn?X/g.pitchX:Y/g.pitchY),long=cell.long??(turn?Y/g.pitchY:X/g.pitchX);
 grain=woodFiber(short,long,seed,variant===11?28:20,variant,Math.abs(cell.col+cell.row*4096));
 if(variant===6)crack=Math.pow(1-noise(short,long,seed+101,13),9);
 if(variant===11)grain=clamp(grain+.15*Math.sin(2*Math.PI*long*32));
 shade=(.68+.42*grain+.16*tint)*(1-.32*crack);
 }
 height[i]=clamp(.65-depth*(1-mix)+mix*(wood?.12*(grain-.5)-.22*crack:category==='brick'?.1*(n-.5):.025*(fine-.5)));rough[i]=.82*(1-mix)+(wood?.61+.15*(1-grain):category==='brick'?.76:.32)*mix;ao[i]=.6+.4*mix;
 out.data.set([...color.map((c,j)=>clamp(c*shade*mix+mortar[j]*(1-mix),0,255)),255],i*4);
 }return {...out,heightField:height,roughnessField:rough,aoField:ao,metallicField:metallic,geometry:{...g,mmPerPixelX:g.widthMm/w,mmPerPixelY:g.heightMm/fullH}};
}

// Approximate coverage mode still uses intact repeat geometry, not diagonal-grid shortcuts.
// Units here are normalized; only exactLayout exposes millimeter claims.
export function normalizedPattern(pattern,count,gap=.035,rows=count){
 const n=Math.max(2,Math.round(count)),j=clamp(gap,.002,.18);
 let bodyW=3-j,bodyH=1-j,width=3*n,height=3*n;
 if(pattern==='basketweave'){bodyW=2-j;width=2*n;height=2*n}
 if(pattern==='chevron'){bodyW=3;bodyH=1-j;width=3*n;height=3*n}
 if(pattern==='octagon-dot'||pattern==='hexagonal'){bodyW=1-j;bodyH=1-j;width=n;height=n}
 if(['flemish','english','header'].includes(pattern)){height=Math.max(2,Math.round(rows))}
 const geometry=complexLayoutGeometry({pattern,width,height,bodyW,bodyH,joint:j,fit:true});
 return geometry;
}
export function normalizedPatternSample(g,u,v){
 return complexLayoutSample(g,mod(u,1)*g.widthMm,mod(v,1)*g.heightMm);
}
