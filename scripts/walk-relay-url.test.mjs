import test from "node:test";
import assert from "node:assert/strict";
import { walkRelay } from "../src/community/relay-url.js";

const beta = "wss://campus.example/ws";
const dev = "ws://127.0.0.1:8787/ws";
const room = (hostname, search, port) => walkRelay({hostname, search}, port, beta);
test("試遊はURLを開き直しても専用の部屋を使い、公開ページの標準の部屋は変えない", () => {
  assert.equal(room("campus.example", "", "37890"), beta);
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    assert.equal(room(host, ""), dev);
    assert.equal(room(host, "?relay=" + beta, "37890"), "ws://127.0.0.1:37890/ws");
    assert.equal(room(host, "?relay=ws://localhost:8811/ws"), "ws://localhost:8811/ws");
    assert.equal(room(host, "?relay=ws://127.0.0.1:8811/ws", "99999"), dev);
  }
});
test("手元の中継を指定し間違えても外に接続しない", () => {
  for (const target of ["?", "wss://campus.example/ws", "ws://localhost.example/ws",
    "https://127.0.0.1/ws", "ws://user@localhost/ws", "ws://localhost/ws?q=1", "ws://127.0.0.1/tag"]) {
    assert.equal(room("localhost", "?relay=" + encodeURIComponent(target)), dev);
  }
});
