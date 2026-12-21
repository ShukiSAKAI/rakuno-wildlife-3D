import { icon,illustratedIcon } from "../ui/icons.js";
import { esc,photoSource,clueSource,credits } from "../exploration/elements.js";
import { AREA_NAMES,areaIndex,photoLicense,monthOf,validDay,dateInJapan,weekStart } from "../exploration/records.js";
import { volumes,seasonIndex } from "../progress/field-index.js";
import { leafLabels } from "./field-shelf.js";
import { getLanguage, speciesName, t } from "../locale/i18n.js";

function shuffled(items,random) {
  const a=[...items];
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function candidates(j,visible,mode,group="") {
  return j.index.list.filter(o=>visible(o.name) && j.available(o) &&
    (!group || j.index.volumesByName.get(o.name)===group) &&
    (mode!=="review" || j.data.review[o.id]) && (mode!=="crop" || photoLicense(o)?.label==="CC0"));
}

// 同じ月を優先し、なければ同じ季節から。日時は現実の日本時間。
export function seasonReview(selected,now=Date.now()){
  const month=+dateInJapan(now).slice(5,7);
  const rows=selected.filter(o=>photoLicense(o)&&seasonIndex(monthOf(o))===seasonIndex(month)&&validDay(o.date,now));
  const same=rows.filter(o=>monthOf(o)===month);
  const pool=same.length?same:rows;
  if(pool.length)return pool[Math.floor(Date.parse(weekStart(now))/604800000)%pool.length];
}

// 収集した写真だけを出題。選択肢にまだ本人が知らない種名は入れない。
export function practice(j,visible,mode,group="",id=0,random=Math.random) {
  const available=candidates(j,visible,mode,group);
  if(mode==="season"){
    const one=seasonReview(available);
    return {queue:one?[{id:one.id,options:[]}]:[],mode:"hide",group,i:0,correct:0};
  }
  const ordered=id?available.filter(o=>o.id===id):shuffled(available,random);
  const names=mode==="hide"?[]:[...new Set(candidates(j,visible,"all").map(o=>o.name))];
  const queue=[],asked=new Set();
  for (const o of ordered) {
    if(asked.has(o.name) && mode!=="review")continue;
    const own=j.index.volumesByName.get(o.name);
    const others=shuffled(names.filter(n=>n!==o.name),random);
    others.sort((a,b)=>(j.index.volumesByName.get(b)===own)-(j.index.volumesByName.get(a)===own));
    const options=others.length && mode!=="hide"?shuffled([o.name,...others.slice(0,3)],random):[];
    queue.push({id:o.id,options});
    asked.add(o.name);
    if(queue.length===5)break;
  }
  return {queue,mode,group,i:0,correct:0};
}
export function answer(j,session,result) {
  const question=session.queue[session.i],o=j.index.byId.get(question?.id);
  if(!j.available(o) || question.done || typeof result!=="boolean")return false;
  question.done=true; question.right=result;
  if(result){
    session.correct++;
    j.data.learned[o.id]=(j.data.learned[o.id]||0)+1;
    delete j.data.review[o.id];
  } else j.data.review[o.id]=(j.data.review[o.id]||0)+1;
  j.change();
  return true;
}
// 和名は採点・保存のキーとして保ち、選択肢と答え合わせでは同じ表示名を使う。
function captionFor(o) {
  if (getLanguage()==="ja") return o.name;
  const label=speciesName(o);
  return label===t("観察された生き物") ? o.name : label;
}
function choiceNames(j,o,names) {
  if (!names.length || getLanguage()==="ja") return names;
  const records=names.map(name=>name===o.name ? o : j.index.byName.get(name)?.[0] ?? {name});
  const labels=records.map(captionFor);
  // 別の種に同じ通称がある場合は、区別できる名前にそろえる。
  if (new Set(labels).size===labels.length) return labels;
  const scientific=records.map((r,i)=>r.sci||labels[i]);
  return new Set(scientific).size===names.length ? scientific : names;
}
function questionLabels(j,o,q) {
  const labels=choiceNames(j,o,q.options);
  const shown=name=>labels[q.options.indexOf(name)] ?? (name===o.name ? captionFor(o) : name);
  return {labels,shown};
}
const prompt = (mode,title,n,ic) => `<button type="button" class="fl-link" data-drill="${mode}" ${!n?"disabled":""}>${illustratedIcon(ic)}<span>${esc(title)}</span>
  <small>${n}枚</small></button>`;
export function reviewPage(j,visible,s,group,ask) {
  if (!s?.queue.length) {
    const all=candidates(j,visible,"all");
    const selected=group?all.filter(o=>j.index.volumesByName.get(o.name)===group):all;
    const n=selected.length;
    // 出題できる中から、違う種類の写真を三枚まで。ヒントに種名は含めない。
    const examples=[];
    for(const o of selected){
      if(!examples.some(p=>p.name===o.name) && photoLicense(o))examples.push(o);
      if(examples.length===3)break;
    }
    return `<div class="fl-shelf fl-review">
      <header class="fl-study-intro">
        <div>
          <h3>${illustratedIcon("telescope")}どの子か覚えてる？</h3>
          ${n?`<p>シオリさんと復習。1回5問まで。</p>`:""}
        </div>
        ${examples.length?`<div class="fl-specimens" aria-hidden="true">${examples.map(o=>
          `<span class="fl-recall-photo">${icon("photo")}<img src="${esc(o.photo)}" alt=""></span>`).join("")}</div>`:""}
      </header>
      ${all.length?`<label>分類を選ぶ　<select data-review-group>
        <option value="">全分冊</option>${Object.entries(volumes)
          .filter(([k])=>all.some(o=>j.index.volumesByName.get(o.name)===k))
          .map(([k,n])=>`<option value="${k}" ${group===k?"selected":""}>${esc(n)}</option>`).join("")}</select></label>
        ${seasonReview(selected)?prompt("season","今の季節の一枚を思い出す",1,"leaf"):""}
        ${prompt("quiz","写真から名前を選ぶ",n,"photo")}
        ${prompt("hide","名前を隠して思い出す",n,"book")}
        ${prompt("crop","一部分だけで見分ける",candidates(j,visible,"crop",group).length,"search")}
        ${prompt("review","もう一度練習する",candidates(j,visible,"review",group).length,"back")}
        <p>候補の名前が一つのときは、自分で答えを思い浮かべてね。一部を拡大するのは加工できる写真だけです。</p>`:
        `<p>まずは近くの写真を開いて、お願いを報告しよう。集めた一枚から練習できます。</p>`}
        <button type="button" class="fl-link" data-ledger="study">${illustratedIcon("telescope")} 二枚を並べて見比べる</button>
      ${credits(examples)}
    </div>`;
  }
  const q=s.queue[s.i];
  if (!q) {
    const taken=s.queue.filter(q=>q.done);
    const recalled=taken.map(item=>({item,o:j.index.byId.get(item.id)}))
      .filter(({o})=>o&&visible(o.name)&&j.available(o));
    return `<section class="fl-shelf fl-review"><h3>${illustratedIcon("medal")}${taken.length?`きょう思い出した名前　${s.correct} / ${taken.length}`:"写真を選び直そう"}</h3>
      ${taken.some(item=>!item.right)?"<p>迷った写真は「もう一度練習する」に残したよ。</p>":""}
      ${recalled.map(({o,item})=>`<button type="button" class="fb-card fl-link" data-name="${esc(o.name)}">
        <span class="fl-recall-photo">${icon("photo")}<img src="${esc(o.photo)}" alt=""></span>
        <b translate="no">${esc(questionLabels(j,o,item).shown(o.name))}</b><small>${item.right?"できた":"もう一度"}</small></button>`).join("")}
      ${credits(recalled.map(({o})=>o))}
      <button type="button" data-drill="reset" class="fl-link">${icon("back")} 練習を選び直す</button></section>`;
  }
  const o=j.index.byId.get(q.id);
  if(!j.available(o)||!visible(o.name))return '<button type="button" class="fl-link" data-drill="reset">写真を選び直す</button>';
  const crop=s.mode==="crop"&&!q.whole&&!q.done;
  const self=!q.options.length;
  const {labels,shown}=questionLabels(j,o,q);
  return `<section class="fl-shelf fl-review">
    <p class="fl-question"><span>第${s.i+1}問 / ${s.queue.length}</span>　${q.done?(q.right?"思い出せたね":"復習の一枚に残したよ"):"この生き物の名前は？"}</p>
    <figure><div class="fl-image ${crop?"fl-crop":""}"><img src="${esc(o.photo)}" alt="学内の写真"></div>
      <figcaption>${q.shown||q.done ? photoSource(o) : clueSource(o,crop)}</figcaption></figure>
    <p hidden data-unavailable role="status">写真を読み込めませんでした。<button type="button" data-drill="retry">再読込</button></p>
    ${crop?`<button type="button" class="fl-link" data-drill="whole">${icon("photo")} 全体を見る</button>`:""}
    ${q.shown||q.done?`<h3 translate="no">${esc(shown(o.name))}</h3><p>${esc(o.date)}　<span>${AREA_NAMES[areaIndex(o)]}の記録</span>　<span>${leafLabels[j.state(o.name)]}</span></p>
      ${q.wrong?`<p>選んだ名前　<bdi translate="no">${esc(shown(q.wrong))}</bdi></p>`:""}`:""}
    ${q.done?`${ask?.(o,false)||""}
      <button type="button" class="fl-link fl-main" data-drill="next">${s.i+1===s.queue.length?"振り返る":"次の一枚へ"}</button>`:
      `<div class="fl-options">${self?q.shown?
      `<button type="button" data-drill="yes">思い出せた</button><button type="button" data-drill="no">もう一度練習</button>`:
      `<button type="button" data-drill="show">名前を見る</button>`:
      labels.map((n,i)=>`<button type="button" data-answer="${i}" translate="no">${esc(n)}</button>`).join("")}</div>
      <button type="button" class="fl-pass" data-drill="next">この写真を飛ばす</button>`}
    </section>`;
}
