import {resizeTexture} from './resize.mjs';
self.onmessage=({data:{job,input,options}})=>{
 try{const result=resizeTexture(input,options),transfer=[result.image.data.buffer];if(result.image.heightField)transfer.push(result.image.heightField.buffer);self.postMessage({job,result},transfer)}
 catch(e){self.postMessage({job,error:String(e.message||e)})}
};
