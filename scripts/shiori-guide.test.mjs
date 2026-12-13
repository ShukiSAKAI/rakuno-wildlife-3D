import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createGuideIndex, validatePublishedGuide } from "../src/shiori/shiori-guide.js";

const sample = { id: 1, name: "A", photo: "a.jpg" };
const left = { ...sample, id: 2 };
const right = { id: 3, name: "B", photo: "b.jpg" };
const obs = [sample, left, right];
const find = { species:"A", topic:"find", text:"x", questText:"y", status:"published" };
const compare = { ...find, topic:"compare", photos:[2,3], other:"B" };

test("公開用のファイルには掲載を確認した話題だけを入れる", async () => {
  const file = new URL("../data/shiori-guide.json", import.meta.url);
  const entries = JSON.parse(await readFile(file, "utf8"));
  assert.equal(validatePublishedGuide(entries), true);
  assert.equal(validatePublishedGuide([find, compare]), true);
  for (const entry of [null, { ...find, status:"ai-draft" }, { ...find, draft:"x" },
    { ...find, text:" " }, { ...find, topic:"unknown" }, { ...compare, photos:[2,2] }]) {
    assert.equal(validatePublishedGuide([entry]), false);
  }
  assert.equal(validatePublishedGuide([find,find]), false);
});

test("原稿がなくても開ける。未確認の原稿は表示しない", () => {
  for (const src of [[], null, {}, [null], [{...find,status:"draft"}], [{...find,status:"ai-draft"}]]) {
    assert.deepEqual(createGuideIndex(obs, src).topics(sample, true), []);
  }
  assert.deepEqual(createGuideIndex(obs,[find]).topics(right),[]);
  assert.deepEqual(createGuideIndex(obs,[find]).topics({...sample,obscured:true}),[]);
});

test("手元だけでAIの出所を表示し、掲載済みの同じ話題を上書きしない", () => {
  const draft = {...find,status:"ai-draft",by:"X"};
  const guide = createGuideIndex(obs,[find],[draft,{...draft,topic:"life"},{...draft,topic:"compare",status:"pending"}]);
  const topics = guide.topics(sample);
  assert.deepEqual(topics.map(t=>[t.topic,t.draft]),[["find",false],["life",true]]);
  assert.equal(topics[1].by, "");
  assert.equal(validatePublishedGuide([draft]),false);
});

test("話題は決まった順で、クエストには専用の本文だけを返す", () => {
  const guide = createGuideIndex(obs,[compare,{...find,topic:"life",questText:undefined},{...find,source:"link",by:"R"}]);
  const photo = guide.topics(sample);
  assert.deepEqual(photo.map(t=>t.topic),["find","life","compare"]);
  assert.equal(photo[0].photos[0],sample);
  assert.equal(photo[0].source,"link");
  const quest = guide.topics(sample,true);
  assert.deepEqual(quest.map(t=>t.text),["y","y"]);
  assert.equal(quest[0].source,"");
  assert.equal(quest[0].by,"R");
  assert.equal(photo[0].text,"x");
});

test("比較は選んだ2枚を使い、記録の削除・種名変更・利用制限があれば省く", () => {
  assert.deepEqual(createGuideIndex(obs,[compare]).topics(sample)[0].photos,[left,right]);
  for (const missing of [null,{...right,obscured:true},{...right,masked:true},{...right,private:true},
    {...right,geoprivacy:"private"},{...right,photoRestricted:true},{...right,name:"C"},{...right,photo:""}]) {
    const guide = createGuideIndex([sample,left,missing].filter(Boolean),[find,compare]);
    assert.deepEqual(guide.topics(sample).map(t=>t.topic),["find"]);
  }
});

test("見比べる写真だけに2枚分の構図を指定できる", () => {
  const frames = [[50,50,1],[45,70,2]];
  assert.equal(validatePublishedGuide([{...compare,frames}]),true);
  assert.deepEqual(createGuideIndex(obs,[{...compare,frames}]).topics(sample)[0].frames,frames);
  assert.equal(validatePublishedGuide([{...find,frames}]),false);
  for (const bad of [null, [frames[0]], [[0,0,0],frames[1]], [frames[0],[101,50,1]], [frames[0],["a",10,1]]]) {
    assert.equal(validatePublishedGuide([{...compare,frames:bad}]),false);
  }
});

test("苦手な生き物の設定を変えると比較相手にもすぐに反映する", () => {
  const hidden = new Set();
  const guide = createGuideIndex(obs, [find, compare], [], o => !hidden.has(o.name));
  assert.equal(guide.topics(sample).length, 2);
  hidden.add("B");
  assert.deepEqual(guide.topics(sample, true).map(row => row.topic), ["find"]);
  hidden.add("A");
  assert.deepEqual(guide.topics(sample), []);
});

const april = {...sample, taxonId: 12, spId: 10, date: "2024-04-02", added: "2026-11-12"};
const august = {...left, photo:"august.jpg", taxonId: 10, date: "2025-08-10"};
const another = (id, props = {}) => ({...april, id, photo: id + ".jpg", ...props});

test("寄稿が届く前から、開いた写真と同じ種の別の月の写真を先に見られる", () => {
  const near = another(4, {date: "2025-04-05"});
  const guide = createGuideIndex([near, august, april, another(5, {photo:null, date:"2025-06-12"})], []);
  const [page] = guide.pages(april);
  assert.equal(page.topic, "records");
  assert.deepEqual(page.photos, [april, august, near]);
  assert.deepEqual(page.months, [4,6,8]);
  assert.equal(guide.pages(august)[0].photos[0], august);
  assert.deepEqual(guide.pages(april,true)[0].months, []);
  assert.deepEqual(guide.pages(april,true)[0].photos, [april, august, near]);
});

test("写真1枚でも聞ける。無効な日付、重複、非公開、別種、栽培、苦手な分類は混ぜない", () => {
  const one = {...april, date:"2025-02-29"};
  const others = [{private:true},{obscured:true},{masked:true},{geoprivacy:"obscured"},{photoRestricted:true},
    {taxonId:13,spId:11},{captive:true},{group:"avoid"},{name:"B"}].map((p,i) => another(20+i, p));
  const guide = createGuideIndex([one, one, ...others], [{...find,status:"ai-draft"}], [], o=>o.group!=="avoid");
  const pages = guide.pages(one);
  assert.deepEqual(pages.map(row=>row.topic), ["records"]);
  assert.deepEqual(pages[0].photos, [one]);
  assert.deepEqual(pages[0].months, []);
  for (const other of [...others.slice(0,5), others[7]]) assert.deepEqual(guide.pages(other), []);
  assert.deepEqual(guide.pages({...one,private:true}), []);
  assert.deepEqual(createGuideIndex([{...one,photo:null}],[]).pages({...one,photo:null}), []);
});

test("公開した解説と写真を併用し、依頼中は通常の解説や観察月を渡さない", () => {
  const guide = createGuideIndex([april, august],[{...find,questText:undefined}]);
  assert.deepEqual(guide.pages(april).map(p=>p.topic), ["find","records"]);
  assert.deepEqual(guide.pages(april,true).map(p=>p.topic), ["records"]);
  assert.deepEqual(guide.pages(april,true)[0].months, []);
});

test("写真のない記録から同じ種の写真を開ける。非公開の重複記録は月にも含めない", () => {
  const bare = {...april, photo:null};
  const duplicate = another(9, {date:"2026-07-01"});
  const guide = createGuideIndex([bare, duplicate, august, {...duplicate, masked:true}], []);
  const [page] = guide.pages(bare);
  assert.deepEqual(page.photos, [august]);
  assert.deepEqual(page.months, [4,8]);
  assert.deepEqual(guide.pages(duplicate), []);
});

test("本編の見比べは学内の2枚を両方の種から開ける。片方を使えないときは省く", async () => {
  const file = new URL("../data/observations.json", import.meta.url);
  const { observations } = JSON.parse(await readFile(file, "utf8"));
  const a = observations.find(o=>o.id===324694190), b = observations.find(o=>o.id===326419627);
  const guide = createGuideIndex(observations, []);
  assert.deepEqual(guide.pages(a).find(p=>p.topic==="compare").photos, [a,b]);
  assert.deepEqual(guide.pages(b,true).find(p=>p.topic==="compare").photos, [b,a]);
  assert.equal(createGuideIndex([a],[]).pages(a).some(p=>p.topic==="compare"),false);
  assert.equal(createGuideIndex([a,b],[],[],o=>o.id!==b.id).pages(a).some(p=>p.topic==="compare"),false);
});
