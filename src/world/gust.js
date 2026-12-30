// 地吹雪と雨雪、草木が同じ風下を使う。
import * as THREE from 'three';
export const gust={value:new THREE.Vector3(1,.55,.45)};
export const leaves={value:new THREE.Vector3(1,0,0)};
export function windShader(shader){
 Object.assign(shader.uniforms,{gGust:gust,gLeaves:leaves});
 shader.vertexShader='uniform vec3 gGust, gLeaves;\n'+shader.vertexShader;
 // 枝葉が重なる場面でも、木の葉の色を面の隅で一度だけ求めて補間する。
 shader.vertexShader=shader.vertexShader
   .replace('#include <color_vertex>',`#include <color_vertex>
    #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA) || defined(USE_INSTANCING_COLOR) || defined(USE_BATCHING_COLOR)
    if(gLeaves.x<.999 || gLeaves.y>.002 || gLeaves.z>.002){
      float green=smoothstep(.02,.15,vColor.g-vColor.b);
      vec3 pale=mix(vec3(.31,.28,.14),vColor.rgb,.45+.55*gLeaves.x);
      pale=mix(pale,vec3(.59,.225,.04),gLeaves.y*.27);
      pale=mix(pale,vec3(.57,.655,.74),gLeaves.z*.42);
      vColor.rgb=mix(vColor.rgb,pale,green);
    }
    #endif`);
}
export function addGroundSeason(mat){
 const before=mat.onBeforeCompile,base=mat.customProgramCacheKey();
 mat.onBeforeCompile=(s,...extra)=>{
   before.call(mat,s,...extra);
   s.uniforms.gLeaves=leaves;
   s.fragmentShader='uniform vec3 gLeaves;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    if(gLeaves.z>.002||gLeaves.x<.999){
     vec3 col=diffuseColor.rgb;
     float drift=.5;
     if(gLeaves.z>.002 && gLeaves.z<.998) drift=.45*gNoise(vGWorld.xz*.15)+.55*gNoise(vGWorld.xz*.025);
     float cover=smoothstep(.18,.78,gLeaves.z*1.6-.73*drift);
     vec3 boreal=mix(vec3(.135,.115,.07),col,.35+.65*gLeaves.x);
     boreal=mix(boreal,vec3(.27,.14,.035),.16*gLeaves.y);
     vec3 snowy=vec3(.63,.73,.89)*(.86+.22*drift);
     if(!uSnowCover)diffuseColor.rgb=mix(boreal,snowy,cover);
     else diffuseColor.rgb=mix(mix(vec3(.21,.17,.11),col,.40),col,cover);
    }`);
 };
 mat.customProgramCacheKey=()=>base+'-seasons';
 mat.needsUpdate=true;
}
