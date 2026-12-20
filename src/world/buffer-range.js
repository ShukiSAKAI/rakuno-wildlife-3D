// GPUへまだ送っていない範囲を消さず、今回変えた要素とまとめる。
// end は範囲に含めない。start と end は株・頂点・添字など要素の番号で渡す。
export function queueRange(attribute, start, end) {
  if (!attribute || end <= start) return;
  start *= attribute.itemSize;
  end *= attribute.itemSize;
  for (const range of attribute.updateRanges) {
    start = Math.min(start,range.start);
    end = Math.max(end,range.start+range.count);
  }
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(start,end-start);
  attribute.needsUpdate = true;
}
