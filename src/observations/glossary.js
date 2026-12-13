// 232: ゲームに出る専門用語のミニ辞書。<button class="term" data-term="..."> を押すと短い説明が出る
const TERMS = {
  同定: "写真や特徴から、生き物の名前（種類）を調べて決めること。",
  要同定: "iNaturalist で、名前がまだ確かめられていない記録。ほかの人が名前を付けて意見がそろうと「研究用」になります。",
  研究用: "写真・日付・場所がそろい、名前を付けた人の3分の2より多くが同じ名前で一致した記録（2人以上）。研究に使えるデータとして共有されます。",
  カジュアル: "日付・場所・写真が足りない、飼われている・植えられている、などの理由で「研究用」にならない記録。",
  亜種: "同じ種の中で、すむ地域などによって形や色にちがいがあるまとまり。",
  外来種: "人の活動によって、もともといなかった地域に持ちこまれた生き物。",
  学名: "世界共通の生き物の名前。ラテン語の形で書きます。",
};
const escAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 文の中に置く、押せる用語
export const term = (word, label = word) => `<button type="button" class="term" data-term="${escAttr(word)}">${escAttr(label)}</button>`;

// 用語の一覧（記録タブなどに置く）
export const glossaryHtml = () => `<details class="fb-terms"><summary>ことばの説明</summary><dl>${
  Object.entries(TERMS).map(([w, d]) => `<dt>${escAttr(w)}</dt><dd>${escAttr(d)}</dd>`).join("")}</dl></details>`;

let pop = null;
const closePop = () => { pop?.remove(); pop = null; };
document.addEventListener("click", (e) => {
  const b = e.target.closest?.(".term");
  if (!b) { if (pop && !pop.contains(e.target)) closePop(); return; }
  e.stopPropagation(); e.preventDefault();
  const word = b.dataset.term;
  if (pop?.dataset.term === word) { closePop(); return; }
  closePop();
  pop = document.createElement("div");
  pop.className = "term-pop"; pop.setAttribute("role", "note"); pop.dataset.term = word;
  pop.innerHTML = `<b>${escAttr(word)}</b> ${escAttr(TERMS[word] || "")}`;
  document.body.append(pop);
  const r = b.getBoundingClientRect();
  pop.style.left = `${Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left))}px`;
  pop.style.top = `${r.bottom + 6 + pop.offsetHeight > innerHeight ? r.top - pop.offsetHeight - 6 : r.bottom + 6}px`;
}, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && pop) { e.stopPropagation(); closePop(); } }, true);
document.addEventListener("scroll", () => closePop(), true);
