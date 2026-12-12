// 接続試験用。本番から独立し、このPCからだけつなげる。
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

export function localRelay() {
  const base = fileURLToPath(new URL("../", import.meta.url));
  return new Miniflare(convertV4MiniflareOptions({
    host: "127.0.0.1", port: 0, cf: false,
    workers: [{
      name: "campus", modulesRoot: base,
      modules: ["src/index.js", "src/tag-rooms.js", "../tag-match.js", "../tag-layout.js", "../tag-flight.js",
        "../tag-areas.js", "../tag-areas-layout.js", "../tag-prize.js", "../hunt-match.js", "../hunt-layout.js",
        "src/npc-terrain.js", "src/npc-data.js", "../tag-npc.js", "../tag-rules.js", "../tag-practice.js",
        "../tag-motion.js", "../race.js", "../tag-review.js"].map(name => ({
        type: "ESModule", path: fileURLToPath(new URL(name, import.meta.url)),
      })),
      compatibilityDate: "2025-09-01",
      durableObjects: { ROOM: { className: "Room", useSQLite: true } },
    }],
  }));
}
