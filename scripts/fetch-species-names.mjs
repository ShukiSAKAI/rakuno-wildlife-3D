// 図鑑の表示名を取得する。観察データの日本語名はクエストの保存キーに使うので書き換えない。
import { readFile, writeFile } from "node:fs/promises";

const observationsFile = new URL("../data/observations.json", import.meta.url);
const namesFile = new URL("../data/species-names.json", import.meta.url);
const { observations } = JSON.parse(await readFile(observationsFile, "utf8"));
const cached = await readFile(namesFile, "utf8").then(JSON.parse).catch((error) => {
  if (error.code === "ENOENT") return {};
  throw error;
});
const locales = { ja: "ja", en: "en", "zh-Hant": "zh", "zh-Hans": "zh-CN", ms: "ms", ko: "ko", es: "es" };
const ids = [...new Set(observations.map((row) => row.taxonId).filter(Number.isSafeInteger))].sort((a, b) => a - b);
const pending = process.argv.includes("--refresh") ? ids : ids.filter((id) => !Object.hasOwn(cached, id));
if (!pending.length && Object.keys(cached).length === ids.length) process.exit(0);

for (let i = 0; i < pending.length; i += 30) {
  const batch = pending.slice(i, i + 30);
  const response = await fetch(`https://api.inaturalist.org/v1/taxa/${batch.join(",")}?all_names=true`, {
    signal: AbortSignal.timeout(30000),
    headers: { "User-Agent": "rakuno-wildlife-demo/0.1 (campus 3D demo)" },
  });
  if (!response.ok) throw new Error(`iNaturalist: HTTP ${response.status}`);
  const { results } = await response.json();
  for (const taxon of results) {
    const translations = {};
    for (const [language, locale] of Object.entries(locales)) {
      // API が返す英語の代替表示は混ぜず、該当する言語の有効な名称のみ採用する。
      const label = (taxon.names || []).find((name) => name.is_valid && name.locale === locale && name.name);
      if (label) translations[language] = label.name;
    }
    cached[taxon.id] = translations;
  }
  if (i + 30 < pending.length) await new Promise((resolve) => setTimeout(resolve, 1150));
}
await writeFile(namesFile, JSON.stringify(Object.fromEntries(ids.filter((id) => cached[id]).map((id) => [id, cached[id]]))) + "\n");
console.log(`分類群の名称: ${ids.filter((id) => cached[id]).length} 件`);
