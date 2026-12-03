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

// Crop the same normalized point in each source before bounding the preview.
// This is a diagnostic viewport, never a resize/export operation.
export function zoomPreview(im,zoom=1,cx=.5,cy=.5,max=1024){
 if(![1,2,4].includes(zoom)||!Number.isFinite(cx)||!Number.isFinite(cy))throw Error('Invalid diagnostic zoom');
 if(zoom===1)return displayImage(im,max);
 const w=Math.max(1,Math.round(im.width/zoom)),h=Math.max(1,Math.round(im.height/zoom)),x=Math.round(Math.max(0,Math.min(im.width-w,cx*im.width-w/2))),y=Math.round(Math.max(0,Math.min(im.height-h,cy*im.height-h/2))),data=new Uint8ClampedArray(w*h*4);
 for(let j=0;j<h;j++){const start=((y+j)*im.width+x)*4;data.set(im.data.subarray(start,start+w*4),j*w*4)}
 return displayImage({width:w,height:h,data},max);
}
