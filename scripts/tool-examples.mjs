// Original deterministic examples from the shipped functions; no external assets.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rgb,scalar,gray,convertNormal,tile,memoryBytes,shadePBRSphere} from '../public/engine.mjs';
import {blendImages,channels,splitChannels,normalAdvanced,heightInput,bumpField,remap,integrateNormal,ambient,delightImage,noiseImage,tileTransform} from '../public/advanced.mjs';
import {roughnessMaps,metallicMap,emissionMap} from '../public/scalar-controls.mjs';
import {specularImage,patternAdvanced} from '../public/patterns.mjs';
import {repairWorkflow} from '../public/seam-workflow.mjs';
import {edgeDiagnostics} from '../public/repair.mjs';
import {packAtlas} from '../public/atlas.mjs';
import {MaterialProject} from '../public/project.mjs';
import {resizeTexture} from '../public/resize.mjs';
import {spriteGrid} from '../public/sprite.mjs';
import {encodingPolicy} from '../public/encoding-policy.mjs';
import {structuredMaterial,structuredMaps} from '../public/recipes.mjs';
import {encodePNG} from './preview-png.mjs';
import {png16,decodeGray16,decodeRGBA8,pngRGBA8} from '../public/codecs.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function buildToolExamples(){
 const dir='dist/tool-examples',records={},routes={};await fs.mkdir(dir,{recursive:true});
 async function add(id,image,caption,depth=8){
  const bytes=depth===16?await png16(image.heightField,image.width,image.height):encodePNG(image),url='/tool-examples/'+id+'.png';
  await fs.writeFile('dist'+url,bytes);records[id]={url,width:image.width,height:image.height,bitDepth:depth,bytes:bytes.length,sha256:hash(bytes),caption,source:'Original deterministic diagnostic fixture; not a photograph or measured material'};
  return id;
 }
 const solid=(w,h,c)=>{const im=rgb(w,h);for(let i=0;i<im.data.length;i+=4)im.data.set(c,i);return im};
 const w=64,h=64,base=solid(w,h,[60,90,130,255]),layer=solid(w,h,[205,140,70,255]),mask=scalar(Float32Array.from({length:w*h},(_,i)=>i%w<32?0:1),w,h);
 const blend=blendImages(base,[layer,mask],{threshold:.5,masked:true});assert.deepEqual([...blend.data.slice(0,4)],[60,90,130,255]);assert.notDeepEqual([...blend.data.slice(32*4,33*4)],[60,90,130,255]);
 routes['/texture-blender/']={summary:'A black mask preserves the base; a white mask permits the selected layer opacity in linear light.',steps:'Import the base, layer and mask in that order. Select masked blend and 50% mix. The left half stays unchanged; the right is blended, not an sRGB byte average.',ids:[await add('blend-base',base,'Base: opaque blue.'),await add('blend-layer',layer,'Layer: opaque ochre.'),await add('blend-mask',mask,'Black/white half mask.'),await add('blend-result',blend,'Actual masked blend at 50% mix.')],metrics:{unchangedLeftRGBA:[...blend.data.slice(0,4)],blendedRightRGBA:[...blend.data.slice(32*4,33*4)]}};
 const ramp=Float32Array.from({length:128*64},(_,i)=>(i%128)/127),height={...scalar(ramp,128,64),heightField:ramp},resized=resizeTexture(height,{width:64,height:32,fit:'stretch',filter:'linear',kind:'height'}).image;
 assert.equal(resized.heightField.length,2048);
 routes['/batch-texture-converter/']={summary:'A 16-bit grayscale height map can be resized without converting it to 8-bit color.',steps:'Load the input PNG, set 64 × 32, stretch, linear interpolation and PNG with 16-bit preservation. The output is a single-file fixture; repeat in a queue to export a batch ZIP.',ids:[await add('resize-height-input',height,'128 × 64 linear height ramp, 16-bit PNG.',16),await add('resize-height-output',resized,'64 × 32 resized height field, 16-bit PNG.',16)],metrics:{input:[128,64],output:[64,32],bitDepth:16}};
 const a=scalar(Float32Array.from({length:w*h},(_,i)=>(i%w)/63),w,h),rough=scalar(Float32Array.from({length:w*h},(_,i)=>Math.floor(i/w)/63),w,h),metal=scalar(Float32Array.from({length:w*h},(_,i)=>i%w<32?0:1),w,h),orm=channels([a,rough,metal],w,h,'orm'),unpacked=splitChannels(orm);
 assert.deepEqual(unpacked.R.data,a.data);assert.deepEqual(unpacked.G.data,rough.data);assert.deepEqual(unpacked.B.data,metal.data);
 routes['/pbr-channel-packer/']={summary:'ORM stores ambient occlusion in red, roughness in green and metallic in blue. Alpha is 255 in this fixture.',steps:'Import the three scalar PNGs in AO, roughness, metallic order and select ORM. Export as PNG; split the output to recover each source channel. Treat the packed file as non-color data.',ids:[await add('orm-ao',a,'Input R: AO horizontal ramp.'),await add('orm-roughness',rough,'Input G: roughness vertical ramp.'),await add('orm-metallic',metal,'Input B: binary metalness.'),await add('orm-packed',orm,'Actual packed ORM; all three channels round-trip exactly.')],metrics:{scalarChannelsExact:3,alpha:255}};
 const frames=[0,1,2].map(n=>{const im=rgb(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if((x-(8+n*8))**2+(y-16)**2<=36)im.data.set([230,170,60,255],(y*32+x)*4);return im});
 const sheet=spriteGrid(frames,[0,1,2],{columns:3,fps:8});assert.equal(sheet.out.width,96);assert.equal(sheet.frames[2].x,64);
 routes['/sprite-sheet-maker/']={summary:'Three original transparent frames form a 96 × 32 sprite strip.',steps:'Load frames 1–3 in order, choose three columns and 8 frames per second. Export the grid and frame metadata. The three frame X offsets are 0, 32 and 64.',ids:[...await Promise.all(frames.map((im,i)=>add('sprite-frame-'+(i+1),im,'Frame '+(i+1)+', 32 × 32 RGBA.'))),await add('sprite-grid-output',sheet.out,'Actual spriteGrid output, 96 × 32.')],metrics:{width:96,height:32,frames:sheet.frames,fps:8}};
 const src=structuredMaterial('brick',96,96,42,0);const png=await pngRGBA8(src),decoded=await decodeRGBA8(png);assert.deepEqual(decoded.data,src.data);
 const transparent=solid(32,32,[220,60,40,128]);let rejected=false;try{encodingPolicy(transparent,{format:'jpeg'})}catch{rejected=true}assert.ok(rejected);
 const matte=encodingPolicy(transparent,{format:'jpeg',allowLossy:true,jpegBackground:'#ffffff'}).image;
 routes['/texture-compressor/']={summary:'PNG is lossless in this example; JPEG requires an explicit matte for transparent color textures.',steps:'Load the brick input and choose PNG; the decoded bytes match the input pixels. For the transparent fixture, choose JPEG only after explicit loss permission and white matte. The matte image here is the actual pre-encoding result, not a JPEG quality benchmark.',ids:[await add('compress-input',src,'Original brick color fixture.'),await add('compress-roundtrip',decoded,'Decoded lossless PNG result.'),await add('compress-alpha',transparent,'Half-transparent input.'),await add('compress-matte',matte,'White matte, before JPEG encoding.')],metrics:{losslessPNGBytes:png.length,pixelExact:true,jpegWithoutPermissionRejected:true}};
 const mem=memoryBytes(1024,1024,'RGBA8',false),mips=memoryBytes(1024,1024,'RGBA8',true),bc=memoryBytes(1024,1024,'BC1',false);assert.equal(mem,4194304);assert.equal(mips,5592404);assert.equal(bc,524288);
 routes['/texture-memory-calculator/']={summary:'For a 1024 × 1024 texture, RGBA8 uses 4 MiB without mipmaps. BC1 uses 512 KiB.',steps:'Enter 1024 for both axes, one layer, and compare RGBA8 and BC1. Enable the full mip chain to see every level down to 1 × 1. These are calculated storage bytes, not measured GPU allocations.',ids:[],metrics:{rgba8Bytes:mem,rgba8FullMipBytes:mips,bc1Bytes:bc}};
 const material=structuredMaterial('brick',96,96,42,0),maps=structuredMaps(material),left=shadePBRSphere(maps,160,160,{rotation:.15}),right=shadePBRSphere(maps,160,160,{rotation:.7});
 assert.notDeepEqual(left.data,right.data);
 routes['/3d-material-preview/']={summary:'Two diagnostic light angles reveal changes in surface response without changing the original maps.',steps:'Use the brick base and normal, generate the remaining material maps, capture A, and change lighting to compare B. These images are deterministic CPU diagnostic renders, not measured or native-engine reference renders.',ids:[await add('preview-base',material,'Original brick base color.'),await add('preview-normal',maps.normal,'Generated tangent-space normal.'),await add('preview-light-a',left,'Diagnostic sphere, light rotation 0.15.'),await add('preview-light-b',right,'Diagnostic sphere, light rotation 0.70.')],metrics:{lightingChangesPixels:true,sourceSeed:42}};

 // Every non-material tool gets a reproducible static example. Share exact PNG
 // inputs across routes instead of duplicating files. All parameters are explicit.
 const W=96,H=96,g=scalar(Float32Array.from({length:W*H},(_,i)=>.5+.23*Math.sin(2*Math.PI*(i%W)/W*3)+.20*Math.cos(2*Math.PI*Math.floor(i/W)/H*2)),W,H);
 const gId=await add('diagnostic-gray',g,'Original 96 × 96 grayscale wave fixture; 8-bit input.');
 const f=gray(g),colorSource={width:src.width,height:src.height,data:src.data},colorId='compress-input';
 const heightImage=(a,im=g)=>({...scalar(a,im.width,im.height,im.data),heightField:a});
 const reg=(route,summary,steps,ids,metrics={})=>{routes[route]={summary,steps,ids,metrics}};
 const norm=normalAdvanced(heightInput(g,'height'),W,H,{strength:3,kernel:'scharr',boundary:'repeat'},g.data);
 const normalId=await add('normal-wave',norm,'Actual tangent-space OpenGL normal from the grayscale wave.');
 reg('/normal-map-generator/','Convert a known grayscale height field into a tangent-space normal.','Import the grayscale wave, choose Height field, strength 3, Scharr, Repeat, with no channel flips or physical height scale. Export the normal PNG.',[gId,normalId],{width:W,height:H,strength:3,convention:'OpenGL'});
 const dx=convertNormal(norm,false,true);
 for(let i=0;i<norm.data.length;i+=4){assert.equal(dx.data[i],norm.data[i]);assert.equal(dx.data[i+1],255-norm.data[i+1]);assert.equal(dx.data[i+2],norm.data[i+2])}
 reg('/normal-map-converter/','A lossless green-channel flip changes the Y convention.','Import the OpenGL normal, choose Flip channels, enable Flip green / Y and leave red / X unchanged. Export the converted normal.',[normalId,await add('normal-wave-dx',dx,'Actual converted DirectX-style Y orientation.')],{greenFlipExact:true});
 const bump=heightImage(bumpField(f,W,H,{strength:1,threshold:.5,bumpThresholdEnabled:true,bumpSoftness:.08,black:0,white:1,gamma:1,midlevel:.5}));
 reg('/bump-map-generator/','Soft thresholding creates a scalar bump map.','Import the grayscale wave. Strength 1, enable soft threshold at 0.5, softness 0.08, black 0, white 1, gamma 1 and midlevel 0.5; no local detail enhancement. Export the 16-bit PNG.',[gId,await add('bump-wave',bump,'Actual thresholded bump field, 16-bit PNG.',16)],{bitDepth:16});
 const mapped=heightImage(remap(f,{strength:1,black:.1,white:.9,gamma:1.2,midlevel:.5}));
 reg('/height-map-generator/','Levels and gamma remap a grayscale source into a 16-bit height field.','Import the grayscale wave, strength 1, black 0.10, white 0.90, gamma 1.20, midlevel 0.5, no inversion. This is scalar remapping, not metric height recovery from a photograph.',[gId,await add('height-wave',mapped,'Actual remapped 16-bit height field.',16)],{bitDepth:16,black:.1,white:.9,gamma:1.2});
 const integrated=integrateNormal(norm,100,1,false);
 reg('/displacement-map-generator/','Approximate a height field by integrating tangent-space normal gradients.','Import the OpenGL normal, choose Integrate normal, strength 1, 100 iterations and no Y flip. Review the gradient residual; absolute elevation cannot be recovered.',[normalId,await add('displacement-wave',heightImage(integrated.field),'Actual 16-bit approximate normal integration output.',16)],{iterations:100,residual:integrated.residual});
 const rm=roughnessMaps(g,{strength:1,roughMode:'roughness'});for(let i=0;i<rm.roughness.data.length;i+=4)assert.ok(Math.abs(rm.roughness.data[i]+rm.smoothness.data[i]-255)<=1);
 reg('/roughness-map-generator/','Roughness and smoothness are complementary scalar maps in this example.','Import the grayscale wave; strength 1, no inversion, choose Roughness and then Smoothness / compatible gloss. No secondary mask.',[gId,await add('roughness-wave',rm.roughness,'Actual roughness estimate.'),await add('smoothness-wave',rm.smoothness,'Actual complementary smoothness.')],{complementWithinOneByte:true});
 const metalMap=metallicMap(g,{metalMode:'threshold',threshold:.5});
 reg('/metallic-map-generator/','A threshold makes a binary metalness mask, not a physical material classifier.','Import the grayscale wave, choose Brightness mask, threshold 0.5, no mask override. Inspect which regions should actually be metal.',[gId,await add('metallic-wave',metalMap,'Actual binary metalness mask.')],{threshold:.5});
 const spec=specularImage(colorSource,{specMode:'dielectric',specLevel:.04,specColor:'#ffffff'});
 reg('/specular-map-generator/','A constant dielectric F0 is a controlled specular example.','Import the brick color fixture, choose Constant dielectric F0, F0 0.04 and white tint. The result is a scalar-like specular RGB map; workflow conversion has separate controls.',[colorId,await add('specular-dielectric',spec,'Actual constant dielectric F0 encoded in an 8-bit map.')],{f0:.04});
 reg('/ao-map-generator/','Height-based AO is a local neighborhood estimate, not mesh-baked occlusion.','Import the grayscale wave; neighborhood radius 8, strength 3. Export and use as an approximate mask.',[gId,await add('ao-wave',scalar(ambient(f,W,H,8,3),W,H,g.data),'Actual height-based AO estimate.')],{radius:8,strength:3});
 reg('/emission-map-generator/','Thresholded brightness selects areas of an emission texture.','Import the grayscale wave, choose Brightness threshold 0.6, strength 1 and tint #ffb040. Black areas emit no light.',[gId,await add('emission-wave',emissionMap(g,{emissionMode:'brightness',threshold:.6,strength:1,emissionColor:'#ffb040'}),'Actual tinted emission map.')],{threshold:.6});
 reg('/albedo-map-generator/','Local de-lighting adjusts broad intensity variations; this does not recover measured reflectance.','Import the brick color fixture, radius 8 and strength 0.7; disable extra color correction. Inspect the approximate result.',[colorId,await add('albedo-brick',delightImage(colorSource,8,.7),'Actual local de-lighting estimate.')],{radius:8,strength:.7});
 const seam=rgb(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const j=(y*64+x)*4,v=Math.round(32+155*x/63+22*Math.sin(2*Math.PI*y/64));seam.data.set([v,v+12,v+21,255],j)}
 const seamId=await add('seam-source',seam,'Original nonperiodic color fixture with a deliberate horizontal wrap discontinuity.');
 const repaired=repairWorkflow(seam,{repairMode:'edge-balance',blend:.15,seamStage:'full',seamFullOffset:{x:0,y:0},seamPreviewLimit:512},[]);
 assert.deepEqual([repaired.out.width,repaired.out.height],[64,64]);
 const beforeRepeat=await add('seam-source-repeat',tile(seam,3,3),'Original 3 × 3 repeat before repair.'),afterRepeat=await add('seam-repaired-repeat',tile(repaired.out,3,3),'Actual 3 × 3 repeat after edge balance.');
 reg('/seamless-texture-generator/','Compare original and repaired repeats using the actual edge-balance algorithm.','Import the source, choose Low-frequency edge balance, width 0.15, zero manual offsets, no crop or equalization. Compute the original-pixel result; check the 3 × 3 repeat. Scores are diagnostic, not perceptual certification.',[seamId,beforeRepeat,await add('seam-repaired',repaired.out,'Actual full-size repaired 64 × 64 texture.'),afterRepeat],{beforeScore:repaired.extra.originalScore,afterScore:repaired.extra.score});
 const repeated=tileTransform(seam,{repeat:3,repeatY:3,rotation:0,offsetX:0,offsetY:0,scaleX:1,scaleY:1});
 reg('/texture-tiler/','Repeat a source three times along each axis without changing individual source pixels.','Import the 64 × 64 source, choose 3 × 3 repeats, scale 1, no rotation or offset. The exported texture is 192 × 192.',[seamId,await add('tiler-output',repeated,'Actual 192 × 192 repeat from texture tiler.')],{width:192,height:192});
 const edge=edgeDiagnostics(seam,.1);
 reg('/seamless-texture-checker/','An edge heatmap identifies wrap differences in the deliberately broken input.','Import the source and use diagnostic threshold 0.1. Compare the heatmap and 3 × 3 preview; the heatmap is a numerical diagnostic, not a perceptual guarantee.',[seamId,beforeRepeat,await add('seam-heatmap',edge.out,'Actual edge diagnostic heatmap.')],{threshold:.1});
 const common={seed:42,frequency:8,size:256};
 reg('/noise-texture-generator/','A deterministic Perlin noise field is generated locally.','Choose Perlin, 256 × 256, seed 42, frequency 8 and one Perlin octave. Use the PNG as a grayscale noise source.',[await add('noise-perlin',noiseImage(256,256,{...common,mode:'perlin',perlinOctaves:1}),'Actual seeded Perlin noise texture.')],common);
 reg('/voronoi-generator/','Nearest-cell distance produces a grayscale Voronoi texture.','Choose F1 nearest, Euclidean distance, 256 × 256, seed 42, frequency 8. This is a texture, not a geometric diagram export.',[await add('voronoi-f1',patternAdvanced(256,256,{...common,cellMode:'f1',metric:'euclidean'},'voronoi'),'Actual Voronoi F1 texture.')],common);
 reg('/camouflage-pattern-generator/','Seeded noise selects four camouflage colors.','Choose 256 × 256, seed 42, frequency 8, density 0.5, and the default four colors.',[await add('camo-four-color',patternAdvanced(256,256,{...common,density:.5},'camo'),'Actual four-color camouflage pattern.')],common);
 reg('/pattern-generator/','A regular checker pattern repeats on a square grid.','Choose Checker, 256 × 256, frequency 8, rotation 0, seed 42 and default colors.',[await add('checker-pattern',patternAdvanced(256,256,{...common,rotation:0},'checker'),'Actual checker pattern texture.')],common);
 reg('/texture-generator/','An original procedural brick texture is generated with a reproducible seed.','Choose Brick, 256 × 256, seed 42 and frequency 8. This generated material is not a scan.',[await add('texture-brick',structuredMaterial('brick',256,256,42,0,1,{}),'Actual procedural brick color texture.')],common);
 const atlas=packAtlas(frames,{max:512,padding:2,extrude:1,pot:true,rotate:false,trimAlpha:true,deduplicate:true});
 assert.equal(atlas.pages.length,1);assert.equal(atlas.frames.length,3);
 reg('/texture-atlas-packer/','Pack three transparent sprite frames with alpha trimming, padding and extrusion.','Import the three 32 × 32 sprite frames, max 128, padding 2, extrusion 1, power-of-two, trim alpha, deduplicate, rotation off. Download atlas pages and frame JSON.', ['sprite-frame-1','sprite-frame-2','sprite-frame-3',await add('atlas-packed',atlas.pages[0],'Actual packed atlas page with three frames.')],{pages:1,frames:3,utilization:atlas.utilization});
 const project=new MaterialProject();project.newBase(colorSource);project.recalculate(3);const pm=project.images(),ids=[colorId];
 for(const k of ['height','normal','roughness','metallic','ao'])ids.push(await add('pbr-example-'+k,pm[k],'Actual generated PBR project '+k+' map.',k==='height'?16:8));
 reg('/pbr-texture-generator/','A base color input drives an actual six-map local material project.','Import the brick color fixture as base; set strength 3, generate all unlocked maps. Review the estimated maps, choose a target channel layout and export the bundle. These are estimates rather than measured reflectance.',ids,{mapCount:6,width:src.width,height:src.height});

 const manifest={schema:1,scope:'Build-time original diagnostic outputs; not scanned textures or physical/engine certification.',routes,records};
 await fs.writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2));return manifest;
}
export async function verifyToolExamples(){
 const m=JSON.parse(await fs.readFile('dist/tool-examples/manifest.json','utf8'));assert.equal(Object.keys(m.routes).length,28);assert.equal(Object.keys(m.records).length,52);
 for(const [id,r] of Object.entries(m.records)){
  const b=await fs.readFile('dist'+r.url);assert.equal(hash(b),r.sha256);assert.equal(b.length,r.bytes);assert.equal(b.readUInt32BE(16),r.width);assert.equal(b.readUInt32BE(20),r.height);assert.equal(b[24],r.bitDepth);assert.ok(r.bytes<=120*1024);assert.ok(r.bitDepth===16?await decodeGray16(b):await decodeRGBA8(b));
 }
 for(const [route,entry] of Object.entries(m.routes)){
  const html=await fs.readFile('dist'+route+'index.html','utf8');assert.ok(html.includes('id="worked-example"'));assert.ok(html.includes('content="noindex,follow"'));assert.ok(html.includes('/tool-examples/manifest.json'));
  for(const id of entry.ids){assert.ok(m.records[id]);assert.ok(html.includes('src="'+m.records[id].url+'"'));assert.ok(html.includes('href="'+m.records[id].url+'"'))}
 }
 console.log('28 original worked examples verified, 52 PNGs decoded and SHA256 checked; local/preview build stays noindex.');
}
