import {rgb,clamp} from './engine.mjs';
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const c=clamp,read=(im,i)=>[0,1,2].map(k=>linear(im.data[4*i+k]/255)),scalarAt=(im,i)=>c(im.heightField?im.heightField[i]:im.data[4*i]/255);
const write=(im,i,a,alpha)=>im.data.set([...a.map(v=>255*srgb(c(v))),alpha],4*i);
const data=(im,i,v,alpha)=>im.data.set([255*c(v),255*c(v),255*c(v),alpha],4*i);
export function convertWorkflow(first,images,p={}){
 const forward=p.specMode==='metal-rough-to-spec-gloss',reverse=p.specMode==='spec-gloss-to-metal-rough';
 if(!forward&&!reverse)throw Error('Unknown PBR conversion');
 if(images?.length!==2)throw Error('Import exactly three aligned maps in the displayed order');
 const all=[first,...images],{width:w,height:h}=first,N=w*h,f0=p.specLevel??.04;
 if(!Number.isFinite(f0)||f0<.01||f0>.16)throw Error('Conversion dielectric F0 must be between 0.01 and 0.16');
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||N>4194304||all.some(im=>im.width!==w||im.height!==h||im.data?.length!==N*4))throw Error('Conversion requires three equal-size maps up to 4 MP');
 const sourceNames=forward?['base','metallic','roughness']:['diffuse','specular','gloss'],outputNames=forward?['diffuse','specular','gloss']:['base','metallic','roughness'],sources=Object.fromEntries(sourceNames.map((k,i)=>['source-'+k,all[i]])),maps=Object.fromEntries(outputNames.map(k=>[k,rgb(w,h)]));
 let maxResidual=0,sum=0,ambiguous=0,alphaMismatch=0,nonGray=0;
 for(let i=0;i<N;i++){
  const alpha=Math.min(...all.map(im=>im.data[4*i+3]));if(all.some(im=>im.data[4*i+3]!==alpha))alphaMismatch++;
  for(const im of forward?images:[images[1]])if(!im.heightField&&(im.data[4*i]!==im.data[4*i+1]||im.data[4*i]!==im.data[4*i+2]))nonGray++;
  const A=read(first,i),B=images[0],q=scalarAt(images[1],i);
  if(forward){const m=scalarAt(B,i);write(maps.diffuse,i,A.map(x=>x*(1-m)),alpha);write(maps.specular,i,A.map(x=>f0*(1-m)+x*m),alpha);data(maps.gloss,i,1-q,alpha)}
  else{
   const S=read(B,i),D=A,d=Math.max(...D),s=Math.max(...S),disc=(s+d)**2-4*f0*d;
   // t=1-metallic. Solve max-channel quadratic then evaluate RGB fit,
   // including endpoint candidates for inconsistent or quantized inputs.
   const candidates=[0,1];if(disc>=0){const root=Math.sqrt(disc);for(const t of [((s+d)-root)/(2*f0),((s+d)+root)/(2*f0)])if(t>0&&t<1)candidates.push(t)}
   const fits=candidates.map(t=>{const m=1-t,base=t<1e-7?S.map(v=>c(v)):D.map(v=>c(v/t));const residual=Math.sqrt(base.reduce((sum,v,k)=>sum+(v*t-D[k])**2+(f0*t+v*m-S[k])**2,0)/6);return {m,base,residual}}).sort((a,b)=>a.residual-b.residual||a.m-b.m);
   const fit=fits[0];if(fits.some(v=>Math.abs(v.m-fit.m)>.05&&v.residual-fit.residual<.003))ambiguous++;
   write(maps.base,i,fit.base,alpha);data(maps.metallic,i,fit.m,alpha);data(maps.roughness,i,1-q,alpha);sum+=fit.residual;maxResidual=Math.max(maxResidual,fit.residual);
  }
 }
 return {maps,sources,report:{schema:1,mode:p.specMode,width:w,height:h,dielectricF0:f0,model:'diffuse=base*(1-metallic); specular=F0*(1-metallic)+base*metallic; gloss=1-roughness',colorSpace:'sRGB color inputs and outputs; linear arithmetic; linear scalar red channel or exact imported height field',outputBitDepth:8,alpha:'minimum input alpha on derived outputs; source alpha preserved in retained decoded inputs',alphaMismatchPixels:alphaMismatch,nonGrayScalarSamples:nonGray,inverseAmbiguousPixels:reverse?ambiguous:null,inverseMeanResidual:reverse?sum/N:null,inverseMaxResidual:reverse?maxResidual:null,limitations:'Approximate declared workflow, not a universal engine-specific conversion. Mixed-metal and dark regions can be ambiguous; quantization and different diffuse-energy conventions cause loss. Source maps retained; no physical measurement.'}};
}
