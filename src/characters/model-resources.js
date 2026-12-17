// 衣替え・乗り換え・退室で使わなくなるモデルを片づける。
// 表情や複製した牛など、別の個体も使う部品は読み込み元で印を付けておく。
const shared = new WeakSet();

export function sharedPart(part) {
  shared.add(part);
  return part;
}

// 試着室は散歩とは別の描画先を使う。閉じたあとも散歩の共用部品に
// 試着室の解放処理が残らないよう、見本で使う共用部品だけを分けておく。
export function isolatePreviewParts(root) {
  const copies = new Map();
  const own = part => {
    if (!shared.has(part)) return part;
    if (!copies.has(part)) copies.set(part, part.clone());
    return copies.get(part);
  };
  const material = mat => {
    const local = own(mat);
    if (local?.map) local.map = own(local.map);
    return local;
  };
  root.traverse(node => {
    if (!node.isSprite && node.geometry) node.geometry = own(node.geometry);
    if (node.material) node.material = Array.isArray(node.material)
      ? node.material.map(material) : material(node.material);
  });
}

export function disposeModel(root) {
  const parts = new Set();
  const collect = part => {
    if (part && !shared.has(part)) parts.add(part);
  };
  function material(mat) {
    if (!mat || shared.has(mat)) return;
    collect(mat.map);
    collect(mat);
  }
  root.traverse(node => {
    node.userData?.cancelLoad?.();
    // Sprite の板はライブラリが全員分を共有している。
    if (!node.isSprite) collect(node.geometry);
    collect(node.skeleton);
    if (Array.isArray(node.material)) node.material.forEach(material);
    else material(node.material);
  });
  for (const part of parts) part.dispose();
}
