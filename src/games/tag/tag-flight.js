// 端末と中継で同じ速さ・時間を使う。距離はメートル、時間は秒。
export const FLIGHT_SPEED = 56;
export const FLIGHT_SECONDS = 8;
export const FLIGHT_WAIT = 30, OLD_FLIGHT_WAIT = 18;

export function canFly(areaId) {
  return areaId === "southwest" || areaId === "north" || areaId === "campus";
}

export function freeFlight(version, rule, it) {
  return version >= 11 && rule === "normal" && !!it;
}
