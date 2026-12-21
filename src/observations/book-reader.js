import {writeProgress} from "../progress/write.js";
import { icon } from "../ui/icons.js";
import { dateInJapan } from "../exploration/records.js";

// 目次から開く「続き」を日本時間の日付とともに保存。個人情報や班の画面、仮の展示は残さない。
export const dayInJapan = (time = Date.now()) => dateInJapan(time);
const readKey = "rakuno-reader-v1";
const views = ["album","guide","list","family","missing"];
export function createReader(store) {
  let data = {};
  try { data = JSON.parse(store.getItem(readKey)) || {}; } catch { /* 端末への保存が許可されていない */ }
  if (!data || typeof data !== "object" || Array.isArray(data)) data = {};
  const save = () => writeProgress({[readKey]:JSON.stringify(data)},store);
  const reader = {
    view: views.includes(data.view) ? data.view : "album",
    hint: data.hint === true,
    index: 0,
    last: data.last,
    seen: new Set(Array.isArray(data.seen) ? data.seen : []),
    visit(section) {
      if (data.day === dayInJapan() && (section==="cover" || data.last===section)) return;
      data.day=dayInJapan();
      if (section!=="cover") data.last = reader.last = section;
      save();
    },
    today: () => data.day === dayInJapan(),
    setView(view, hint=reader.hint) {
      if (!views.includes(view)) return;
      data.view = reader.view = view;
      data.hint = reader.hint = hint;
      reader.index=0;
      save();
    },
    mark(name) {
      if (reader.seen.has(name)) return;
      reader.seen.add(name);
      data.seen = [...reader.seen];
      save();
    },
    controls() {
      const tabs = views.map((v,i) => `<button type="button" data-layout="${v}" aria-pressed="${v===reader.view}">${["写真","図鑑","一覧","分類","未登録"][i]}</button>`);
      return `<div class="reader-tabs" role="group" aria-label="写真図鑑の見かた">${tabs.join("")}</div>${reader.view==="missing" ?
        `<div class="reader-tabs reader-search-mode" role="group" aria-label="探し方"><button type="button" data-hint="0" aria-pressed="${!reader.hint}">${icon("photo")} 写真で探す</button><button type="button" data-hint="1" aria-pressed="${reader.hint}">${icon("search")} ヒントで探す</button></div>
        <p class="reader-note">最初の一枚は、お願いを受けて報告すると野帳に残せます。</p>` : ""}`;
    },
  };
  return reader;
}

// 画面外の写真・ボタンを数千個作らない。前後からページを選べるようにする。
export function pageOf(items, index=0, size=24) {
  const count = Math.ceil(items.length/size);
  const page = Number.isSafeInteger(index) ? Math.max(0,Math.min(index,count-1)) : 0;
  const start = page*size;
  const rows = items.slice(start,start+size);
  const pager = count<2 ? "" : `<div class="reader-pager">
    <button type="button" data-sheet="${page-1}" ${page?"":"disabled"}>前へ</button>
    <select data-sheet aria-label="ページを選ぶ">${Array.from({length:count},(_,i)=>`<option value="${i}" ${page===i?"selected":""}>${i+1} / ${count} 頁</option>`).join("")}</select>
    <button type="button" data-sheet="${page+1}" ${page===count-1?"disabled":""}>次へ</button></div>`;
  return {rows, pager, page};
}
export function wirePager(el, turn) {
  for (const b of el.querySelectorAll("[data-sheet]")) {
    if (b.tagName==="SELECT") b.onchange=()=>turn(+b.value);
    else b.onclick=()=>turn(+b.dataset.sheet);
  }
}

// 新しい公開記録の一覧から外れた種類も、登録済みなら野帳の一種として残す。
// 分子と分母を同じ集合で数え、分類別の合計と「すべて」の数字もそろえる。
export function collectionCounts(catalog, book, groupOf) {
  const groups = Object.create(null);
  const entry = group => groups[group] ??= { found:0, total:0 };
  for (const group of catalog.values()) entry(group).total++;
  let total = catalog.size;
  const registered = Object.keys(book);
  for (const name of registered) {
    const row = entry(catalog.get(name) ?? groupOf(name));
    row.found++;
    if (!catalog.has(name)) { row.total++; total++; }
  }
  return { groups, found:registered.length, total };
}

// 集計と保存には全登録を残し、外に出す種名だけを現在の表示条件で絞り込む。
export function reportEntries(book, visible, masked) {
  return Object.entries(book)
    .filter(([name]) => visible(name) && !masked.has(name))
    .sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
}
