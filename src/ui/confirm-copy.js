// 確認の窓の文をまとめる。出す基準：進行中のものが消える／ほかの人に影響する／元に戻せない。
// 取り消せる軽い操作（準備完了、消音、観戦の予約など）には出さない。
import { t } from "../locale/i18n.js";

const COPY = {
  resetBingo: () => ({ title: "ひとり用の遊びを入れ替えますか？", body: "今の盤や取り置き、お題の続きは消えます。日記の切手と野帳の記録は残ります。", ok: "入れ替える", danger: true }),
  teamBingo: () => ({ title: "班で新しい遊びを始めますか？", body: "班の全員に同じ遊びが届きます。ひとり用の盤と日記は残ります。", ok: "班で始める", danger: false }),
  resetTeamBingo: () => ({ title: "班の遊びを入れ替えますか？", body: "班の全員の盤や取り置き、今のお題が消えます。ひとり用の盤と日記は残ります。", ok: "全員分を入れ替える", danger: true }),
  teamGoal: () => ({ title: "班のお題を替えますか？", body: "今探している一枚とヒントが班の全員で切り替わります。見つけた記録は残ります。", ok: "お題を替える", danger: true }),
  markBingo: ({team}) => ({ title: "持ち寄ったマスに印を付けますか？", body: team ? "班のみんなの盤に印が残り、取り消せません。現地での観察記録にはなりません。" : "この印は取り消せません。現地での観察記録にはなりません。", ok: "印を付ける", danger: true }),
  discardCard: () => ({ title: "調査員証の編集をやめますか？", body: "保存していない変更は消えます。今の調査員証と公開設定はそのままです。", ok: "変更を破棄", danger: true }),
  sendNote: () => ({ title: "この一枚を班に送りますか？", body: "班の全員に届きます。後から入る人も、写真と場所を見たり手紙を残したりできます。送った後は取り消せません。", ok: "班に送る", danger: false }),
  leaveMatch: () => ({ title: "試合を退出しますか？", body: "途中で抜けると、この試合の得点は記録されません。", ok: "退出する", danger: true }),
  stopTrial: () => ({ title: "この練習をやめますか？", body: "今回のタイムは記録されません。種目の一覧に戻ります。", ok: "練習をやめる", danger: true }),
  changeGroup: ({name}) => ({ title: t("{name}の班に移りますか？",{name}), body: "今の班を抜けると、この端末から班の会話が消えます。", ok: "班を移る", danger: true }),
  sendInvitation: ({name,what}) => ({ title: t("{name}を「{what}」に誘いますか？",{name,what}), body: "相手にお誘いが届きます。同じ相手をもう一度誘えるのは1分後です。", ok: "誘う", danger: false }),
  leaveGroup: () => ({ title: "班を抜けますか？", body: "この端末から班の会話が消えます。「あとで見る」に残した手紙は引き続き読めます。", ok: "班を抜ける", danger: true }),
  dropDay: ({name,day}) => ({ title: name+"の観察日を削除しますか？", body: day+" の記録をこの端末から消します。削除した日付は戻せません。", ok: "削除する", danger: true }),
  submitPhoto: ({name,focus,day,replace}) => ({
    title:replace?"前の展示を入れ替えますか？":"一枚展の確認を依頼しますか？",
    body:(replace?t("前の一枚は取り下げます。"):"")+
      t("「{name}」の写真と注目点「{focus}」を確認担当に送ります。確認が済むと{day}まで公開されます。",{name,focus,day}),
    ok:replace?"入れ替えて依頼":"確認を依頼する",danger:!!replace,
  }),
  changeExpiry: ({name,day,published}) => ({
    title:"展示の最終日を変えますか？",
    body:t("「{name}」の展示は{day}までです。",{name,day})+
      (published?t("変更すると公開を中断し、もう一度確認を受けます。"):t("確認が済むまで公開されません。")),
    ok:"変更して依頼",danger:!!published,
  }),
  publish: () => ({title:"一枚展で公開しますか？",body:"写真と注目点を、掲載期限までほかの人も見られます。",ok:"公開する"}),
  withdraw: () => ({title:"一枚展から取り下げますか？",body:"展示から写真と注目点が消えます。",ok:"取り下げる",danger:true}),
  forgetNote: () => ({title:"手紙を「あとで見る」から外しますか？",body:"班が解散していると、この手紙はもう開けません。",ok:"外す",danger:true}),
  clearFlag: () => ({title:"集合旗を下ろしますか？",body:"班のみんなの地図から集合旗が消えます。",ok:"下ろす",danger:true}),
  leaveRoom: () => ({ title: "部屋を退出しますか？", body: "もう一度入るには、部屋をさがし直すか部屋番号を入れます。", ok: "退出する", danger: true }),
  disband: () => ({ title: "部屋を解散しますか？", body: "参加している全員が部屋から出て、部屋はなくなります。", ok: "解散する", danger: true }),
  passHost: ({ name }) => ({ title: `${name}さんに主催を譲りますか？`, body: "部屋の設定や開始の合図は、これから相手が行います。", ok: "譲る", danger: false }),
  passAndLeave: ({ name }) => ({ title: `${name}さんに主催を譲って退出しますか？`, body: "部屋は残り、相手が主催者になります。", ok: "譲って退出", danger: true }),
  kick: ({ name }) => ({ title: `${name}さんを部屋から外しますか？`, body: "相手は部屋の一覧に戻ります。もう一度入ることはできます。", ok: "外す", danger: true }),
  returnToTitle: () => ({ title: "タイトルに戻りますか？", body: "今の散歩を終えます。オンライン中は接続が切れます。保存した野帳や依頼の記録は残ります。", ok: "タイトルに戻る", cancel: "ここに残る", danger: false }),
  resetQuests: () => ({ title: "野帳の収集記録とクエストを消しますか？", body: "集めた生き物と写真、受けた依頼、出会った人の記録、手紙、物語の進み具合が消えます。消した記録は戻せません。", ok: "記録を消す", cancel: "消さずに戻る", danger: true }),
  clearStamps: () => ({ title: "スタンプ帳のスタンプをすべて消しますか？", body: "開発用の操作です。消したスタンプは戻せません。", ok: "すべて消す", danger: true }),
  deleteOutfit: ({ name }) => ({ title: `コーデ帳の「${name}」を削除しますか？`, body: "いま着ている服はそのままです。削除した保存は戻せません。", ok: "削除する", danger: true }),
  deleteCover: ({ name }) => ({ title: `保存した表紙「${name}」を削除しますか？`, body: "いまの表紙はそのままです。削除した保存は戻せません。", ok: "削除する", danger: true }),
  joinTeamPhoto: () => ({ title:"集合写真に入りますか？", body:"同じ試合の選手と観戦者が、あなたの姿を写真に保存できます。次の試合までに参加を取り消しても、すでに保存された写真は残ります。", ok:"写真に入る", danger:false }),
  replaceMatchPhoto: () => ({ title:"切手の写真を貼り替えますか？", body:"この切手に貼った写真は新しい一枚に替わります。前の写真には戻せません。", ok:"貼り替える", danger:true }),
  removeMatchPhoto: () => ({ title:"切手から写真を外しますか？", body:"この切手から集合写真を削除します。試合の記録と切手は残ります。", ok:"写真を外す", danger:true }),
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
