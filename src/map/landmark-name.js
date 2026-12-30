// 散歩の札、学内地図と記念撮影でだけ使う。空文字なら各画面の普段の名前を使う。
export function createWalkLandmark([x0,z0], [x1,z1], bridge, inside) {
  // 散歩コースと同じ、本館側から国道手前までの道。出発点は並木の12m手前。
  const length = Math.hypot(x1-x0, z1-z0);
  const dx = (x1-x0)/length, dz = (z1-z0)/length;
  const passage = bridge?.pts?.length >= 6 ? bridgeLabel(bridge, inside) : null;
  return ({x,y,z}) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return "";
    const along = (x-x0)*dx + (z-z0)*dz;
    const side = Math.abs((x-x0)*dz - (z-z0)*dx);
    if (along >= -18 && along <= length && side <= 10) {
      if (side > 6) return "白樺並木付近";
      return along < 0 ? "白樺並木の前" : "白樺並木";
    }
    return passage ? passage(x,y,z) : "";
  };
}

// 既存の渡り廊下の輪郭から、両館につながる部分を除いた通路を求める。
// 端や手前で「下」と言い切らず、上を通る場合も区別する。
function bridgeLabel({pts, base, minH}, inside) {
  const [x0,z0] = pts[2], [x1,z1] = pts[1], [x2,z2] = pts[5];
  const length = Math.hypot(x1-x0, z1-z0);
  const dx = (x1-x0)/length, dz = (z1-z0)/length;
  const span = (x2-x0)*dx + (z2-z0)*dz;
  const width = (z2-z0)*dx - (x2-x0)*dz;
  const floor = base + minH;
  return (x,y,z) => {
    const across = (x-x0)*dx + (z-z0)*dz;
    const along = (z-z0)*dx - (x-x0)*dz;
    if (!(across >= 1 && across <= span-1 && along >= -11 && along <= width+11)) return "";
    if (along >= .5 && along <= width-.5 && Number.isFinite(y) && y < floor-.25 && inside(x,z,pts))
      return "渡り廊下の下";
    return "渡り廊下付近";
  };
}
