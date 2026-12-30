// 全体の見た目の仕上げ。アバターも景色も同じ Lambert の材質なので、同じ光の足し方をして作風をそろえる。
import { windShader } from "./gust.js";
import * as THREE from "three";

// 縁どりの光: 物の輪郭に、空の色（霧の色＝そのときの空の色）を薄くのせる。
// 朝は青白く、夕方は橙に、夜は暗くなるので、時刻や天気と自然に合う。
// 光の当たらない面も少し持ち上げて、影がつぶれないようにする。
export function installRimLight() {
  const key = "#include <opaque_fragment>";
  const frag = THREE.ShaderLib.lambert.fragmentShader;
  if (frag.includes("rimLook")) return;
  // ふちに段差が出やすい影は、通常の深度マップのまま周囲4点の判定を混ぜる。
  // 影を使わない端末では、この部分はコンパイルされない。
  const shadow = THREE.ShaderChunk.shadowmap_pars_fragment;
  THREE.ShaderChunk.shadowmap_pars_fragment = shadow.replace(
    /float depth = texture2D\( shadowMap, shadowCoord\.xy \)\.r;\s*#ifdef USE_REVERSED_DEPTH_BUFFER\s*shadow = step\( depth, shadowCoord\.z \);\s*#else\s*shadow = step\( shadowCoord\.z, depth \);\s*#endif/,
    `
      vec2 cell = shadowCoord.xy * shadowMapSize - .5;
      vec2 blend = fract(cell);
      vec2 stepUV = 1. / shadowMapSize;
      vec2 uv0 = (floor(cell) + .5) * stepUV;
      vec4 depths = vec4(
        texture2D(shadowMap, uv0).r,
        texture2D(shadowMap, uv0 + vec2(stepUV.x,0.)).r,
        texture2D(shadowMap, uv0 + vec2(0.,stepUV.y)).r,
        texture2D(shadowMap, uv0 + stepUV).r);
      #ifdef USE_REVERSED_DEPTH_BUFFER
        vec4 vis = step(depths,vec4(shadowCoord.z));
      #else
        vec4 vis = step(vec4(shadowCoord.z),depths);
      #endif
      shadow = mix(mix(vis.x,vis.y,blend.x), mix(vis.z,vis.w,blend.x), blend.y);
      vec2 border = abs(shadowCoord.xy - .5);
      shadow = mix(shadow,1.,smoothstep(.4,.5,max(border.x,border.y)));`);
  THREE.ShaderLib.lambert.fragmentShader = frag.replace(key, `
    #ifdef USE_FOG
    { // rimLook
      vec3 rimN = normalize( normal );
      vec3 rimV = normalize( vViewPosition );
      float rim = pow( 1.0 - clamp( dot( rimN, rimV ), 0.0, 1.0 ), 2.5 );
      outgoingLight += fogColor * diffuseColor.rgb * ( 0.205 * rim + 0.045 );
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
          float gustPhase = uWindTime*1.75 + ph + position.z*.22;
          float pull = .58 + .34*sin(gustPhase) + .12*cos(gustPhase*1.65);
          transformed.xz += gGust.xy * pull * gGust.z * ${amount.toFixed(3)} * min(h,9.);
        }`);
    windShader(shader);
  };
  material.customProgramCacheKey = () => `leafSway_${amount.toFixed(3)}`;
}
// 草・作物の風波: 根元（y=0）は固定し、穂先ほど大きくしなる（y^2）。広い牧草地や畑を風が波のように渡る。
export function addGrassSway(material, amount = 0.14) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          vec3 base = vec3( 0.0 );
          #ifdef USE_INSTANCING
          base = instanceMatrix[3].xyz;
          #endif
          float h = clamp( position.y, 0.0, 1.5 );
          float bend = h * h;
          // 大きな風波（約18m周期）＋小刻みなそよぎ
          float gust = sin( uWindTime * 1.45 + base.x * 0.16 + base.z * 0.11 );
          float flutter = sin( uWindTime * 3.1 + base.x * 0.65 - base.z * 0.55 ) * 0.28;
          float sway = ( gust + flutter ) * ${amount.toFixed(3)} * bend;
          sway = gGust.z * (.105*bend + sway);
          transformed.xz += gGust.xy * sway;
          transformed.y -= abs( sway ) * 0.14;
        }`)
      // 板を交差させた草は、高い所から見下ろすと「×」の星形に見える。カメラが地面から高いときだけ、
      // 急に見下ろす向きの草を小さくして消す（遠目には地面の絵の色で草地に見える）。ふだんの高さでは消さない
      .replace("#include <project_vertex>", `{
          vec3 swayBase = vec3( 0.0 );
          #ifdef USE_INSTANCING
          swayBase = instanceMatrix[3].xyz;
          #endif
          vec3 toPlant = swayBase - cameraPosition;
          float above = -toPlant.y;
          float steep = above / max( length( toPlant ), 0.001 );
          transformed *= 1.0 - smoothstep( 0.6, 0.85, steep ) * smoothstep( 6.0, 14.0, above );
        }
        #include <project_vertex>`);
    // 草の板は両面を描く。three.js は裏面の法線を逆向きにするが、草の法線は上向きに寄せてあるので、
    // 逆にすると裏から見える板だけ下向きになって暗く沈む。草は両面とも同じ向きの法線で光を当てる
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>",
      THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""));
    windShader(shader);
  };
  material.customProgramCacheKey = () => `grassSway2_${amount.toFixed(3)}`;
}
// 大きな区画を出し入れする前に、一株ずつばらつきを持たせて地面に沈める。
// 手前では元の大きさと揺れを保つ。reach はカメラからの水平距離。
export function fadePlants(material, reach) {
  const sway = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    sway(shader);
    shader.uniforms.uPlantReach = reach;
    shader.vertexShader = "uniform float uPlantReach;\n" + shader.vertexShader.replace(
      "#include <project_vertex>", `{
        vec2 root = instanceMatrix[3].xz;
        float meters = length(root - cameraPosition.xz);
        float limit = uPlantReach * (.85 + .15 * fract(dot(root,vec2(.61,.37))));
        transformed *= 1. - smoothstep(.65*limit,limit,meters);
      }
      #include <project_vertex>`);
  };
  material.customProgramCacheKey = () => key + "-fadePlants";
}

export function updateLook(elapsed) { windTime.value = elapsed; }

// カメラから主人公までの距離。通常の描画と影の深度を保ち、手前の枝葉だけを間引く。
export const treeSight = { value: 0 };
// 一人の記念写真では点状の透けを残さず、カメラと人物の間に幹がある木を丸ごと隠す。
// xy は人物の平面位置、z は視線からの幅。撮影後は散歩中の描き方に戻す。
const portraitPath = {value:new THREE.Vector3()};
export function preparePhotoTrees(subject) {
  const reach=treeSight.value;
  treeSight.value=0;
  if (subject) portraitPath.value.set(subject.x,subject.z,1);
  return ()=>{
    portraitPath.value.set(0,0,0);
    treeSight.value=reach;
  };
}
export function softenTrees(mat) {
  const previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const leaf = mat.map && mat.alphaTest > 0 && mat.vertexColors && mat.side === THREE.DoubleSide;
  mat.customProgramCacheKey = () => key + (leaf ? "-leaf-light" : "-tree-sight");
  mat.onBeforeCompile = shader => {
    previous.call(mat, shader);
    shader.uniforms.treeSight = treeSight;
    shader.uniforms.portraitPath = portraitPath;
    shader.vertexShader = "uniform vec3 portraitPath;\nvarying float treeDepth;\n" + shader.vertexShader.replace(
      "#include <project_vertex>", `#include <project_vertex>
      treeDepth = -mvPosition.z;
      #ifdef USE_INSTANCING
        if (portraitPath.z > 0.) {
          vec2 path = portraitPath.xy - cameraPosition.xz;
          vec2 root = (modelMatrix * instanceMatrix[3]).xz - cameraPosition.xz;
          float along = clamp(dot(root,path) / max(dot(path,path),.001),0.,1.);
          if (distance(root,along*path) < portraitPath.z) gl_Position = vec4(2.,2.,2.,1.);
        }
      #endif`);
    shader.fragmentShader = "uniform float treeSight; varying float treeDepth;\n" + shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (treeSight > 0. && treeDepth < treeSight + .6) {
        float fade = 1. - smoothstep(treeSight*.7, treeSight+.6, treeDepth);
        float threshold = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        if (threshold < fade) discard;
      }`);
    if (leaf) {
      // 薄い葉は裏からの日差しも通す。逆光で枝の奥まで一色に潰れないようにする。
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        #if NUM_DIR_LIGHTS > 0
          vec3 leafSun = directionalLights[0].direction;
          float through = max(0.,dot(-normal,leafSun));
          float against = max(0.,dot(-normalize(vViewPosition),leafSun));
          outgoingLight += diffuseColor.rgb * directionalLights[0].color *
            (.044 + .14*through + .08*against*against) * vec3(1.19,1.,.71);
        #endif
        #include <opaque_fragment>`);
    }
  };
}
