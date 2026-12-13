// 集合写真・記念写真: しぐさを選んで「3・2・1」で撮る。写真は、撮る人の画面に今映っているとおりの向きで撮る。
// グループを組んでいるときは、撮る人が操作している間、ほかの人には「〇〇さんが操作中です」と出る（ほかの人は撮る操作はできないが、動いて位置は直せる）。
// 撮った瞬間のカメラの位置と向きをグループに送り、ほかの人の画面でも同じカメラから撮る（画像そのものは大きくて送れないため）。
// ほかの人は、その写真を保存できる。
// 中継サーバーを通る知らせ: gp（s: open 準備中 / go 3・2・1 / end やめた、ges: しぐさ）/ gs（撮った: カメラの位置・向き・画角）
import * as THREE from "three";
import { icon } from "../ui/icons.js";

// 画像の保存: スマホでは共有の画面を開き、「画像を保存」でカメラロールに入れられるようにする。
// PC や共有できないブラウザーでは、これまでどおりダウンロードする。a: 保存のリンク（href に data URL、download にファイル名）
export function setupImageSave(a) {
  if (!a || !matchMedia("(pointer: coarse)").matches || !navigator.canShare) return;
  let file = null;
  try {
    const [head, b64] = a.href.split(",");
    const type = head.match(/data:([^;]+)/)?.[1] || "image/jpeg";
    const bin = atob(b64), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    file = new File([buf], a.getAttribute("download") || "photo.jpg", { type });
    if (!navigator.canShare({ files: [file] })) return;
  } catch { return; }
  a.innerHTML = a.innerHTML.replace("画像を保存", "写真に保存");
  a.addEventListener("click", (e) => {
    e.preventDefault(); e.stopPropagation();
    navigator.share({ files: [file] }).catch(() => { /* やめたときは何もしない */ });
  });
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// 選べるしぐさ（gestures.js の名前）
export const PHOTO_POSES = [["", "そのまま"], ["wave", "手を振る"], ["joy", "喜ぶ"], ["point", "指を指す"], ["come", "一緒に行こう"], ["bow", "お辞儀"]];

// 写すもの（撮る人が選ぶ。ほかの人の画面で撮り直すときも同じにする）: b 建物の名前 / m 生き物の目印 / n 名前のタグ / s 自分の名前のタグ
const SHOW_OPTS = [["b", "建物の名前（中央館など）"], ["m", "生き物の目印"], ["n", "名前のタグ（ほかの人・NPC）"], ["s", "自分の名前のタグ"]];
let showOpts = (() => { try { return { b: false, m: true, n: true, s: true, ...JSON.parse(localStorage.getItem("photoShow") || "{}") }; } catch { return { b: false, m: true, n: true, s: true }; } })();

// ctx: { renderer, scene, camera, net: () => net, avatar: () => avatar, playGesture(id), showToast, withSan, panelOpened, panelClosed,
//        prepare(opts) → 元に戻す関数（opts: 上の b, m, n, s。写す一瞬だけ、選ばなかったものを消す） }
export function createPhoto(ctx) {
  const panel = document.createElement("div");
  panel.id = "photo-panel"; panel.hidden = true; panel.setAttribute("role", "dialog");
  document.body.append(panel);
  const count = document.createElement("div");
  count.id = "photo-count"; count.hidden = true;
  document.body.append(count);
  // ほかの人が操作中のときの帯（画面の上）
  const busyEl = document.createElement("div");
  busyEl.id = "photo-busy"; busyEl.hidden = true;
  document.body.append(busyEl);

  let mine = false;      // 自分が撮る人として操作中
  let remote = null;     // ほかの人が操作中: { name, timer }
  let counting = false;

  const inGroup = () => { try { return ctx.net().groupSize > 0; } catch { return false; } };
  const send = (m) => { if (inGroup()) try { ctx.net().sendTeam(m); } catch { /* つながっていないときは自分だけ */ } };
  function show(html) {
    panel.innerHTML = html;
    panel.querySelectorAll(".ph-close").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); close(); }));
    if (panel.hidden) { panel.hidden = false; ctx.panelOpened?.(); }
  }
  // 窓を閉じる。撮る前にやめたら、ほかの人にも知らせる
  function close() {
    if (panel.hidden) return;
    panel.hidden = true; ctx.panelClosed?.();
    if (mine && !counting) { mine = false; send({ t: "gp", s: "end" }); }
  }

  // しぐさを選ぶ窓（撮る人）
  function openMenu() {
    if (remote) { ctx.showToast(`${ctx.withSan(remote.name)}が写真の操作中です。終わるまで待ってね`, 2400); return; }
    if (counting) return;
    const g = inGroup();
    mine = true;
    send({ t: "gp", s: "open" });
    show(`<div class="ph-head">${icon("camera")} <b>${g ? "集合写真を撮る" : "記念写真を撮る"}</b></div>
      <p>${g ? "いま画面に映っているとおりの向きで撮るよ。グループのみんなには「操作中」と出るので、写るように集まってもらおう。" : "いま画面に映っているとおりの向きで撮るよ。3人称の視点にすると、自分の姿も写せるよ。"}</p>
      <div class="ph-opts"><span>写すもの</span>${SHOW_OPTS.map(([k, name]) => `<label><input type="checkbox" data-opt="${k}"${showOpts[k] ? " checked" : ""} /> ${esc(name)}</label>`).join("")}</div>
      <p class="ph-note">ポーズを選ぶと「3・2・1」で撮るよ${g ? "（全員が同じポーズをとるよ）" : ""}</p>
      <div class="ph-poses">${PHOTO_POSES.map(([id, name]) => `<button type="button" data-pose="${id}">${esc(name)}</button>`).join("")}</div>
      <div class="ph-buttons"><button type="button" class="ph-close">やめる</button></div>`);
    panel.querySelectorAll("[data-opt]").forEach((c) => c.addEventListener("change", () => {
      showOpts[c.dataset.opt] = c.checked;
      try { localStorage.setItem("photoShow", JSON.stringify(showOpts)); } catch { /* 保存できなくても続ける */ }
    }));
    panel.querySelectorAll("[data-pose]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      counting = true;
      panel.hidden = true; ctx.panelClosed?.();
      send({ t: "gp", s: "go", ges: b.dataset.pose });
      countdown(b.dataset.pose, () => { const shot = shoot(ctx.camera, false, showOpts); sendShot(ctx.camera, showOpts); mine = false; counting = false; preview(shot, null); });
    }));
  }

  function countdown(pose, done) {
    let n = 3;
    const step = () => {
      count.textContent = String(n); count.hidden = false;
      count.classList.remove("pop"); void count.offsetWidth; count.classList.add("pop");
      if (n === 2 && pose) ctx.playGesture(pose); // ポーズの途中で撮れるよう、少し前から始める
      if (n === 0) { count.hidden = true; done(); return; }
      n--;
      setTimeout(step, 900);
    };
    step();
  }

  // 撮る: 指定したカメラで1枚描いて、画像にする。withMe: 自分の姿も写す（ほかの人のカメラで撮り直すとき）
  function shoot(cam, withMe = false, opts = showOpts) {
    const canvas = ctx.renderer.domElement;
    const av = ctx.avatar(), wasVisible = av.visible;
    if (withMe) av.visible = true;
    const restore = ctx.prepare?.({ ...opts, s: opts.s && av.visible });
    ctx.renderer.render(ctx.scene, cam);
    const url = canvas.toDataURL("image/jpeg", 0.92);
    restore?.();
    av.visible = wasVisible;
    return { url, w: canvas.width, h: canvas.height };
  }
  function sendShot(cam, opts) {
    const p = cam.position, q = cam.quaternion;
    send({ t: "gs", c: [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map((v) => Math.round(v * 1000) / 1000), f: cam.fov, o: SHOW_OPTS.map(([k]) => (opts[k] ? k : "")).join("") });
  }
  // 下に帯を付け、タイトルと日付を入れて見せる
  function preview(shot, fromName) {
    const img = new Image();
    img.onload = () => {
      const W = 1200, H = Math.round((W * shot.h) / shot.w), band = 70;
      const c = document.createElement("canvas"); c.width = W; c.height = H + band;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, W, H);
      g.fillStyle = "#23392a"; g.fillRect(0, H, W, band);
      g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.textBaseline = "middle";
      g.fillText("酪農学園大学 いきもの散歩", 24, H + band / 2);
      const d = new Date();
      g.font = "24px sans-serif"; g.textAlign = "right";
      g.fillText(`${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, W - 24, H + band / 2);
      const url = c.toDataURL("image/jpeg", 0.9);
      show(`<div class="ph-head">${icon("camera")} <b>${fromName ? `${esc(ctx.withSan(fromName))}が撮った写真` : "写真が撮れたよ！"}</b></div>
        <img class="ph-img" src="${url}" alt="撮った写真" />
        <p class="ph-note">${fromName ? "この写真を保存できます。" : ""}スマホは「写真に保存」を押し、出てきた画面で「画像を保存」を選ぶと、カメラロールに入ります。</p>
        <div class="ph-buttons"><button type="button" class="ph-close">閉じる</button><a class="ph-save" href="${url}" download="ikimono-sanpo-${Date.now()}.jpg">${icon("photo")} 画像を保存</a></div>`);
      setupImageSave(panel.querySelector(".ph-save"));
      // 撮れた手応え（142）: 画面が一瞬白く光り、写真が少し傾いて置かれる
      if (!fromName && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const flash = Object.assign(document.createElement("div"), { className: "ph-flash" });
        document.body.append(flash);
        setTimeout(() => flash.remove(), 450);
        panel.querySelector(".ph-img")?.classList.add("ph-snap");
      }
    };
    img.src = shot.url;
  }

  // ---- ほかの人が撮る人のとき ----
  function setRemote(name) {
    clearTimeout(remote?.timer);
    if (!name) { remote = null; busyEl.hidden = true; return; }
    remote = { name, timer: setTimeout(() => setRemote(null), 60000) }; // 知らせが届かなくても、1分で消す
    busyEl.innerHTML = `${icon("camera")} ${esc(ctx.withSan(name))}が写真の操作中です。写るように位置を合わせてね`;
    busyEl.hidden = false;
  }
  function onTeam(m, fromName) {
    if (m.t === "gp") {
      if (m.s === "open") { setRemote(fromName); if (!panel.hidden && mine) close(); }
      else if (m.s === "go") {
        setRemote(fromName);
        busyEl.innerHTML = `${icon("camera")} ${esc(ctx.withSan(fromName))}が撮ります！`;
        countdown(m.ges || "", () => {});
      } else if (m.s === "end") setRemote(null);
    } else if (m.t === "gs" && Array.isArray(m.c) && m.c.length === 7) {
      // 撮る人と同じカメラで撮る
      const canvas = ctx.renderer.domElement;
      const cam = new THREE.PerspectiveCamera(Number.isFinite(m.f) ? m.f : ctx.camera.fov, canvas.width / canvas.height, 0.1, ctx.camera.far);
      cam.position.set(m.c[0], m.c[1], m.c[2]);
      cam.quaternion.set(m.c[3], m.c[4], m.c[5], m.c[6]);
      cam.updateMatrixWorld();
      setRemote(null);
      const o = typeof m.o === "string" ? m.o : "bmns";
      preview(shoot(cam, true, { b: o.includes("b"), m: o.includes("m"), n: o.includes("n"), s: o.includes("s") }), fromName);
    }
  }

  return { openMenu, onTeam, close, get panelOpen() { return !panel.hidden; } };
}
