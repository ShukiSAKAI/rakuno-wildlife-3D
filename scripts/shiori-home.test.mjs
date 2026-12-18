import test from "node:test";
import assert from "node:assert/strict";
import { homeAction, homePage } from "../src/shiori/shiori-home.js";
import { createShioriNotes } from "../src/shiori/shiori-notes.js";

const home = overrides => homePage({
  pending:0, reported:true, reportReady:false, greeting:"おかえり！", esc:String, ...overrides
});

test("季節の手紙が届いたら先輩から直接開ける。未解放なら新着を案内する", () => {
  const letter=home({api:{seasonLetter:()=>"夏のお願い"}});
  assert.match(letter,/data-season/);
  assert.match(letter,/data-more[^>]*>[\s\S]*?相談/);
  assert.doesNotMatch(letter,/data-role="news"/);
  assert.match(home({api:{seasonLetter:()=>""}}),/data-role="news"/);
});

test("報告先を自動で決めず、写真、達成したお願い、散歩の順に案内する", () => {
  assert.equal(homeAction(2, true, true)[0], "data-notes");
  assert.equal(homeAction(0, true, true)[0], 'data-role="request"');
  assert.equal(homeAction(0, false, true)[0], "data-leave");
  assert.equal(homeAction(0, false, false)[0], "data-notes");
  assert.doesNotMatch(home({pending:2}), /data-note="report"/);
});

test("物語と対戦は本編の進み具合に合わせ、まだ出さないときはふりかえりとヒントを置く", () => {
  const early = home({});
  assert.doesNotMatch(early, /data-birch|data-desks/);
  assert.match(early, /data-role="review"/);
  assert.match(early, /data-role="next"/);
  const later = home({story:"先輩の野帳", desks:true});
  for (const key of ["data-birch", "data-desks", "data-diary", "data-more", "data-practice"]) {
    assert.equal(later.split(key).length, 2);
  }
});

test("今日の写真がなくても会話や野帳を開ける", () => {
  const menu = home({pick:null});
  assert.match(menu, /class="sh-chat"/);
  assert.match(menu, /data-diary/);
  assert.doesNotMatch(menu, /<img|undefined|null/);
});

const photo={id:73,name:"ツグミ",photo:"https://inaturalist-open-data.s3.amazonaws.com/photos/73/small.jpg",
  user:"observer",photoCredit:"no rights reserved",photoRestricted:false,obscured:false};
test("おすすめの写真、月、場所、撮影者と解説に同じ記録を使う", () => {
  const rec = {...photo,date:"2025-10-30"};
  const api = {
    walk:{ answers:{} }, photoAttrs:url => `src="${url}"`,
    place:o => { assert.equal(o,rec); return "C8号館付近"; },
    observationLink:o => "/record/"+o.id,
    fieldGuide:{entry:(o,quest) => {
      assert.equal(o,rec);
      assert.equal(quest,false);
      return `<button data-guide-id="${o.id}"></button>`;
    }},
  };
  const menu = home({api,pick:{name:rec.name,rec}});
  assert.ok(menu.includes(rec.photo));
  assert.match(menu,/ツグミ/);
  const {card} = createShioriNotes({api,esc:String});
  const detail = card(rec);
  assert.ok(detail.includes(rec.photo));
  assert.match(detail,/10月 · C8号館付近/);
  assert.match(detail,/observer<\/bdi> · .*CC0/);
  assert.ok(detail.includes('href="https://www.inaturalist.org/photos/73"'));
  assert.match(detail,/data-guide-id="73"/);
  assert.match(detail,/href="\/record\/73"/);
});

test("位置をずらした記録に最寄りの施設を表示しない", () => {
  const api = {walk:{answers:{}}, photoAttrs:()=>"", observationLink:()=>"", place:()=>assert.fail("場所を推測しない")};
  const {card} = createShioriNotes({api,esc:String});
  const html = card({...photo,moved:true});
  assert.match(html,/観察月不明 · 学内/);
  assert.doesNotMatch(html,/undefined|Invalid Date/);
  for(const flags of [{photoRestricted:true},{obscured:true},{geoprivacy:"private"},{photoCredit:""}]) {
    const rec={...photo,...flags};
    assert.equal(card(rec),"");
    assert.doesNotMatch(home({api,pick:{name:rec.name,rec}}),/<img/);
  }
});
