
const el=id=>document.getElementById(id),check=(ok,msg)=>{if(!ok)throw Error(msg)},sleep=ms=>new Promise(r=>setTimeout(r,ms));
let activeWorker=null,stopped=false,report=null,running=false,workerURL=null;const urls={};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
async function setup(){
 for(const key of embedded.order){
  if(urls[key])continue;
  const source=embedded.sources[key];check(await digest(new TextEncoder().encode(source))===embedded.hashes[key],'Source hash mismatch '+key);
  const rewritten=source.replace(/(['"])\.\/([a-z0-9-]+)\.mjs\1/g,(all,q,name)=>{check(urls[name],'Unexpected dependency '+name);return q+urls[name]+q});
  urls[key]=URL.createObjectURL(new Blob([rewritten],{type:'text/javascript'}));
 }
 return Promise.all(['engine','codecs','recipes','preview'].map(k=>import(urls[k])));
}
// A file-origin module Worker cannot always import other blob URLs. Bundle the
// same audited module bodies into isolated lexical scopes in one classic Worker.
function createOfflineWorkerURL(){
 const names=embedded.order.slice(0,embedded.order.indexOf('highres-worker')+1);let result="'use strict'; const modules=Object.create(null);\n";
 for(const name of names){
  let source=embedded.sources[name],exports=[];
  source=source.replace(/^import\s+\{([^}]+)\}\s+from\s+['"]\.\/([a-z0-9-]+)\.mjs['"];\s*$/gm,(_,bindings,dep)=>{
   check(names.indexOf(dep)>=0&&names.indexOf(dep)<names.indexOf(name),'Worker dependency order: '+dep);
   check(/^[a-zA-Z0-9_,\s]+$/.test(bindings),'Unsupported worker import');
   return "const {"+bindings+"}=modules["+JSON.stringify(dep)+"];";
  });
  source=source.replace(/^export\s+((?:async\s+)?function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm,(_,kind,ident)=>{exports.push(ident);return kind+' '+ident});
  check(!/^(?:import|export)\s/m.test(source),'Unsupported worker module syntax '+name);
  result+="modules["+JSON.stringify(name)+"]=(function(){\n"+source+"\nreturn {"+exports.join(',')+"};\n})();\n";
 }
 // Blob data returned by a Worker may become unreadable on WebKit file origins
 // if the worker is terminated immediately. Transfer owned bytes before teardown.
 result+="\nconst originalPost=self.postMessage.bind(self); self.postMessage=async function(message){if(message.blob instanceof Blob){try{const bytes=await message.blob.arrayBuffer();originalPost({...message,blob:undefined,bytes},[bytes]);}catch(e){originalPost({job:message.job,error:'Read generated ZIP inside Worker: '+e.message});}}else originalPost(message);};\n";
 return URL.createObjectURL(new Blob([result],{type:'text/javascript'}));
}

function workerExport(request,crc32){
 return new Promise((resolve,reject)=>{
  if(!workerURL)workerURL=createOfflineWorkerURL();const worker=new Worker(workerURL);activeWorker={worker,reject};
  function end(){worker.terminate();activeWorker=null}
  worker.onerror=e=>{end();reject(Error(e.message||'Worker failed'))};
  worker.onmessage=e=>{if(e.data.progress!=null){el('status').textContent='Rendering '+request.target+' '+request.width+'px: '+Math.round(e.data.progress*100)+'%';return}end();if(e.data.error)reject(Error(e.data.error));else if(e.data.bytes instanceof ArrayBuffer)resolve(e.data.bytes);else reject(Error('Missing transferred ZIP bytes'))};
  worker.postMessage({job:1,request});
 });
}
async function verifyZIP(blob,size,target,crc32){
 const b=new Uint8Array(blob),v=new DataView(b.buffer),le=(p,n=4)=>n===2?v.getUint16(p,true):v.getUint32(p,true),str=(a,z)=>new TextDecoder().decode(b.subarray(a,z));
 const e=b.length-22;check(le(e)===0x06054b50&&le(e+20,2)===0,'ZIP end');let p=0;const entries={};
 while(p+30<e&&le(p)===0x04034b50){const n=le(p+26,2),extra=le(p+28,2),length=le(p+18),name=str(p+30,p+30+n),start=p+30+n+extra;check(!entries[name]&&le(p+8,2)===0&&start+length<=e,'ZIP entry');const body=b.subarray(start,start+length);check(crc32(body)===le(p+14),'ZIP CRC '+name);entries[name]=body;p=start+length}
 check(p===le(e+16)&&Object.keys(entries).length===le(e+10,2),'ZIP directory');
 const m=JSON.parse(new TextDecoder().decode(entries['manifest.json'])),key=target==='unreal'?'orm':'mask';
 check(m.width===size&&m.height===size&&m.fullResolution&&m.export.target===target&&m.normalConvention===(target==='unreal'?'DirectX':'OpenGL'),'Export manifest');
 const maps=[];for(const k of ['base','height','normal','roughness','metallic','ao',key]){
  const name=k+'.png',body=entries[name];check(body?.length>33,'Missing '+name);const d=new DataView(body.buffer,body.byteOffset,body.byteLength);
  check(d.getUint32(0)===0x89504e47&&d.getUint32(16)===size&&d.getUint32(20)===size&&body[24]===(k==='height'?16:8),'PNG dimensions/depth '+name);
  check(m.files[name].crc32===crc32(body).toString(16).padStart(8,'0'),'Manifest CRC '+name);
  // Decode every PNG chunk and deflate stream. Filter-0 strip encoding has exact row byte count.
  let offset=8,parts=[],end=false;while(offset+12<=body.length){const n=d.getUint32(offset),next=offset+12+n;check(next<=body.length,'PNG bounds');const type=new TextDecoder().decode(body.subarray(offset+4,offset+8));check(crc32(body.subarray(offset+4,offset+8+n))===d.getUint32(offset+8+n),'PNG chunk CRC');if(type==='IDAT')parts.push(body.subarray(offset+8,offset+8+n));offset=next;if(type==='IEND'){end=true;break}}
  check(end&&offset===body.length,'PNG terminator');
  const stride=size*(body[25]===6?4:1)*(body[24]/8)+1;
  const reader=new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let count=0,filters=0;
  while(true){const q=await reader.read();if(q.done)break;let next=(stride-count%stride)%stride;for(let i=next;i<q.value.length;i+=stride){check(q.value[i]===0,'PNG strip filter');filters++}count+=q.value.length}
  check(count===stride*size&&filters===size,'PNG decoded length '+name);
  maps.push({name,bytes:body.length,bitDepth:body[24],sha256:await digest(body),decodedBytes:count,crcVerified:true});
 }
 return {bytes:b.length,sha256:await digest(b),maps};
}
async function run(full){
 if(running)return;running=true;stopped=false;el('save').disabled=true;el('cancel').disabled=false;el('quick').disabled=el('full').disabled=true;
 report={schema:1,sourceCommit:embedded.commit,sourceSHA256:embedded.hashes,checkedAt:new Date().toISOString(),scope:'Offline test-only same source algorithm and preview. Device identity operator-reported; no website UI, native engine or automatic physical certification.',operatorDevice:el('device').value.trim(),environment:{userAgent:navigator.userAgent,platform:navigator.platform,screen:[screen.width,screen.height],pixelRatio:devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory??null,secureContext:isSecureContext},mode:full?'FULL':'QUICK',normal:[],bundles:[],state:'IN_PROGRESS'};
 const ensure=()=>check(!stopped,'Cancelled');
 try{
  check(globalThis.crypto?.subtle&&globalThis.CompressionStream&&globalThis.DecompressionStream,'Browser lacks required secure-context or streaming features');
  const [engine,codec,recipes,preview]=await setup();ensure();report.workerPackaging='Original hashed module bodies with import/export declarations converted to isolated lexical scopes in one classic Blob worker (file origin).';
  const c=el('preview');preview.clearMaterial(c);const maps=recipes.structuredMaps(recipes.structuredMaterial('brick',256,256,42,0));
  const statuses=[];const settings={rotation:.15,onStatus:x=>statuses.push(x)};
  const a=preview.renderMaterial(c,maps,settings),first=preview.activeSurface(c).toDataURL();
  const b=preview.renderMaterial(c,maps,{...settings,rotation:.7}),second=preview.activeSurface(c).toDataURL();check(first!==second,'Light rotation did not change image');
  const gl=c.getContext('webgl2'),debug=gl?.getExtension('WEBGL_debug_renderer_info');
  report.preview={first:a,second:b,lightingChanged:true,webgl2:!!gl,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,vendor:debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):null,maxTextureSize:gl?.getParameter(gl.MAX_TEXTURE_SIZE)??null,recovery:'NOT_RUN',statusEvents:statuses};
  const loss=gl?.getExtension('WEBGL_lose_context');if(loss&&a.startsWith('WebGL2')){
   loss.loseContext();for(let i=0;i<100&&!statuses.some(x=>x.includes('GPU context lost'));i++)await sleep(30);
   check(statuses.some(x=>x.includes('GPU context lost')),'GPU fallback not observed');loss.restoreContext();for(let i=0;i<100&&!statuses.some(x=>x.startsWith('WebGL2'));i++)await sleep(50);
   report.preview.recovery=statuses.some(x=>x.startsWith('WebGL2'))?'PASS_FORCED_CONTEXT_RECOVERY':'RESTORE_NOT_OBSERVED';check(report.preview.recovery==='PASS_FORCED_CONTEXT_RECOVERY','Context restore not observed');
  }else report.preview.recovery='UNAVAILABLE_OR_CPU_FALLBACK';
  for(let i=0;i<(full?20:3);i++){
   ensure();let w=full&&i%4===3?2048:512,h=w;
   const height=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)height[y*w+x]=.5+.18*Math.sin(x/w*18*Math.PI)+.18*Math.cos(y/h*10*Math.PI);
   const t=performance.now(),normal=engine.normalMap(height,w,h,3,false,'repeat',[w/512,h/512]),png=await codec.pngRGBA8(normal);
   const d=await codec.decodeRGBA8(png);check(d&&d.width===w&&d.height===h,'Normal decode');
   let maxError=0;for(let j=0;j<d.data.length;j+=4*67)maxError=Math.max(maxError,Math.abs(Math.hypot(d.data[j]/127.5-1,d.data[j+1]/127.5-1,d.data[j+2]/127.5-1)-1));
   check(maxError<=.012,'Normal length');report.normal.push({size:w,elapsedMs:performance.now()-t,sha256:await digest(png),sampledMaxNormalLengthError:maxError});
   el('status').textContent='Normal checks '+(i+1);await sleep(10);
  }
  for(const size of full?[512,2048,4096]:[512])for(const target of ['unity-hdrp','unreal']){
   const runs=[];for(let i=0;i<(full?2:1);i++){
    ensure();const t=performance.now(),blob=await workerExport({category:'brick',variant:0,width:size,height:size,seed:42,target},codec.crc32);ensure();
    const elapsedMs=performance.now()-t,verified=await verifyZIP(blob,size,target,codec.crc32);runs.push({elapsedMs,...verified});await sleep(10);
   }
   check(new Set(runs.map(x=>x.sha256)).size===1,'Repeated bundle mismatch');report.bundles.push({size,target,runs});
  }
  report.state='PASS_OFFLINE_DIAGNOSTIC_SCOPE_ONLY';
 }catch(e){report.state=stopped?'CANCELLED':'FAIL';report.error=String(e.message||e)}
 finally{running=false;el('quick').disabled=el('full').disabled=false;el('cancel').disabled=true;el('save').disabled=false;el('status').textContent=report.state;el('result').textContent=JSON.stringify(report,null,2)}
}
el('quick').onclick=()=>run(false);el('full').onclick=()=>run(true);
el('cancel').onclick=()=>{stopped=true;if(activeWorker){const {worker,reject}=activeWorker;worker.terminate();activeWorker=null;reject(Error('Cancelled'))}};
el('save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='texture-pbr-device-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)};
