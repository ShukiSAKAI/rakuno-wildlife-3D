// 全体の見た目の仕上げ。アバターも景色も同じ Lambert の材質なので、同じ光の足し方をして作風をそろえる。
import * as THREE from "three";

// 縁どりの光: 物の輪郭に、空の色（霧の色＝そのときの空の色）を薄くのせる。
// 朝は青白く、夕方は橙に、夜は暗くなるので、時刻や天気と自然に合う。
// 光の当たらない面も少し持ち上げて、影がつぶれないようにする。
export function installRimLight() {
  const key = "#include <opaque_fragment>";
  const frag = THREE.ShaderLib.lambert.fragmentShader;
  if (frag.includes("rimLook")) return;
  THREE.ShaderLib.lambert.fragmentShader = frag.replace(key, `
    #ifdef USE_FOG
    { // rimLook
      vec3 rimN = normalize( normal );
      vec3 rimV = normalize( vViewPosition );
      float rim = pow( 1.0 - clamp( dot( rimN, rimV ), 0.0, 1.0 ), 2.5 );
      outgoingLight += fogColor * diffuseColor.rgb * ( 0.75 * rim + 0.1 );
    }
    #endif
    ${key}`);
}

// 葉の揺れ: 木の葉の材質に、風でかすかに揺れる動きを足す。頂点を動かすだけなので軽い。
const windTime = { value: 0 };
export function addLeafSway(material, amount = 0.08) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          vec3 swayBase = vec3( 0.0 );
          #ifdef USE_INSTANCING
          swayBase = instanceMatrix[3].xyz;
          #endif
          float ph = swayBase.x * 0.13 + swayBase.z * 0.17;
          float h = max( position.y, 0.0 );
          transformed.x += sin( uWindTime * 1.7 + ph + position.z * 0.6 ) * ${amount.toFixed(3)} * h * 0.25;
          transformed.z += cos( uWindTime * 1.3 + ph + position.x * 0.6 ) * ${amount.toFixed(3)} * h * 0.18;
        }`);
  };
  material.customProgramCacheKey = () => "leafSway";
}
export function updateLook(elapsed) { windTime.value = elapsed; }
