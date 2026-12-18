// 着替え: アバターの服・帽子・小物・髪型・色を選ぶ画面。くるくる回る3Dの見本を見ながら選ぶ。
// 野帳のバッジでまだ取っていないものは、鍵を付けて選べないようにする（何のバッジで着られるかを出す）。
// 見本の3D は、画面を開いている間だけ描き、閉じたら片付ける（スマホで重くならないように）
import * as THREE from "three";
import { motionPreference } from "../ui/motion.js";
import { disposeModel, isolatePreviewParts } from "./model-resources.js";
import { icon } from "../ui/icons.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import { makePerson, decodeLook, encodeLook, LOOK_PARTS, AVATAR_STYLES } from "./models.js";
import { OUTFIT_COLORS, OUTFIT_VARIANTS } from "./wardrobe-models.js";
import { getLanguage, optionName, t } from "../locale/i18n.js";

const PREVIEW_IDLE_MS = 10000;
const LOCKED_TRY_ON = "まだ着られないものを試着しています。保存するには、着られるものに替えてください。";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const AINU_TAB = ["アイヌの装い", [["outfit", "衣服"], ["hat", "鉢巻"], ["acc", "装身具・小物"]]];
// タブ: [見出し, [[部位, 名前], ...]]
const TABS = [
  ["服", [["outfit", "服"], ["boots", "靴の形"]]],
  ["帽子", [["hat", "帽子"]]],
  ["小物", [["acc", "小物"]]],
  ["髪型", [["hair", "髪型"], ["hairC", "髪の色"], ["headlamp", "ヘッドライト"]]],
  ["眼鏡", [["glasses", "眼鏡の形"], ["frame", "フレームの色"]]],
  ["色", [["top", "上着の色"], ["pants", "ズボンの色"], ["shoes", "靴の色"], ["skin", "肌の色"]]],
  AINU_TAB,
];

// api: { getStyle(), setStyle(style), badgeLevels() → { バッジの id: 段階 }, badgeName(id, 段階), showToast(text), dev（開発者モードなら true。鍵を全部外す） }
export function createAvatarEditor(api) {
  const el = document.createElement("dialog");
  el.id = "wardrobe";
  el.setAttribute("aria-labelledby", "wd-title");
  document.body.append(el);
  for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) el.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

  let base = "junkan", look = null, openedStyle = "", tab = 0;
  let renderer = null, scene = null, camera = null, model = null, raf = 0;
  let previewResize = null, rotateAfter = 0, dirty = false;
  const holdRotation = () => { rotateAfter = performance.now() + PREVIEW_IDLE_MS; };
  for (const t of ["click", "pointerdown", "pointermove", "pointerup", "keydown", "wheel", "scroll"]) {
    el.addEventListener(t, holdRotation, { capture: true, passive: true });
  }
  const isLocked = (item) => !api.dev && item.unlock && (api.badgeLevels()[item.unlock.track] || 0) < item.unlock.level;
  // 鍵付きのものを試着しているか（見本では見られるが、決定はできない）
  const tryingLocked = () => Object.entries(look).some(([k, i]) => LOOK_PARTS[k]?.[i] && isLocked(LOOK_PARTS[k][i]));
  const lockText = (item) => getLanguage() === "ja"
    ? `${api.badgeName(item.unlock.track, item.unlock.level)}で着られる` : t("バッジの条件を満たすと着られます");

  // ---- 見本の3D ----
  function startPreview(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#8a9a80", 2.2));
    const sun = new THREE.DirectionalLight("#ffffff", 1.6); sun.position.set(2, 4, -3); scene.add(sun);
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(0, 1.3, -4.45);
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const expanded = el.classList.contains("wd-expanded");
      camera.lookAt(0, expanded ? 1.02 : 1.09, 0);
      camera.zoom = Math.min(expanded ? 1.16 : 1, camera.aspect / .47);
      camera.updateProjectionMatrix();
      dirty = true;
    };
    resize();
    previewResize = new ResizeObserver(resize);
    previewResize.observe(canvas);
    // ドラッグで回し、操作が止まってから自動回転を再開する
    let drag = null;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => {
      if (drag || e.button !== 0) return;
      drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, moved: false };
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id || !model) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 7) return;
      drag.moved = true;
      model.rotation.y += (e.clientX - drag.x) * 0.012;
      drag.x = e.clientX;
      dirty = true;
    });
    const release = e => {
      if (drag?.id !== e.pointerId) return;
      const tap = !drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 7;
      drag = null;
      if (tap && e.type === "pointerup") togglePreview();
      holdRotation();
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, release);
    let last = 0;
    const loop = now => {
      raf = requestAnimationFrame(loop);
      if (!model) return;
      const spin = !motionPreference.matches && !drag && now >= rotateAfter && !el.querySelector("dialog[open]");
      if (!spin) last = 0;
      if (spin && (!last || now - last >= 32)) {
        model.rotation.y += (last ? Math.min(64, now - last) : 16) * .00072;
        last = now;
        dirty = true;
      }
      if (dirty) {
        renderer.render(scene, camera);
        dirty = false;
      }
    };
    raf = requestAnimationFrame(loop);
  }
  function stopPreview() {
    cancelAnimationFrame(raf);
    previewResize?.disconnect();
    previewResize = null;
    if (model) { scene.remove(model); disposeModel(model); model = null; }
    renderer?.dispose(); renderer?.forceContextLoss?.();
    renderer = scene = camera = null;
  }
  function updatePreview() {
    if (!scene) return;
    const r = model ? model.rotation.y : Math.PI / 9;
    if (model) { scene.remove(model); disposeModel(model); }
    model = makePerson(encodeLook(base, look));
    model.rotation.y = r;
    model.userData.animate?.(0, 0, 0, { lookYaw:0 });
    model.userData.rig?.setFace("normal");
    isolatePreviewParts(model);
    scene.add(model);
    dirty = true;
  }
  function togglePreview() {
    const expanded = el.classList.toggle("wd-expanded");
    const button = el.querySelector(".wd-zoom");
    button.setAttribute("aria-pressed", String(expanded));
    button.textContent = expanded ? "縮小" : "拡大";
    holdRotation();
  }

  // ---- 画面 ----
  function swatchOrName(item, name) {
    return item.c ? `<span class="wd-sw" style="background:${item.c}"></span><small>${esc(name)}</small>` : `<span>${esc(name)}</span>`;
  }
  function outfitPresets() {
    const id = LOOK_PARTS.outfit[look.outfit].id;
    const basic = OUTFIT_COLORS[id];
    const defaultPreset = ["基本の組み合わせ", ...basic];
    const variants = (OUTFIT_VARIANTS[id] || []).map(([name, top, pants, shoes]) =>
      [name, top, pants, shoes, ...basic.slice(3)]);
    return [defaultPreset, ...variants];
  }
  function applyOutfitPreset([, top, pants, shoes, hat = "none", acc = "none", boots = "shoes"], resetParts) {
    const colors = { top, pants, shoes };
    for (const [key, name] of Object.entries(colors)) {
      const i = LOOK_PARTS[key].findIndex((item) => item.name === name && !isLocked(item));
      if (i >= 0) look[key] = i;
    }
    // 色違いを選ぶときは、先に選んだ帽子や小物を残す。
    if (!resetParts) return;
    for (const [key, id] of Object.entries({ hat, acc, boots })) {
      const i = LOOK_PARTS[key].findIndex((item) => item.id === id && !isLocked(item));
      look[key] = Math.max(0, i);
    }
    Object.assign(look, { headlamp: 0, glasses: 0 });
  }
  function renderOptions(resetScroll = false) {
    const box = el.querySelector(".wd-options");
    const scrollTop = resetScroll ? 0 : box.scrollTop;
    const ainuTab = TABS[tab] === AINU_TAB;
    const ainuOutfit = LOOK_PARTS.outfit[look.outfit].id.startsWith("ainu-");
    const presets = tab === 0 || (ainuTab && ainuOutfit) ? outfitPresets() : [];
    const presetList = presets.length ? `<h4>この服の組み合わせ</h4><div class="wd-grid">${presets.map(([name], i) =>
      `<button type="button" data-preset="${i}">${esc(optionName(name, "色違い", i))}</button>`).join("")}</div>` : "";
    box.innerHTML = presetList + TABS[tab][1].map(([key, title]) => `<h4>${esc(title)}</h4><div class="wd-grid ${LOOK_PARTS[key][0].c ? "colors" : ""}">${
      LOOK_PARTS[key].map((item, i) => {
        if (item.legacy) return "";
        if (ainuTab && item.id !== "none" && !item.id.startsWith("ainu-")) return "";
        const locked = isLocked(item);
        const name = optionName(item.name, title, i + 1);
        return `<button type="button" data-key="${key}" data-i="${i}" class="${look[key] === i ? "on" : ""} ${locked ? "locked" : ""}" ${locked ? "aria-disabled=\"true\"" : ""}
          title="${esc(name)}${locked ? `（${esc(lockText(item))}）` : ""}">${swatchOrName(item, name)}${locked ? `<em>${icon("lock")}${esc(lockText(item))}</em>` : ""}</button>`;
      }).join("")}</div>`).join("");
    box.scrollTop = scrollTop;
    box.querySelectorAll("button").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      if (b.dataset.preset !== undefined) {
        const index = Number(b.dataset.preset);
        applyOutfitPreset(presets[index], index === 0);
        updateOk(); renderOptions(); updatePreview();
        return;
      }
      const key = b.dataset.key, i = Number(b.dataset.i), item = LOOK_PARTS[key][i];
      if (isLocked(item)) api.showToast(t("バッジの条件を満たすと着られます"), 2600);
      look[key] = i;
      updateOk(); renderOptions(); updatePreview();
    }));
  }
  // 鍵付きのものを試着しているときは、決定できない
  function updateOk() {
    const ok = el.querySelector(".wd-ok"), note = el.querySelector(".wd-trying");
    if (!ok) return;
    const t = tryingLocked();
    ok.disabled = t;
    note.hidden = !t;
  }
  function render() {
    el.innerHTML = `<div class="wd-head">
        <button type="button" class="wd-back">${icon("back")}戻る</button>
        <b id="wd-title">${icon("hanger")} 着替え</b><span>${esc(t("{name}をもとに", { name: t(AVATAR_STYLES[base].name) }))}</span>
        <button type="button" class="wd-ok primary">決定</button>
        <button type="button" class="wd-close" aria-label="閉じる" autofocus>×</button>
      </div>
      <div class="wd-body">
        <div class="wd-preview">
          <canvas></canvas><button type="button" class="wd-zoom" aria-pressed="false">拡大</button>
        </div>
        <div class="wd-side">
          <label class="wd-base-choice">学類ごとのおすすめ
            <select class="wd-base">${Object.entries(AVATAR_STYLES).map(([id, style]) =>
              `<option value="${esc(id)}" ${id === base ? "selected" : ""}>${esc(t(style.name))}</option>`).join("")}</select>
          </label>
          <div class="wd-tabs" role="tablist">${TABS.map(([t], i) => `<button type="button" role="tab" data-tab="${i}" class="${i === tab ? "on" : ""}">${esc(t)}</button>`).join("")}</div>
          <p class="wd-trying" hidden>${icon("lock")} ${LOCKED_TRY_ON}</p>
          <div class="wd-options"></div>
        </div>
      </div>
      <p class="wd-help">${api.dev ? "開発者モード：すべてのものを着られます。" : `${icon("lock")} の付いたものは、野帳のバッジの段階が上がると着られます。押すと見本で試着できます。`}</p>
      <div class="wd-buttons">
        <button type="button" class="wd-presets">コーデ帳</button>
        <button type="button" class="wd-random">${icon("shuffle")} おまかせ</button>
        <button type="button" class="wd-reset">学類のおすすめに戻す</button>
      </div>
      <dialog class="wd-confirm wd-preset-dialog" aria-label="コーデ帳">
        <h3>コーデ帳</h3>
        <form class="wd-preset-form">
          <label>コーデ名 <input name="title" maxlength="24" required></label>
          <button type="submit">試着中のコーデを保存</button>
        </form>
        <ul class="wd-preset-list"></ul>
        <p class="wd-preset-status" role="status"></p>
        <form method="dialog"><button>閉じる</button></form>
      </dialog>
      <dialog class="wd-confirm" role="alertdialog" aria-labelledby="wd-confirm-title">
        <form method="dialog">
          <h3 id="wd-confirm-title">変更を保存しますか？</h3>
          <p class="wd-trying" hidden>${icon("lock")} ${LOCKED_TRY_ON}</p>
          <div class="wd-buttons">
            <button value="back" autofocus>着替えに戻る</button>
            <button type="button" class="wd-discard">保存せず閉じる</button>
            <button type="button" class="wd-save primary">保存する</button>
          </div>
        </form>
      </dialog>`;
    el.querySelector(".wd-back").onclick = requestClose;
    el.querySelector(".wd-close").onclick = requestClose;
    el.querySelector(".wd-base").onchange = (e) => {
      ({ base, look } = decodeLook(e.target.value));
      el.querySelector(".wd-head span").textContent = t("{name}をもとに", { name: t(AVATAR_STYLES[base].name) });
      updateOk();
      renderOptions(true);
      updatePreview();
    };
    el.querySelector(".wd-presets").onclick = openPresets;
    el.querySelector(".wd-zoom").onclick = togglePreview;
    el.querySelectorAll(".wd-tabs button").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const nextTab = Number(b.dataset.tab);
      if (nextTab === tab) return;
      tab = nextTab;
      el.querySelectorAll(".wd-tabs button").forEach((x) => x.classList.toggle("on", x === b));
      renderOptions(true);
    }));
    el.querySelector(".wd-random").onclick = (e) => {
      e.stopPropagation();
      for (const key of ["outfit", "hair", "hairC", "skin"]) {
        const ok = LOOK_PARTS[key].map((item, i) => [item, i]).filter(([item]) => !item.legacy && !isLocked(item));
        look[key] = ok[Math.floor(Math.random() * ok.length)][1];
      }
      const presets = outfitPresets();
      applyOutfitPreset(presets[Math.floor(Math.random() * presets.length)], true);
      updateOk(); renderOptions(); updatePreview();
    };
    el.querySelector(".wd-reset").onclick = (e) => { e.stopPropagation(); ({ look } = decodeLook(base)); updateOk(); renderOptions(); updatePreview(); };
    el.querySelector(".wd-ok").onclick = save;
    el.querySelector(".wd-save").onclick = save;
    el.querySelector(".wd-discard").onclick = close;
    el.querySelectorAll(".wd-confirm").forEach((dialog) => dialog.addEventListener("close", holdRotation));
    renderOptions();
    updateOk();
  }
  function openPresets() {
    const dialog = el.querySelector(".wd-preset-dialog");
    const form = dialog.querySelector(".wd-preset-form");
    const list = dialog.querySelector(".wd-preset-list");
    const status = dialog.querySelector(".wd-preset-status");
    const key = "rakuno-wardrobe-presets";
    let presets = [];
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(stored)) presets = stored.filter((entry) =>
        typeof entry?.title === "string" && typeof entry.style === "string");
    } catch { /* 保存したコーデが読めないときは空の一覧を開く */ }
    function write(next) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        presets = next;
        draw();
        return true;
      } catch {
        status.textContent = "コーデ帳に保存できませんでした。";
        return false;
      }
    }
    function draw() {
      list.replaceChildren();
      for (const preset of presets) {
        const row = document.createElement("li");
        const load = document.createElement("button");
        load.textContent = preset.title;
        load.onclick = () => {
          ({ base, look } = decodeLook(preset.style));
          el.querySelector(".wd-base").value = base;
          el.querySelector(".wd-head span").textContent = t("{name}をもとに", { name: t(AVATAR_STYLES[base].name) });
          renderOptions();
          updatePreview();
          updateOk();
          dialog.close();
        };
        const remove = document.createElement("button");
        remove.textContent = "削除";
        remove.setAttribute("aria-label", `${preset.title}を削除`);
        remove.onclick = async () => {
          if (!await askConfirm(confirmCopy("deleteOutfit", { name: preset.title }))) return;
          if (write(presets.filter((entry) => entry !== preset))) status.textContent = "コーデを削除しました。";
        };
        row.append(load, remove);
        list.append(row);
      }
    }
    form.reset();
    form.querySelector("button").disabled = tryingLocked();
    status.textContent = tryingLocked() ? LOCKED_TRY_ON : "";
    form.onsubmit = (event) => {
      event.preventDefault();
      const title = form.elements.namedItem("title").value.trim();
      if (!title || tryingLocked()) return;
      if (presets.some((entry) => entry.title === title)) {
        status.textContent = "同じ名前があります。別の名前を入力してください。";
        return;
      }
      if (write([...presets, { title, style: encodeLook(base, look) }])) {
        form.reset();
        status.textContent = "コーデを保存しました。";
      }
    };
    draw();
    dialog.showModal();
  }
  function open(preview) {
    if (el.open) return;
    ({ base, look } = decodeLook(api.getStyle()));
    openedStyle = encodeLook(base, look);
    if (typeof preview==="string" && Object.hasOwn(AVATAR_STYLES,preview))
      ({ base, look }=decodeLook(preview));
    el.classList.remove("wd-expanded");
    render();
    el.showModal();
    holdRotation();
    startPreview(el.querySelector(".wd-preview canvas"));
    updatePreview();
  }
  function close() {
    if (!el.open) return;
    el.querySelector(".wd-confirm[open]")?.close();
    el.close();
    stopPreview();
  }
  function requestClose() {
    if (encodeLook(base, look) === openedStyle) {
      close();
      return;
    }
    const confirmation = el.querySelector(".wd-confirm[role='alertdialog']");
    if (confirmation.open) return;
    const locked = tryingLocked();
    confirmation.querySelector(".wd-save").disabled = locked;
    confirmation.querySelector(".wd-trying").hidden = !locked;
    confirmation.showModal();
  }
  function save() {
    if (tryingLocked()) return;
    api.setStyle(encodeLook(base, look));
    close();
    api.showToast("着替えました", 1600);
  }
  el.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key !== "Escape") return;
    e.preventDefault();
    if (e.repeat) return;
    const confirmation = el.querySelector(".wd-confirm[open]");
    if (confirmation) confirmation.close();
    else if (el.classList.contains("wd-expanded")) togglePreview();
    else requestClose();
  });
  el.addEventListener("cancel", (e) => {
    if (e.target !== el) return;
    e.preventDefault();
    if (el.classList.contains("wd-expanded")) togglePreview();
    else requestClose();
  });
  function showExamples(windowEl, motionButton) {
    if (windowEl.childElementCount) return;
    // 設定と同じ見本を使う。小さな一覧のために別の描画画面を開かない。
    const strip = document.createElement("div");
    strip.className = "startup-outfit-strip";
    const cards = document.createElement("div");
    cards.className = "startup-outfit-cards";
    for (const [id, style] of Object.entries(AVATAR_STYLES)) {
      const card = document.createElement("figure");
      const picture = new Image(152, 220);
      picture.src = "assets/ui/outfit-" + id + ".webp";
      picture.alt = t(style.outfit);
      const caption = document.createElement("figcaption");
      caption.textContent = t(style.name);
      card.append(picture, caption);
      cards.append(card);
    }
    const repeated = cards.cloneNode(true);
    repeated.setAttribute("aria-hidden", "true");
    strip.append(cards, repeated);
    windowEl.append(strip);
    motionButton.hidden = false;
    motionButton.onclick = () => {
      const paused = windowEl.classList.toggle("paused");
      motionButton.textContent = paused ? "動きを再開" : "動きを止める";
    };
  }
  return { open, close, showExamples, get isOpen() { return el.open; } };
}

// バッジの段階 level（track）で、新しく着られるようになるものの名前
export function unlocksAt(track, level) {
  return Object.values(LOOK_PARTS).flat().filter((item, i, all) => item.unlock && item.unlock.track === track && item.unlock.level === level && all.indexOf(item) === i)
    .map((item) => (item.c ? `${item.name}の色` : item.name));
}
