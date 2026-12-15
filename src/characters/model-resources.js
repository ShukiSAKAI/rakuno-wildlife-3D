// 衣替え・乗り換え・退室で使わなくなるモデルを片づける。
// 表情や複製した牛など、別の個体も使う部品は読み込み元で印を付けておく。
const shared = new WeakSet();

export function sharedPart(part) {
  shared.add(part);
  return part;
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
