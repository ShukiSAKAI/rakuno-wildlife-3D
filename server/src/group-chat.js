import { GROUP_TEXT_MAX, CHAT_INTERVAL, groupText, groupAudience, chatWait } from "../../src/community/group-text.js";

// 班の本文はこの関数の中だけで扱う。保存するのは次回送れる時刻だけ。
export function deliverGroupChat(room, ws, sender, msg, now) {
  const {seq} = msg;
  if (!Number.isSafeInteger(seq) || seq < 1 || seq > 2147483647) return;
  const g = sender.group;
  if (!g || g !== msg.g) return;
  const reject = (why, wait = 0) => room.sendTo(ws, {t:"gcError", g, seq, why, wait});
  const after = Math.max(sender.chatAfter || 0, room.chatLimits?.get(sender.id) || 0);
  const wait = chatWait(after, now);
  if (wait) return reject("wait", wait);
  const text = groupText(msg.text);
  if (!text || [...text].length > GROUP_TEXT_MAX) return reject("text");
  const members = room.members(g);
  if (members.length < 2 || !members.some(p => p.ws === ws) ||
      msg.to !== groupAudience(members.map(p => p.a.id))) return reject("changed");

  // 切断直後に同じ人が再接続しても、短時間の送信枠を使い直せないようにする。
  room.chatLimits ??= new Map();
  for (const [id, time] of room.chatLimits) if (time <= now) room.chatLimits.delete(id);
  sender.chatAfter = Math.max(now, after) + CHAT_INTERVAL;
  room.chatLimits.set(sender.id, sender.chatAfter);

  const data = {t:"gc", g, id:sender.id, name:sender.name, text};
  for (const p of members) {
    if (p.ws !== ws) room.sendTo(p.ws, data);
  }
  room.sendTo(ws, {...data, seq, wait:chatWait(sender.chatAfter, now)});
}
