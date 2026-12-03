// Bounded diagnostic buffers only. Never use the sampled output for export.
export function displayImage(im,max=1024){
 if(!Number.isInteger(max)||max<1)throw Error('Invalid preview bound');
 const scale=Math.min(1,max/Math.max(im.width,im.height));
 if(scale===1)return im;
 const width=Math.max(1,Math.round(im.width*scale)),height=Math.max(1,Math.round(im.height*scale)),data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=Math.min(im.width-1,Math.floor((x+.5)*im.width/width)),sy=Math.min(im.height-1,Math.floor((y+.5)*im.height/height)),p=(sy*im.width+sx)*4,q=(y*width+x)*4;
  data[q]=im.data[p];data[q+1]=im.data[p+1];data[q+2]=im.data[p+2];data[q+3]=im.data[p+3];
 }
 return {width,height,data};
}
