// Copy into Assets/Editor of a NEW disposable Unity 6 project with the selected pipeline.
// Run with graphics enabled, not -nographics. No license activation or external network in this test.
using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEditor;
using UnityEditor.SceneManagement;
public static class TexturePbrAcceptance {
 static void Require(bool v,string s){if(!v)throw new Exception(s);}
 static string Arg(string k){var a=Environment.GetCommandLineArgs();int i=Array.IndexOf(a,k);Require(i>=0&&i+1<a.Length,"Missing "+k);return a[i+1];}
 [Serializable] public class Result {public string category,shader,unity,pipeline,baseSha,packedSha,normalSha,status; public int importedTextures;public float lightChange,normalChange; public string[] images;}
 static string Sha(string p){using(var h=System.Security.Cryptography.SHA256.Create())return BitConverter.ToString(h.ComputeHash(File.ReadAllBytes(p))).Replace("-","").ToLowerInvariant();}
 static Texture2D Import(string source,string dest,string key){
  File.Copy(source,dest,true);AssetDatabase.ImportAsset(dest,ImportAssetOptions.ForceSynchronousImport);
  var imp=AssetImporter.GetAtPath(dest) as TextureImporter;Require(imp!=null,"No importer "+key);
  imp.textureType=key=="normal"?TextureImporterType.NormalMap:TextureImporterType.Default;imp.flipGreenChannel=false;imp.sRGBTexture=key=="base";imp.mipmapEnabled=false;imp.isReadable=true;imp.textureCompression=TextureImporterCompression.Uncompressed;imp.npotScale=TextureImporterNPOTScale.None;imp.maxTextureSize=2048;imp.alphaSource=TextureImporterAlphaSource.FromInput;imp.alphaIsTransparency=false;imp.SaveAndReimport();
  var tex=AssetDatabase.LoadAssetAtPath<Texture2D>(dest);Require(tex!=null&&tex.width==512&&tex.height==512,"Imported dimensions "+key);
  Require(imp.sRGBTexture==(key=="base"),"Wrong sRGB "+key);Require(key!="normal"||(imp.textureType==TextureImporterType.NormalMap&&!imp.flipGreenChannel),"Wrong normal import convention or double Y flip");Require(!imp.mipmapEnabled&&imp.npotScale==TextureImporterNPOTScale.None&&imp.textureCompression==TextureImporterCompression.Uncompressed,"Unexpected texture resampling/compression");return tex;
 }
 static void Set(Material m,string key,Texture2D t){Require(m.HasProperty(key),"Missing property "+key);m.SetTexture(key,t);Require(m.GetTexture(key)==t,"Binding failed "+key);}
 static void Float(Material m,string k,float v){if(m.HasProperty(k))m.SetFloat(k,v);}
 static void ValidateHDRP(Material m){
  var t=AppDomain.CurrentDomain.GetAssemblies().Select(a=>a.GetType("UnityEngine.Rendering.HighDefinition.HDMaterial")).FirstOrDefault(x=>x!=null);
  Require(t!=null,"HDMaterial not loaded");var fn=t.GetMethod("ValidateMaterial",BindingFlags.Public|BindingFlags.Static,null,new[]{typeof(Material)},null);Require(fn!=null,"HDRP validation API missing");fn.Invoke(null,new object[]{m});
 }
 static byte[] Capture(Camera cam,string file){
  var rt=new RenderTexture(512,512,24,RenderTextureFormat.ARGB32);rt.Create();cam.targetTexture=rt;
  if(GraphicsSettings.currentRenderPipeline==null)cam.Render();
  else {var request=new RenderPipeline.StandardRequest{destination=rt};Require(RenderPipeline.SupportsRenderRequest(cam,request),"Pipeline does not support standard render request");RenderPipeline.SubmitRenderRequest(cam,request);}
  var old=RenderTexture.active;RenderTexture.active=rt;var im=new Texture2D(512,512,TextureFormat.RGBA32,false);im.ReadPixels(new Rect(0,0,512,512),0,0);im.Apply();
  var bytes=im.GetRawTextureData<byte>().ToArray();File.WriteAllBytes(file,im.EncodeToPNG());RenderTexture.active=old;cam.targetTexture=null;rt.Release();UnityEngine.Object.DestroyImmediate(rt);UnityEngine.Object.DestroyImmediate(im);return bytes;
 }
 static float Diff(byte[] a,byte[] b){double sum=0;for(int i=0;i<a.Length;i++)if(i%4!=3)sum+=Math.Abs(a[i]-b[i]);return (float)(sum/(a.Length*.75));}
 public static void Run(){
  string target=Arg("-texturePbrTarget"),fixtures=Path.GetFullPath(Arg("-texturePbrFixtures")),output=Path.GetFullPath(Arg("-texturePbrOutput"));
  Directory.CreateDirectory(output);var pipeline=GraphicsSettings.currentRenderPipeline;var pname=pipeline==null?"Built-in":pipeline.GetType().FullName;
  Require(target=="unity-standard"?pipeline==null:target=="unity-urp"?pname.Contains("UniversalRenderPipelineAsset"):target=="unity-hdrp"&&pname.Contains("HDRenderPipelineAsset"),"Incorrect project template/pipeline "+pname);
  Require(PlayerSettings.colorSpace==ColorSpace.Linear,"Set project color space to Linear before executing");Require(SystemInfo.graphicsDeviceType!=GraphicsDeviceType.Null,"Graphics device required");
  string shaderName=target=="unity-standard"?"Standard":target=="unity-urp"?"Universal Render Pipeline/Lit":"HDRP/Lit";
  var shader=Shader.Find(shaderName);Require(shader!=null&&shader.isSupported,"Shader not supported");
  var root="Assets/TexturePbrAcceptance_"+Guid.NewGuid().ToString("N");Directory.CreateDirectory(root);var results=new List<Result>();
  try{foreach(string category in new[]{"brick","metal"}){
   string source=Path.Combine(fixtures,target,category),folder=root+"/"+category;Directory.CreateDirectory(folder);
   var keys=new[]{"base","normal","height","roughness","metallic","ao",target=="unity-hdrp"?"mask":"metallicSmoothness"};
   var t=new Dictionary<string,Texture2D>();foreach(var k in keys)t[k]=Import(Path.Combine(source,k+".png"),folder+"/"+k+".png",k);
   string packedKey=keys.Last();var packed=t[packedKey].GetPixels32();var metal=t["metallic"].GetPixels32();var rough=t["roughness"].GetPixels32();var ao=t["ao"].GetPixels32();
   for(int i=0;i<packed.Length;i++){Require(Math.Abs(packed[i].r-metal[i].r)<=1&&Math.Abs(packed[i].a-(255-rough[i].r))<=1,"Packed R/A at "+i);if(target=="unity-hdrp")Require(Math.Abs(packed[i].g-ao[i].r)<=1&&packed[i].b==255,"Mask G/B at "+i);}
   var m=new Material(shader);string normalProperty;
   if(target=="unity-hdrp"){Set(m,"_BaseColorMap",t["base"]);normalProperty="_NormalMap";Set(m,normalProperty,t["normal"]);Set(m,"_MaskMap",t[packedKey]);Float(m,"_Metallic",1);Float(m,"_Smoothness",1);Float(m,"_SmoothnessRemapMin",0);Float(m,"_SmoothnessRemapMax",1);ValidateHDRP(m);}
   else{Set(m,target=="unity-standard"?"_MainTex":"_BaseMap",t["base"]);normalProperty="_BumpMap";Set(m,normalProperty,t["normal"]);Set(m,"_MetallicGlossMap",t[packedKey]);Set(m,"_OcclusionMap",t["ao"]);Float(m,"_Metallic",1);Float(m,"_GlossMapScale",1);Float(m,"_Smoothness",1);Float(m,"_SmoothnessTextureChannel",0);Float(m,"_WorkflowMode",1);m.EnableKeyword("_NORMALMAP");m.EnableKeyword("_METALLICGLOSSMAP");m.EnableKeyword("_METALLICSPECGLOSSMAP");m.EnableKeyword("_OCCLUSIONMAP");m.DisableKeyword("_SMOOTHNESS_TEXTURE_ALBEDO_CHANNEL_A");}
   AssetDatabase.CreateAsset(m,folder+"/Acceptance.mat");EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
   var sphere=GameObject.CreatePrimitive(PrimitiveType.Sphere);sphere.GetComponent<Renderer>().sharedMaterial=m;sphere.transform.position=new Vector3(-.65f,0,0);
   var quad=GameObject.CreatePrimitive(PrimitiveType.Quad);quad.GetComponent<Renderer>().sharedMaterial=m;quad.transform.position=new Vector3(.65f,0,0);quad.transform.localScale=Vector3.one*1.05f;
   var cam=new GameObject("AcceptanceCamera").AddComponent<Camera>();cam.transform.position=new Vector3(0,0,-3.5f);cam.transform.rotation=Quaternion.identity;cam.orthographic=true;cam.orthographicSize=1.35f;cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=new Color(.08f,.08f,.08f);
   var light=new GameObject("AcceptanceLight").AddComponent<Light>();light.type=LightType.Directional;light.intensity=target=="unity-hdrp"?12000:2;light.transform.rotation=Quaternion.Euler(25,-35,0);RenderSettings.ambientLight=new Color(.25f,.25f,.25f);
   var f1=Path.Combine(output,category+"-lightA.png");var f2=Path.Combine(output,category+"-lightB.png");var f3=Path.Combine(output,category+"-normalOff.png");
   var a=Capture(cam,f1);light.transform.rotation=Quaternion.Euler(25,35,0);var b=Capture(cam,f2);
   m.SetTexture(normalProperty,null);m.DisableKeyword("_NORMALMAP");if(target=="unity-hdrp")ValidateHDRP(m);var c=Capture(cam,f3);Set(m,normalProperty,t["normal"]);if(target=="unity-hdrp")ValidateHDRP(m);else m.EnableKeyword("_NORMALMAP");
   float lightDiff=Diff(a,b),normalDiff=Diff(b,c);Require(lightDiff>.1f,"No light response");Require(normalDiff>.05f,"No normal-map response");
   results.Add(new Result{category=category,shader=shaderName,unity=Application.unityVersion,pipeline=pname,baseSha=Sha(Path.Combine(source,"base.png")),packedSha=Sha(Path.Combine(source,packedKey+".png")),normalSha=Sha(Path.Combine(source,"normal.png")),status="ACTUAL_IMPORT_RENDER_OBSERVED_VISUAL_REVIEW_PENDING",importedTextures=keys.Length,lightChange=lightDiff,normalChange=normalDiff,images=new[]{f1,f2,f3}});
   EditorSceneManager.SaveScene(UnityEngine.SceneManagement.SceneManager.GetActiveScene(),folder+"/Acceptance.unity");AssetDatabase.SaveAssets();
  }File.WriteAllText(Path.Combine(output,"unity-evidence.json"),"{\"target\":\""+target+"\",\"cases\":["+string.Join(",",results.Select(x=>JsonUtility.ToJson(x)))+"]}");Debug.Log("Actual import/render observations complete; visual direction review pending");EditorApplication.Exit(0);}
  catch(Exception e){File.WriteAllText(Path.Combine(output,"error.txt"),e.ToString());Debug.LogException(e);EditorApplication.Exit(1);}
 }
}
