import {rgb,clamp} from './engine.mjs';
export const DIRECTIONS=Object.freeze(['top','right','bottom','left']);
export const DEFAULT_AZIMUTHS=Object.freeze([90,0,270,180]);
const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,enc=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function num(x,min,max,label,integer=false){if(!Number.isFinite(x)||x<min||x>max||integer&&!Number.isInteger(x))throw Error('Invalid '+label);return x}
export function lightCalibration(p={}){
 const indices=DIRECTIONS.map((d,i)=>num(p[d+'Index']??i+1,1,4,d+' image number',true)-1);
 if(new Set(indices).size!==4)throw Error('Choose four distinct image numbers');
 return DIRECTIONS.map((d,i)=>{const angle=num(p[d+'Angle']??45,0,80,d+' angle'),azimuth=num(p[d+'Azimuth']??DEFAULT_AZIMUTHS[i],0,360,d+' azimuth'),gain=num(p[d+'Gain']??1,.25,4,d+' exposure'),black=num(p[d+'Black']??0,0,.2,d+' measured linear black level'),dx=num(p[d+'DX']??0,-128,128,d+' X offset'),dy=num(p[d+'DY']??0,-128,128,d+' Y offset'),s=Math.sin(angle*Math.PI/180),c=Math.cos(angle*Math.PI/180);const phi=azimuth*Math.PI/180,cos=Math.abs(Math.cos(phi))<1e-14?0:Math.cos(phi),sin=Math.abs(Math.sin(phi))<1e-14?0:Math.sin(phi);return {direction:d,index:indices[i],angleFromNormal:angle,azimuthDegrees:azimuth,relativeExposure:gain,linearBlackLevel:black,offset:[dx,dy],vector:[s*cos,s*sin,c]}});
}
function inverse3(a){
 const m=a.map((row,i)=>[...row,...[0,1,2].map(j=>i===j?1:0)]);
 for(let c=0;c<3;c++){let k=c;for(let r=c+1;r<3;r++)if(Math.abs(m[r][c])>Math.abs(m[k][c]))k=r;if(Math.abs(m[k][c])<1e-7)return null;[m[c],m[k]]=[m[k],m[c]];const q=m[c][c];for(let j=0;j<6;j++)m[c][j]/=q;for(let i=0;i<3;i++)if(i!==c){const t=m[i][c];for(let j=0;j<6;j++)m[i][j]-=t*m[c][j]}}
 return m.map(row=>row.slice(3));
}
export function calibratedNormal(images,p={}){
 if(!Array.isArray(images)||images.length!==4)throw Error('Select exactly four calibrated photos');
 const {width:w,height:h}=images[0];if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h*4>16777216||images.some(im=>im.width!==w||im.height!==h||im.data?.length!==w*h*4))throw Error('Four photos must share dimensions and combined 16 MP limit');
 const encoding=p.lightEncoding??'srgb';if(!['srgb','linear'].includes(encoding))throw Error('Invalid photo intensity encoding');
 const decode=encoding==='linear'?x=>x:lin,table=Float64Array.from({length:256},(_,i)=>decode(i/255));
 const channel=p.lightChannel??'luma',channelIndex={red:0,green:1,blue:2}[channel];
 if(!['luma','red','green','blue'].includes(channel))throw Error('Invalid photo intensity channel');
 const precise=images.map(im=>im.heightField!=null);
 if(precise.some(Boolean)&&!precise.every(Boolean))throw Error('Do not mix 16-bit grayscale captures with 8-bit color captures in the four-light solve');
 if(precise.every(Boolean)&&images.some(im=>!(im.heightField instanceof Float32Array)||im.heightField.length!==w*h))throw Error('Invalid original 16-bit grayscale samples');
 if(precise.every(Boolean)&&channel!=='luma')throw Error('For grayscale captures choose luminance intensity');
 const sourceDepth=precise.every(Boolean)?16:8;
 const cal=lightCalibration(p),x0=Math.ceil(Math.max(0,...cal.map(q=>-q.offset[0]))),y0=Math.ceil(Math.max(0,...cal.map(q=>-q.offset[1]))),x1=Math.floor(Math.min(w,...cal.map(q=>w-q.offset[0]))),y1=Math.floor(Math.min(h,...cal.map(q=>h-q.offset[1]))),W=x1-x0,H=y1-y0;
 // Integer paths keep exactly the original sample and math. Fractional offsets
 // interpolate decoded linear luminance, never gamma-encoded intensities.
 const samplers=cal.map(q=>{
  const dx=Math.floor(q.offset[0]),dy=Math.floor(q.offset[1]),fx=q.offset[0]-dx,fy=q.offset[1]-dy;
  const taps=[[0,(1-fx)*(1-fy)],[4,fx*(1-fy)],[w*4,(1-fx)*fy],[w*4+4,fx*fy]].filter(t=>t[1]>0);
  return {data:images[q.index].data,field:images[q.index].heightField,offset:(dy*w+dx)*4,taps};
 });
 const minObservations=p.lightRequireFour?4:3,rejectionReasons=Object.fromEntries(DIRECTIONS.map(d=>[d,{transparent:0,clipped:0,lowSignal:0}]));
 if(W<1||H<1||W*H<w*h*.25)throw Error('Manual offsets leave insufficient shared image area');
 const solvers=new Map();for(let mask=0;mask<16;mask++){const ids=[0,1,2,3].filter(i=>mask&(1<<i));if(ids.length<3)continue;const ata=[0,1,2].map(i=>[0,1,2].map(j=>ids.reduce((s,k)=>s+cal[k].vector[i]*cal[k].vector[j],0))),inv=inverse3(ata);if(inv){const norm=a=>Math.max(...a.map(row=>row.reduce((s,v)=>s+Math.abs(v),0))),condition=norm(ata)*norm(inv);if(condition<=400)solvers.set(mask,{ids,condition,coeff:inv.map(row=>ids.map(k=>row.reduce((s,v,j)=>s+v*cal[k].vector[j],0)))})}}
 if(!solvers.has(15))throw Error('Light directions are degenerate or too poorly conditioned; use more widely separated lights');
 const out=rgb(W,H),confidence=rgb(W,H),counts={full:0,partial:0,invalid:0},rejected=[0,0,0,0],obs=new Float64Array(4);let residualSum=0,maxResidual=0,strictRejected=0;const invalidReasons={insufficientOrIllConditioned:0,strictFourRequired:0,lowMagnitude:0,nonPositiveZ:0,highResidual:0};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let mask=0;obs.fill(0);const origin=((y+y0)*w+x+x0)*4;
  for(let k=0;k<4;k++){
   const q=cal[k],s=samplers[k],a=s.data,i=origin+s.offset;let lum=0,reason=null;
   for(const [delta,weight] of s.taps){
    const j=i+delta;
    if(a[j+3]<250){reason='transparent';break}
    if(s.field){
     const value=s.field[j/4];
     if(!Number.isFinite(value)||value<0||value>1){reason='lowSignal';break}
     if(value>=65534/65535){reason='clipped';break}
     lum+=weight*decode(value);
    }else if(channelIndex!=null){
     if(a[j+channelIndex]>=254){reason='clipped';break}
     lum+=weight*table[a[j+channelIndex]];
    }else{
     if(Math.max(a[j],a[j+1],a[j+2])>=254){reason='clipped';break}
     lum+=weight*(.2126*table[a[j]]+.7152*table[a[j+1]]+.0722*table[a[j+2]]);
    }
   }
   const signal=lum-q.linearBlackLevel;
   if(!reason&&signal<=.002)reason='lowSignal';
   if(reason){rejected[k]++;rejectionReasons[q.direction][reason]++;continue}
   obs[k]=signal/q.relativeExposure;mask|=1<<k;
  }
  const solver=solvers.get(mask),i=(y*W+x)*4;let n=null,c=0;
  if(!solver)invalidReasons.insufficientOrIllConditioned++;
  if(solver&&solver.ids.length<minObservations){strictRejected++;invalidReasons.strictFourRequired++;}
  if(solver&&solver.ids.length>=minObservations){const {ids,coeff}=solver,g=coeff.map(row=>row.reduce((s,v,j)=>s+v*obs[ids[j]],0)),len=Math.hypot(...g),r=Math.sqrt(ids.reduce((s,k)=>s+(cal[k].vector.reduce((a,v,j)=>a+v*g[j],0)-obs[k])**2,0)/ids.length)/Math.max(.001,ids.reduce((s,k)=>s+obs[k],0)/ids.length);
   if(!(len>.015))invalidReasons.lowMagnitude++;else if(!(g[2]>0))invalidReasons.nonPositiveZ++;else if(!(r<=.20))invalidReasons.highResidual++;else{n=g.map(v=>v/len);c=ids.length===4?255:128;residualSum+=r;maxResidual=Math.max(maxResidual,r)}}
  if(c===255)counts.full++;else if(c===128)counts.partial++;else counts.invalid++;
  // No inferred normal when insufficient observations; neutral RGB is only a transparent sentinel.
  out.data.set(n?[...n.map(v=>(v*.5+.5)*255),255]:[128,128,255,0],i);confidence.data.set([c,c,c,255],i);
 }
 const pixels=W*H,valid=counts.full+counts.partial,gains=cal.map(q=>q.relativeExposure),exposureRatio=Math.max(...gains)/Math.min(...gains),condition=solvers.get(15).condition;
 const captureDiagnostics={exposureRatio,condition,validFraction:valid/pixels,fullFraction:counts.full/pixels,advisories:[...(exposureRatio>2?['Exposure factors differ by more than 2:1. Prefer balanced measured lighting and re-capture; do not guess or stretch intensities.']:[]),...(condition>100?['Light directions are poorly separated; use more widely separated calibrated directions.']:[]),...(valid/pixels<.8?['Inspect invalid causes and confidence. Improve registration, diffuse lighting, clipping and signal before export.']:[])],scope:'Acquisition guidance only; heuristic advisory thresholds, not accuracy certification or changes to solver acceptance.'};
 return {out,confidence,low:(counts.partial+counts.invalid)/pixels,report:{schema:1,model:'calibrated linear Lambertian least squares with optional measured black level subtraction before exposure normalization; partial three-direction solution lacks redundancy; invalid normals transparent',synthetic:!!p.lightSynthetic,intensityEncoding:encoding,intensityChannel:channel,sourceSampleBitDepth:sourceDepth,invalidReasons,captureDiagnostics,normalEquationCondition:condition,sourceDimensions:[w,h],crop:{x:x0,y:y0,width:W,height:H},calibration:cal,registration:{method:'manual subpixel translation; bilinear interpolation of decoded linear intensity; clipped or transparent contributing samples rejected',fractional:cal.some(q=>q.offset.some(v=>!Number.isInteger(v)))},minimumObservations:minObservations,strictRejected,rejectionReasons,counts,rejectedByDirection:Object.fromEntries(DIRECTIONS.map((d,i)=>[d,rejected[i]])),meanRelativeResidual:valid?residualSum/valid:null,maxRelativeResidual:valid?maxResidual:null,limitations:'Fixed camera, known relative exposures, diffuse near-planar sample. Optional uniform black level must be independently measured in linear intensity; cannot correct spatially varying ambient lighting or specular reflections. A fixed color channel must be calibrated consistently across all captures and is not an automatic specular correction. Original 16-bit noninterlaced grayscale PNG data uses the selected transfer encoding; no RAW or RGB16 support. Manual subpixel translations only; no automatic registration, rotation/perspective correction or physical measurement.'}};
}
export function syntheticFourLights(w=96,h=64){
 const cal=lightCalibration(),images=Array.from({length:4},()=>rgb(w,h));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const nx=.27*Math.sin(2*Math.PI*x/w),ny=.23*Math.cos(2*Math.PI*y/h),nz=Math.sqrt(1-nx*nx-ny*ny),albedo=.43+.08*Math.cos(2*Math.PI*x/w)*Math.sin(2*Math.PI*y/h);for(let k=0;k<4;k++){const [a,b,c]=cal[k].vector,v=enc(clamp(albedo*Math.max(0,a*nx+b*ny+c*nz)))*255;images[k].data.set([v,v,v,255],(y*w+x)*4)}}
 return images;
}
