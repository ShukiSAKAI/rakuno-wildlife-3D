// 表示用の天気と、従来の動物・音楽・水面などが使う天気を分ける。
export const winterSky = sky => sky === 'snow' || sky === 'sleet' || sky === 'blizzard';
export const baseWeather = sky => sky === 'blizzard' ? 'snow' : sky === 'sleet' ? 'rain' : sky;
export const directions = Object.freeze({N:0, NE:45, E:90, SE:135, S:180, SW:225, W:270, NW:315});

// 野帳の観察日には触れない。各月の積雪、葉の茂り方、紅葉は演出用の目安。
const seasonalColors = [
  [1,0,0],[1,0,0],[0,.025,0],[0,.18,0],[0,.72,0],[0,.97,0],
  [0,1,0],[0,.96,.04],[0,.81,.27],[0,.35,.98],[0,.06,.27],[.85,0,0],
];
const midMonth = [15,45,74,105,135,166,196,227,258,288,319,349];
export const dayOfYear = month => midMonth[month-1];
export function walkWeather(season,month,sky,prefs,match=false) {
  const [snow,leaf,rust] = seasonalColors[month-1];
  const wind = prefs.windPower / 100;
  return {
    season, month, sky, snow: season === 'winter' ? snow : 0, leaf, rust,
    wind: sky === 'blizzard' ? Math.min(1,wind * 2.15) : wind,
    strength: prefs.weatherPower / 100,
    heading: directions[prefs.windTo],
    clearView: prefs.gentleWeather, shallowSnow: prefs.shallowSnow,
    match,
  };
}

export function minutesFromClock(value) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return 13*60;
  return Number(value.slice(0,2))*60 + Number(value.slice(3));
}
export const minuteLabel = minutes => String(Math.floor(minutes/60)).padStart(2,'0') + ':' + String(minutes%60).padStart(2,'0');
