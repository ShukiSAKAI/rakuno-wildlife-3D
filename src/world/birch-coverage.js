import * as THREE from "three";

// 末端の小枝が1画素より細いと、枝の途中に黒い点だけが残る。
// 描画する輪郭にだけ幅を持たせ、本来の太さに応じて空や雲を透かす。
// 元の座標と影、鳥の止まり木、糸の掛け先は変えない。
export function softenBirchTwigs(material) {
  const viewport = new THREE.Vector4();
  const screen = { value: 1 };
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.transparent = true;
  material.onBeforeRender = (renderer) => {
    // 撮影や画質の自動調整でも、実際の描画先を基準にする。
    screen.value = Math.max(1, renderer.getCurrentViewport(viewport).w);
  };
  material.customProgramCacheKey = () => key + "-birch-twigs-1";
  material.onBeforeCompile = (shader,renderer) => {
    previous.call(material,shader,renderer);
    shader.uniforms.birchViewHeight = screen;
    shader.vertexShader = `
      uniform float birchViewHeight;
      attribute float birchRadius;
      varying float birchCoverage;
    ` + shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      {
        vec3 radial = normal;
        #ifdef USE_INSTANCING
          radial = mat3(instanceMatrix) * radial;
        #endif
        radial = mat3(modelViewMatrix) * radial;
        float scale = max(length(radial), .00001);
        float ppm = .5 * birchViewHeight * projectionMatrix[1][1] / max(.01, gl_Position.w);
        float width = birchRadius * scale * ppm;
        // 断面が三角形の細枝も、向きによらず一つ以上の画素が線をたどる幅にする。
        float spread = max(0., .82 - width);
        if (spread > 0. && gl_Position.w > .01) {
          vec4 delta = projectionMatrix * vec4(radial * (spread / (scale * ppm)), 0.);
          gl_Position.xy += delta.xy - gl_Position.xy * (delta.w / gl_Position.w);
        }
        float coverage = clamp(width / .82, 0., 1.);
        birchCoverage = mix(coverage, sqrt(coverage), .34) * smoothstep(.006, .05, width);
      }`);
    shader.fragmentShader = "varying float birchCoverage;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>", `
      if (birchCoverage < .025) discard;
      diffuseColor.a *= birchCoverage;
      #include <opaque_fragment>`);
  };
}
