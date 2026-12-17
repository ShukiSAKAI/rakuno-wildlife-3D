import { motionPreference } from "../ui/motion.js";
import * as THREE from "three";
import { rippleMap } from "./ground-textures.js";

// 根元と壁際の陰、樹冠がさえぎる光を起動時に一度だけ地図に焼く。
// 描画の軽い設定でも影のためにもう一度シーン全体を描かずに済む。
function makeShadeMap(campus, footprints, forest, birches, woodland, lamps, small) {
  let west = Infinity, north = Infinity, east = -Infinity, south = -Infinity;
  for (const line of campus) for (const [x, z] of line) {
    west = Math.min(west, x); north = Math.min(north, z);
    east = Math.max(east, x); south = Math.max(south, z);
  }
  const w = small ? 1536 : 2048, h = small ? 1024 : 1536;
  west -= 64; north -= 64;
  const width = east + 64 - west, depth = south + 64 - north;
  const kx = w / width, kz = h / depth;
  const mask = new Uint8Array(w * h * 2);
  const lights = new Uint8Array(w*h);
  // 落葉樹の下かどうかだけを1ビットずつ残す。建物や針葉樹の影は含めない。
  const canopy = new Uint8Array(w * h / 8);
  function mark(x, z, r, contact, cover, glow = 0, deciduous = false) {
    const u = (x - west) * kx - .5, v = (z - north) * kz - .5;
    const rx = r * kx, rz = r * kz;
    const x1 = Math.min(w - 2, Math.floor(u + rx));
    const z1 = Math.min(h - 2, Math.floor(v + rz));
    for (let j = Math.max(1, Math.ceil(v - rz)); j <= z1; j++) {
      const dy = (j - v) / rz;
      for (let i = Math.max(1, Math.ceil(u - rx)); i <= x1; i++) {
        const dx = (i - u) / rx;
        const f = Math.max(0, 1 - dx * dx - dy * dy);
        const at = (j * w + i) * 2;
        if (deciduous && f > .4) canopy[at >> 4] |= 1 << (i & 7);
        mask[at] = Math.max(mask[at], contact * f * f);
        mask[at+1] = Math.max(mask[at+1], cover * f * (2 - f));
        if (glow) lights[at/2] = Math.max(lights[at/2], glow * f * f);
      }
    }
  }
  function tree(x, z, deciduous) {
    const width = 3.8 + Math.sin(x * 7 + z * 2) * .62;
    mark(x, z, width * 1.27, 167, 196, 0, deciduous);
    mark(x, z, 2.15, 255, 0);
  }
  forest.forEachTree(tree);
  for (const [x, z] of birches.spots) tree(x, z, true);
  woodland?.forEachTree(tree);
  for (const f of footprints) {
    if (!f.campus || !f.solid) continue;
    for (let i = 1; i < f.pts.length; i++) {
      const [x,z] = f.pts[i-1], dx = f.pts[i][0] - x, dz = f.pts[i][1] - z;
      const steps = Math.ceil(Math.hypot(dx,dz));
      for (let j = 0; j < steps; j++) mark(x + j * dx / steps, z + j * dz / steps, 5.3, 222, 202, 51);
    }
  }
  for (const [x,z] of lamps.spots) mark(x,z,6.6,0,0,255);
  const lampMap = new THREE.DataTexture(lights,w,h,THREE.RedFormat);
  lampMap.minFilter = lampMap.magFilter = THREE.LinearFilter;
  lampMap.needsUpdate = true;
  const map = new THREE.DataTexture(mask, w, h, THREE.RGFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  function underLeaves(x,z) {
    const i = Math.floor((x-west)*kx), j = Math.floor((z-north)*kz);
    return i >= 0 && j >= 0 && i < w && j < h && !!(canopy[(j*w+i) >> 3] & (1 << (i & 7)));
  }
  return { map, lampMap, underLeaves, bounds: new THREE.Vector4(west, north, 1 / width, 1 / depth) };
}

// 濡れたアスファルトの低い角度にだけ空と灯りが映る。縁石と園路は光らせない。
const wetRoad = `
  vec3 wetRoad(vec3 lamp, vec2 st, vec3 dry) {
    float edge = smoothstep(.053,.09,min(vMapUv.x,1.-vMapUv.x));
    vec2 pool = texture2D(uRipple,vEarth.xz*.0035).rg;
    float chip = texture2D(uRipple, vEarth.xz*.069).g;
    float puddle = smoothstep(.55,.72,.67*pool.x + .26*pool.y + .07*chip);
    vec3 view = normalize(vEarth-cameraPosition);
    vec2 slope = view.xz / max(.12,abs(view.y)) * uShadeBounds.zw;
    float line = texture2D(uShadeMap,st + slope * 5.5).g;
    float mirror = texture2D(uLampMap,st + slope*4.2).r;
    vec3 sky = fogColor * (.62 - .43*line) + lamp*mirror*(.5+chip);
    float glint = (.065 + .24*puddle) * pow(1.-abs(view.y),1.3);
    vec3 wet = mix(dry * (.68 - .16*puddle),sky,glint);
    return mix(dry,wet,uWeather.y * edge);
  }`;

function parkingPaint(bays) {
  return `if (uLotSnow) {
    float exposed = smoothstep(.036,.185,diffuseColor.r);
    diffuseColor.rgb = mix(vec3(.18,.25,.32),vec3(.526,.607,.69),exposed);
  } else {
    // 各列の原点と向きから白線までの距離を求め、画面上の一画素に合わせて縁をぼかす。
    float paint = 0.;
    vec2 pixel = fwidth(vEarth.xz);
    for (int i=0; i<${bays.lengths.length}; ++i) {
      if (uRowLength[i] == 0.) break;
      vec2 axis = uRow[i].zw, delta = vEarth.xz - uRow[i].xy;
      float across = dot(delta,axis), along = abs(dot(delta,vec2(-axis.y,axis.x)));
      float gap = abs(across - ${bays.pitch} * floor(across/${bays.pitch}+.5));
      float dist = max(max(-across,across-uRowLength[i]),gap);
      float span = max(.012, dot(abs(axis),pixel)*.5);
      float stripe = smoothstep(-span,span,.065-dist) - smoothstep(-span,span,-.065-dist);
      paint = max(paint, stripe * (1.-smoothstep(2.31,2.39,along)));
    }
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.745,.73,.637),paint);
  }`;
}

export function addGroundLight({ surfaces, campus, footprints, forest, birches, woodland, lamps, small }) {
  const { map, bounds, lampMap, underLeaves } = makeShadeMap(campus, footprints, forest, birches, woodland, lamps, small);
  const weather = new THREE.Vector2(), noise = rippleMap();
  const cast = new THREE.Vector4(), sunDir = new THREE.Vector3(), drift = new THREE.Vector3();
  const reduced = motionPreference;
  // 同じ地図を道にも使い、路肩や交差点に陰の切れ目を作らない。
  function shade({ material }, finish, bays) {
    const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
    const lot = finish === "lot", paved = finish === "road" || lot;
    material.customProgramCacheKey = () => key + "-light-" + finish;
    material.onBeforeCompile = (shader) => {
      previous.call(material, shader);
      shader.uniforms.uShadeMap = { value: map };
      shader.uniforms.uShadeBounds = { value: bounds };
      shader.uniforms.uCast = { value: cast };
      shader.uniforms.uLampMap = { value: lampMap };
      shader.uniforms.uWeather = { value: weather };
      shader.uniforms.uRipple = { value: noise };
      shader.uniforms.uDrift = { value: drift };
      if (lot) {
        shader.uniforms.uLotSnow = surfaces.groundWinter;
        shader.uniforms.uRow = { value: bays.directions };
        shader.uniforms.uRowLength = { value: bays.lengths };
      }
      shader.vertexShader = "varying vec3 vEarth;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nvEarth = position;");
      // 足もとには砂粒と色むら。雪の日の駐車場は白線を隠し、車の下の暗さだけを残す。
      if (lot || finish === "pitch") {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          vec2 grains = texture2D(uRipple,vEarth.xz*.36).rg;
          vec2 soil = texture2D(uRipple,vEarth.xz*.021).rg;
          ${lot ? parkingPaint(bays) : ""}
          diffuseColor.rgb *= .77 + .29*grains.x + .085*grains.y + .085*soil.y;
          diffuseColor.rgb *= 1. + (soil.x-.5)*vec3(.123,.107,.073);`);
      }
      shader.fragmentShader = `
        varying vec3 vEarth;
        ${lot ? `uniform bool uLotSnow;
          uniform vec4 uRow[${bays.lengths.length}];
          uniform float uRowLength[${bays.lengths.length}];` : ""}
        uniform sampler2D uShadeMap, uLampMap, uRipple;
        uniform vec3 uDrift;
        uniform vec2 uWeather;
        uniform vec4 uShadeBounds, uCast;
      ` + shader.fragmentShader.replace("void main() {", (paved ? wetRoad : "") + "\nvoid main() {").replace("#include <opaque_fragment>", `
        vec2 st = (vEarth.xz - uShadeBounds.xy) * uShadeBounds.zw;
        vec2 shadowStep = uCast.xy * uShadeBounds.zw;
        vec2 roots = texture2D(uShadeMap,st).rg;
        float canopy = texture2D(uShadeMap,st + shadowStep).g;
        float soft = texture2D(uShadeMap,st + shadowStep * .48).g;
        float shade = roots.r * uCast.w + max(canopy,soft*.78) * uCast.z;
        outgoingLight *= max(vec3(.33,.405,.51), 1. - shade * vec3(1.07,.91,.69));
        // 雲間の光を畑から路肩へつなぐ。街灯と月明かりには重ねない。
        vec2 cloud = texture2D(uRipple, vEarth.xz * .000084 + uDrift.xy).rg;
        float over = smoothstep(.41,.72,cloud.x*.73+cloud.y*.27);
        outgoingLight *= 1. + (.135-over)*uDrift.z * vec3(.226,.155,.082);
        vec3 lamp = uWeather.x * vec3(.92,.52,.184);
        if (uWeather.x > .001) {
          float halo = texture2D(uLampMap,st).r;
          outgoingLight += lamp * halo * (.086 + .49*diffuseColor.rgb);
        }
        ${paved ? "if (uWeather.y > .001) outgoingLight = wetRoad(lamp,st,outgoingLight);" : ""}
        #include <opaque_fragment>`);
    };
  }
  shade(surfaces.groundMesh, "ground");
  shade(surfaces.roadMesh, "road");
  shade(surfaces.pathMesh, "path");
  for (const pitch of surfaces.pitches) shade(pitch, "pitch");
  function update(sun, winter, rain, night, time) {
    weather.set((lamps.light || 0) * (.06 + .94 * night), winter ? 0 : rain);
    const breeze = reduced.matches ? 0 : time*.00011;
    drift.set(.01 - breeze, .68 - breeze*.47, sun.intensity / 3);
    sunDir.subVectors(sun.position,sun.target.position).normalize();
    const scale = Math.min(9, 5.5 / Math.max(.25,sunDir.y));
    const amount = sun.intensity / 3 * (sun.castShadow ? .14 : .44);
    cast.set(sunDir.x * scale, sunDir.z * scale, amount * (winter ? .48 : 1), winter ? .34 : .56);
  }
  return { update, underLeaves, map, lampMap, bounds, noise, shadeParking: (mesh, bays) => shade(mesh, "lot", bays) };
}
