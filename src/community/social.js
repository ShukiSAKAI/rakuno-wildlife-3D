// オンラインの人まわり: 人数のボタン、オンラインの人の一覧（どこにいるか・誘う）、グループへの誘い、
// 地図の目印（1人1つ。グループの人にも見える）と、3D の景色に立てる光の柱。
// main.js から分けたもの。あとで作られるもの（net・player）は関数で受け取る
import * as THREE from "three";
import { icon } from "../ui/icons.js";
import { withSan } from "../observations/quests.js";
import { MOODS } from "../exploration/party.js";
import { t } from "../locale/i18n.js";

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function createSocial(ctx) {
  const { scene, camera, heightAt, buildingFootprints, net, player, myName, showToast, onPinsChanged } = ctx;
  const onlineEl = document.getElementById("online");
  let onlineCount = 0, onlineStatus = "off";
  onlineEl.addEventListener("click", (e) => { e.stopPropagation(); toggleOnlineList(); });
  const onlineListEl = document.getElementById("online-list");
  const campusNamed = buildingFootprints.filter((f) => f.name && f.campus);
  const DIRS = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"];
  // 自分から見た方角（x が東、z が南）と、いちばん近い名前のある建物
  function whereIs(x, z) {
    const dx = x - player().x, dz = z - player().z, d = Math.hypot(dx, dz);
    const dir = DIRS[Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 / 45) % 8];
    const b = campusNamed.reduce((m, f) => { const e = Math.hypot(f.cx - x, f.cz - z); return e < m.e ? { f, e } : m; }, { f: null, e: Infinity });
    return { near: b.f && b.e < 120 ? `${b.f.name}付近` : "キャンパスの外れ", far: d < 8 ? "すぐそば" : `${dir} ${Math.round(d)}m` };
  }
  // オンラインのボタンの表示（人数・グループの人数・つないでいる最中）
  function renderOnlineBtn() {
    const wait = !onlineCount && (onlineStatus === "connecting" || onlineStatus === "retrying");
    onlineEl.classList.toggle("wait", wait);
    const group = net()?.groupKey;
    const label = group ? t("オンライン {all}人・班 {n}人",{all:onlineCount,n:net().groupSize+1}) : t("オンライン {all}人",{all:onlineCount});
    onlineEl.innerHTML = onlineCount ? `${icon("online")} <span class="ol-count">${label} ▾</span>`
      : onlineStatus === "retrying" ? `${icon("person")} ひとりで散歩中`
      : wait ? `${icon("online")} オンライン（接続中）` : "";
  }
  // オンラインの人の一覧
  document.addEventListener("languagechange",renderOnlineBtn);
  // 方向の矢印を出さない人（オンラインの一覧のチェックを外した人）
  const arrowOff = new Set();
  const attendanceLabels = { going: "向かっている", arrived: "着いた", clear: "取り消す" };
  function meetingList() {
    const places = net().meetings();
    if (!places.length) return "";
    return `<section class="ol-meetings" aria-label="集合場所"><b>集合場所</b>
      ${places.map((place) => {
        const own = place.replies.find((reply) => reply.id === net().myId)?.state;
        const actions = ["going", "arrived", ...(own ? ["clear"] : [])];
        const names = place.replies.map((reply) => `<li>${escapeHtml(reply.name)}・${attendanceLabels[reply.state]}</li>`);
        return `<div><p>${escapeHtml(place.name)}の目印・${escapeHtml(whereIs(place.x, place.z).near)}</p>
          ${actions.map((state) => `<button type="button" data-meeting="${escapeHtml(place.key)}" data-attendance="${state}"
            ${state !== "clear" ? `aria-pressed="${own === state}"` : ""}>${attendanceLabels[state]}</button>`).join("")}
          ${names.length ? `<ul>${names.join("")}</ul>` : ""}</div>`;
      }).join("")}</section>`;
  }
  function renderOnlineList() {
    if (onlineListEl.hidden) return;
    if (!net().online) {
      onlineListEl.innerHTML = net().enabled
        ? "<p>接続を待たずに散歩できます。オンラインには自動でつなぎ直します。</p>"
        : "<p>オンラインにつながっていません（スタート画面の「みんなと一緒に歩く」をオンにしてください）</p>";
      return;
    }
    const me = whereIs(player().x, player().z);
    const rows = [`<li class="me">${icon("me")} ${escapeHtml(myName())}（あなた）<small>${escapeHtml(me.near)}</small></li>`];
    // ほかの人のグループには A・B…の札を付け、同じグループの人を並べる（自分のグループの人が先）
    const teams = new Map();
    const people = net().positions().map((p) => ({ p, g: p[5] ? null : net().groupOf(p[4]) }));
    for (const { g } of people) if (g && !teams.has(g)) teams.set(g, String.fromCharCode(65 + (teams.size % 26)));
    const rank = ({ p, g }) => (p[5] ? -1 : g ? [...teams.keys()].indexOf(g) : teams.size);
    people.sort((a, b) => rank(a) - rank(b));
    for (const { p: [x, z, name, , id, mate], g } of people) {
      const w = whereIs(x, z);
      const team = g ? `<span class="ol-team">班${teams.get(g)}</span>` : "";
      const kick = net().isDev ? `<button type="button" class="ol-kick" data-kick="${escapeHtml(id)}" data-name="${escapeHtml(name)}">${kickArmed === id ? "本当に外す" : "外す"}</button>` : "";
      const mood=net().moodOf(id);
      const btn = mate ? `<span class="ol-mate">同じ班</span>` : mood===2 || net().moodOf(net().myId)===2 ? ""
        : team + (performance.now() - (invited.get(id) ?? -1e9) < 60000 ? `<span class="ol-sent">誘いました</span>` : `<button type="button" class="ol-invite" data-invite="${escapeHtml(id)}" data-name="${escapeHtml(name)}">誘う</button>`);
      // グループの人: 方向の矢印を出すかどうか（人が多いときに、見たい人だけ選べる）
      const arrow = mate ? `<label class="ol-arrow"><input type="checkbox" data-arrow="${escapeHtml(id)}"${arrowOff.has(id) ? "" : " checked"} /> 矢印</label>` : "";
      rows.push(`<li${mate ? ' class="mate"' : ""}><span class="ol-row">${icon("person")} ${escapeHtml(name)}${btn}${arrow}${kick}</span><small>${MOODS[mood]} · ${escapeHtml(w.near)}・${escapeHtml(w.far)}</small></li>`);
    }
    const leave = net().groupKey ? `<button type="button" class="ol-leave" data-leave="1">班を抜ける</button>` : "";
    const help = net().groupSize ? "" : `<p class="ol-help">「誘う」で班を作ろう。班の仲間とは、地図の目印や写真を見せ合えるよ。</p>`;
    const chat = net().groupSize && net().supportsGroupChat ? `<button type="button" data-team-talk>${icon("chat")} 班の会話</button>` : "";
    onlineListEl.innerHTML = `<div class="ol-places"><button type="button" data-join-page="1">${icon("online")} 班のしおり</button>${chat}</div><ul>${rows.join("")}</ul>${meetingList()}${leave}${help}`;
  }
  function toggleOnlineList(open = onlineListEl.hidden) {
    onlineListEl.hidden = !open;
    renderOnlineList();
    // 左上の列は高さが決まっていて中が送れる。開いた一覧が列の外（下）に隠れないよう、見える所まで送る
    if (open) onlineListEl.scrollIntoView({ block: "nearest" });
  }
  // ---- 目印（全体図で右クリック・長押し）。1 人 1 つ。グループの人にも見える ----
  let myPin = null; // { x, z }
  const PIN_ME = "#d9a521", PIN_GROUP = "#2c7fc4";
  // tol: 同じ所とみなす距離 (m)。地図の拡大率で変わる
  function placePin(x, z, tol = 20) {
    if (myPin && Math.hypot(myPin.x - x, myPin.z - z) < tol) {
      myPin = null; showToast("目印を消しました");
    } else {
      showToast(myPin ? "目印を置き直しました" : net().groupSize ? "目印を置きました（班の人にも見えます）" : "目印を置きました（同じ所をもう一度で消えます）", 2200);
      myPin = { x, z };
    }
    net().setPin(myPin);
    onPinsChanged();
  }
  const allPins = () => [
    ...(ctx.meetingFlag?.() ? [{...ctx.meetingFlag(),color:"#ae5534",key:"flag",label:"班の集合旗"}] : []),
    ...(myPin ? [{ ...myPin, color: PIN_ME, label: "", key: "me" }] : []),
    ...net().groupPins().map((p) => ({ ...p, color: PIN_GROUP, label: p.name, key: p.id })),
  ];
  // 3D の景色: 目印の場所に光の柱を立てる（遠くからでも見えるように、霧に消えない）
  const beacons = new Map(); // key → { mesh, color }
  const beaconGeo = new THREE.CylinderGeometry(0.5, 0.5, 60, 12, 1, true).translate(0, 30, 0);
  function updateBeacons() {
    const pins = allPins(), keep = new Set();
    for (const p of pins) {
      keep.add(p.key);
      let b = beacons.get(p.key);
      if (!b || b.color !== p.color) {
        if (b) scene.remove(b.mesh);
        const mesh = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.45, depthWrite: false, fog: false, side: THREE.DoubleSide }));
        mesh.renderOrder = 5;
        b = { mesh, color: p.color }; beacons.set(p.key, b); scene.add(mesh);
      }
      b.mesh.position.set(p.x, heightAt(p.x, p.z), p.z);
      // 遠いほど太くする（画面の上でおよそ同じ太さに見えるように）
      const w = Math.max(1, Math.hypot(p.x - camera.position.x, p.z - camera.position.z) / 120);
      b.mesh.scale.set(w, 1 + (w - 1) * 0.3, w);
      b.mesh.material.opacity = 0.35 + 0.15 * Math.sin(performance.now() / 400);
    }
    for (const [k, b] of beacons) if (!keep.has(k)) { scene.remove(b.mesh); b.mesh.material.dispose(); beacons.delete(k); }
  }
  let kickArmed = null, kickTimer = 0; // 開発者の「外す」: 押しまちがえないよう、2 回目で外す
  const invited = new Map(); // 誘った相手の id → 誘った時刻（60 秒は「誘いました」と出す）
  // ---- グループ: オンラインの一覧で誘う。誘われたら、参加するか断るかを選ぶ ----
  onlineListEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.invite) { net().invite(b.dataset.invite); invited.set(b.dataset.invite, performance.now()); renderOnlineList(); showToast(`${withSan(b.dataset.name)}を誘いました`); }
    if (b.dataset.joinPage) { toggleOnlineList(false);ctx.groupPage(); }
    if (b.hasAttribute("data-team-talk")) { toggleOnlineList(false);ctx.groupChat(); }
    if (b.dataset.leave) { toggleOnlineList(false); ctx.groupPage("team/leave"); }
    if (b.dataset.kick) {
      clearTimeout(kickTimer);
      if (kickArmed === b.dataset.kick) { net().kick(kickArmed); kickArmed = null; showToast(`${withSan(b.dataset.name)}をオンラインから外しました`); }
      else { kickArmed = b.dataset.kick; kickTimer = setTimeout(() => { kickArmed = null; renderOnlineList(); }, 3000); }
      renderOnlineList();
    }
    if (b.dataset.meeting) net().setAttendance(b.dataset.meeting, b.dataset.attendance);
  });
  onlineListEl.addEventListener("change", (e) => {
    const c = e.target.closest?.("input[data-arrow]");
    if (!c) return;
    if (c.checked) arrowOff.delete(c.dataset.arrow); else arrowOff.add(c.dataset.arrow);
  });
  const inviteEl = document.createElement("div");
  inviteEl.id = "invite"; inviteEl.hidden = true; inviteEl.setAttribute("role", "dialog");
  document.body.append(inviteEl);
  let inviteTimer = 0;
  function showInvite(id, name) {
    // 自分がグループにいるとき: 誘った人がほかのグループなら、今のグループを抜けて移る。そうでなければ、誘った人が今のグループに入る
    const theirs = net().groupOf(id);
    const note = !net().groupSize ? "一緒に歩くと、地図の目印を見せ合えます。"
      : theirs ? "移ると今の班を抜け、この端末の会話履歴が消えます。" : "参加すると、今の班に入ってもらいます。";
    inviteEl.innerHTML = `<p><b>${escapeHtml(withSan(name))}</b>から、班に誘われました。${note}</p>
      <div class="iv-buttons"><button type="button" class="iv-no">断る</button><button type="button" class="iv-yes">参加する</button></div>`;
    inviteEl.hidden = false;
    clearTimeout(inviteTimer);
    const close = () => { inviteEl.hidden = true; clearTimeout(inviteTimer); };
    inviteEl.querySelector(".iv-yes").onclick = (e) => { e.stopPropagation(); net().accept(id); close(); };
    inviteEl.querySelector(".iv-no").onclick = (e) => { e.stopPropagation(); net().decline(id); close(); };
    inviteTimer = setTimeout(close, 60000);
  }
  // 近くの人をタップしたとき: 誘うか、誘わないかを選ぶ
  function askInvite(id, name) {
    if (net().moodOf(net().myId)===2) {showToast("歯車の「班」で気分札を切り替えると誘えます");return;}
    if (net().moodOf(id)===2) {showToast("今はひとりで散歩中です");return;}
    inviteEl.innerHTML = `<p><b>${escapeHtml(withSan(name))}</b>を班に誘いますか？一緒に歩くと、地図の目印やクエストを見せ合えます。</p>
      <div class="iv-buttons"><button type="button" class="iv-no">誘わない</button><button type="button" class="iv-yes">誘う</button></div>`;
    inviteEl.hidden = false;
    clearTimeout(inviteTimer);
    const close = () => { inviteEl.hidden = true; clearTimeout(inviteTimer); };
    inviteEl.querySelector(".iv-yes").onclick = (e) => {
      e.stopPropagation(); close();
      net().invite(id); invited.set(id, performance.now()); renderOnlineList();
      showToast(`${withSan(name)}を誘いました`);
    };
    inviteEl.querySelector(".iv-no").onclick = (e) => { e.stopPropagation(); close(); };
    inviteTimer = setTimeout(close, 30000);
  }
  let lastGroupSize = 0, lastGroup = null;
  function groupChanged(ids) {
    const n = ids.length;
    const group=net().groupKey;
    if (group && n && (group!==lastGroup || !lastGroupSize) && net().supportsGroupChat) {
      showToast(ctx.touch ? "吹き出しから班の仲間と話せます" : "Enter キーで班の仲間と話せます", 3000, "members");
    } else if (group && group!==lastGroup) showToast(t("班に入りました（{n}人）",{n:n+1}), 2400, "members");
    else if (!group && lastGroup) showToast("班を抜けました", 2000, "members");
    else if (n !== lastGroupSize) showToast(t("班は{n}人になりました",{n:n+1}), 2000, "members");
    lastGroup = group;
    lastGroupSize = n;
    renderOnlineBtn();
    renderOnlineList();
  }

  return {
    listEl: onlineListEl, whereIs, renderOnlineBtn, renderOnlineList, toggleOnlineList,
    placePin, allPins, updateBeacons, showInvite, askInvite, groupChanged,
    arrowOn: (id) => !arrowOff.has(id),
    // オンラインの人数と、つながり具合（net から知らせを受けたとき）
    setCount(n) { onlineCount = n; renderOnlineBtn(); if (!n) onlineListEl.hidden = true; },
    setStatus(st) { onlineStatus = st; if (st !== "online") { onlineCount = 0; renderOnlineBtn(); } },
  };
}
