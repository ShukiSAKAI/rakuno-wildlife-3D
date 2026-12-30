// 散歩メニューにだけ、森と絵本の道具を使う。野帳や観察記録の写真は置き換えない。
import { illustration } from "./field-art.js";
import { icon } from "./icons.js";

const pictures = new Set(["book","map","quest","watch","play","friends","gear","settings","album","camera","diary"]);
export function menuArtwork(name) {
  if (!pictures.has(name)) return illustration(name);
  return `<img class="gp-icon" src="assets/illustrations/color-${name}.webp" alt="" draggable="false" decoding="async">`;
}

const scenes = {
  "guide-avenue": "avenue",
  "guide-walk": "way",
  "guide-forest": "glade",
  "guide-bulletin": "fields",
  "guide-autumn": "page",
};
export function menuScene(kind) {
  if (!Object.hasOwn(scenes,kind)) return "";
  return `<img src="assets/illustrations/panel-${scenes[kind]}.webp" alt="" draggable="false" decoding="async">`;
}

const captions = {
  map: ["行き先を選ぶ","地図・散歩コース"],
  book: ["野帳","写真と日記"],
  quest: ["お願いを聞く","依頼・掲示板"],
  watch: ["生き物を探す","観察・撮影"],
  play: ["ゲームで遊ぶ","クイズ・ビンゴ"],
  friends: ["一緒に歩く","仲間・班"],
  gear: ["身じたく","犬猫・着替え"],
  settings: ["設定","遊び方・季節・音"],
};

// しおりに載せるのは、今の散歩で開ける案内だけ。状態や進み具合は保存しない。
export function menuFront(groups, suggestion, escape) {
  const bookmark = suggestion ? `<button type="button" data-continue class="gp-bookmark">
    <span class="gp-print"><img src="assets/illustrations/menu-avenue.svg" alt="" draggable="false"></span>
    <span class="gp-next"><small>${escape(suggestion.title)}</small><b>${escape(suggestion.label)}</b></span>
  </button>` : "";
  const buttons = groups.map(([art,name,index]) => {
    const [title,note] = captions[art];
    const picture = art === "gear"
      ? `<span class="gp-pack" aria-hidden="true">${menuArtwork(art)}${illustration("Animalia")}</span>`
      : menuArtwork(art);
    return `<button type="button" data-group="${index}" class="gp-object">
      ${picture}<span class="gp-words"><b>${title}</b><small>${note}</small></span>
      <span class="gp-short">${name}</span>
    </button>`;
  }).join("");
  return `<div class="gp-top"><h2 id="gp-title">散歩メニュー</h2></div>
    <div class="gp-spread">${bookmark}<div class="gp-buttons">${buttons}</div></div>`;
}

export function menuFooter(touch, subpage) {
  const resume = `<button type="button" class="gp-resume" data-exit>${icon("walk")}散歩をつづける</button>`;
  if (touch) return `<div class="gp-bottom">${resume}</div>`;
  return `<div class="gp-bottom gp-keys">
    <span><kbd>↑↓←→</kbd> 選ぶ</span>${resume}
    <span>${subpage ? "<kbd>Esc</kbd> 目次へ" : "<kbd>Tab</kbd> 閉じる"}</span>
  </div>`;
}
