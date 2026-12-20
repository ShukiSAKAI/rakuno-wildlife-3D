import * as THREE from "three";

// 敷地の外側の林にも同じ枝葉を使い、隣接する林の境目を目立ちにくくする。
export function noise(x, z, seed = 0) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 69069) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}

let texture;
// 枝の軸から左右へ小枝を伸ばし、枝先に隙間を残す。
export function needleTexture() {
  if (texture) return texture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  g.lineCap = "round";
  function line(x, y, u, v, width, color) {
    g.beginPath();
    g.moveTo(x, y); g.lineTo(u, v);
    g.lineWidth = width; g.strokeStyle = color; g.stroke();
  }
  line(128, 256, 128, 14, 6, "#acaf96");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const y = 246 - i * 14;
      const length = (25 + 79 * Math.sin(y * 0.0109)) * (0.6 + noise(i, side) * 0.54);
      const dx = side * length, dy = -Math.min(y - 5, length * (0.43 + 0.81 * noise(i, side, 3)));
      line(128, y, 128 + dx, y + dy, 6, "#bdbfb6");
      for (let j = 0; j < 13; j++) {
        const x = 128 + j / 13 * dx, h = y + j / 13 * dy;
        const r = (11 + noise(i, j, side) * 21) * Math.min(1, y / 60);
        line(x, h, x + side * r * (j % 2 ? 0.85 : 0.16), h - r * (j % 2 ? 0.04 : 0.93),
          3.3, ["#dde6d3", "#fafbf5", "#aab5a7"][j % 3]);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  texture = tex;
  return texture;
}

// 元の各段の幅と高さに沿って枝を放射状に広げる。稜線を立てて横からも枝葉が見えるようにする。
export function needleCrown(boxes, count) {
  const pos = [], uv = [], snow = [], indices = [];
  boxes.forEach((box, tier) => {
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const radius = (size.x + size.z) * 0.25;
    for (let j = 0; j < count; j++) {
      const angle = tier * 2.4 + (j + noise(tier, j) * 0.4) * 2 * Math.PI / count;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const len = radius * (0.87 + noise(j, tier, 1) * 0.57);
      const y = center.y + size.y * (noise(j, tier, 2) - 0.5) * 0.79;
      const drop = size.y * (0.08 + noise(j, tier, 3) * 0.30);
      const first = pos.length / 3;
      for (const t of [0, 0.54, 1]) {
        for (const side of [-1, 0, 1]) {
          const w = side * len * (0.13 + 0.35 * Math.sin(t * 2.1));
          const bend = Math.sin(t * Math.PI) * len * (0.06 + 0.11 * noise(j, tier, 5));
          const dip = Math.abs(w) * (0.36 + noise(j, tier, 6 + side) * 0.44);
          pos.push(center.x + dx * len * t - dz * w,
            y - drop * t - bend - dip, center.z + dz * len * t + dx * w);
          uv.push((side + 1) / 2, t);
          snow.push((side ? 0.3 : 0.82) * (0.65 + 0.35 * noise(j, tier, 4)));
        }
      }
      for (const k of [first, first + 1, first + 3, first + 4]) indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("branchSnow", new THREE.Float32BufferAttribute(snow, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 1枝は根元・中間・先端に各3頂点。遠景でも先端の幅と稜線、積雪を残す。
export function distantNeedles(geometry) {
  const result = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) result.setAttribute(name, attribute);
  const indices = [];
  for (let i = 0; i < geometry.attributes.position.count; i += 9) {
    indices.push(i+1,i+7,i+6, i+1,i+8,i+7);
  }
  result.setIndex(indices);
  return result;
}

export function addBranchSnow(material, snow) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.woodlandSnow = snow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float branchSnow; varying float vBranchSnow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBranchSnow = branchSnow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float woodlandSnow; varying float vBranchSnow;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        // 枝の稜線には白く積もり、下側と針葉の先には緑がのぞく。
        float cover = smoothstep(.38,.74,vBranchSnow + .14*(sampledDiffuseColor.g-.66));
        cover *= woodlandSnow * (gl_FrontFacing ? .91 : .43);
        diffuseColor.rgb *= mix(vec3(.96,.89,.94),vec3(1.68,1.35,1.08),vMapUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.815,.92),cover);`)
      .replace("#include <opaque_fragment>", `
        #if NUM_DIR_LIGHTS > 0
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * (.076-.046*cover);
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "woodland-branch-snow";
}
