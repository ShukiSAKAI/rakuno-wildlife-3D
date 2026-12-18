// 確認の窓の文をまとめる。出す基準：進行中のものが消える／ほかの人に影響する／元に戻せない。
// 取り消せる軽い操作（準備完了、消音、観戦の予約など）には出さない。
const COPY = {
  leaveMatch: () => ({ title: "試合を退出しますか？", body: "途中で抜けると、この試合の得点は記録されません。", ok: "退出する", danger: true }),
  stopTrial: () => ({ title: "この練習をやめますか？", body: "今回のタイムは記録されません。種目の一覧に戻ります。", ok: "練習をやめる", danger: true }),
  leaveGroup: () => ({ title: "班を抜けますか？", body: "この端末から班の会話が消えます。「あとで見る」に残した手紙は引き続き読めます。", ok: "班を抜ける", danger: true }),
  dropDay: ({name,day}) => ({ title: name+"の観察日を削除しますか？", body: day+" の記録をこの端末から消します。削除した日付は戻せません。", ok: "削除する", danger: true }),
  publish: () => ({title:"一枚展で公開しますか？",body:"写真と注目点を、掲載期限までほかの人も見られます。",ok:"公開する"}),
  withdraw: () => ({title:"一枚展から取り下げますか？",body:"展示から写真と注目点が消えます。",ok:"取り下げる",danger:true}),
  forgetNote: () => ({title:"手紙を「あとで見る」から外しますか？",body:"班が解散していると、この手紙はもう開けません。",ok:"外す",danger:true}),
  clearFlag: () => ({title:"集合旗を下ろしますか？",body:"班のみんなの地図から集合旗が消えます。",ok:"下ろす",danger:true}),
  leaveRoom: () => ({ title: "部屋を退出しますか？", body: "もう一度入るには、部屋をさがし直すか部屋番号を入れます。", ok: "退出する", danger: true }),
  disband: () => ({ title: "部屋を解散しますか？", body: "参加している全員が部屋から出て、部屋はなくなります。", ok: "解散する", danger: true }),
  passHost: ({ name }) => ({ title: `${name}さんに主催を譲りますか？`, body: "部屋の設定や開始の合図は、これから相手が行います。", ok: "譲る", danger: false }),
  passAndLeave: ({ name }) => ({ title: `${name}さんに主催を譲って退出しますか？`, body: "部屋は残り、相手が主催者になります。", ok: "譲って退出", danger: true }),
  kick: ({ name }) => ({ title: `${name}さんを部屋から外しますか？`, body: "相手は部屋の一覧に戻ります。もう一度入ることはできます。", ok: "外す", danger: true }),
  resetQuests: () => ({ title: "クエストの進み具合をリセットしますか？", body: "受けたクエスト、野帳に記録した生き物、物語の進み具合がすべて消えます。消した記録は戻せません。", ok: "リセットする", danger: true }),
  clearStamps: () => ({ title: "スタンプ帳のスタンプをすべて消しますか？", body: "開発用の操作です。消したスタンプは戻せません。", ok: "すべて消す", danger: true }),
  deleteOutfit: ({ name }) => ({ title: `コーデ帳の「${name}」を削除しますか？`, body: "いま着ている服はそのままです。削除した保存は戻せません。", ok: "削除する", danger: true }),
  deleteCover: ({ name }) => ({ title: `保存した表紙「${name}」を削除しますか？`, body: "いまの表紙はそのままです。削除した保存は戻せません。", ok: "削除する", danger: true }),
  deleteReplay: () => ({ title: "このリプレイを削除しますか？", body: "この端末から消えます。削除したリプレイは戻せません。", ok: "削除する", danger: true }),
  dropPoster: () => ({ title: "ポスターを取り下げますか？", body: "展示から外れ、ほかの人には見えなくなります。", ok: "取り下げる", danger: true }),
  reportPoster: () => ({ title: "このポスターを不適切として報告しますか？", body: "開発者が内容を確かめます。報告は取り消せません。", ok: "報告する", danger: true }),
  unfriend: ({ name }) => ({ title: `${name}さんとのフレンドを解除しますか？`, body: "もう一度フレンドになるには、また申請が必要です。", ok: "解除する", danger: true }),
  block: ({ name }) => ({ title: `${name}さんをブロックしますか？`, body: "この散歩のあいだ、相手からの招待や募集札が届かなくなり、届いているフレンド申請は見送ります。同じボタンで解除できます。", ok: "ブロックする", danger: true }),
  devKick: ({ name }) => ({ title: `${name}さんをオンラインから外しますか？`, body: "開発用の操作です。相手の接続を切ります。", ok: "外す", danger: true }),
  resetReading: () => ({ title: "音と見え方の設定を初期値に戻しますか？", body: "音・表示・カーソル・画質が元に戻ります。野帳やクエストの記録は残ります。", ok: "初期値に戻す", danger: false }),
  stopCourse: () => ({ title: "散歩のコースをやめますか？", body: "回った地点の進み具合が消えます。コースはまた作れます。", ok: "コースをやめる", danger: true }),
  changeSettings: () => ({ title: "部屋の設定を変えますか？", body: "変えると、全員の準備完了と会場の投票がリセットされます。練習中の人は待機室に戻ります。", ok: "変更する", danger: false }),
};

export function confirmCopy(kind, data = {}) {
  const make = Object.hasOwn(COPY,kind) && COPY[kind];
  if (!make) throw new Error(`確認の文がありません: ${kind}`);
  return make(data);
}
