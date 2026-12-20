// 接続試験用。本番から独立し、このPCからだけつなげる。
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

export function localRelay() {
  const base = fileURLToPath(new URL("../", import.meta.url));
  return new Miniflare(convertV4MiniflareOptions({
    host: "127.0.0.1", port: 0, cf: false,
    workers: [{
      name: "campus", modulesRoot: base,
      modules: ["src/index.js", "src/tag-rooms.js", "src/walk-parties.js", "src/walk-records.js",
        "src/walk-friends.js", "src/campus-hall.js", "../src/community/activity.js", "../src/community/room-rules.js",
        "src/group-chat.js", "../src/community/group-text.js",
        "src/group-card.js", "../src/community/card-publication.js", "../src/characters/dress-code.js",
        "../src/exploration/bingo.js", "../src/exploration/records.js", "../src/exploration/party.js",
        "../src/games/tag/tag-report.js", "../src/games/tag/tag-standings.js", "../src/games/tag/tag-match.js", "../src/games/tag/tag-layout.js", "../src/games/tag/tag-flight.js",
        "../src/games/tag/tag-areas.js", "../src/games/tag/tag-areas-layout.js", "../src/games/tag/tag-trails-layout.js", "../src/games/tag/tag-prize.js", "../src/games/hunt/hunt-match.js", "../src/games/hunt/hunt-layout.js",
        "src/npc-terrain.js", "src/npc-data.js", "../src/games/tag/tag-npc.js", "../src/games/tag/tag-rules.js", "../src/games/tag/tag-practice.js",
        "../src/world/terrain-sample.js", "../src/world/farm-roof.js", "../src/games/tag/tag-motion.js", "../src/games/race.js", "../src/games/tag/tag-review.js"].map(name => ({
        type: "ESModule", path: fileURLToPath(new URL(name, import.meta.url)),
      })),
      compatibilityDate: "2025-09-01",
      durableObjects: { ROOM: { className: "Room", useSQLite: true } },
    }],
  }));
}
