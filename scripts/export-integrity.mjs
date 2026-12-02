// Independent Node-side reader for the strip encoder's PNG/ZIP output.
// The encoder intentionally uses filter 0; any future filter change must update this verifier.
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {crc32} from '../public/codecs.mjs';
export async function inspectExportPNG(blob,{width,height,key,reference=null}){
 const b=Buffer.from(await blob.arrayBuffer()),depth=key==='height'?16:8,color=['base','normal','orm','metallicSmoothness','mask'].includes(key)?6:0,channels=color===6?4:1,stride=width*channels*(depth/8);
 assert.deepEqual([...b.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 let pos=8,parts=[],ended=false,header=false;
 while(pos+12<=b.length){
  const n=b.readUInt32BE(pos),end=pos+12+n;assert.ok(end<=b.length,'Truncated PNG');
  const kind=b.toString('ascii',pos+4,pos+8),body=b.subarray(pos+8,pos+8+n);
  assert.equal(crc32(b.subarray(pos+4,pos+8+n)),b.readUInt32BE(pos+8+n),'PNG chunk CRC');
  if(kind==='IHDR'){assert.equal(pos,8);assert.equal(n,13);assert.equal(body.readUInt32BE(0),width);assert.equal(body.readUInt32BE(4),height);assert.deepEqual([...body.subarray(8)],[depth,color,0,0,0]);header=true}
  if(kind==='IDAT')parts.push(body);
  pos=end;
  if(kind==='IEND'){assert.equal(n,0);ended=true;break}
 }
 assert.ok(header&&ended&&parts.length>0);assert.equal(pos,b.length,'Trailing PNG bytes');
 const expected=(stride+1)*height,raw=inflateSync(Buffer.concat(parts),{maxOutputLength:expected});assert.equal(raw.length,expected);
 const values=depth===16?new Uint8Array(65536):null;let unique=0;
 for(let y=0;y<height;y++){
  const off=y*(stride+1);assert.equal(raw[off],0,'Unexpected PNG filter');
  for(let x=0;x<width;x++){
   const i=y*width+x,j=off+1+x*channels*(depth/8);
   if(depth===16){const v=raw.readUInt16BE(j);if(!values[v]){values[v]=1;unique++}if(reference)assert.equal(v,Math.round(Math.max(0,Math.min(1,reference.heightField[i]))*65535),'Height mismatch at '+i)}
   else if(channels===4){if(!['metallicSmoothness','mask'].includes(key))assert.equal(raw[j+3],255);if(reference)for(let k=0;k<4;k++)assert.equal(raw[j+k],reference.data[i*4+k],key+' mismatch at '+i)}
   else if(reference)assert.equal(raw[j],reference.data[i*4],key+' mismatch at '+i);
  }
 }
 return {key,bytes:b.length,bitDepth:depth,decodedBytes:raw.length,pngCRC:crc32(b),...(values?{uniqueHeightLevels:unique}:{}),payloadVerified:true};
}
export async function inspectExportZIP(zip,entries){
 const b=Buffer.from(await zip.arrayBuffer()),e=b.length-22;
 assert.equal(b.readUInt32LE(e),0x06054b50);assert.equal(b.readUInt16LE(e+10),entries.length);assert.equal(b.readUInt16LE(e+20),0);
 let p=b.readUInt32LE(e+16),start=p,local=0;
 assert.equal(p+b.readUInt32LE(e+12),e);
 for(const [name,blob] of entries){
  assert.equal(b.readUInt32LE(p),0x02014b50);assert.equal(b.readUInt16LE(p+10),0);
  const n=b.readUInt16LE(p+28),extra=b.readUInt16LE(p+30),comment=b.readUInt16LE(p+32),offset=b.readUInt32LE(p+42),size=b.readUInt32LE(p+24),crc=b.readUInt32LE(p+16);
  assert.equal(offset,local);assert.equal(b.toString('utf8',p+46,p+46+n),name);assert.equal(size,blob.size);assert.equal(b.readUInt32LE(p+20),size);
  assert.equal(b.readUInt32LE(offset),0x04034b50);assert.equal(b.readUInt16LE(offset+8),0);assert.equal(b.readUInt32LE(offset+14),crc);assert.equal(b.readUInt32LE(offset+18),size);assert.equal(b.readUInt32LE(offset+22),size);
  const ln=b.readUInt16LE(offset+26),le=b.readUInt16LE(offset+28);assert.equal(b.toString('utf8',offset+30,offset+30+ln),name);
  const data=b.subarray(offset+30+ln+le,offset+30+ln+le+size);assert.equal(data.length,size);assert.equal(crc32(data),crc);assert.ok(data.equals(Buffer.from(await blob.arrayBuffer())),'Archive differs from source '+name);
  local=offset+30+ln+le+size;p+=46+n+extra+comment;
 }
 assert.equal(local,start);assert.equal(p,e);return {entries:entries.length,bytes:b.length,payloadVerified:true};
}
