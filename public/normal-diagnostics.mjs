import {convertNormal,rgb} from './engine.mjs';
export function normalDiagnostics(im,sourceConvention='OpenGL',flipY=false,flipX=false){
 if(!['OpenGL','DirectX'].includes(sourceConvention))throw Error('Declare the source normal convention');
 const {width:w,height:h,data:a}=im,o=rgb(w,h),bins=[0,0,0,0,0],counts={opaqueOrPartial:0,transparent:0,negativeZ:0,nearZero:0,outsideUnitTolerance:0};let min=Infinity,max=0,sum=0;
 for(let i=0;i<a.length;i+=4){if(a[i+3]===0){counts.transparent++;o.data.set([0,0,0,0],i);continue}const n=Math.hypot(a[i]/127.5-1,a[i+1]/127.5-1,a[i+2]/127.5-1),neg=a[i+2]<128,bad=Math.abs(n-1)>.05;counts.opaqueOrPartial++;if(neg)counts.negativeZ++;if(n<.1)counts.nearZero++;if(bad)counts.outsideUnitTolerance++;bins[n<.5?0:n<.95?1:n<=1.05?2:n<1.5?3:4]++;min=Math.min(min,n);max=Math.max(max,n);sum+=n;o.data.set(neg?[255,80,40,255]:bad?[245,192,45,255]:[45,175,95,255],i)}
 const count=counts.opaqueOrPartial,report={schema:1,width:w,height:h,sourceConvention,outputConvention:flipY?(sourceConvention==='OpenGL'?'DirectX':'OpenGL'):sourceConvention,flipX:!!flipX,counts,length:{min:count?min:null,max:count?max:null,mean:count?sum/count:null,bins:['<0.5','0.5–<0.95','0.95–1.05','>1.05–<1.5','≥1.5'].map((range,i)=>({range,count:bins[i]}))},limitations:'Convention is declared, never inferred. Negative Z is suspicious for positive-hemisphere tangent normals, not proof of invalidity for every encoding. Transparent pixels are excluded.'};
 return {out:convertNormal(im,flipX,flipY),diagnostic:o,report};
}
