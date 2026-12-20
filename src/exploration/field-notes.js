// 学内写真だけからは決められないこと。掲示板の仮原稿や寄稿とは切り分ける。
export const passage=[
  {group:"夏鳥",names:["キビタキ","オオルリ","クロツグミ","センダイムシクイ","ヤブサメ","ツツドリ","ウグイス","アオジ"]},
  {group:"冬鳥",names:["ツグミ","ベニヒワ","アトリ","ハチジョウツグミ","オオワシ"]},
  {group:"旅鳥",names:["コハクチョウ"]}
];
export const birdGroup=name=>passage.find(g=>g.names.includes(name))?.group;
const village={source:"北海道西興部村「西おこっぺの動物」（2018年）",url:"https://www.vill.nishiokoppe.lg.jp/section/kyouiku/miyanomori/mokuiku/feeuub000007pkbk.html"};
export const fieldNotes={
  birch:{
    names:["シラカンバ"],
    text:"並木で白い幹を一本選んでみよう。夏には葉のわきから、実の集まりが垂れ下がります。秋には葉が黄色に、実が茶色に変わります。",
    source:"北海道「これって、なんの木？？？　シラカンバ」（2024年）",url:"https://www.pref.hokkaido.lg.jp/sr/sky/japanese_white_birch.html"
  },
  rowan:{
    names:["ナナカマド"],
    text:"夏に小さな白い花が集まって咲き、秋には赤い実がなります。葉の落ちた冬、通学路の木のどの枝に実が残っているかな？",
    source:"北海道「ナナカマド（七竈）」（2026年）",url:"https://www.pref.hokkaido.lg.jp/kn/tkn/hana/flower/hk009.html"
  },
  peacock:{
    names:["クジャクチョウ"],
    text:"成虫で冬を越すので、春先にも姿を見せます。幼虫はイラクサ科の植物の葉を食べます。学内の写真で、はねの表と裏のどちらが見えるかな？",
    source:"北海道厚沢部町「チョウの仲間」（2022年）",url:"https://www.town.assabu.lg.jp/site/rekumori/1416.html"
  },
  fox:{
    ...village,names:["キタキツネ"],
    text:"耳の裏と足先が黒いのが特徴です。学内の写真にはどちらが写っているかな？　実際に見かけたら、遠くからそっと見守ろう。"
  },
  deer:{
    ...village,names:["エゾシカ"],
    text:"冬には群れで雪の少ない場所へ移動します。学内の写真には何頭写っているかな？　写真の外にも仲間がいるかもしれません。"
  },
  squirrel:{
    names:["エゾリス"],
    text:"冬は耳先に長い房毛が伸びます。夏と冬の耳の輪郭を比べてみよう。",
    source:"釧路市動物園「エゾリス」（2026年）",url:"https://www.city.kushiro.lg.jp/zoo/shoukai/1001527/1001528/1001538.html"
  },
  hare:{
    names:["エゾユキウサギ"],
    text:"茶色の夏毛と白い冬毛。雪の残る季節にはどんな色に見えるだろう？",
    source:"環境省 北海道地方環境事務所「カモフラージュⅡ ユキウサギ」（2018年）",url:"https://hokkaido.env.go.jp/blog/2018/12/post-355.html"
  },
  passage:{
    names:["コハクチョウ"],
    text:"春と秋、渡りの途中に北海道の湖や沼に立ち寄ります。学内の記録は何月だろう？",
    source:"国立アイヌ民族博物館「アイヌと自然デジタル図鑑　ハクチョウ、オオハクチョウ」",url:"https://ainugo.nam.go.jp/siror/book/detail.php?book_id=A0346"
  },
  twins:{
    names:["ハシブトガラス","ハシボソガラス"],
    text:"横から見て、くちばしが太く、額が出ているのがハシブトガラスの特徴です。頭が隠れていたら、別の角度から見られるときに確かめよう。",
    source:"札幌市「カラスをよく知ろう」（2023年）",url:"https://www.city.sapporo.jp/kurashi/animal/choju/soudan/karasuaite/index.html"
  },
  food:{
    names:["モンシロチョウ"],
    text:"モンシロチョウの幼虫は、キャベツなどアブラナ科の植物を食べます。成虫が花に来ても、その植物で幼虫が育つとは限りません。",
    source:"国土交通省 中国地方整備局「モンシロチョウ」",url:"https://www.cgr.mlit.go.jp/ootagawa/Bio/terrest/index194.htm"
  },
  origin:{
    names:["セイヨウオオマルハナバチ"],
    text:"ヨーロッパ原産のハチです。日本では温室のトマトなどの受粉を助けるために輸入されました。学内では触らず、離れて花に来る様子を観察しよう。",
    source:"環境省「セイヨウオオマルハナバチ」",url:"https://www.env.go.jp/nature/intro/2outline/attention/seiyou.html"
  },
  winter:{
    names:["アトリ","ハチジョウツグミ","オオワシ","ベニヒワ"],
    text:"札幌の旭山記念公園では、冬鳥として紹介されています。キャンパスで記録されたのは何月だろう？",
    source:"旭山記念公園「旭山の野鳥120種　秋から春に見られる鳥」",url:"https://www.sapporo-park.or.jp/asahiyama/?page_id=2426"
  },
  migration:{
    names:["キビタキ","ツグミ"],
    text:"北海道の厚沢部町ではキビタキを夏鳥、ツグミを冬鳥としています。江別のキャンパスで観察された月と比べてみよう。渡りの時期は年や場所で変わります。",
    source:"北海道厚沢部町「鳥類（リスト）」",url:"https://www.town.assabu.lg.jp/site/rekumori/1406.html"
  }
};
export function noteFor(name,hidden){
  // 見比べる相手の種名から、別の依頼の答えが分かることもある。
  return Object.values(fieldNotes).find(n=>n.names.includes(name)&&!n.names.some(s=>hidden?.has(s)));
}
export function sourceLink(n){
  return `<a href="${n.url}" target="_blank" rel="noopener noreferrer">${n.source}</a>`;
}

export const projectId=265479;
export const participation="学内プロジェクトに参加しても、ゲームとアカウントはつながりません。本人の記録との照合と、現地観察のごほうびは準備中です。";
export const identification="名前は写真や音から確かめられる範囲で。例えば、カラスの仲間としか分からなければ、カラス属までで大丈夫です。";
