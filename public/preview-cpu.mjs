import {rgb,clamp,mod} from './engine.mjs';
import {diagnosticView} from './view-settings.mjs';
export function shadeDiagnostic(maps,w=192,h=192,settings={}){
 settings=diagnosticView(settings);
 const out=rgb(w,h),radius=Math.min(w,h)*.41,pi=Math.PI,rotation=settings.rotation??.3,roughScale=settings.roughness??.6,exposure=settings.exposure??1;
 const unit=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],L=unit(Math.cos(rotation*2*pi)*.7,settings.elevation,Math.sin(rotation*2*pi)*.65+.45),H=unit(L[0],L[1],L[2]+1);
 const get=(key,u,v,c,fallback)=>{const m=maps[key];if(!m)return fallback;const x=u*m.width-.5,y=v*m.height-.5,X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,w=m.width,h=m.height,x0=mod(X,w),x1=mod(X+1,w),y0=mod(Y,h),y1=mod(Y+1,h),a=m.data;return ((a[(y0*w+x0)*4+c]*(1-fx)+a[(y0*w+x1)*4+c]*fx)*(1-fy)+(a[(y1*w+x0)*4+c]*(1-fx)+a[(y1*w+x1)*4+c]*fx)*fy)/255};
 const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const px=(x+.5-w/2)/radius,py=(h/2-y-.5)/radius,rr=px*px+py*py,i=(y*w+x)*4,shape=settings.shape??0;
  const coverage=shape===0?clamp((1-Math.sqrt(rr))*radius+.5):1;let sx=px,sy=py,sz=1,u=px*.5+.5,v=.5-py*.5,t=[1,0,0],bt=[0,1,0],hit=true;
  if(shape===0){hit=coverage>0;sz=Math.sqrt(Math.max(0,1-rr));u=Math.atan2(sx,sz)/(2*pi)+.5;v=Math.acos(clamp(sy,-1,1))/pi;t=unit(sz,0,-sx);bt=[sy*t[2],sz*t[0]-sx*t[2],-sy*t[0]]}
  else if(shape===1){hit=Math.max(Math.abs(px),Math.abs(py))<=1;sx=sy=0}
  else if(shape===2){hit=Math.abs(px)<=.8&&Math.abs(py)<=1;sx=px/.8;sy=0;sz=Math.sqrt(Math.max(0,1-sx*sx));u=Math.atan2(sx,sz)/(2*pi)+.5;t=unit(sz,0,-sx)}
  else {const a=.65,b=.42,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),R=q=>[ca*q[0]+sa*(sb*q[1]+cb*q[2]),cb*q[1]-sb*q[2],-sa*q[0]+ca*(sb*q[1]+cb*q[2])],RT=q=>{const X=ca*q[0]-sa*q[2],Z=sa*q[0]+ca*q[2];return [X,cb*q[1]+sb*Z,-sb*q[1]+cb*Z]};const o=RT([px,py,4]),d=RT([0,0,-1]),lo=o.map((v,j)=>Math.min((-.65-v)/d[j],(.65-v)/d[j])),hi=o.map((v,j)=>Math.max((-.65-v)/d[j],(.65-v)/d[j])),near=Math.max(...lo),far=Math.min(...hi),axis=lo.indexOf(near);hit=near<=far&&far>=0;const q=o.map((v,j)=>v+near*d[j]),sign=Math.sign(q[axis])||1,nn=[0,0,0];nn[axis]=sign;const tt=axis===0?[0,0,-sign]:axis===1?[1,0,0]:[sign,0,0],bb=axis===1?[0,0,-sign]:[0,1,0];[sx,sy,sz]=R(nn);t=R(tt);bt=R(bb);u=dot(q,tt)/1.3+.5;v=-dot(q,bb)/1.3+.5}
  if(!hit){const b=20+9*Math.max(0,1-Math.sqrt(rr)*.5);out.data.set([b,b+2,b+7,255],i);continue}
  u=mod(u*settings.repeat+settings.uvOffset,1);v=mod(v*settings.repeatY,1);
  const a=[0,1,2].map(c=>lin(get('base',u,v,c,.6))),nx=get('normal',u,v,0,.5)*2-1,ny=get('normal',u,v,1,.5)*2-1,nz=get('normal',u,v,2,1)*2-1;
  const n=settings.normalOn===false?unit(sx,sy,sz):unit(t[0]*nx+bt[0]*ny+sx*nz,t[1]*nx+bt[1]*ny+sy*nz,t[2]*nx+bt[2]*ny+sz*nz),r=clamp(get('roughness',u,v,0,.6)*roughScale/.6,.045,1),metal=get('metallic',u,v,0,0),ao=settings.aoOn===false?1:get('ao',u,v,0,1),nv=Math.max(n[2],.001),nl=Math.max(dot(n,L),0),nh=Math.max(dot(n,H),0),vh=Math.max(H[2],0),a2=r**4,den=nh*nh*(a2-1)+1,D=a2/(pi*den*den+.00001),k=(r+1)**2/8,G=nv/(nv*(1-k)+k)*nl/(nl*(1-k)+k);
  if(settings.solo>0){const raw=[0,1,2].map(c=>get('base',u,v,c,.6)),s=settings.solo===1?raw:settings.solo===2?[(nx+1)/2,(ny+1)/2,(nz+1)/2]:Array(3).fill(settings.solo===3?get('roughness',u,v,0,.6):settings.solo===4?metal:settings.solo===5?get('ao',u,v,0,1):get('height',u,v,0,.5));const bg=20+9*Math.max(0,1-Math.sqrt(rr)*.5);out.data.set([...s.map((v,c)=>Math.round(v*255*coverage+(bg+[0,2,7][c])*(1-coverage))),255],i);continue}
  let env=0;
  if(settings.environment){const R=[2*n[0]*n[2],2*n[1]*n[2],2*n[2]*n[2]-1],power=48+(2-48)*r;
   if(settings.environment===1)env=Math.max(0,1-Math.abs(R[0]-.38))**power*Math.max(0,.7+.3*R[1])+.65*Math.max(0,1-Math.abs(R[0]+.58))**power+.12*Math.max(0,R[1]);
   else if(settings.environment===2)env=.18+.85*Math.max(0,R[1])+.5*Math.max(0,dot(R,unit(.4,.8,.3)))**power;
   else env=1.6*Math.max(0,1-Math.abs(R[0]-.15))**(power*1.5)*Math.max(0,1-Math.abs(R[1])*.45);
  }
  for(let c=0;c<3;c++){const f0=.04*(1-metal)+a[c]*metal,F=f0+(1-f0)*(1-vh)**5,Fenv=f0+(1-f0)*(1-nv)**5,value=(((1-F)*(1-metal)*a[c]/pi+D*G*F/Math.max(4*nv*nl,.001))*nl*settings.direct+ao*(a[c]*(1-metal)*.2+f0*.12)*settings.ambient+ao*Fenv*env*(1-.45*r))*exposure;out.data[i+c]=255*Math.max(0,value/(1+value))**(1/2.2)}
  if(coverage<1){const bg=20+9*Math.max(0,1-Math.sqrt(rr)*.5);for(let c=0;c<3;c++)out.data[i+c]=out.data[i+c]*coverage+(bg+[0,2,7][c])*(1-coverage)}out.data[i+3]=255;
 }return out;
}
