import {esc,credit,photo,clueSource} from "../exploration/elements.js";
import {discreet} from "../exploration/annual-calendar.js";
import {monthOf} from "../exploration/records.js";
import {district,districts,habitats} from "../map/districts.js";
import {seasonIndex,seasons} from "../progress/field-index.js";
import {icon} from "../ui/icons.js";
import {monthName,t} from "../locale/i18n.js";

// 現地に向けた手がかりはゲームで選んだ季節や目印の移動先とは分ける。
export const tripLocation=o=>!o.moved&&!o.obscured&&!o.photoRestricted&&!discreet(o.name);
export function tripInfo(records,atlas,month) {
  const frequency=new Map(),months=new Set(),places=new Set();
  let now=0;
  for(const o of records) {
    const m=monthOf(o);
    if(m)months.add(m);
    if(m===month)now++;
    if(!tripLocation(o))continue;
    const row=atlas.details.get(o.id);
    if(!row)continue;
    if(habitats[row.place])places.add(habitats[row.place]);
    const key=row.zone;
    const pair=frequency.get(key)||{id:key,current:0,count:0};
    if(m===month)pair.current++;
    pair.count++;frequency.set(key,pair);
  }
  const zones=[...frequency.values()].sort((a,b)=>b.current-a.current||b.count-a.count);
  return {now,months:[...months].sort((a,b)=>a-b),places:[...places],zones};
}

// 「同じ辺り」の候補は同じ月であることも確認する。記録が少ないときに範囲を勝手に広げない。
export function neighbors(saved,records,atlas,month,allowed) {
  const exclude=new Set(saved),around=new Set(),found=[];
  for(const name of saved) {
    if(discreet(name))continue;
    const trip=tripInfo(records(name),atlas,month);
    for(const d of trip.zones)if(!trip.now||d.current)around.add(d.id);
  }
  for(const id of around)for (const o of atlas.byArea.get(id)||[]) {
    if(monthOf(o)!==month||!tripLocation(o)||exclude.has(o.name)||!allowed(o))continue;
    found.push({o,id});exclude.add(o.name);
    if(found.length===3)return found;
  }
  return found;
}
const monthText=months=>months.length===12?t("すべての月"):months.map(monthName).join("・");
const placeText=zones=>zones.slice(0,3).map(d=>district(d.id)?.short).filter(Boolean).map(name=>t(name)).join("・");
function seasonLabel(months){
  return [...new Set(months.map(seasonIndex))].sort().map(i=>t(seasons[i])).join("・");
}
export function fieldHints({name,record,trip,remaining,registered,asked,mayOpen,known,take,desk,mayMap,canSee,done}) {
  const months=monthText(trip.months);
  const broad=discreet(name),location=!broad&&mayMap&&placeText(trip.zones);
  const clues=[seasonLabel(trip.months),...(broad?[]:trip.places.slice(0,2))].filter(Boolean);
  return `<section class="fi-clues">
    <h4>${icon("compass")} ${registered?remaining?"次の一枚へ":"集めた一枚をたどる":"探す手がかり"}</h4>
    <p>${clues.map(clue=>t(clue)).join("　")}${remaining?`　${t("未収集")} <b>${remaining}件</b>`:""}</p>
    ${months?`<small>${t("過去の観察月　{months}",{months})}</small>`:""}
    ${broad?"<p>詳しい場所は案内していません。道からそっと観察しよう。</p>":location?`<p>${location}</p>`:""}
    ${desk?`<small>${t(asked?"依頼人":"相談先")}　${esc(desk)}</small>`:""}
    ${registered?"":`<p>${done?"報告すると図鑑に登録できます。":asked?"クエストを開くと、手がかりを読み返せます。":take?"見つけた一枚を使ってお願いを受けられます。":"近くで写真を開き、お願いを受けて報告しよう。"}</p>`}
    <div class="fi-buttons">
      ${location?`<button type="button" class="fb-map" data-trip-map="${esc(name)}">${icon("map")} ${registered?"学内の分布を見る":"探しに行く"}</button>`:
        broad?"":`<button type="button" data-land="districts">${icon("map")} エリアを選ぶ</button>`}
      ${take?`<button type="button" data-claim="${record.id}">${icon("quest")} この一枚で受ける</button>`:""}
      ${!registered&&mayOpen?`<button type="button" data-trip-quests>${icon("quest")} ${done?"報告先を見る":"クエスト"}</button>`:""}
      ${known&&canSee?`<button type="button" data-trip-picture="${record.id}">${icon("photo")} 写真を開く</button>`:""}
    </div>
  </section>`;
}

const step=(command,key,frame,label,hint)=>`<button type="button" data-${command}="${key}">
  <img src="assets/ui/land-${frame}.webp" alt="" loading="lazy">
  <span><b>${label}</b><small>${hint}</small></span>${icon("back")}</button>`;
export function travelLinks(atlas,count,month) {
  return `<section class="fi-directory"><h4>${icon("walk")} 次の散歩</h4>
    ${step("land","districts","pond","学内の地図",`歩いた場所　${Object.keys(atlas.data.visits).length} / ${districts.length}`)}
    ${step("land","time","south",month+"月の手がかり","この月に記録がある場所を探す")}
    <details><summary>${icon("compass")} 散歩コースを選ぶ</summary>
    ${step("course","birches","birch","白樺並木","白い幹の模様を見比べる")}
    ${step("course","campus","hall","学内の小径","木立と芝生で見つかるものの違いは？")}
    ${step("course","forest","green","森の散策路","枝の下と道のふち、明るさが変わる場所へ")}
    </details>
    <p>${count>=15?"双眼鏡で下見してから、写真に近づいて開こう。":count>=5?"地図の「探す条件」で、未登録の種と未収集の写真を分けて探せます。":"歩いた場所の地図には、鳥や虫、植物の分布が浮かびます。"}</p>
  </section>`;
}

export function outingCard({name,label,record,trip,month,dates,known,saved,registered,mayMap}) {
  const broad=discreet(name);
  const months=monthText(trip.months),where=broad?"詳しい場所は案内していません。":placeText(trip.zones);
  const active=trip.now>0;
  return `<li class="fi-item">
    <div class="fi-pick">
      ${broad?'<div class="go-record">':`<button type="button" class="go-record" data-name="${esc(name)}">`}
        ${photo(record)}
        <span><b>${esc(label)}</b>
        ${where?`<small>${where}</small>`:""}
        ${months?`<small>${months}</small>`:""}
          ${active?`<em>過去の${month}月　${trip.now}件</em>`:""}</span>${broad?"</div>":"</button>"}
      ${saved?`<button type="button" class="go-del" data-n="${esc(name)}">外す</button>`:
        `<button type="button" class="go-add" data-n="${esc(name)}">${icon("plus")} 追加</button>`}
    </div>
    ${record?.photo?(broad?clueSource(record):credit(record)):""}
    ${saved?`<div class="fi-tools">
      ${mayMap&&!broad?`<button type="button" data-trip-map="${esc(name)}">${icon("map")} 地図</button>`:""}
      ${record?`<button type="button" data-noted="${record.id}">${icon("book")} ${dates.length?"観察　"+esc(dates[0].replaceAll("-","/")):"現地で見た日を記す"}</button>`:""}
      ${!registered&&!broad?`<button type="button" data-trace="${esc(name)}">${icon("search")} ${known?"報告先":"ゲームで探す"}</button>`:""}
    </div>`:""}
  </li>`;
}
export function outdoors(month,n) {
  return `<div class="fi-intro"><h3>${icon("leaf")} ${month}月の見に行くリスト</h3>
    <p>${n?`リストの<b>${n}種</b>は、過去にも${month}月の記録があります。`:"学内で記録された月や環境を参考にしてみよう。"}今も同じ場所にいるとは限りません。</p>
    <details><summary>${icon("check")} 外に出る前に</summary>
    <p>歩きやすい靴、飲み物、メモと鉛筆を用意しよう。鳥を探す日は双眼鏡もあると便利です。</p>
    <p>立ち入りの案内を優先し、畑や牛舎へは入らず道から観察しよう。鳥の巣や珍しい生き物の詳しい場所は広めないでね。</p>
    <p>ここに書いた日は、この端末の自分用のメモです。</p></details>
  </div>`;
}
