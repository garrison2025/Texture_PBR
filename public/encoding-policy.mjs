import {rgb} from './engine.mjs';
const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,enc=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function encodingPolicy(im,p={}){
 const format=p.format||'png',kind=im.heightField?'height':p.resizeKind||'color',hasAlpha=im.data.some((v,i)=>i%4===3&&v!==255),lossy=['jpeg','webp'].includes(format),keepHeight=format==='png'&&p.preserve16&&!!im.heightField;
 if(im.heightField&&!keepHeight&&!p.allowLossy)throw Error('This conversion may lose 16-bit height precision. Enable explicit loss permission or keep 16-bit PNG.');
 if(lossy&&kind!=='color'&&!p.allowLossy)throw Error('Lossy encoding is disabled for data or normal maps. Choose PNG/TGA or explicitly permit loss.');
 if(format==='jpeg'&&hasAlpha&&!p.allowLossy)throw Error('JPEG cannot preserve alpha. Enable explicit loss permission or choose PNG.');
 let image=im,background=null;
 if(format==='jpeg'&&hasAlpha){if(!/^#[0-9a-f]{6}$/i.test(p.jpegBackground||''))throw Error('Choose a JPEG background explicitly for transparent input');background=p.jpegBackground;const b=[1,3,5].map(i=>lin(parseInt(background.slice(i,i+2),16)/255));image=rgb(im.width,im.height);for(let i=0;i<im.data.length;i+=4){const a=im.data[i+3]/255;for(let j=0;j<3;j++)image.data[i+j]=255*enc(lin(im.data[i+j]/255)*a+b[j]*(1-a));image.data[i+3]=255}}
 return {image,keepHeight,kind,background,hasAlpha,lossy};
}
export function webpEncoding(bytes){
 const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4));
 if(bytes.length<20||tag(0)!=='RIFF'||tag(8)!=='WEBP')throw Error('Unsupported WebP output');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let i=12;i+8<=bytes.length;){const n=view.getUint32(i+4,true);if(n>bytes.length-i-8)throw Error('Invalid WebP chunk');if(tag(i)==='VP8L')return 'lossless';if(tag(i)==='VP8 ')return 'lossy';i+=8+n+(n%2)}throw Error('WebP image chunk missing');
}
export function decodedError(expected,decoded){
 if(expected.width!==decoded.width||expected.height!==decoded.height||expected.data.length!==decoded.data.length)throw Error('Decoded output dimensions differ');
 let n=0,sum=0,max=0,alphaMax=0;for(let i=0;i<expected.data.length;i+=4){alphaMax=Math.max(alphaMax,Math.abs(expected.data[i+3]-decoded.data[i+3]));if(expected.data[i+3]===255&&decoded.data[i+3]===255)for(let c=0;c<3;c++){const d=Math.abs(expected.data[i+c]-decoded.data[i+c]);sum+=d;max=Math.max(max,d);n++}}
 return {opaqueRGBMeanAbsoluteError:n?sum/n:null,opaqueRGBMaxError:n?max:null,opaqueRGBSamples:n,alphaMaxError:alphaMax};
}
