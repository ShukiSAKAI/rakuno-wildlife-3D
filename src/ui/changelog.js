import { referenceDialog } from "./reference-dialog.js";
import { icon } from "./icons.js";

// 更新履歴（CHANGELOG.md）を読み込み、スタート画面のバージョン表示とモーダルを動かす。
// 履歴の追加は CHANGELOG.md だけを更新すれば、画面のバージョン番号も自動で最新になる。

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// CHANGELOG.md の見出し・箇条書きをシンプルな HTML に変換する
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inList = false;
  const closeList = () => { if (inList) { out.push("</ul>"); inList = false; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^#\s+/.test(line)) continue; // ページタイトルはモーダルの見出しで出す
    if (/^##\s+/.test(line)) {
      closeList();
      out.push(`<h3>${esc(line.replace(/^##\s+/, ""))}</h3>`);
    } else if (/^###\s+/.test(line)) {
      closeList();
      out.push(`<h4>${esc(line.replace(/^###\s+/, ""))}</h4>`);
    } else if (/^\s*-\s+/.test(line)) {
      if (!inList) { out.push("<ul>"); inList = true; }
      const nested = /^\s{2,}-/.test(line);
      const text = line.replace(/^\s*-\s+/, "").replace(/`([^`]+)`/g, "<code>$1</code>");
      out.push(`<li${nested ? ' class="cl-sub"' : ""}>${esc(text).replace(/&lt;code&gt;(.*?)&lt;\/code&gt;/g, "<code>$1</code>")}</li>`);
    } else if (line.trim()) {
      closeList();
      out.push(`<p>${esc(line.trim())}</p>`);
    }
  }
  closeList();
  return out.join("");
}

export function updates(md){
  const [intro,...changes]=md.replace(/\r\n?/g,"\n").split(/^##[ \t]+/m);
  return {intro,changes:changes.map(entry=>{
    const [title,...lines]=entry.trim().split("\n");
    return {title,body:lines.join("\n")};
  })};
}

function installHistory(buttons){
  let data,reading,modal,open;
  function load(){
    if(data)return Promise.resolve(data);
    return reading??=fetch("./CHANGELOG.md",{cache:"no-cache"})
      .then(r=>r.ok?r.text():"").then(text=>{
        const parsed=updates(text);
        if(!parsed.changes.length)return;
        const version=parsed.changes[0].title.match(/^v\d+\.\d+\.\d+/);
        if(version)for(const b of buttons)b.querySelector("span").textContent=version[0];
        data=parsed;
        return data;
      }).catch(()=>{}).finally(()=>{reading=null;});
  }
  load();
  const clean=text=>text.normalize("NFKC").toLowerCase().replace(/\s+/g,"");
  function setup(){
    modal=document.createElement("dialog");
    modal.hidden=true;
    modal.id="changelog-modal";
    document.body.appendChild(modal);
    open=referenceDialog(modal,"cl","更新履歴","history",`
      <div class="cl-filter" hidden>
        <label>${icon("search")}<input type="search" aria-label="更新履歴を検索" placeholder="言葉や版で検索" maxlength="80"></label>
        <output aria-live="polite"></output>
      </div>
      <div class="reference-body cl-body" tabindex="0" id="cl-body"></div>`);
  }
  function render({intro,changes}){
    const body=modal.querySelector("#cl-body");
    const filter=modal.querySelector(".cl-filter");
    const input=filter.querySelector("input");
    const count=filter.querySelector("output");
    body.innerHTML=changes.map((change,i)=>{
      const preview=change.body.split("\n").find(l=>l.trim())?.replace(/^[#\s-]+/,"").replace(/`/g,"")||"";
      const heading=esc(change.title).replace(/（([^）]+)）$/,"<wbr><time>$1</time>");
      return `<details data-keep-original data-release><summary><b>${heading}</b>${i===0?"<em>最新</em>":""}
        <span>${esc(preview)}</span></summary>${renderMarkdown(change.body)}</details>`;
    }).join("")+`<details class="cl-about" data-keep-original><summary>バージョン番号の読み方</summary>${renderMarkdown(intro)}</details>
      <div class="cl-empty" hidden><p>当てはまる更新はありません。</p><button type="button">検索をやめる</button></div>`;
    const all=Array.from(body.querySelectorAll("[data-release]"));
    const index=changes.map(c=>clean(c.title+" "+c.body));
    const empty=body.querySelector(".cl-empty");
    const find=()=>{
      const terms=input.value.trim().split(/\s+/).map(clean);
      let n=0;
      all.forEach((item,i)=>{
        item.hidden=!terms.every(term=>index[i].includes(term));
        if(!item.hidden)n++;
        item.open=!item.hidden&&n===1;
      });
      count.textContent=n+"件";
      empty.hidden=n>0;
      body.querySelector(".cl-about").hidden=!!input.value.trim();
      body.scrollTop=0;
    };
    empty.querySelector("button").onclick=()=>{input.value="";find();input.focus();};
    input.oninput=find;
    filter.hidden=false;
    find();
  }
  async function show(button){
    if(!modal)setup();
    open(button);
    const body=modal.querySelector("#cl-body");
    if(body.querySelector("[data-release]")){
      const input=modal.querySelector("input");
      input.value="";input.oninput();
      return;
    }
    body.innerHTML='<p role="status">更新履歴を読み込んでいます。</p>';
    const content=await load();
    if(content)return render(content);
    body.innerHTML='<div class="cl-empty"><p role="status">更新履歴を読み込めませんでした。</p><button type="button">もう一度読み込む</button></div>';
    body.querySelector("button").onclick=()=>{modal.querySelector(".cl-close").focus();show(button);};
  }
  for(const b of buttons)b.addEventListener("click",()=>show(b));
}
if(typeof document!=="undefined"){
  const buttons=document.querySelectorAll(".ver-pill");
  if(buttons.length)installHistory(buttons);
}
