import {rgb,mod,hash,noise,fbm,voronoi,clamp} from './engine.mjs';
import {herringboneCell,bladeField} from './material-shapes.mjs';
import {normalizedPattern,normalizedPatternSample} from './geometry.mjs';
const f=x=>mod(x,1),T=2*Math.PI;
const wave=x=>.5+.5*Math.sin(T*x);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const counts={stone:8,metal:8,concrete:6,fabric:8,grass:6,carpet:6,leather:6,tile:8,asphalt:4,plastic:4};
const palettes={stone:[[142,143,136],[145,142,139],[77,85,91],[194,186,153],[181,145,99],[223,222,213],[139,137,125],[126,119,104]],metal:[[155,167,180],[126,75,42],[155,151,142],[191,199,210],[173,182,190],[94,145,123],[119,123,125],[135,143,149]],concrete:[[151,150,144],[181,178,168],[143,138,125],[146,139,129],[172,165,151],[132,131,125]],fabric:[[150,137,166],[96,116,151],[166,136,120],[194,177,143],[119,89,149],[137,123,97],[172,158,127],[109,132,122]],grass:[[74,111,39],[91,121,49],[151,132,69],[69,121,56],[89,112,59],[54,96,39]],carpet:[[153,119,85],[126,115,124],[153,121,77],[170,152,133],[99,119,123],[151,101,73]],leather:[[145,88,49],[106,65,39],[118,73,50],[164,132,104],[110,59,44],[153,91,53]],tile:[[211,204,186],[172,187,185],[180,194,189],[206,197,176],[168,180,184],[199,177,145],[211,200,180],[205,191,163]],asphalt:[[66,66,67],[85,84,82],[95,91,86],[66,69,68]],plastic:[[65,113,137],[82,121,146],[111,135,125],[86,115,134]]};
export function additionalMaterial(category,w,h,seed=42,k=0,scale=1,options={}){
 if(!counts[category])return null;if(!Number.isInteger(k)||k<0||k>=counts[category])throw Error('Unknown recipe');
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4194304)throw Error('Material preview limited to 4 MP');
 const out=rgb(w,h),height=new Float32Array(w*h),roughness=new Float32Array(w*h),ao=new Float32Array(w*h),metallic=new Float32Array(w*h);
 const defaults={stone:1000,metal:500,concrete:1000,fabric:200,grass:1000,carpet:500,leather:300,tile:1000,asphalt:1000,plastic:300};
 const coverage=clamp(options.coverage||defaults[category],100,10000),freq=Math.max(2,Math.min(48,Math.round(6*scale*coverage/defaults[category]))),density=Math.max(4,Math.min(160,freq*12)),joint=clamp((options.joint??3)/Math.max(1,coverage/freq),.004,.18);
 const base=palettes[category][k];
 const tilePattern=category==='tile'?({2:'hexagonal',4:'chevron',5:'basketweave',7:'octagon-dot'}[k]||null):null;
 const layout=tilePattern?normalizedPattern(tilePattern,freq,joint):null;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let u=x/w,v=mod(y+(options.startY||0),options.fullHeight||h)/(options.fullHeight||h),n=fbm(u,v,seed,freq),fine=noise(u,v,seed+51,density),z=.5,r=.65,m=0,o=1,c=base,shade=1;
 const [a,b]=voronoi(u,v,seed,freq),edge=b-a,grain=noise(u,v,seed+3,density*2),fracture=Math.pow(Math.abs(Math.sin(T*(u*freq+n*.8))),24);
 switch(category){
 case 'stone': {
 if(k===0)z=.22+.62*smooth(.02,.20,edge)+.12*fine;
 if(k===1)z=.52+.30*(fine-.5)+.13*(grain-.5);
 if(k===2)z=.45+.28*wave(v*freq*3+.4*n)+.10*fine;
 if(k===3)z=.58-.35*Math.pow(1-fine,6)+.12*n;
 if(k===4)z=.46+.21*wave(v*freq*2+.6*n)+.22*grain;
 if(k===5){let vein=Math.pow(Math.abs(Math.sin(T*(u*freq+n*2))),16);z=.58-.12*vein;shade=1-.45*vein;r=.36}
 if(k===6)z=.16+.70*smooth(.04,.13,edge)+.1*fine;
 if(k===7){let row=Math.floor(v*freq*2),ex=f(u*freq+(row%2)*.5),ey=f(v*freq*2);z=.15+.7*smooth(.02,.07,Math.min(ex,1-ex,ey,1-ey))+.12*fine}
 o=.55+.45*z;break}
 case 'metal': {
 const scratch=wave(v*density+n*.3),cross=wave(u*density+n*.2),oxide=smooth(.42,.65,n);m=1;r=.28;
 if(k===0)z=.55+.12*scratch+.05*grain;
 if(k===1){z=.48+.32*oxide+.1*fine;m=1-oxide;r=.25+.65*oxide;c=[155-55*oxide,162-95*oxide,172-132*oxide]}
 if(k===2){z=.8-.48*Math.exp(-9*a*a)+.04*fine;r=.5}
 if(k===3){z=.55+.025*scratch;r=.12}
 if(k===4){z=.52+.10*scratch+.10*cross;r=.32}
 if(k===5){z=.52+.24*oxide+.10*fine;m=1-oxide;r=.3+.55*oxide;c=[184-110*oxide,110+35*oxide,68+55*oxide]}
 if(k===6){z=.45+.25*fine-.2*Math.pow(1-grain,7);r=.62}
 if(k===7){z=.3+.55*Math.pow(Math.abs(Math.sin(T*(u+v)*freq)*Math.sin(T*(u-v)*freq)),5);r=.42}
 break}
 case 'concrete':{
 const pore=Math.pow(1-fine,7);z=.53+.16*n-.28*pore;r=.78;
 if(k===1){z=.55+.08*fine+.04*grain;r=.35}
 if(k===2)z=.35+.38*smooth(.34,.65,fine)+.14*grain;
 if(k===3)z=.48+.17*wave(u*freq*12+n)+.10*fine;
 if(k===4){z=.53+.08*wave(v*freq+n)+.07*fine;r=.48}
 if(k===5)z=.56+.16*fine-.45*fracture;
 o=.6+.4*z;break}
 case 'fabric':{
 const period=k===4?5:[1,5].includes(k)?4:2;let N=Math.max(period*2,Math.round(density/period)*period),i=Math.floor(u*N),j=Math.floor(v*N),X=f(u*N),Y=f(v*N),warp=Math.sin(Math.PI*X),weft=Math.sin(Math.PI*Y),over=(i+j)%2===0;
 if(k===1)over=mod(i-j,4)<2;
 if(k===4)over=mod(i+2*j,5)!==0;
 if(k===5)over=(Math.floor(i/2)+Math.floor(j/2))%2===0;
 if(k===2||k===7){const loop=wave(u*N+Math.sin(T*v*N)*.35);z=.25+.48*loop*weft+(k===7?.13*wave(u*N/2):0)}
 else z=.18+.55*(over?warp:weft)+(k===3?.17*n:0)+(k===6?.10*grain:0);
 z+=.08*fine;r=k===4?.4:.82;o=.5+.5*z;break}
 case 'grass':{
 const blades=bladeField(u,v,seed,Math.max(16,Math.min(64,freq*5)),k),blade=blades.blade;shade=.75+.32*blades.tone+.24*n;
 if(k===0)z=.28+.53*blade+.13*fine;
 if(k===1)z=.25+.38*blade+.23*wave(v*freq+n);
 if(k===2){z=.22+.35*blade*(n>.43)+.19*fine;shade=.72+.4*n+.14*blades.tone}
 if(k===3){const X=f(u*freq*3)-.5,Y=f(v*freq*3)-.5;let leaf3=Math.max(...[0,1,2].map(j=>Math.exp(-65*((X-.16*Math.cos(j*T/3))**2+(Y-.16*Math.sin(j*T/3))**2))));z=.25+.50*leaf3+.15*blade}
 if(k===4)z=.22+.53*blade*smooth(.36,.55,n);
 if(k===5)z=.25+.53*blade+.1*wave(v*density/2);
 r=.86;o=.58+.42*z;break}
 case 'carpet':{
 let loop=wave(u*density)*wave(v*density),rib=wave(u*freq*4);
 if(k===0)z=.26+.56*loop+.09*fine;
 if(k===1)z=.35+.40*fine+.13*grain;
 if(k===2)z=.32+.30*wave(u*density+v*density)+.17*loop;
 if(k===3)z=.28+.47*wave(u*density+n*3)+.16*fine;
 if(k===4)z=.25+.50*rib+.13*fine;
 if(k===5)z=.24+.48*smooth(.3,.65,Math.abs(Math.sin(T*u*freq)*Math.sin(T*v*freq)))+.12*fine;
 r=.88;o=.5+.5*z;break}
 case 'leather':{
 let warp=(noise(u,v,seed+11,9)-.5)*.025,warpY=(noise(u,v,seed+31,9)-.5)*.025;let [p,q]=voronoi(f(u+warp),f(v+warpY),seed,k===1?freq*3:freq*6);
 z=.35+.42*smooth(.03,.25,q-p)+.13*fine;shade=.83+.22*smooth(.01,.18,q-p)+.15*n;
 if(k===2)z-=.25*wave(u*freq+2*n)**10;
 if(k===3){z=.48+.17*wave(u*density+n)+.17*grain;r=.91}
 if(k===4)z=.3+.5*Math.pow(Math.abs(Math.sin(T*u*freq)*Math.sin(T*v*freq)),3);
 if(k===5)z-=.3*fracture;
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
 const tint=cell?.dot?[78,86,90]:base;c=tint.map((b,j)=>b*face+[103,100,93][j]*(1-face));if(k===6)shade=1-.35*smooth(.67,.8,fine);break}
 case 'asphalt':{
 let aggregate=smooth(k===1?.30:.48,.76,fine);z=.24+.5*aggregate+.12*grain;r=.9;
 if(k===2)z-=.28*fracture;
 if(k===3){let patch=smooth(.4,.5,n);z=.23+.45*aggregate*(.6+.4*patch)+.09*patch;shade=.82+.28*patch}o=.6+.4*z;break}
 case 'plastic':{
 z=.55+.1*fine;r=.65;
 if(k===1){z=.55+.035*wave(u*freq+n);r=.14}
 if(k===2){let speckle=smooth(.72,.9,fine);z=.46+.16*speckle;c=base.map((v,j)=>v*(1-speckle)+[212,177,123][j]*speckle)}
 if(k===3){z=.55+.10*wave(u*freq*4+n)+.045*grain;r=.42}break}
 }
 z=clamp(z);height[y*w+x]=z;roughness[y*w+x]=clamp(r);ao[y*w+x]=clamp(o);metallic[y*w+x]=clamp(m);out.data.set([...c.map(v=>clamp(v*shade*(.78+.28*z+.10*(fine-.5)),0,255)),255],(y*w+x)*4);
 }
 return {...out,heightField:height,roughnessField:roughness,aoField:ao,metallicField:metallic,coverageMm:coverage};
}