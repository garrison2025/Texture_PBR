// View-only settings: never written to project material fields or map exports.
export const LIGHTS=Object.freeze({neutral:Object.freeze({elevation:.55,ambient:1,direct:3.2}),grazing:Object.freeze({elevation:.18,ambient:.65,direct:3.2}),contrast:Object.freeze({elevation:.62,ambient:.25,direct:4}),studio:Object.freeze({elevation:.55,ambient:.65,direct:2.4,environment:1}),outdoor:Object.freeze({elevation:.8,ambient:1.1,direct:2.8,environment:2}),strip:Object.freeze({elevation:.35,ambient:.18,direct:1.8,environment:3})});
export function diagnosticView(s={}){
 const finite=(v,lo,hi,f)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):f,light=LIGHTS[s.lightPreset]||LIGHTS.neutral;
 return {...s,rotation:finite(s.rotation,0,1,.3),roughness:finite(s.roughness,0,1,.6),repeat:finite(s.repeat,1,6,1),repeatY:finite(s.repeatY??s.repeat,1,6,1),uvOffset:finite(s.uvOffset,0,1,0),exposure:finite(s.exposure,.3,2,1),elevation:light.elevation,ambient:light.ambient,environment:light.environment||0,direct:light.direct*finite(s.lightPower,0,2,1)};
}
