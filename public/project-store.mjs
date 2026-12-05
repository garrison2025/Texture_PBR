import {zipStore,crc32} from './codecs.mjs';
import {MaterialProject,SLOTS} from './project.mjs';
import {TARGETS} from './presets.mjs';
const LIMIT=160*1024*1024,MAX_PIXELS=4194304,td=new TextDecoder('utf-8',{fatal:true});
const deps={base:[],height:['base'],normal:['height'],roughness:['height'],metallic:[],ao:['height']};
function assert(ok,msg){if(!ok)throw Error(msg)}
export function readStoredProjectZip(bytes){
 assert(bytes instanceof Uint8Array&&bytes.length>=22&&bytes.length<=LIMIT,'Invalid project archive size');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true),end=bytes.length-22;
 assert(u32(end)===0x06054b50&&u16(end+20)===0&&u16(end+4)===0&&u16(end+6)===0,'Unsupported project ZIP directory');
 let count=u16(end+10),offset=u32(end+16),size=u32(end+12);assert(count>0&&count<=13&&u16(end+8)===count&&offset+size===end,'Invalid ZIP directory bounds');
 let p=offset,expected=0,files=new Map();
 for(let i=0;i<count;i++){
 assert(p+46<=end&&u32(p)===0x02014b50,'Malformed ZIP directory');
 const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),length=u32(p+20),n=u16(p+28),ex=u16(p+30),comment=u16(p+32),local=u32(p+42);
 assert(flags===0&&method===0&&u32(p+24)===length&&n>0&&n<64&&p+46+n+ex+comment<=end,'Unsupported archive entry');
 let name=td.decode(bytes.subarray(p+46,p+46+n));assert(/^(manifest\.json|(base|height|normal|roughness|metallic|ao)\.(rgba|f32))$/.test(name)&&!files.has(name),'Unexpected or duplicate archive entry');
 assert(local===expected&&local+30+n<=offset&&u32(local)===0x04034b50&&u16(local+6)===0&&u16(local+8)===0,'Invalid local ZIP header');
 assert(u32(local+14)===crc&&u32(local+18)===length&&u32(local+22)===length&&u16(local+26)===n&&u16(local+28)===0,'ZIP metadata mismatch');
 let start=local+30+n;assert(start+length<=offset&&td.decode(bytes.subarray(local+30,start))===name,'Invalid ZIP entry bounds');
 const data=bytes.subarray(start,start+length);assert(crc32(data)===crc,'Project entry checksum mismatch');
 files.set(name,data);expected=start+length;p+=46+n+ex+comment;
 }
 assert(p===end&&expected===offset,'Unexpected extra archive data');return files;
}
export function saveProject(project,settings={}){
 const manifest=project.manifest(),entries=[];
 manifest.format='texture-studio-project';manifest.formatVersion=1;manifest.settings={strength:Number.isFinite(settings.strength)?settings.strength:3,active:SLOTS.includes(settings.active)&&project.slots[settings.active]?settings.active:'normal',engineTarget:TARGETS.includes(settings.engineTarget)?settings.engineTarget:'generic'};manifest.projectRevision=project.revision;
 for(const slot of SLOTS){const v=project.slots[slot];if(!v)continue;const im=v.image,raw=new Uint8Array(im.data);manifest.slots[slot].rgbaCRC=crc32(raw);entries.push([slot+'.rgba',raw]);
 if(im.heightField){assert(im.heightField.length===im.width*im.height,'Invalid height field');const field=new Uint8Array(im.heightField.length*4),dv=new DataView(field.buffer);for(let i=0;i<im.heightField.length;i++){assert(Number.isFinite(im.heightField[i])&&im.heightField[i]>=0&&im.heightField[i]<=1,'Invalid height sample');dv.setFloat32(i*4,im.heightField[i],true)}manifest.slots[slot].fieldCRC=crc32(field);entries.push([slot+'.f32',field])}}
 entries.unshift(['manifest.json',JSON.stringify(manifest)]);const bytes=zipStore(entries);assert(bytes.length<=LIMIT,'Project exceeds 160 MiB');return bytes;
}
export function restoreProject(bytes){
 const files=readStoredProjectZip(bytes),json=files.get('manifest.json');assert(json&&json.length<=32768,'Missing or oversized manifest');
 const m=JSON.parse(td.decode(json));assert(m?.format==='texture-studio-project'&&m.formatVersion===1&&m.version===2&&m.slots&&typeof m.slots==='object'&&!Array.isArray(m.slots),'Unsupported project schema');
 assert(Object.keys(m.slots).every(k=>SLOTS.includes(k))&&m.slots.base,'Invalid slot list');
 assert(Number.isSafeInteger(m.projectRevision)&&m.projectRevision>0&&m.projectRevision<Number.MAX_SAFE_INTEGER-100,'Invalid project revision');
 const p=new MaterialProject(),used=new Set(['manifest.json']),revs=new Set();let dimensions=null;
 for(const slot of SLOTS){
 const v=m.slots[slot];if(!v)continue;
 assert(Number.isInteger(v.width)&&Number.isInteger(v.height)&&v.width>0&&v.height>0&&v.width*v.height<=MAX_PIXELS,'Invalid image dimensions');
 if(dimensions)assert(dimensions[0]===v.width&&dimensions[1]===v.height,'Project dimensions differ');else dimensions=[v.width,v.height];
 assert(Number.isSafeInteger(v.revision)&&v.revision>0&&v.revision<=m.projectRevision&&!revs.has(v.revision),'Invalid slot revision');revs.add(v.revision);
 assert(['imported','generated','manual'].includes(v.source)&&typeof v.locked==='boolean'&&v.inputs&&typeof v.inputs==='object'&&!Array.isArray(v.inputs),'Invalid slot metadata');
 const keys=Object.keys(v.inputs),allowed=v.source==='manual'&&['normal','roughness','ao','metallic'].includes(slot)?[...deps[slot],'base']:deps[slot];assert(keys.every(k=>allowed.includes(k)&&m.slots[k]&&Number.isSafeInteger(v.inputs[k])&&v.inputs[k]>0&&v.inputs[k]<v.revision),'Invalid project dependency');
 if(v.source==='generated')assert(keys.length===deps[slot].length,'Generated slot missing dependencies');else if(v.source==='imported')assert(keys.length===0,'Imported map cannot claim generated dependencies');else assert(keys.length<=1,'Manual map has ambiguous dependencies');
 const raw=files.get(slot+'.rgba');assert(raw&&raw.length===v.width*v.height*4&&crc32(raw)===v.rgbaCRC,'Invalid map bytes');used.add(slot+'.rgba');
 let image={width:v.width,height:v.height,data:new Uint8ClampedArray(raw)};
 if(v.fieldCRC!==undefined){const field=files.get(slot+'.f32');assert(field&&field.length===raw.length&&crc32(field)===v.fieldCRC,'Invalid high precision field');used.add(slot+'.f32');const dv=new DataView(field.buffer,field.byteOffset,field.byteLength);image.heightField=new Float32Array(v.width*v.height);for(let i=0;i<image.heightField.length;i++){const n=dv.getFloat32(i*4,true);assert(Number.isFinite(n)&&n>=0&&n<=1,'Invalid high precision sample');image.heightField[i]=n}}
 p.slots[slot]={image,source:v.source,revision:v.revision,inputs:Object.fromEntries(keys.map(k=>[k,v.inputs[k]])),locked:v.locked,stale:false};
 }
 assert(used.size===files.size,'Unexpected project assets');p.revision=m.projectRevision;p.refresh();
 const legacyConvention=m.importedNormalConvention===undefined&&p.slots.normal?.source==='imported';assert(m.importedNormalConvention===undefined||['OpenGL','DirectX'].includes(m.importedNormalConvention),'Invalid archived normal convention');p.normalConvention=m.importedNormalConvention||'OpenGL';assert(m.sourceNormalConvention===undefined||m.sourceNormalConvention===p.sourceNormalConvention(),'Conflicting archived normal convention');const strength=m.settings?.strength,active=SLOTS.includes(m.settings?.active)&&p.slots[m.settings.active]?m.settings.active:p.slots.normal?'normal':'base',engineTarget=TARGETS.includes(m.settings?.engineTarget)?m.settings.engineTarget:'generic';return {project:p,settings:{strength:Number.isFinite(strength)?Math.max(.1,Math.min(12,strength)):3,active,engineTarget},legacyConvention};
}
