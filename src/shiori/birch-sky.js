import { motionPreference } from "../ui/motion.js";
import * as THREE from "three";
import { makeSky } from "../world/sky.js";
import { fieldModel } from "../observations/wildlife-models.js";

// 物語だけ夏の昼を描く。並木の形と空の画像を共有し、散歩の時刻や天気は変えない。
const STORY = 1;
function summerSky(light) {
  const sky = makeSky(new THREE.Color("#bdd9ee"), light);
  const u = sky.material.uniforms;
  u.uHorizon.value.set("#b8d6ef");
  u.uZenith.value.set("#297dc9");
  u.uSunDir.value.set(0.7,.8,-.2).normalize();
  u.uSun.value = .8;
  const sun = new THREE.DirectionalLight("#fff4db",2.8);
  sun.position.copy(u.uSunDir.value);
  const stage = new THREE.Group();
  const silhouette = flight();
  stage.add(sky,sun,new THREE.HemisphereLight("#d2e7ff","#ad9b81",1.1),silhouette.bird);
  stage.traverse(o => o.layers.set(STORY));
  return {stage,sky,...silhouette};
}

// 白樺の間から空を横切る短い影。野生動物や観察の対象は増やさない。
function flight() {
  const ink = new THREE.MeshBasicMaterial({color:0x302e30, side:THREE.DoubleSide});
  const wing = new THREE.Shape();
  wing.moveTo(0, -.10);
  wing.quadraticCurveTo(.24, -.18, .57, .10);
  wing.quadraticCurveTo(.25, -.025, 0, .065);
  wing.closePath();
  const shape = new THREE.ShapeGeometry(wing, 12);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), ink);
  body.scale.set(.052,.049,.206);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.068,.037,.20,8), ink);
  tail.rotation.x = Math.PI / 2;
  tail.scale.z = .24;
  tail.position.z = .22;
  const bird = new THREE.Group();
  bird.scale.setScalar(1.54);
  bird.add(body,tail);
  const wings = [-1,1].map(side => {
    const mesh = new THREE.Mesh(shape, ink);
    mesh.scale.x = side;
    mesh.rotation.x = Math.PI / 2;
    const joint = new THREE.Group();
    joint.add(mesh);
    bird.add(joint);
    return joint;
  });
  bird.userData.animate=(_phase,_amp,t)=>{
    wings[0].rotation.z=.36*Math.sin(28*t)*Math.max(0,Math.cos(t*3))-.12;
    wings[1].rotation.z=-wings[0].rotation.z;
  };
  return {bird:fieldModel({asset:"hobby",move:"soar",scale:2.25},bird,0)};
}

export function createBirchSky({scene, renderer, home, avenue, heightAt, env, birches}) {
  const [dx,dz] = avenue;
  const camera = new THREE.PerspectiveCamera(48,1,.15,5000);
  camera.layers.set(STORY);
  const reduced = motionPreference;
  const x = home.x - dx*24, z = home.z - dz*24;
  let view, active = false, startAt;
  function prepare() {
    view ||= summerSky(env.skyLight);
    view.bird.userData.detail(0);
  }
  function start() {
    prepare();
    const trees = [];
    scene.traverse(o => {
      if (!o.name.startsWith("avenue:")) return;
      trees.push(o);
      o.layers.enable(STORY);
    });
    birches.update("summer","clear");
    scene.add(view.stage);
    camera.position.set(x,heightAt(x,z)+1.63,z);
    view.sky.position.copy(camera.position);
    startAt = performance.now();
    active = true;
    return () => {
      active = false;
      scene.remove(view.stage);
      for (const tree of trees) tree.layers.disable(STORY);
      birches.update(env.settings.season,env.weather);
    };
  }
  function draw() {
    const t = reduced.matches ? 2.6 : (performance.now() - startAt)/1000;
    const {bird} = view;
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < .8 ? 64 : 48;
    camera.updateProjectionMatrix();
    // 見上げてから枝のすき間を通り過ぎる。通過後もボタンを押すまで空を残す。
    const startTilt = Math.tan(THREE.MathUtils.degToRad(camera.fov/2 + 1));
    const tilt = THREE.MathUtils.lerp(startTilt,.91,THREE.MathUtils.smootherstep(t,0,2.1));
    camera.lookAt(x-dx,camera.position.y+tilt,z-dz);
    const offset = (t-2.6)*4.5;
    bird.visible = Math.abs(offset) < 34;
    // 視点中央のポインターと重ならない高さを横切る。
    bird.position.set(x-dx*14+dz*offset,camera.position.y+16.5,z-dz*14-dx*offset);
    bird.rotation.y = Math.atan2(-dz,dx);
    bird.rotation.z = .42 + .09*Math.sin(2*t);
    bird.userData.detail(0);
    bird.userData.animate(0,0,t,true);
    renderer.render(scene,camera);
  }
  start.prepare=prepare;
  return {start,draw,get active() {return active;}};
}
