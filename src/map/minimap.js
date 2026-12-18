// ミニマップ（右上の丸い地図）: 地図の画像の上に、生き物の記録・クエストの人・オンラインの人・目印・自分の向きを描く。
// main.js から分けたもの。あとで作られるもの（クエスト・オンライン・目印）は関数で受け取る
import { t } from "../locale/i18n.js";
import {precisePin} from "./survey.js";
export function createMinimap(ctx) {
  const { canvas: mini, drawMapCanvas, campusPolys, GROUPS, visible, quests, net, pins, signs, walkTarget, walkPath } = ctx;
  const [gx0, gz0, gx1, gz1] = ctx.bounds;
  const mg = mini.getContext("2d");
  const MINI_RANGE = 250; // ミニマップに映す半径 (m)
  const miniSrc = drawMapCanvas(2048, { buildings: true, minLine: 1.5 });
  const miniBase = document.createElement("canvas");
  let mode="walk", source=miniBase;
  function setMode(next){
    if(mode===next)return;
    mode=next;
    source=mode==="search"||mode==="walk"?miniBase:miniSrc.canvas;
    mini.classList.toggle("map-quiet",mode==="off");
  }
  miniBase.width = miniBase.height = 2048;
  function drawMinimapBase() {
    const g = miniBase.getContext("2d");
    g.drawImage(miniSrc.canvas, 0, 0);
    // 大学の敷地の境界
    const S = 2048 / (gx1 - gx0);
    g.strokeStyle = "rgba(180,40,40,.8)"; g.lineWidth = 3; g.setLineDash([10, 6]);
    for (const p of campusPolys) {
      g.beginPath(); p.forEach(([x, z], k) => (k ? g.lineTo : g.moveTo).call(g, (x - gx0) * S, (z - gz0) * S)); g.closePath(); g.stroke();
    }
    g.setLineDash([]);
    for (const o of visible()) {
      if (!precisePin(o,ctx.state(o),true)) continue;
      const a=(o.x-gx0)*S,b=(o.z-gz0)*S;
      g.fillStyle = GROUPS[o.group][1]; g.beginPath(); g.arc(a, b, 3, 0, Math.PI * 2); g.fill();
    }
  }
  function drawMinimap(x, z, yaw) {
    if(mode==="off")return;
    const S = 2048 / (gx1 - gx0); // px/m
    const cx = (x - gx0) * S, cz = (z - gz0) * S, r = MINI_RANGE * S;
    mg.clearRect(0, 0, 200, 200);
    mg.save(); mg.beginPath(); mg.arc(100, 100, 98, 0, Math.PI * 2); mg.clip();
    mg.drawImage(source, cx - r, cz - r, r * 2, r * 2, 0, 0, 200, 200);
    if(mode==="search")for(const area of ctx.ranges()){
      const dx=(area.x-x)/MINI_RANGE*100,dz=(area.z-z)/MINI_RANGE*100;
      if(Math.hypot(dx,dz)>145)continue;
      mg.fillStyle=area.color+"42";
      mg.beginPath();mg.arc(dx+100,dz+100,22,0,Math.PI*2);mg.fill();
    }
    const path = walkPath();
    if (path?.length) {
      mg.beginPath();
      path.forEach((point, i) => {
        const a = 100 + (point.x - x) / MINI_RANGE * 100, b = 100 + (point.z - z) / MINI_RANGE * 100;
        if (i === 0) mg.moveTo(a, b);
        else mg.lineTo(a, b);
      });
      mg.strokeStyle = "#fff"; mg.lineWidth = 5; mg.stroke();
      mg.strokeStyle = "#7743ba"; mg.lineWidth = 2.5; mg.stroke();
    }
    mg.restore();
    // 掲示板・解説看板。範囲外の看板は縁に集めず、近くに来たときだけ表示する。
    if(mode==="walk")for (const s of signs()) {
      const a = 100 + (s.x - x) / MINI_RANGE * 100, b = 100 + (s.z - z) / MINI_RANGE * 100;
      if (Math.hypot(a - 100, b - 100) > 91) continue;
      mg.fillStyle = "#23392a"; mg.strokeStyle = "#fff"; mg.lineWidth = 1.5;
      mg.beginPath(); mg.roundRect(a - 5.5, b - 5.5, 11, 11, 2); mg.fill(); mg.stroke();
      mg.fillStyle = "#fff"; mg.fillRect(a - 2.5, b - 1.5, 5, 1); mg.fillRect(a - 2.5, b + 1, 5, 1);
    }
    // クエストで探している生き物のあたり（黄色い円）と NPC
    if(mode!=="group")for (const t of quests().targets()) {
      const a = 100 + ((t.x - x) / MINI_RANGE) * 100, b = 100 + ((t.z - z) / MINI_RANGE) * 100;
      if(Math.hypot(a-100,b-100)>95)continue;
      mg.save();mg.beginPath();mg.arc(100,100,98,0,Math.PI*2);mg.clip();
      mg.strokeStyle = "rgba(255,190,0,.95)"; mg.fillStyle = "rgba(255,210,60,.25)"; mg.lineWidth = 2;
      mg.beginPath(); mg.arc(a, b, Math.max(6, (t.r / MINI_RANGE) * 100), 0, Math.PI * 2); mg.fill(); mg.stroke();
      mg.restore();
    }
    for (const [nx, nz, m, , kind] of quests().npcPositions()) {
      if(mode==="group"||(mode==="search" && m!=="?")||(mode==="tasks" && !m && kind!=="guide")) continue;
      let a = 100 + ((nx - x) / MINI_RANGE) * 100, b = 100 + ((nz - z) / MINI_RANGE) * 100;
      if (kind === "guide") {
        // 案内役のシオリさん: 緑の点と「i」
        if (Math.hypot(a - 100, b - 100) > 94) continue;
        mg.fillStyle = "#3c7a4d"; mg.strokeStyle = "#fff"; mg.lineWidth = 2;
        mg.beginPath(); mg.arc(a, b, 7, 0, Math.PI * 2); mg.fill(); mg.stroke();
        mg.fillStyle = "#fff"; mg.font = "bold 10px sans-serif"; mg.textAlign = "center"; mg.fillText("i", a, b + 3.5); mg.textAlign = "start";
        continue;
      }
      if (kind === "game") {
        // 対戦ゲームの係: 青い大きな点と「遊」
        if (Math.hypot(a - 100, b - 100) > 94) continue;
        mg.fillStyle = "#1f8fd6"; mg.strokeStyle = "#fff"; mg.lineWidth = 2;
        mg.beginPath(); mg.arc(a, b, 7, 0, Math.PI * 2); mg.fill(); mg.stroke();
        mg.fillStyle = "#fff"; mg.font = "bold 9px sans-serif"; mg.textAlign = "center"; mg.fillText("★", a, b + 3); mg.textAlign = "start";
        continue;
      }
      if (m === "?") {
        // 報告しに行く人: 緑の脈打つ輪。ミニマップの外なら、ふちに寄せて方向を示す
        const da = a - 100, db = b - 100, d = Math.hypot(da, db);
        if (d > 86) { a = 100 + da * 86 / d; b = 100 + db * 86 / d; }
        const pulse = 9 + Math.sin(performance.now() / 180) * 2;
        mg.strokeStyle = "#2f9e3a"; mg.lineWidth = 3; mg.fillStyle = "rgba(139,227,91,.45)";
        mg.beginPath(); mg.arc(a, b, pulse, 0, Math.PI * 2); mg.fill(); mg.stroke();
        mg.fillStyle = "#1d5e23"; mg.font = "bold 13px sans-serif"; mg.textAlign = "center"; mg.fillText(t("報告"), a, b - pulse - 3); mg.textAlign = "start";
        continue;
      }
      if (Math.hypot(a - 100, b - 100) > 94) continue;
      mg.fillStyle = "#b8740a"; mg.beginPath(); mg.arc(a, b, 5, 0, Math.PI * 2); mg.fill();
      if (m) { mg.fillStyle = "#3a2500"; mg.font = "bold 12px sans-serif"; mg.textAlign = "center"; mg.fillText(m === "!" ? "！" : "？", a, b - 7); mg.textAlign = "start"; }
    }
    // オンラインの他の人（青い点）
    if(mode==="walk"||mode==="group")for (const [px, pz] of net().positions()) {
      const a = 100 + ((px - x) / MINI_RANGE) * 100, b = 100 + ((pz - z) / MINI_RANGE) * 100;
      if (Math.hypot(a - 100, b - 100) > 96) continue;
      mg.fillStyle = "#1f6fd1"; mg.strokeStyle = "#fff"; mg.lineWidth = 2;
      mg.beginPath(); mg.arc(a, b, 5, 0, Math.PI * 2); mg.fill(); mg.stroke();
    }
    // 目印（ミニマップの外にあるときは、ふちに寄せてその方向を示す）
    for (const p of pins()) {
      let a = ((p.x - x) / MINI_RANGE) * 100, b = ((p.z - z) / MINI_RANGE) * 100;
      const d = Math.hypot(a, b);
      if (d > 88) { a *= 88 / d; b *= 88 / d; }
      drawPinMark(mg, 100 + a, 100 + b, p.color, 0.8, "");
    }
    const stop = walkTarget();
    if (stop) {
      const dx = (stop.x - x) / MINI_RANGE * 100, dz = (stop.z - z) / MINI_RANGE * 100;
      const scale = 1 / Math.max(1, Math.hypot(dx, dz) / 81);
      // 散歩コースの旗を共有の目印より手前に描き、地図の外でも方向が分かるようにする。
      drawPinMark(mg, 100 + dx * scale, 100 + dz * scale, "#a779e7", 1.1, "");
    }
    mg.save(); mg.translate(100, 100); mg.rotate(-yaw);
    mg.fillStyle = "#d33"; mg.beginPath(); mg.moveTo(0, -9); mg.lineTo(6, 6); mg.lineTo(0, 3); mg.lineTo(-6, 6); mg.closePath(); mg.fill();
    mg.restore();
    mg.fillStyle = "#333"; mg.font = "bold 12px sans-serif"; mg.fillText("N", 96, 14);
  }

  // 地図の上に目印（旗）を描く
  function drawPinMark(g, x, y, color, s, label) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = "#1c1d1b"; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -20); g.stroke();
    g.fillStyle = color; g.beginPath(); g.moveTo(0, -20); g.lineTo(13, -15); g.lineTo(0, -10); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#1c1d1b"; g.beginPath(); g.arc(0, 0, 2.2, 0, Math.PI * 2); g.fill();
    if (label) {
      g.font = "bold 11px sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
      const w = g.measureText(label).width + 8;
      g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(15, -22, w, 15);
      g.fillStyle = "#123c75"; g.fillText(label, 19, -14.5);
      g.textBaseline = "alphabetic";
    }
    g.restore();
  }

  // 試合には観察記録やクエストを重ねる前の地図だけを渡す。
  const terrain = { image:miniSrc.canvas, x:gx0, z:gz0, scale:2048/(gx1-gx0) };
  return { drawBase: drawMinimapBase, draw: drawMinimap, base: miniBase, drawPinMark, terrain, setMode };
}
