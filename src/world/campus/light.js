import * as THREE from "three";

// 既存の色・影を先に計算。元の材質の種類や描画順、影用の深さはそのままにする。
function hook(material,label,uniforms,replace) {
  const key=material.customProgramCacheKey();
  const before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-habitat-'+label;
  material.onBeforeCompile=function(program,renderer){
    before.call(this,program,renderer);
    Object.assign(program.uniforms,uniforms);
    const raw=program.fragmentShader;
    program.fragmentShader=replace(raw);
    if(program.fragmentShader===raw)console.warn('景観の差分を使えない材質',label);
  };
  material.needsUpdate=true;
}
const define=`
  uniform vec3 hMix;   // 有効・葉の至近処理・天候
  uniform vec4 hStage; // 春・夏・秋・冬
  uniform vec2 hDay;   // 昼光・夕暮れ
`;
const finish='#include <opaque_fragment>';
const finishShader=(raw,body)=>define+raw.replace(finish,`
  if(hMix.x>.5){
    ${body}
  }
  ${finish}`);

// 同じ路面テクスチャに寸法の異なる粒と湿り、路肩に透ける土を重ねる。
// vMapUv は道路に沿った距離。風のノイズは本編の水面と共用。
function floor(detail) {
 return `
    float closeH = 1. - smoothstep(22.,66.,vFogDepth);
    if(closeH>.001){
      vec2 hXZ = vEarth.xz;
      vec2 hGrain = texture2D(uRipple,hXZ*.195).rg;
      vec2 hDamp = texture2D(uRipple,hXZ*.016).rg;
      float hLitter = smoothstep(.45,.62,.51*hGrain.x+.49*hDamp.y);
      float hTree = clamp(.23*roots.r+.44*soft+.35*canopy,0.,1.);
      float hSun = hDay.x*(1.-hMix.z);
      float hTawny = hStage.z*.44+hStage.x*.25;
      ${detail==='ground'?`
      float hRim = smoothstep(.044,.34,hTree+.056*hDamp.r);
      // 林縁から林内へと湿った土色を増やす。
      float hSoil = closeH*hRim*(1.-hStage.w)*(.22+hLitter*.46+hTawny*.44);
      float hY = dot(outgoingLight,vec3(.34,.56,.10));
      outgoingLight = mix(outgoingLight,vec3(1.28+hTawny,.83,.49)*hY,hSoil);
      outgoingLight *= 1. + closeH*(.16*(hGrain.g-.5)+.26*(hDamp.r-.5))*(1.-.75*hStage.w);
      outgoingLight *= mix(vec3(1.),vec3(.72,.79,.94),clamp(hTree*.74+hMix.z*.22,0.,1.));
      outgoingLight += vec3(.051,.045,.017)*hSun*hRim*hLitter*closeH*(1.-hStage.w);
      `:`
      if(vFinish<3.5){
        float shoulder=1.-smoothstep(.02,.15,abs(abs(vMapUv.x-.5)-.5)+.086*(hDamp.g-.5));
        float soil=step(2.5,vFinish);
        float fleck=(hGrain.g-.5)*.44+(hDamp.g-.5)*.23;
        float line = 1.-smoothstep(.011,.052,abs(abs(vMapUv.x-.5)-.27+.025*(hDamp.g-.5)));
        ${detail==="path"?`
        if(summerBend){
          soil=max(soil,trailTone.x);
          line*=1.-trailTone.y;
          shoulder=mix(shoulder,trailTone.z,trailTone.x);
        }
        `:""}float melt = smoothstep(.46,.73,hDamp.r*.74+.26*hGrain.r);
        float leaf = hStage.z*(.4+.6*hTree);
        float snow = hStage.w;
        vec3 tint = mix(vec3(1.),vec3(.96,.875,.79),soil);
        tint *= 1.+fleck*mix(.73,1.16,soil)-line*(.052+.068*soil);
        vec3 edge = mix(vec3(.76,.71,.66),vec3(1.14,.84,.50),leaf);
        edge = mix(edge,vec3(.93,1.,1.05),snow);
        tint = mix(tint,edge,shoulder*(.23+.77*hGrain.g));
        tint *= 1.-hStage.x*melt*.19;
        outgoingLight *= mix(vec3(1.),tint,closeH*(1.-.46*snow));
        outgoingLight += vec3(.042,.058,.066)*melt*closeH*hDay.x*(hMix.z+.22*hStage.x+.12*snow);
      }
      `}
    }
 `;
}
function wall(landmark){
  return `
    float hReach=1.-smoothstep(46.,126.,vFogDepth);
    if(hReach>.0) {
      float hUp=wallPos.y;
      float hSide=${landmark?'windowPane.z':'bay.x*3.75'};
      vec2 hGrid=vec2(hSide*2.4, hUp*5.8);
      hGrid.x+=.5*mod(floor(hGrid.y),2.);
      vec2 hTile=fract(hGrid);
      float hSpot = fract(dot(floor(hGrid),vec2(.766,.533)));
      float hBed = smoothstep(.014,.078,min(hTile.y,min(hTile.x,1.-hTile.x)));
      float hNear=1.-smoothstep(9.,34.,vFogDepth);
      float hFrame=1.-smoothstep(.025,.05,abs(fract(hSide*.68)-.5));
      float hUpper=smoothstep(.9,1.,fract(hUp*.312));
      vec3 hShade=mix(vec3(.95,.89,.86),vec3(1.03,1.017,.997),hSpot);
      float hLight=hDay.x*(1.-uOvercast*.56);
      hShade*=1.-.11*hMix.z*(1.-hUpper)+.13*hNear*(1.-hBed);
      vec3 hPane=mix(vec3(.105,.202,.265),vec3(.54,.685,.76),smoothstep(-.37,.62,(wallPos.y-cameraPosition.y)/max(2.,vFogDepth)));
      hPane=mix(hPane,vec3(.92,.55,.25),hDay.y*.64);
      float hBuilding=${landmark?'step(.999,windowPane.x)':'step(1.,bay.z)*(1.-step(9.,bay.z))'};
      outgoingLight*=mix(vec3(1.),hShade,(1.-glass)*hBuilding*hReach);
      if(glass>.1) {
        outgoingLight=mix(outgoingLight,hPane,${landmark?'.024':'.148'}*hReach*glass*hLight);
        outgoingLight*=1.-hReach*(${landmark?'hUpper*.055+hFrame*.05*hNear':'hUpper*.15+hFrame*.36*hNear'});
        outgoingLight+=hFrame*hReach*hNear*${landmark?'.003':'.018'};
      }
    }
  `;
}
const water=`
  if(hMix.x>.5) {
    float hSun = uDay*(1.-uOvercast*.42);
    float hShallow=1.-smoothstep(.03,.52,deep);
    float hEdge=1.-smoothstep(.012,.095,deep+.032*ripple.y);
    float hBlush=smoothstep(.18,.75,deep + .078*ripple.y);
    // 深い所は青緑、浅瀬は湿った土色。深さは輪郭を使った演出で実測ではない。
    vec3 hBasin = mix(vec3(.238,.243,.127),vec3(.043,.154,.164),hBlush);
    hBasin=mix(hBasin,vec3(.129,.091,.043),hEdge*.85);
    hBasin=mix(hBasin,vec3(.15,.233,.242),hStage.x*.31);
    float hFresnel=.22+.63*pow(max(0.,1.-h),3.);
    vec3 hWet = mix(hBasin*light,sky,hFresnel);
    hWet += light*vec3(.23,.255,.225)*smoothstep(.44,.74,ripple.y)*(.36+.64*hShallow);
    float hSoftIce = hStage.x*smoothstep(.47,.68,mottle)*hShallow;
    hWet=mix(hWet,vec3(.57,.673,.693)*light,hSoftIce*.47);
    color=mix(color,hWet,(.54+hBlush*.22)*(.5+.5*hSun)*(1.-uFrozen));
    color=mix(color,color*vec3(.87,.942,1.026),uFrozen*(1.-hShallow));
    color+=vec3(.043,.039,.024)*uDay*uFrozen*hEdge;
  }
`;
const sky=`
  if(hMix.x>.5){
    float hLine=1.-smoothstep(.008,.236,abs(d.y));
    vec3 hTone=mix(vec3(.80,.93,1.05), vec3(1.03,.925,.849),uDusk);
    col *= mix(vec3(1.),hTone, .52*uDay);
    col=mix(col,(uHorizon*vec3(1.01,1.025,1.03)),hLine*(.07+.09*hStage.w)*uDay);
    col+=hLine*uDusk*(1.-uOvercast)*vec3(.043,.017,.008);
  }
`;
export function tintSurfaces({scene,architecture,groundMesh,roadMesh,pathMesh,env},state) {
  const uniforms={hMix:{value:new THREE.Vector3()},hStage:{value:new THREE.Vector4()},hDay:{value:new THREE.Vector2()}};
  const seen=new Set();
  scene.traverse(({material:m})=>{
    if(!m||Array.isArray(m)||seen.has(m))return;
    seen.add(m);
    const key=m.customProgramCacheKey?.()??'';
    if(key.includes('-leaf-light')||key.includes('-tree-sight')){
      const leaf=!!(m.alphaTest>.01 && m.map);
      hook(m,leaf?'leaf':'bark',uniforms,raw=>{
        const target='#include <clipping_planes_fragment>';
        if(leaf)raw=raw.replace(target,target+`
          // 一人称の散歩でレンズに触れる葉の部分だけ除く。幹や人物はそのまま。
          if(hMix.y>.01 && treeDepth<2.83){
            float hDrop=smoothstep(2.44,2.83,treeDepth);
            if(hDrop<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;
          }`);
        return finishShader(raw,leaf?`
          float hGreen=(1.-.76*hStage.z)*(1.-.81*hStage.w);
          vec3 hTreeColor=mix(vec3(1.05,.975,.945),vec3(.91,.99,1.125),hGreen);
          outgoingLight=outgoingLight*hTreeColor+vec3(.006,.013,.012)*hDay.x*hGreen;
          outgoingLight=mix(outgoingLight,fogColor*.74,.174*smoothstep(35.,175.,treeDepth));
        `:`
          outgoingLight=mix(outgoingLight,fogColor*.68,.184*smoothstep(26.,143.,treeDepth));
        `);
      });
    } else if(m.uniforms?.uFrozen && m.uniforms.uOutline){
      hook(m,'pond',uniforms,raw=>define+raw.replace('gl_FragColor = vec4(color,1.);',water+'gl_FragColor = vec4(color,1.);'));
    } else if(m.uniforms?.uRanges && m.uniforms.uDrop){
      hook(m,'sky',uniforms,raw=>define+raw.replace('gl_FragColor = vec4(col,1.);',sky+'gl_FragColor = vec4(col,1.);'));
    }
  });
  for(const [key,m] of Object.entries(architecture)){
    if(!m.isMaterial)continue;
    hook(m,key,uniforms,raw=>finishShader(raw,wall(key==='landmarks')));
  }
  for(const [key,obj] of [['ground',groundMesh],['road',roadMesh],['path',pathMesh]]){
    hook(obj.material,key,uniforms,raw=>finishShader(raw,floor(key)));
  }
  function update(){
    const s = env.season;
    const enabled = !state.blocked;
    uniforms.hMix.value.set(+enabled,+(state.near&&enabled),env.rain);
    uniforms.hDay.value.set(1-env.night,env.skyLight.uDusk.value);
    uniforms.hStage.value.set(+(s==='spring'),+(s==='summer'),+(s==='autumn'),+(s==='winter'));
  }
  update();
  return {update};
}
