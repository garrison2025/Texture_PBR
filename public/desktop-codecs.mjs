// Bounded, explicit subsets of desktop texture formats. No external codecs.
import {rgb,scalar} from './engine.mjs';
const MAX=16777216;
function check(ok,message){if(!ok)throw Error(message)}
function dims(w,h){check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h<=MAX,'Invalid dimensions or >16 MP')}
export function decodeTGA(bytes){
 check(bytes.length>=18,'Truncated TGA');const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),type=bytes[2],w=d.getUint16(12,true),h=d.getUint16(14,true),bits=bytes[16],desc=bytes[17],gray=type===3||type===11,rle=type===10||type===11;
 dims(w,h);check(bytes[1]===0&&[2,3,10,11].includes(type)&&(gray?bits===8:[24,32].includes(bits))&&(desc&192)===0,'Unsupported TGA: use true-color 24/32-bit or grayscale 8-bit, no color map');
 let p=18+bytes[0],i=0,n=w*h,stride=bits/8,out=rgb(w,h);
 function write(q){check(q+stride<=bytes.length,'Truncated TGA pixel');let x=i%w,y=Math.floor(i/w);if(desc&16)x=w-1-x;if(!(desc&32))y=h-1-y;let j=(y*w+x)*4;if(gray)out.data.set([bytes[q],bytes[q],bytes[q],255],j);else out.data.set([bytes[q+2],bytes[q+1],bytes[q],bits===32&&(desc&15)===8?bytes[q+3]:255],j);i++}
 while(i<n){let count=1,run=false;if(rle){check(p<bytes.length,'Truncated TGA packet');let header=bytes[p++];run=!!(header&128);count=(header&127)+1}check(i+count<=n,'TGA packet exceeds image bounds');if(run){for(let j=0;j<count;j++)write(p);p+=stride}else for(let j=0;j<count;j++){write(p);p+=stride}}
 return out;
}
export function encodeTGA(im){const {width:w,height:h,data:a}=im;dims(w,h);check(w<=65535&&h<=65535&&a.length===w*h*4,'Invalid TGA image');const out=new Uint8Array(18+a.length),d=new DataView(out.buffer);out[2]=2;d.setUint16(12,w,true);d.setUint16(14,h,true);out[16]=32;out[17]=40;for(let i=0;i<a.length;i+=4){out[18+i]=a[i+2];out[19+i]=a[i+1];out[20+i]=a[i];out[21+i]=a[i+3]}return out}
export function decodeBMP(bytes){
 check(bytes.length>=54&&bytes[0]===66&&bytes[1]===77,'Invalid BMP header');const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),offset=d.getUint32(10,true),dib=d.getUint32(14,true),w=d.getInt32(18,true),sh=d.getInt32(22,true),h=Math.abs(sh),bits=d.getUint16(28,true);
 dims(w,h);check(dib>=40&&14+dib<=offset&&offset<=bytes.length&&d.getUint16(26,true)===1&&[24,32].includes(bits)&&d.getUint32(30,true)===0,'Unsupported BMP: use uncompressed 24/32-bit BI_RGB');let stride=Math.ceil(w*bits/32)*4;check(offset+stride*h<=bytes.length,'Truncated BMP pixels');let out=rgb(w,h);
 // BI_RGB's unused high byte is not treated as meaningful alpha.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let p=offset+(sh<0?y:h-1-y)*stride+x*(bits/8),i=(y*w+x)*4;out.data.set([bytes[p+2],bytes[p+1],bytes[p],255],i)}return out;
}
async function inflate(bytes,expected){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();const out=new Uint8Array(expected);let p=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(p+value.length>expected){await reader.cancel();throw Error('TIFF decompressed strip exceeds declared bounds')}out.set(value,p);p+=value.length}}finally{reader.releaseLock()}check(p===expected,'TIFF strip length mismatch');return out
}
export async function decodeTIFF(bytes){
 check(bytes.length>=8,'Truncated TIFF');const le=bytes[0]===73&&bytes[1]===73,be=bytes[0]===77&&bytes[1]===77;check(le||be,'Invalid TIFF byte order');const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>d.getUint16(p,le),u32=p=>d.getUint32(p,le);check(u16(2)===42,'Unsupported TIFF (classic TIFF only)');const ifd=u32(4);check(ifd>=8&&ifd+2<=bytes.length,'Invalid TIFF directory');let n=u16(ifd);check(n<=128&&ifd+2+n*12+4<=bytes.length,'Invalid TIFF directory size');check(u32(ifd+2+n*12)===0,'Multi-page TIFF is not supported');
 const tags=new Map();
 for(let i=0;i<n;i++){let p=ifd+2+12*i,tag=u16(p),type=u16(p+2),count=u32(p+4);if(![256,257,258,259,262,273,274,277,278,279,284,317,338,339,322,323,324,325,34675].includes(tag))continue;check(!tags.has(tag)&&[3,4].includes(type)&&count>0&&count<=65536,'Unsupported TIFF tag encoding');let width=type===3?2:4,len=count*width,q=len<=4?p+8:u32(p+8);check(q+len<=bytes.length,'TIFF tag outside file');const a=Array.from({length:count},(_,i)=>type===3?u16(q+i*width):u32(q+i*width));tags.set(tag,a)}
 const get=(k,def)=>tags.get(k)?.[0]??def,w=get(256,0),h=get(257,0),samples=get(277,1),photo=get(262,-1),compression=get(259,1),bits=tags.get(258)||[1],bpp=bits[0];
 dims(w,h);check(![322,323,324,325,34675].some(k=>tags.has(k))&&get(274,1)===1&&get(284,1)===1&&get(317,1)===1&&(tags.get(339)||[1]).every(v=>v===1),'Unsupported TIFF tiles, profile, orientation, planar or predictor');
 const gray=samples===1&&[0,1].includes(photo)&&[8,16].includes(bpp),color=[3,4].includes(samples)&&photo===2&&bpp===8;
 check((gray||color)&&bits.length===samples&&bits.every(v=>v===bpp)&&[1,8,32946].includes(compression),'Unsupported TIFF pixel/compression type');
 if(samples===4)check(get(338,0)===2,'TIFF RGBA requires unassociated alpha');
 let offsets=tags.get(273),lengths=tags.get(279),rows=get(278,h),stride=w*samples*(bpp/8);
 check(rows>0&&offsets&&lengths&&offsets.length===Math.ceil(h/rows)&&offsets.length===lengths.length,'Invalid TIFF strip table');
 let out=rgb(w,h),field=gray&&bpp===16?new Float32Array(w*h):null;
 for(let i=0;i<offsets.length;i++){let start=offsets[i],len=lengths[i],r=Math.min(rows,h-i*rows),expected=r*stride;check(start>=8&&len>0&&start+len<=bytes.length,'TIFF strip outside file');let raw=bytes.subarray(start,start+len);if(compression!==1)raw=await inflate(raw,expected);else check(raw.length===expected,'Invalid uncompressed TIFF strip length');let dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 for(let j=0;j<r*w;j++){let p=j*samples*(bpp/8),ix=i*rows*w+j,k=ix*4;if(gray){let v=bpp===16?dv.getUint16(p,le)/65535:raw[p]/255;if(photo===0)v=1-v;if(field)field[ix]=v;out.data.set([v*255,v*255,v*255,255],k)}else out.data.set([raw[p],raw[p+1],raw[p+2],samples===4?raw[p+3]:255],k)}
 }return field?{...out,heightField:field}:out
}
export function detectDesktopFormat(bytes,name=''){if(bytes[0]===66&&bytes[1]===77)return 'bmp';if((bytes[0]===73&&bytes[1]===73)||(bytes[0]===77&&bytes[1]===77))return 'tiff';if(/\.tga$/i.test(name))return 'tga';return null}
