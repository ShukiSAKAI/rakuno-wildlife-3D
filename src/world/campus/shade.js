import {tintSurfaces} from "./light.js";
import {makePatches} from "./ground-plants.js";
import {makeLife} from "./passing.js";

// 地面と壁の明るさは既存の時刻と天気を使い、通常の散歩と撮影で共有する。
export function lightCampus(ctx){
  const {scene,camera}=ctx;
  const state={near:false,blocked:false};
  const surfaces=tintSurfaces(ctx,state),plants=makePatches(ctx,state),walkers=makeLife(ctx,state);
  const previous=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,scene,pass,...rest){
    previous.call(this,renderer,scene,pass,...rest);
    state.blocked=ctx.busy();
    state.near=pass===camera && ctx.near();
    surfaces.update();
    plants.update(pass);
    walkers.update(pass);
  };
}
