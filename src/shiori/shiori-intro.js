import { motionPreference } from "../ui/motion.js";
// 並木で最初に声をかける場面。散歩中のカメラと人の位置は変えない。
import * as THREE from "three";
import { icon } from "../ui/icons.js";
import { guidanceModes } from "../ui/walk-information.js";
import { scenePrint, movementGuide, photoMark } from "../ui/trail-guide.js";
import { photoLicense } from "../exploration/records.js";
import { credit, photo, esc } from "../exploration/elements.js";
import { warmPhoto } from "../walk/walk-photos.js";
import { getLanguage, speciesName, t } from "../locale/i18n.js";
import { closeSheet, resetSheet, swipeToClose } from "../ui/sheet.js";
import { makePerson, makeShiori } from "../characters/models.js";
import { disposeModel } from "../characters/model-resources.js";
import { greet } from "../characters/conversation-gesture.js";
import { guideConfirm } from "../walk/guide-confirm.js";
import { createArrival } from "./shiori-arrival.js";
import { playShiori } from "../audio/sounds.js";

// 白樺並木の初対面。返事はプレイヤーの言葉、案内と呼び名は実際の選択を使う。
const meeting = [
  { id: "hello", text: "あ、こんにちは！\nこの並木を歩くの、初めて？", reply: "はい。何を見てるんですか？" },
  { id: "branch", text: "あの枝。前にね、あそこに鳥がとまってたの。\nわたし、ここの学生のシオリ。", reply: "よくここに来るんですか？" },
  { id: "bag", text: "うん。空きコマになると、ついここで生き物を探しちゃうんだ。", reply: "そのかばん、何が入ってるんですか？" },
  { id: "bird", note: true, text: "これ？　わたしの野帳。\nほら、これがいちばん最初のページ。", reply: "あれ？　鳥の名前が書いてない……" },
  { id: "memory", note: true, text: "うん。ちょっと目を離したら、もういなくて。それから、ここを通るたびにあの枝を見ちゃうの。", reply: "また会えるといいですね" },
  { id: "invite", text: "ね。次の講義まで、まだ時間があるんだ。ちょっと一緒に歩かない？", reply: "でも、生き物の名前、全然知らなくて……" },
  { id: "blank", note: true, text: "わたしの一ページ目だって、ほら、まだ空欄だよ。\n気になったことから書けばいいの。", reply: "それなら、やってみたいです！" },
  { id: "gift", text: "あ、そうだ。新しい野帳、もう一冊あるよ。はい、きみの分。\n表紙に名前、書いてみる？" },
];
const preparation = [
  { id: "controls" }, { id: "clothes" }, { id: "settings" },
  { id: "photos", text: "そうだ、道ばたにこんな印があるよ。近くで開くと、生き物の写真が見られるの。", reply: "先輩が撮った写真ですか？" },
  { id: "campus", text: "この大学で生き物を見つけた人たちが撮ったの。\n印のところで、どんなふうに見つけたのかなって想像するの、楽しいよ。", reply: "わたしも一枚、探してみたいです" },
  { id: "walk" },
];
const smooth = THREE.MathUtils.smoothstep;
const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);

function gesture(person, line, t) {
  const { rig, animate } = person.userData;
  animate(0, 0);
  const spin = line === "waiting" ? 1 : line === "hello" ? 1 - smooth(t, .10, .89) : 0;
  const look = line === "hello" ? 1 - smooth(t, 0, .59) - spin : 0;
  const glance = line === "branch" ? Math.sin(Math.min(1, t / 2.05) * Math.PI) : 0;
  const nod = line === "invite" ? Math.sin(Math.min(1, t / .91) * Math.PI) : 0;
  const wave = line === "hello" ? smooth(t, .61, 1.05) * (1 - smooth(t, 2.42, 3.02)) : 0;
  const give = line === "gift" || line === "bird" ? smooth(t, 0, .52) * (1 - smooth(t, 1.3, 2)) : 0;
  rig.head.rotation.set(-.075 - .27 * spin - .15 * give - .08 * glance - .13 * nod, -.23 - 1.08 * look - .54 * glance,
    line === "invite" ? -.105 * smooth(t, 0, .52) : .026 - .11 * wave);
  rig.upper.rotation.y += .14 * smooth(t, 0, .26) * spin;
  rig.upper.rotation.x -= .035 * wave;
  rig.body.position.y += .021 * Math.sin(Math.PI * smooth(t, .12, .82)) + .013 * nod;
  rig.setFace(wave > .08 || ["invite", "gift", "blank"].includes(line) ? "happy" : "normal");
  if (wave) greet(rig, t - .65, true);
  if (give) greet(rig, t, true, true);
  rig.upper.rotation.y -= .15 * glance;
  return Math.PI - .54 - 1.65 * spin - .30 * glance;
}

export function createShioriIntro(api) {
  const { scene, renderer, home, avenue, heightAt, light, prepare, clearInput, finish } = api;
  const camera = new THREE.PerspectiveCamera(49, 1, .1, 5000);
  const dir = new THREE.Vector3(-avenue[0], 0, -avenue[1]);
  const right = new THREE.Vector3(-dir.z, 0, dir.x);
  camera.position.set(home.x, 0, home.z).addScaledVector(dir, 15.75).addScaledVector(right, -2.3);
  camera.position.y = heightAt(camera.position.x, camera.position.z) + 1.62;
  dir.y = .06;
  camera.lookAt(camera.position.clone().add(dir).addScaledVector(right, -.30));
  const reduced = motionPreference;
  const el = document.createElement("dialog");
  el.id = "shiori-intro";
  el.setAttribute("aria-label", "白樺並木のシオリさん");
  el.innerHTML = `<button type="button" class="si-back paper-prev">${icon("back")}戻る</button><div class="si-talk">
    <div class="si-name">${icon("leaf")}シオリ</div>
    <p aria-live="polite" tabindex="-1"></p>
    <div class="si-actions"></div></div>
    <div class="si-page" hidden><small>入学した日　白樺並木</small>
      <strong>白い幹の向こうに、鳥が一羽。</strong><span>名前</span></div>
    <div class="si-sample" hidden></div>
    <div class="si-cover" hidden><b>わたしの野帳</b>
      <input aria-label="名前" aria-describedby="si-name-purpose" maxlength="16" autocomplete="off" placeholder="呼び名（空欄でもOK）">
      <small id="si-name-purpose">オンラインでもこの名前を使います</small></div>
    <div class="si-foot">
      <span class="si-count"></span><button class="si-next"></button>
      <button class="si-skip">支度をとばす</button>
      <button class="si-free" hidden>案内なしで歩く</button></div>`;
  document.body.append(el);
  const $ = sel => el.querySelector(sel);
  const talk = $(".si-talk"), text = $("p"), actions = $(".si-actions");
  const next = $(".si-next"), back = $(".si-back"), skip = $(".si-skip"), nick = $("input");
  const cover = $(".si-cover"), note = $(".si-page");
  const sample = $(".si-sample");
  function showSample(step) {
    if (step === "campus" && sample.querySelector(".si-example")) return;
    sample.hidden = !["controls","photos","campus"].includes(step);
    if (sample.hidden) return sample.replaceChildren();
    const touch = api.mode === "touch";
    if (step === "controls") {
      sample.innerHTML = movementGuide(touch);
      return;
    }
    // 支度で外した分類や、権利・公開範囲を確認できない写真は使わない。
    const o = api.firstPhoto?.();
    const sign = scenePrint("walk",photoMark());
    const fallback = () => {
      sample.innerHTML = `<div class="si-finding">${sign}<div><b>写真の印</b>
        <small>${touch ? "近くまで歩いてタップ" : "近くまで歩いてクリック"}</small></div></div>`;
    };
    fallback();
    if (!photoLicense(o)) return;
    const page = sample.firstElementChild;
    // 起動時に先読みした同じ写真を使う。通信が遅くても散歩は始められる。
    warmPhoto(o.photo,"medium",true).then(ready => {
      if (!ready || page !== sample.firstElementChild || !el.open) return;
      sample.innerHTML = `<div class="si-example">
        <span>${sign}<b>${touch ? "印をタップ" : "印をクリック"}</b></span>
        <span class="si-found">${photo(o,{large:true})}<b>${esc(speciesName(o))}</b></span>
        </div>${credit(o)}`;
      // 並木の札と開いた写真を対応させる。見本用の別画像や切り抜きは作らない。
      const small = ready.cloneNode();
      small.alt = "";
      small.onerror = sample.querySelector(".wx-pic").onerror = e => {
        if (sample.contains(e.target)) fallback();
      };
      const marker = sample.querySelector(".trail-marker");
      marker.style.setProperty("--si-tab", api.photoColor?.(o) || "var(--pasture)");
      marker.replaceChildren(small);
      fit();
    });
  }
  const confirm = guideConfirm($(".si-foot"),api.mode==="touch");
  const leaveAlone = () => confirm.ask(()=>close(false),"alone");
  const free = $(".si-free");
  free.onclick = leaveAlone;
  const arrival = createArrival(api, el, () => {
    person.visible = guest.visible = true;
    show(0);
  });
  const wardrobe = document.getElementById("wardrobe");
  const preferences = document.createElement("dialog");
  preferences.id = "si-preferences";
  preferences.hidden = true;
  preferences.className = "sheet";
  preferences.setAttribute("aria-label", "散歩の設定");
  preferences.innerHTML = `<div class="sheet-grip"></div>
    <header><button type="button" class="paper-prev">${icon("back")}戻る</button>散歩の設定<button type="button">完了</button></header><div class="si-options"></div>`;
  document.body.append(preferences);
  function closeSettings() {
    closeSheet(preferences, () => {
      preferences.close();
      api.restoreSettings();
      nick.value = api.name();
      show(index);
    });
  }
  preferences.querySelectorAll("header button").forEach(button => { button.onclick = closeSettings; });
  preferences.oncancel = e => { e.preventDefault(); closeSettings(); };
  preferences.addEventListener("keydown", e => e.stopPropagation());
  swipeToClose(preferences, "header", closeSettings);
  function openSettings() {
    api.moveSettings(preferences.querySelector(".si-options"));
    resetSheet(preferences);
    preferences.hidden = false;
    preferences.showModal();
    preferences.scrollTop = 0;
  }

  let person, guest, pages, index, began, restore, replay, height, fraction, lift, guestX;
  let outfit, settingsSeen;
  // プレビューの人だけを置き換える。散歩中のアバターの位置や向きは変えない。
  function removeGuest() {
    if (!guest) return;
    scene.remove(guest);
    disposeModel(guest);
    guest = null;
  }
  function updateGuest(show = true) {
    const style = api.style();
    if (!guest || guest.userData.style !== style) {
      removeGuest();
      guest = makePerson(style);
      guest.scale.setScalar(.96);
    }
    if (show && !guest.parent) scene.add(guest);
  }
  function fit() {
    if (!el.open) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const wide = el.classList.toggle("si-wide", w >= 540 && w / h > 1.32 && h < 600);
    const top = parseFloat(getComputedStyle(el).paddingTop);
    const tw = talk.offsetWidth;
    const left = wide ? 16 : (w - tw) / 2;
    const minLift = (top + talk.offsetHeight + 32) / h;
    lift = wide ? .16 : Math.max(.335, Math.min(.56, minLift));
    height = wide ? 2.25 : Math.max(2.79, 1.24 / camera.aspect);
    const spread = Math.min(.55, 1.43 / (height * camera.aspect));
    fraction = wide ? .863 : Math.min(.69, .5 + .35 * spread);
    guestX = wide ? .60 : fraction - spread;
    talk.style.left = left + "px";
    talk.style.top = (wide ? top : Math.max(top, lift * h - talk.offsetHeight - Math.min(46, h * .054))) + "px";
    talk.style.setProperty("--tail", THREE.MathUtils.clamp(fraction * w - left, 30, tw - 32) + "px");
    // 横向きの小画面や文字の拡大時は、重なる見本よりも会話と返事の操作を優先する。
    if (!sample.hidden) {
      const edge = wide ? talk.offsetTop + talk.offsetHeight + 12 : (lift + .17) * h;
      sample.style.visibility = sample.offsetTop < edge ? "hidden" : "";
    }
  }
  const resize = new ResizeObserver(fit);
  function button(label, action, primary = true, symbol = "") {
    const b = document.createElement("button");
    b.textContent = label;
    if (symbol) b.insertAdjacentHTML("afterbegin",icon(symbol));
    b.classList.toggle("si-primary", primary);
    b.onclick = action;
    actions.append(b);
    return b;
  }
  function dress() {
    const previous = api.style();
    wardrobe.addEventListener("close", () => {
      if (api.style() !== previous) outfit = api.outfit();
      updateGuest();
      show(index);
    }, { once: true });
    api.dress();
  }
  function show(i) {
    const returning = i < index;
    index = i;
    confirm.reset();
    began = performance.now();
    const page = pages[i], id = page.id;
    if (!arrival.active && (i > 0 || returning)) {
      if (returning) playShiori("back");
      else if (page.note || id === "gift") playShiori("page");
      else playShiori(id === "controls" ? "gift" : "reply");
    }
    el.dataset.step = id;
    const name = nick.value.trim();
    // 選択後に画面を戻っても、入力中の呼び名は残しておく。
    cover.hidden = id !== "gift";
    note.hidden = !page.note;
    showSample(id);
    actions.replaceChildren();
    next.hidden = !!page.reply || id === "controls";
    back.hidden = !i;
    skip.hidden = replay || id === "walk";
    skip.textContent = id === "hello" ? "歩く練習へ" : "支度をとばす";
    free.hidden = replay || id !== "hello";
    if (!free.hidden) free.textContent = "案内なしで歩く";
    next.className = "si-next si-primary";
    next.textContent = "次へ";
    $(".si-count").textContent = (i + 1) + " / " + pages.length;
    let line = page.text;
    if (page.reply) button(page.reply, advance);
    if (id === "gift") {
      next.textContent = replay ? "散歩に戻る" : "野帳を受け取る";
      if (replay) line = "ほら、これはきみの野帳。あの日、一緒に最初のページを開いたね。";
    } else if (id === "controls") {
      line = name ? t("{name}さん、よろしくね。\n歩き方から、一つずつ試してみよう。", {name}) :
        "よろしくね。\n歩き方から、一つずつ試してみよう。";
      for (const [mode,label] of [["touch","タッチ"],["pc","キーボードとマウス"]]) {
        button(label, () => { if (api.useControls(mode)) advance(); }, api.mode === mode, mode==="touch"?"point":"controls");
      }
    } else if (id === "clothes") {
      line = outfit ? t("{outfit}、似合ってるね。\nこれで並木を歩いてみようか。", {outfit:t(outfit)}) :
        "野帳がすっぽり入るから、このかばん、気に入ってるの。\nきみも散歩の服、選んでみる？";
      button(outfit ? "もう一度着替える" : "着替えてみる", dress, !outfit, "hanger");
      if (!outfit) { next.textContent = "このまま行く"; next.classList.remove("si-primary"); }
    } else if (id === "settings") {
      line = "苦手な生き物や音の大きさ、友達と歩く設定はここだよ。\n" +
        (api.mode === "touch" ? "あとで右上のメニューの「設定」から変えられるよ。" : "あとで Esc キーからも変えられるよ。");
      button(settingsSeen ? "設定を見直す" : "散歩の設定を開く", () => { settingsSeen = true; openSettings(); }, false, "settings");
      next.textContent = "支度できた！";
    } else if (id === "walk") {
      line = "あの白い木まで行ってみよう。\n近くで見ると、どんな模様があるかな？";
      const label=document.createElement("label"), mode=document.createElement("select");
      label.className="si-guidance";
      for (const [id,[name]] of Object.entries(guidanceModes)) {
        const label = id === "auto" && getLanguage() !== "ja" ? t("案内はおまかせ") : name;
        mode.add(new Option(label, id));
      }
      mode.value=api.guidance();
      label.append("案内の詳しさ",mode);
      actions.append(label);
      const update = () => {
        const solo = ["free","known"].includes(mode.value);
        next.textContent = solo ? "自分で歩く" : "一緒に歩く";
        free.hidden = solo;
        free.textContent = "練習をとばす";
      };
      mode.onchange=update;
      update();
    }
    // 入力した名前や服の名前を含む訳文は、自動翻訳で再度置き換えない。
    text.translate = !(id === "controls" && name || id === "clothes" && outfit);
    text.textContent = line;
    talk.classList.toggle("si-turning", i === 0 && !reduced.matches);
    if (!arrival.active && !i && !returning && reduced.matches) playShiori("hello");
    fit();
    if (!arrival.active) text.focus({ preventScroll: true });
  }
  function close(accept) {
    if (!el.open) return;
    confirm.reset();
    resize.disconnect();
    scene.remove(person);
    removeGuest();
    restore();
    document.body.classList.remove("shiori-speaking");
    el.close();
    clearInput();
    finish(accept, replay);
    if (!replay && accept) playShiori("leave");
  }
  function proceedTo(i) {
    if (!replay && pages[index].id === "gift") api.rename(nick.value.trim());
    show(i);
  }
  function advance() {
    if (index + 1 === pages.length) {
      const mode=actions.querySelector("select")?.value;
      if(!replay && mode) api.guideSetting({guidance:mode});
      return close(!replay && !["free","known"].includes(mode));
    }
    proceedTo(index + 1);
  }
  back.onclick = () => show(index - 1);
  next.onclick = advance;
  skip.onclick = () => confirm.ask(()=>proceedTo(pages.length - 1),"intro");
  el.oncancel = e => {
    e.preventDefault();
    if (arrival.active) arrival.end();
    else if (confirm.open) confirm.reset();
    else if (index > 0) show(index - 1);
    else if (replay) close(false);
    else leaveAlone();
  };
  for (const type of ["pointerdown","mousedown","touchstart","wheel","click"]) {
    for (const panel of [el, preferences]) panel.addEventListener(type, e => e.stopPropagation());
  }
  el.addEventListener("keydown", e => {
    e.stopPropagation();
    if (arrival.active && ["Enter", "Space", "KeyZ"].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) arrival.end();
      return;
    }
    if (e.isComposing || e.keyCode === 229 || e.target.closest("button,a,select")) return;
    if (e.repeat && e.target !== nick) { e.preventDefault(); return; }
    if (e.target === nick && e.key !== "Enter") return;
    if (["Enter", "Space", "KeyZ"].includes(e.code)) {
      e.preventDefault();
      if (next.hidden) actions.querySelector(".si-primary")?.click();
      else advance();
    }
  });
  return {
    get open() { return el.open; },
    get firstMeeting() { return !replay; },
    prepareCast() {
      if (el.open) return;
      person ??= makeShiori({ bagInFront: true });
      updateGuest(false);
    },
    start(again = false, resume = false) {
      if (el.open) return;
      person ??= makeShiori({ bagInFront: true });
      clearInput();
      const uncover = prepare();
      const position = light.position.clone(), color = light.color.clone();
      const { intensity, distance } = light;
      light.distance = 5;
      light.intensity = 5.5;
      light.color.set("#fff1e0");
      restore = () => {
        light.position.copy(position); light.color.copy(color);
        light.distance = distance; light.intensity = intensity;
        uncover();
      };
      scene.add(person);
      updateGuest();
      replay = again;
      index = 0;
      pages = replay ? meeting : [...meeting, ...preparation];
      outfit = "";
      settingsSeen = false;
      nick.readOnly = true;
      nick.value = api.name();
      document.body.classList.add("shiori-speaking");
      el.showModal();
      nick.readOnly = replay;
      if (!replay && !resume) {
        person.visible = guest.visible = false;
        arrival.start();
      }
      show(resume ? pages.findIndex(p => p.id === "clothes") : 0);
      resize.observe(el);
      resize.observe(talk);
      resize.observe(sample);
    },
    render(dt) {
      if (preferences.open || wardrobe.open) return;
      if (arrival.active) {
        try { return arrival.render(reduced.matches, drawMeeting, dt); }
        catch (error) {
          console.warn("導入の風景を省略して会話から始めます", error);
          arrival.end();
        }
      }
      drawMeeting(1, dt);
    },
  };
  function drawMeeting(approach, dt) {
    const waiting = arrival.active;
    person.visible = guest.visible = true;
    const t = waiting ? 0 : reduced.matches ? 4 : (performance.now() - began) / 1000;
    if (!waiting && t >= .69 && talk.classList.contains("si-turning")) {
      talk.classList.remove("si-turning");
      playShiori("hello");
    }
    const d = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    person.position.set((fraction - .5) * height * camera.aspect, (.5 - lift) * height - 1.86, -d)
      .applyQuaternion(camera.quaternion).add(camera.position);
    // 吹き出しから顔までの間隔は変えず、二人の靴底を実際の坂に合わせる。
    const support = heightAt(person.position.x,person.position.z);
    camera.position.y += support - person.position.y;
    person.position.y = support;
    light.position.copy(camera.position).addScaledVector(right, -.34);
    light.position.y = person.position.y + 2.03;
    const yaw = gesture(person, waiting ? "waiting" : pages[index].id, t);
    person.quaternion.copy(camera.quaternion).multiply(turn.setFromAxisAngle(up, yaw));
    const scale = .98;
    guest.position.set((guestX - .5) * height * camera.aspect * scale, 0, -d * scale)
      .applyQuaternion(camera.quaternion).add(camera.position);
    guest.position.y = heightAt(guest.position.x,guest.position.z);
    guest.quaternion.copy(camera.quaternion).multiply(turn.setFromAxisAngle(up, -.89));
    const pullback = (1 - approach) * 1.55;
    camera.translateZ(pullback);
    api.lightScene(camera.position, false, dt);
    renderer.render(scene, camera);
    camera.translateZ(-pullback);
  }
}
