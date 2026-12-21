// 出典・ライセンスの一覧。下のバーの「出典・ライセンス」ボタンで開く。
// 下のバーには全部が収まらないので、ここにまとめる。アイコンの一覧は icons.js から自動で作る。
import { ICONS } from "./icons.js";
import { illustration } from "./field-art.js";
import { referenceDialog } from "./reference-dialog.js";

const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const CC_BY = link("https://creativecommons.org/licenses/by/4.0/deed.ja", "CC BY 4.0");
const CC0 = link("https://creativecommons.org/publicdomain/zero/1.0/deed.ja", "CC0 1.0");

const ITEMS = [
  ["音楽", `${link("https://bgmer.net/", "BGMer")}（陽気な週末、ひよこの冒険、遠くの景色、何年経っても、母なる海へ、るんるんしたごしらえ、きみだけのぼうけん）`],
  ["音楽", `${link("https://opentracks.com/", "OpenTracks")}。蒲鉾さちこ（2つの世界、2つの夏、静かな夜長に、秋雨と共に、Calming seaside）、こばっと（小鳥たちの遊び時間）、マニーラ（霧雨の森）、Yu Hayashi（Snowflake Chocolates）。<span>音源を取り出して、ゲームとは別の用途で使うことは禁止されています。</span>`],
  ["観察データ・写真", `${link("https://www.inaturalist.org/projects/biodiversity-of-rakuno-gakuen-university-hokkaido-japan", "iNaturalist 酪農学園大学の生き物マップ")}。<span>写真の著作権は各撮影者にあります。CC ライセンス付きの写真のみ表示し、撮影者とライセンスは観察の詳細に記載します。</span>`],
  ["分類群の名称", `${link("https://www.inaturalist.org/pages/developers", "iNaturalist API")}。<span>各言語の名称は iNaturalist に登録されたものを使用しています。</span>`],
  ["地図", `© ${link("https://www.openstreetmap.org/copyright", "OpenStreetMap contributors")}（ODbL）`],
  ["全体図の背景", `© ${link("https://www.openstreetmap.org/copyright", "OpenStreetMap contributors")}（ODbL）／${link("https://maps.gsi.go.jp/development/ichiran.html", "地理院タイル")}（淡色地図・標準地図・全国最新写真）`],
  ["全体図の表示", `${link("https://maplibre.org/", "MapLibre GL JS")}（BSD 3-Clause License）`],
  ["アイヌの衣服・小物の参考資料", `${link("https://archives.nam.go.jp/DB/detail?cls=material&pkey=H30-1-27", "国立アイヌ民族博物館「アットゥㇱ」")}／${link("https://ainu-upopoy.go.jp/ainu-culture-portal/ainu_tk/", "ウポポイ「アイヌ文化学習トランク」")}／${link("https://www.museum-obihiro.jp/riwka/culture/05", "帯広百年記念館「衣服とかざり」")}`],
  ["標高", `${link("https://maps.gsi.go.jp/development/ichiran.html", "国土地理院")}の標高タイルを加工して作成。道路や斜面の高さはゲーム用に調整しています。`],
  ["建物・道", `酪農学園大学が公開した${link("https://www.rakuno.ac.jp/uploads/2025/12/campus_map.pdf","2025年")}と${link("https://media.rakuno.ac/wp-content/uploads/2026/04/01093559/facility_map_01.pdf","2026年の構内図")}、${link("https://maps.gsi.go.jp/development/ichiran.html","国土地理院の空中写真")}、現地の情報をもとに、校舎の配置や道を見直しました。南西の圃場は2026年の衛星画像とも照らし合わせました。建物の高さや外観、跡地の様子には推定を含みます。<span>新牛舎は大学の${link("https://www.rakuno.ac.jp/51991.html","工事報告")}をもとに、2026年11月ごろの建設中の姿を描いています。</span><span>正門と希望の塔は、大学が紹介する${link("https://www.rakuno.ac.jp/36033.html","「狭き門」")}と${link("https://www.rakuno.ac.jp/themes/wordplate/assets/files/basis_pdf_01.pdf#page=67","『建学原論』")}を参考に作りました。</span>`],
  ["木の高さ", `木の高さの目安は、2019年5月の衛星画像から推定した値です。5m四方ごとに集計し、2026年の緑の広がりに合わせて木の位置や高さを調整しました。<span>Meta and World Resources Institute (WRI), 2026. ${link("https://registry.opendata.aws/dataforgood-fb-forestsv2/", "Version 2 High Resolution Canopy Height Maps (CHMv2)")}（${CC_BY}）。Source imagery for CHM © 2016 Vantor. Accessed 20 December 2026.</span>`],
  ["学内の樹木", `Sentinel-2 の衛星画像と ${link("https://doi.org/10.5281/zenodo.7254221", "ESA WorldCover 2021 v200")}（Zanaga ほか、2022年、${CC_BY}）をもとに、林の範囲と季節ごとの緑の残り方を推定しました。木の種類や本数、1本ごとの位置はゲーム用に設定しています。<span>Contains modified Copernicus Sentinel data 2025, 2026. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.</span>`],
  ["牧草地・畑・運動施設・駐車場", `${link("https://maps.gsi.go.jp/development/ichiran.html", "国土地理院")}の空中写真を参考に作成。柵の高さや出入口の位置、駐車台数はゲーム用に調整しています。`],
  ["アイコン", `${link("https://www.streamlinehq.com/", "Streamline")}（${CC_BY}）。${link("https://iconify.design/", "Iconify")} から取り出し、色と大きさを変えて使っています。`],
  ["森の樹木モデル", `Forest Trees and Woodland Plants と Silver Fir Mature（${CC0}）。散策路の景色に合わせて、高さ・幅・色と季節ごとの表示を調整しています。`],
  ["森の樹木モデル", `${link("https://vinish.dev/free-3d-models/broadleaf-trees", "Elm Tree と Magnolia Tree")}、作者 vinish.dev（${CC_BY}）。高さ・幅・色を変え、季節に合わせて葉を切り替えています。描画に使わない幹の凹凸用の画像と接線データを省きました。`],
  ["動物・生き物の絵", `${link("https://icooon-mono.com/", "ICOOON MONO")}（© TopeconHeroes、${link("https://icooon-mono.com/license/", "利用規約")}）。小さな画像にして、色を変えて使っています（素材の再配布にならないよう、このページから元の素材は取り出せない形にしています）。`],
  ["書体", `Zen Maru Gothic（The Zen Maru Gothic Project Authors、2021年）　${link("./assets/fonts/ZenMaruGothic-OFL.txt","SIL Open Font License 1.1")}`],
  ["書体", `Zen Kaku Gothic New（The Zen Kaku Gothic Project Authors、2022年）　${link("./assets/fonts/ZenKakuGothicNew-OFL.txt","SIL Open Font License 1.1")}`],
  ["3D の表示", `${link("https://threejs.org/", "three.js")}（MIT License）`],
];

// 出どころ（例: streamline-flex）→ シリーズの名前
const SETS = {
  "streamline": "Streamline", "streamline-flex": "Flex", "streamline-ultimate": "Ultimate",
};

const el = document.getElementById("licenses");
const btn = document.getElementById("credits-btn");
if (el && btn) {
  // 項目を省略せず、見出しから同じ巻物の該当箇所まで移動する。
  const chapters=[
    ["観察と地図","map",["観察データ・写真","分類群の名称","地図","全体図の背景","全体図の表示","標高","建物・道","木の高さ","学内の樹木","牧草地・畑・運動施設・駐車場"]],
    ["風景と生き物","songbird",["森の樹木モデル","動物・生き物の絵","アイヌの衣服・小物の参考資料","3D の表示"]],
    ["音楽と書体","book",["音楽","書体"]],
    ["アイコン","palette",["アイコン"]],
  ];
  let open;
  function build(){
    const icons=Object.values(ICONS).map(([w,h,body,src])=>{
      const [set,id]=src.split(":");
      return `<li title="${src}"><svg class="ic" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg><span>${id}<small>${SETS[set]||set}</small></span></li>`;
    }).join("");
    const rows=chapters.map(()=>[]);
    for(const [k,v] of ITEMS){
      const i=chapters.findIndex(([, ,names])=>names.includes(k));
      rows[Math.max(0,i)].push(`<dt>${k}</dt><dd>${v}</dd>`);
    }
    const nav=chapters.map(([title,mark],i)=>`<button type="button" data-credit="${i}">${illustration(mark)}${title}</button>`).join("");
    const sections=chapters.map(([title,mark],i)=>`<section>
      <h3 id="credit-${i}" tabindex="-1">${illustration(mark)}${title}</h3>
      <dl data-keep-original>${rows[i].join("")}</dl>
    </section>`).join("");
    open=referenceDialog(el,"li","出典・ライセンス","notes",`<nav aria-label="出典の見出し">${nav}</nav>
      <div class="reference-body" tabindex="0">${sections}
        <h3 data-keep-original>使っているアイコン（Streamline、${CC_BY}）</h3>
        <ul class="li-icons" data-keep-original>${icons}</ul>
      </div>`);
    const scroller=el.querySelector(".reference-body");
    const links=Array.from(el.querySelectorAll("[data-credit]"));
    const titles=Array.from(el.querySelectorAll("[id^=credit-]"));
    function update(){
      const top=scroller.getBoundingClientRect().top+14;
      const active=titles.findLastIndex(h=>h.getBoundingClientRect().top<=top);
      links.forEach((b,i)=>b.setAttribute("aria-current",i===Math.max(0,active)?"location":"false"));
    }
    for(const [i,button] of links.entries()){
      button.onclick=()=>{
        const target=titles[i];
        target.scrollIntoView({block:"start",behavior:"instant"});
        target.focus({preventScroll:true});
        update();
      };
    }
    scroller.onscroll=update;
    update();
  }
  btn.addEventListener("click",e=>{
    e.stopPropagation();
    if(!open)build();
    open(btn);
    el.querySelector(".reference-body").onscroll();
  });
}
