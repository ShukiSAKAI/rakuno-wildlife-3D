import { motionPreference } from "../ui/motion.js";
import * as THREE from "three";
import { makePerson, makeDog, makeShiori } from "./models.js";
import { disposeModel } from "./model-resources.js";
import { greet } from "./conversation-gesture.js";

// 散歩のカメラや人を動かさず、同じ描画先に会話の間だけ別の構図を映す。
export function createConversationView({ renderer, world, player, getAvatar, insideBuilding, markers }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .05, 15);
  const key = new THREE.DirectionalLight(0xfff0d8, 2.15), rim = new THREE.DirectionalLight(0xfffaea, 1.3);
  key.position.set(2, 3, 4);
  rim.position.set(-3, 4, -2);
  scene.add(key, rim, new THREE.HemisphereLight(0xfffef8, 0xdbdac2, 1.8));
  const reduced = motionPreference;
  const smooth = THREE.MathUtils.smoothstep;
  let cast = null;

  // 犬と一緒に全身を見せる構図では、足元に接地する小さな影を添える。
  function groundShade(model) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "#15211199");
    gradient.addColorStop(1, "#15211100");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.05),
      new THREE.MeshBasicMaterial({ map:texture, transparent:true, depthWrite:false }));
    shade.rotation.x = -Math.PI / 2;
    model.add(shade);
  }

  // 校舎のすぐそばでは壁に向けず、立ち位置は変えずに見通しのよい側へ向く。
  function backdropYaw(origin) {
    const yaw = Math.atan2(player.x - origin.x, player.z - origin.z);
    for (const offset of [0, 1, -1, 2, -2, Math.PI]) {
      const clear = [-.27, 0, .27].every(angle => {
        const dx = Math.sin(yaw + offset + angle), dz = Math.cos(yaw + offset + angle);
        for (let r = 2; r <= 20; r += 3) {
          if (insideBuilding(origin.x - r*dx, origin.z - r*dz)) return false;
        }
        return true;
      });
      if (clear) return yaw + offset;
    }
    return yaw;
  }

  // 会話の開始と画面回転のときだけ景色を写す。人物、名札、吹き出しの二重写りを防ぐ。
  function capture(origin, aspect, home) {
    const view = new THREE.PerspectiveCamera(home ? 40 : 53, aspect, .2, 1200);
    view.position.copy(origin);
    if (home) {
      const yaw = .93;
      view.position.x -= 2.92 * Math.sin(yaw);
      view.position.z -= 2.92 * Math.cos(yaw);
      view.position.y += 1.42;
      view.rotation.set(-.075, Math.PI + yaw, 0, "YXZ");
    } else {
      view.position.y += 1.55;
      view.rotation.set(-.075, backdropYaw(origin), 0, "YXZ");
    }
    const hidden = [markers.balls, markers.poles].filter(o => o.visible);
    world.traverseVisible(o => {
      if (o.isSprite || o.userData.rig || o.userData.npcIndex != null) hidden.push(o);
    });
    try {
      for (const o of hidden) o.visible = false;
      renderer.render(world, view);
      const paper = document.createElement("canvas");
      const size = home ? 1280 : 768;
      paper.width = Math.round(size * Math.min(aspect, 1));
      paper.height = Math.round(size / Math.max(aspect, 1));
      const ctx = paper.getContext("2d");
      ctx.filter = home ? "blur(.7px)" : "blur(2px) brightness(86%)";
      ctx.drawImage(renderer.domElement, -6, -6, paper.width + 12, paper.height + 12);
      scene.background?.dispose();
      scene.background = new THREE.CanvasTexture(paper);
      scene.background.colorSpace = THREE.SRGBColorSpace;
    } finally {
      for (const o of hidden) o.visible = true;
    }
  }

  function end(speaker) {
    if (!cast || (speaker && speaker !== cast.speaker)) return;
    for (const o of [cast.actor, cast.self, cast.dog]) {
      if (!o) continue;
      scene.remove(o);
      disposeModel(o);
    }
    scene.background?.dispose();
    scene.background = null;
    cast = null;
  }

  function enter(model) {
    scene.add(model);
    model.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(model.userData.rig?.head || model).max.y;
  }

  function show(n, { pair, beat, familiar, home = false }) {
    const now = performance.now();
    if (cast?.speaker !== n || cast.pair !== pair) {
      end();
      const actor = n.style === "shiori" ? makeShiori({ bagInFront:home }) : makePerson(n.style);
      const self = pair ? makePerson(getAvatar().userData.style) : null;
      const dog = n.buddy ? makeDog(n.isDog ? n.def.breed : n.def.dog) : null;
      if (dog) scene.add(dog);
      if (dog) [actor, self, dog].filter(Boolean).forEach(groundShade);
      cast = { speaker:n, home, pair, actor, self, dog, top:enter(actor), playerTop:self && enter(self),
        entered:now, familiar };
    }
    cast.beat = beat;
    cast.started = now;
  }

  function reactHome() {
    if (!cast?.home) return;
    cast.started = performance.now();
    cast.replies = (cast.replies || 0) + 1;
  }

  // 目線が先にこちらを向き、肩が追いつく。返事のたびに違う表情を見せる。
  function drawHome(aspect, screenHeight) {
    const { actor, top, entered, started, replies = 0 } = cast;
    const now = performance.now(), rig = actor.userData.rig;
    const age = (now - entered) / 1000, t = (now - started) / 1000;
    const still = reduced.matches;
    const turn = still ? 1 : smooth(age, 0, .66);
    const look = still ? 1 : smooth(age, 0, .38);
    const cycle = replies % 3;
    const delay = replies ? 0 : .37;
    const nod = still ? 0 : Math.sin(Math.PI * smooth(t, delay, delay + .68));
    const smile = cycle !== 1 && t > delay + .12 && t < delay + (replies ? 1.38 : 1.86);
    if (!still) actor.userData.animate(0, 0, 0, { lookYaw:0 });
    else if (!cast.still) actor.userData.animate(0, 0);
    cast.still = still;
    actor.rotation.y = Math.PI + .15 - .78 * (1 - turn);
    const tilt = cycle === 1 ? .16 : -.08;
    rig.head.rotation.set(.085 * (1-look) - .115 * nod,
      .65 * (look-turn) - .13 * look, -.035 + tilt * nod + (still ? 0 : .026 * Math.sin(age * 1.45)));
    if (still) rig.setFace(replies % 2 ? "normal" : "happy");
    else if (smile) rig.setFace("happy");
    if (!still) {
      // 返事が早くても、挨拶で出した手は途中で戻さない。
      if (age < 1.97) greet(rig, age - .37, true, true);
      else if (replies && cycle !== 1 && age - t >= 1.97) greet(rig, t, true, cycle === 0);
    }
    const short = screenHeight <= 510;
    const height = Math.max(1.08 / aspect, short ? 2.04 : 2.12);
    camera.position.z = height / (2 * Math.tan(camera.fov*Math.PI/360));
    const inset = Math.max(.18, Math.min(.235, 122 / screenHeight));
    actor.position.set(0, height * (.5 - inset) - top, 0);
    renderer.render(scene, camera);
  }

  function draw() {
    const { speaker, actor, self, dog, pair, beat, familiar, top, playerTop, entered, started } = cast;
    const canvas = renderer.domElement;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    if (!Number.isFinite(aspect) || !aspect) return;
    const sideways = !cast.home && canvas.clientHeight <= 510 && aspect >= 1.4;
    if (!scene.background || camera.aspect !== aspect || !!camera.view?.enabled !== sideways) {
      capture(speaker.mesh.position, aspect, cast.home);
      camera.aspect = aspect;
      if (sideways) camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, canvas.clientWidth / 4, 0, canvas.clientWidth, canvas.clientHeight);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    if (cast.home) return drawHome(aspect, canvas.clientHeight);
    const now = performance.now(), still = reduced.matches;
    const t = still ? 5 : (now - started) / 1000;
    const age = still ? 5 : (now - entered) / 1000;
    const turn = smooth(age, 0, pair ? .83 : .41), look = smooth(age, 0, pair ? .46 : .25);
    const nod = Math.sin(Math.PI * smooth(t, entered === started ? .35 : 0, entered === started ? .98 : .65));
    const report = beat === "found";
    const photo = report || beat === "offer" || beat === "active";
    const glance = photo ? smooth(t, .14, .5) * (1 - smooth(t, .85, 1.5)) : 0;
    const rig = actor.userData.rig;
    actor.userData.animate(0, 0);
    const sky = speaker.def.groups?.[0] === "Aves" ? .25 : dog ? -.31 : -.085;
    actor.rotation.y = THREE.MathUtils.lerp(pair ? .87 : 2.14, pair ? 2.43 : 3.04, turn);
    rig.head.rotation.set(sky * (1-look) - .14*nod - .27*glance, .8*(look-turn) + (pair ? -.03 : .055)*look, -.065*nod + .043*look);
    const smiling = report || beat === "reply" || familiar;
    if (smiling && t > .27 && (report || t < 1.35)) rig.setFace("happy");
    else if (look < .25) rig.setFace("focus");
    else if (still) rig.setFace("normal");
    if (report) rig.body.position.y += .045 * Math.sin(Math.PI * smooth(t, .05, .58));
    if (!still && (familiar || photo)) greet(rig, age - .18, speaker.style === "shiori", photo);

    // 帽子の上端を基準に、吹き出しと写真の間に顔を収める。
    const short = canvas.clientHeight < 510;
    // 写真のある紙面は下から約 3 割を使う。小型犬も鼻先まで見える余白を残す。
    const height = dog ? top / (short ? .32 : .365) : Math.max((pair ? 1.26 : 1) / aspect, pair ? 2.13 : 1.69);
    const span = Math.min(dog ? 1.92 : 1.42, height * aspect);
    const z = camera.position.z = height / (2 * Math.tan(camera.fov*Math.PI/360));
    const ground = height*(short ? .155 : .187) - top;
    actor.position.set(pair ? .183*span : dog ? .10*span : 0, ground, 0);
    if (self) {
      if (!still) self.userData.animate(0, 0);
      self.rotation.y = -.94;
      self.userData.rig.head.rotation.set(-.028 - .1*nod, -.11, .02);
      self.position.set(-.295*span, dog ? ground : height*.107 - playerTop, z*.12);
    }
    if (dog) {
      if (!still) dog.userData.animate(0, 0, age);
      dog.rotation.y = 3.64;
      dog.position.set((self ? -.09 : -.21)*span, ground, .52);
    }
    renderer.render(scene, camera);
  }

  // 練習の小窓で使う笑顔は同じ描画先で一度だけ写す。毎回3Dの人物を増やさない。
  function smilePortrait() {
    if (cast) return;
    const actor = makeShiori(), top = enter(actor);
    const view = new THREE.OrthographicCamera(-.27,.27,.27,-.27,.05,6);
    view.position.set(0,top-.25,2);
    actor.rotation.y = Math.PI;
    actor.userData.rig.setFace("happy");
    const image = document.createElement("canvas");
    image.width = image.height = 112;
    const previous = renderer.getViewport(new THREE.Vector4());
    const size = image.width / renderer.getPixelRatio();
    try {
      scene.background = new THREE.Color(0xe7efdf);
      renderer.setViewport(0,0,size,size);
      renderer.render(scene,view);
      image.getContext("2d").drawImage(renderer.domElement,0,renderer.domElement.height-112,112,112,0,0,112,112);
      document.documentElement.style.setProperty("--practice-smile","url("+image.toDataURL()+")");
    } finally {
      renderer.setViewport(previous);
      scene.background = null;
      scene.remove(actor);
      disposeModel(actor);
    }
  }
  return { show, end, draw, reactHome, smilePortrait, get active() { return !!cast; } };
}
