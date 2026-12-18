// 図鑑に登録した種類から毎回同じ成長を再現する。試合用には空の状態から始められる。
export const TRAITS = [
  { id: "run", icon: "run", label: "走る速さ", group: "哺乳類・爬虫類", species: "エゾリス", bonus: 4, max: 16 },
  { id: "jump", icon: "jump", label: "ジャンプの高さ", group: "昆虫・クモ類・両生類", species: "トノサマバッタ", bonus: 6, max: 24 },
  { id: "float", icon: "bird", label: "落下のゆるやかさ", group: "鳥類", species: "トビ", bonus: 5, max: 20 },
  { id: "range", icon: "leaf", label: "名札が見える距離", group: "植物・菌類など", species: "シラカンバ", bonus: 1, max: 4 },
];
const categories = new Map([
  ["Mammalia", "run"], ["Reptilia", "run"], ["Insecta", "jump"],
  ["Arachnida", "jump"], ["Amphibia", "jump"], ["Aves", "float"],
]);
const traitFor = group => categories.get(group) || "range";
export const XP = 10;
export const BASE = { speed: 1, jump: 1, gravity: 1, range: 0 };

// 散歩の技は、試合中に集めた札やレベルではなく野帳の種類数で決まる。
export const WALK_SKILLS = [
  { count: 15, label: "双眼鏡", lens:true, hint:"遠くの写真を下見できます。しまってから、写真のそばで開こう。" },
  { count: 30, label: "二段ジャンプ", jumps: 2, hint:"空中でもう一度ジャンプできます。" },
  { count: 40, label: "未収集の記録さがし", scan:true, hint:"双眼鏡で、近くの未収集の写真がある方角を調べられます。" },
  { count: 60, label: "急降下", dive:true, hint:"空中や糸で移動中に使うと、すばやく降りられます。" },
  { count: 75, label: "三段ジャンプ", jumps: 3 },
  { count: 90, label: "滑空", glide:true, hint:"空中でゆっくり降りながら、向いた方向へ滑ります。" },
  { count: 100, label: "糸", web: true },
  { count: 125, label: "空中ダッシュ", dash:1, hint:"空中で一度だけ、前へひとっ飛び。" },
  { count: 150, label: "四段ジャンプ", jumps: 4 },
  { count: 175, label: "長い糸", reach:90, hint:"木や校舎に糸が90m先まで届きます。" },
  { count: 200, label: "連続ダッシュ", dash:2, hint:"着地までに2回、空中ダッシュができます。" },
  { count: 250, label: "糸のかけ継ぎ", chain:true, hint:"糸で移動中に次の木や校舎を向くと、糸が続けてもう一度掛かります。" },
  { count: 300, label: "上昇気流", lift:true, hint:"空中で一度だけ風に乗って大きく上昇します。" },
  { count: 400, label: "高速滑空", fast:true, hint:"滑空中、前へ進むとさらに加速します。" },
  { count: 500, label: "空中で静止", hold:true, hint:"最長4秒、その場で景色を見渡せます。" },
  { count: 600, label: "大ジャンプ", leap:true, hint:"地面からひと跳びで高く上がれます。" },
];
function mobilityFor(count) {
  let jumps = 1, jumpLabel = "ジャンプ", web = false;
  const air={};
  for (const skill of WALK_SKILLS) {
    if (count < skill.count) return { jumps, jumpLabel, web, air, next: skill };
    if (skill.jumps) { jumps = skill.jumps; jumpLabel = skill.label; }
    if (skill.web) web = true;
    if (!skill.web && !skill.jumps) {
      const {count:at,label,hint,...flags}=skill;
      Object.assign(air,flags);
    }
  }
  return { jumps, jumpLabel, web, air, next: null };
}
const BASE_MOBILITY = mobilityFor(0);
const ALL_MOBILITY = mobilityFor(Infinity);

// 開発者の移動だけを切り替える。経験値や登録時の通知は実際の野帳に従う。
export function walkMobility(state, enabled, dev) {
  if (dev) return ALL_MOBILITY;
  return enabled ? state.mobility : BASE_MOBILITY;
}

// 多くの種類を集めた後も、わずかな伸びを残す。丸めるのは表示のときだけ。
export const boostText = (id, value) => `+${Math.round(value * 10) / 10}${id === "range" ? "m" : "%"}`;

function calculate(names, counts) {
  // 3種類でレベル2、8種類でレベル3。レベルが上がると獲得済みの能力も伸びる。
  const level = Math.floor(Math.sqrt(names.size + 1));
  const stats = {};
  for (const { id, species, bonus, max } of TRAITS) {
    const points = counts[id] ? counts[id] + level : 0;
    const special = names.has(species);
    const value = max * points / (points + 10) + (special ? bonus : 0);
    stats[id] = { count: counts[id], special, value };
  }
  return {
    level, xp: names.size * XP, next: ((level + 1) ** 2 - 1) * XP, stats,
    mobility: mobilityFor(names.size),
    effects: {
      speed: 1 + stats.run.value / 100,
      // 高さは初速の2乗に比例する。落下の補正は上昇中にはかけない。
      jump: Math.sqrt(1 + stats.jump.value / 100),
      gravity: 1 - stats.float.value / 100,
      range: stats.range.value,
    },
  };
}

export function createGrowth(groupOf, registered = []) {
  const names = new Set(registered);
  const counts = { run: 0, jump: 0, float: 0, range: 0 };
  for (const name of names) counts[traitFor(groupOf(name))]++;
  let state = calculate(names, counts);
  return {
    get state() { return state; },
    register(name) {
      if (!name || names.has(name)) return null;
      const id = traitFor(groupOf(name));
      const trait = TRAITS.find(t => t.id === id);
      const previous = state;
      names.add(name);
      counts[trait.id]++;
      state = calculate(names, counts);
      return {
        trait, level: state.level, levelUp: state.level > previous.level,
        skill: previous.mobility.next?.count === names.size ? previous.mobility.next.label : null,
        unlocked: counts[trait.id] === 1, special: name === trait.species,
        value: state.stats[trait.id].value,
      };
    },
  };
}
