// 辞書を読み込まない処理でも同じ方法で和文の変数を埋める。
export function formatMessage(template, values = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? values[key] : match);
}
