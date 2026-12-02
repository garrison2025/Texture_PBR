import fs from 'node:fs/promises';
import {highResMaterial,zipBlobs} from '../public/highres.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {engineMaps} from '../public/presets.mjs';
import {encodePNG} from './preview-png.mjs';
import {inspectExportPNG,inspectExportZIP} from './export-integrity.mjs';
import {crc32} from '../public/codecs.mjs';
const root='engine-evidence';await fs.mkdir(root,{recursive:true});
for(const category of ['brick','metal']){
 const width=256,height=256,variant=category==='brick'?0:1,seed=42,folder=root+'/'+category;await fs.mkdir(folder,{recursive:true});
 const r=await highResMaterial({category,variant,width,height,seed});
 const checks=[];
 for(const [k,b] of Object.entries(r.maps)){checks.push(await inspectExportPNG(b,{width,height,key:k}));await fs.writeFile(folder+'/'+k+'.png',Buffer.from(await b.arrayBuffer()))}
 const entries=[...Object.entries(r.maps).map(([k,v])=>[k+'.png',v]),['manifest.json',new Blob([JSON.stringify(r.manifest)])]],zip=await zipBlobs(entries);
 await inspectExportZIP(zip,entries);await fs.writeFile(folder+'/material.zip',Buffer.from(await zip.arrayBuffer()));
 const m=structuredMaps(structuredMaterial(category,width,height,seed,variant)),target=engineMaps(m,'gltf');
 const orm=encodePNG(target.maps.orm);await fs.writeFile(folder+'/orm.png',orm);
 // Minimal standard glTF 2.0 mesh, UV, normal, tangent and material with external images.
 const chunks=[new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),new Float32Array([0,0,1,0,0,1,0,0,1,0,0,1]),new Float32Array([0,0,1,0,1,1,0,1]),new Float32Array([1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1]),new Uint16Array([0,1,2,0,2,3])];
 let off=0,views=[],buffers=[];for(const [i,c] of chunks.entries()){const b=Buffer.from(c.buffer);views.push({buffer:0,byteOffset:off,byteLength:b.length,target:i===4?34963:34962});buffers.push(b);off+=b.length}
 await fs.writeFile(folder+'/mesh.bin',Buffer.concat(buffers));
 const gltf={asset:{version:'2.0',generator:'Texture & PBR acceptance fixture'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,TANGENT:3},indices:4,material:0}]}],buffers:[{uri:'mesh.bin',byteLength:off}],bufferViews:views,accessors:[{bufferView:0,componentType:5126,count:4,type:'VEC3',min:[-1,-1,0],max:[1,1,0]},{bufferView:1,componentType:5126,count:4,type:'VEC3'},{bufferView:2,componentType:5126,count:4,type:'VEC2'},{bufferView:3,componentType:5126,count:4,type:'VEC4'},{bufferView:4,componentType:5123,count:6,type:'SCALAR'}],images:['base.png','normal.png','orm.png'].map(uri=>({uri})),textures:[0,1,2].map(source=>({source})),materials:[{name:category+' actual PBR',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:2}},normalTexture:{index:1},occlusionTexture:{index:2}}]};
 await fs.writeFile(folder+'/material.gltf',JSON.stringify(gltf,null,2));
 await fs.writeFile(folder+'/fixture.json',JSON.stringify({category,variant,seed,width,height,checks,ormCRC:crc32(orm),manifest:r.manifest},null,2));
}
