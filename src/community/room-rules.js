import { groupText } from "./group-text.js";
import { AREAS, getArea } from "../games/tag/tag-areas.js";

// 学内の公開記録。表示する写真は散歩のデータから取得し、利用条件が変わったら使わない。
export const ROOM_SPECIES = [
  ["エゾリス",325595518],
  ["キタキツネ",346149314],
  ["オシドリ",324978248],
  ["ノビタキ",349920385],
  ["アカゲラ",324694190],
  ["オオヨモギ",324094696],
  ["シジュウカラ",324685554],
  ["ベニマシコ",324685710],
  ["ツグミ",324686963],
  ["スズメ",324687688],
  ["カワラヒワ",324690274],
  ["メジロ",324690281],
  ["ウグイス",324690284],
  ["ハイタカ",324690289],
  ["センダイムシクイ",324691257],
  ["ハクセキレイ",324691710],
  ["ヒバリ",324694180],
  ["キジバト",324694184],
  ["ヤマゲラ",324694192],
  ["クロツグミ",324694193],
  ["ハチジョウツグミ",324694199],
  ["シシガシラ",324706153],
  ["イワガラミ",324706223],
  ["ツユクサ",324707062],
  ["ホオアカ",324775832],
  ["カシラダカ",324775834],
  ["コマルハナバチ",324778948],
  ["ウバユリ",324779068],
  ["ベニヒラタムシ",324779271],
  ["コタニワタリ",324780301],
  ["ハンノアオカミキリ",324812386],
  ["タネツケバナ",324846967],
  ["ハシドイ",324846979],
  ["オオイヌノフグリ",324846987],
  ["ホトケノザ",324846998],
  ["コハコベ",324846999],
  ["オオカメノキ",324847003],
  ["クジャクチョウ",324847952],
  ["エルタテハ",324847954],
  ["アライグマ",324847963],
  ["ノゲシ",324871555],
  ["エゾユズリハ",324871598],
  ["キアゲハ",324871692],
  ["オツネントンボ",324873673],
  ["ジョウカイボン",324873676],
  ["ツバメシジミ",324873678],
  ["バッコヤナギ",324873692],
  ["ズダヤクシュ",324873696],
  ["イチイ",324974624],
  ["アカイタヤ",324974752],
  ["クマイザサ",324974785],
  ["ハウチワカエデ",324974865],
  ["イタヤカエデ",324974953],
  ["ハリギリ",324974970],
  ["アキタブキ",324975034],
  ["オオモミジ",324975238],
  ["アトリ",324978244],
  ["コハクチョウ",324978245],
  ["ノハラムラサキ",324978250],
  ["オウシュウトウヒ",324982205],
  ["ガマ",324982554],
  ["ナミテントウ",324982935],
  ["ヨツモンカメムシ",324984690],
  ["ミヤマカケス",325594413]
];
export const RULES = {normal:"通常鬼", grow:"増え鬼", hunt:"生き物争奪戦"};
export const CALLS = ["誰でも歓迎！","初心者歓迎！","まったり遊ぼう","ガチ対戦！","練習中です","友達限定","観察会・イベント"];
export const places = Object.keys(AREAS);
export const allowedPlaces = (config, n) => config.areas.filter(id =>
  getArea(id,config.rule).limit >= Math.max(config.capacity || n, n, config.count+1, config.fill));
export const capacity = config => config.capacity || Math.max(...config.areas.map(id=>getArea(id,config.rule).limit));
const between = (v,min,max) => Number.isInteger(v) && v>=min && v<=max;
// 貼り付けた番号を途中で切ると別の部屋になる。数字の幅と前後の空白だけを整える。
export function roomNumber(value) {
  if (typeof value!=="string") return "";
  const digits=value.trim().replace(/[０-９]/g,d=>String.fromCharCode(d.charCodeAt(0)-0xfee0));
  return /^\d{6}$/.test(digits) ? digits : "";
}
export function validRoomPassword(value) {
  if (typeof value!=="string" || value.length>40) return false;
  if (!value) return true;
  const n=[...value].length;
  return n>=4 && n<=20 && value===groupText(value);
}
export function roomConfig(value) {
  if (!value || typeof value!=="object") return;
  const {rule,areas,capacity:n,fill,count,level,duration,listed,call,watch}=value;
  if (typeof rule!=="string" || !Object.hasOwn(RULES,rule) || !Array.isArray(areas) ||
      !areas.length || areas.length>4 || new Set(areas).size!==areas.length ||
      !areas.every(id=>places.includes(id)) || !(n===0 || between(n,2,32)) ||
      !(fill===-1 || fill===0 || between(fill,2,32)) || !between(count,0,rule==="hunt"?0:31) ||
      !between(level,0,rule==="hunt"?2:4) || !between(duration,300,900) ||
      !between(call,0,CALLS.length-1) || typeof listed!=="boolean" || typeof watch!=="boolean") return;
  const config={rule,areas,capacity:n,fill,count,level,duration,listed,call,watch};
  if (!allowedPlaces(config,2).length || count>=capacity(config) || fill>capacity(config)) return;
  return config;
}
// 作成時と同じ検査に加えて、今いる人（再接続待ちを含む）が全員残れることを確かめる。
export function roomSettings(current,input,people){
  if(input && (input.rule==="hunt")!==(current.rule==="hunt"))
    return {error:"鬼ごっこと生き物争奪戦を切り替えるときは、新しい部屋を作ってください。"};
  if(Number.isInteger(input?.capacity) && input.capacity>0 && input.capacity<people)
    return {error:"今いる"+people+"人が入れる定員を選んでください。"};
  const config=roomConfig(input);
  if(!config)return {error:"会場、時間、定員、鬼とCPUの人数を確認してください。"};
  if(capacity(config)<people || !allowedPlaces(config,people).length)
    return {error:"今いる"+people+"人が入れる会場を残してください。"};
  return {config};
}
export const choose = (list,rand) => list[Math.floor(rand()*list.length)];
export function drawRoom(config, members, rand, cpuOnly=false) {
  const possible=allowedPlaces(config,members.length);
  if (!possible.length || (!members.length && !cpuOnly) || members.length>capacity(config)) return;
  const votes=possible.map(id=>members.filter(p=>p.vote===id).length);
  const high=Math.max(...votes);
  const ban=possible.length>1 && high ? choose(possible.filter((_,i)=>votes[i]===high),rand) : null;
  const areaId=choose(possible.filter(id=>id!==ban),rand);
  const limit=config.capacity || getArea(areaId,config.rule).limit;
  const fill=config.fill===-1 ? limit : config.fill;
  const size=Math.max(members.length,fill);
  if (size<2 || size<=config.count) return;
  return {areaId,ban,fill,size};
}
