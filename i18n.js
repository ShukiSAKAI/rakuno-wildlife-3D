import { koEs } from "./i18n-ko-es.js";

// 左列の日本語を原文とする。韓国語とスペイン語の訳は別の表で管理する。
// 各行の順序は英語、繁体字中国語、簡体字中国語、マレー語。
const messages = {
  "場所をのぞいてみる": ["Visit this spot", "看看這裡", "看看这里", "Lihat tempat ini", "장소 둘러보기", "Visitar el lugar"],
  "30秒後に戻る": ["Return in 30 seconds", "30 秒後返回", "30 秒后返回", "Kembali selepas 30 saat", "30초 후 돌아오기", "Regreso en 30 segundos"],
  "散歩の準備": ["Prepare for your walk", "散步準備", "散步准备", "Bersedia untuk berjalan", "산책 준비", "Prepara tu paseo"],
  "ゲーム設定": ["Game settings", "遊戲設定", "游戏设置", "Tetapan permainan", "게임 설정", "Ajustes del juego"],
  "順に見る": ["Play slideshow", "依序播放", "依次播放", "Mainkan tayangan", "차례로 보기", "Ver en secuencia"],
  "動きを止める": ["Pause", "暫停", "暂停", "Jeda", "일시 정지", "Pausar"],
  "動きを再開": ["Resume", "繼續", "继续", "Sambung", "계속", "Reanudar"],
  "ほか": ["More", "更多", "更多", "Lain", "더보기", "Más"],
  "会話": ["Chat", "聊天", "聊天", "Sembang", "대화", "Chat"],
  "自動": ["Auto", "自動", "自动", "Auto", "자동", "Auto"],
  "歩行中": ["Walk", "步行中", "步行中", "Jalan", "걷는 중", "A pie"],
  "走行中": ["Run", "奔跑中", "奔跑中", "Lari", "달리기", "Correr"],
  "停止": ["Stop", "停止", "停止", "Henti", "정지", "Parar"],
  "そのほかの操作": ["More actions", "更多操作", "更多操作", "Tindakan lain", "기타 동작", "Más acciones"],
  "記録する": ["Record", "記錄", "记录", "Rekod", "기록하기", "Registrar"],
  "絞りこみ": ["Filters", "篩選", "筛选", "Penapis", "필터", "Filtros"],
  "分類で絞りこむ": ["Filter by group", "依分類篩選", "按分类筛选", "Tapis mengikut kumpulan", "분류별 필터", "Filtrar por grupo"],
  "分類の絞りこみを閉じる": ["Hide filters", "收起篩選", "收起筛选", "Tutup penapis", "필터 닫기", "Ocultar filtros"],
  "種名・学名で検索": ["Search by name or scientific name", "搜尋物種名或學名", "搜索物种名或学名", "Cari nama atau nama saintifik", "이름 또는 학명 검색", "Buscar por nombre común o científico"],
  "表紙をめくる": ["Open notebook", "翻開筆記本", "打开笔记本", "Buka buku nota", "수첩 열기", "Abrir cuaderno"],
  "季節と時間・生き物・音と見え方・クエスト": ["Season, time, wildlife, sound, display and quests", "季節、時間、生物、音效、畫面、任務", "季节、时间、生物、声音、画面、任务", "Musim, masa, hidupan, bunyi, paparan dan misi", "계절, 시간, 생물, 소리, 화면, 퀘스트", "Estación, hora, fauna y flora, sonido, pantalla y misiones"],
  "酪農学園大学": ["Rakuno Gakuen University", "酪農學園大學", "酪农学园大学", "Universiti Rakuno Gakuen"],
  "いきもの散歩": ["Wildlife Walk", "生物漫步", "生物漫步", "Jelajah Hidupan Liar"],
  "酪農学園大学 いきもの散歩": ["Rakuno Gakuen University Wildlife Walk", "酪農學園大學 生物漫步", "酪农学园大学 生物漫步", "Jelajah Hidupan Liar Universiti Rakuno Gakuen"],
  "酪農学園大学 いきもの散歩（デモ）": ["Rakuno Gakuen University Wildlife Walk (Demo)", "酪農學園大學 生物漫步（示範版）", "酪农学园大学 生物漫步（演示版）", "Jelajah Hidupan Liar Universiti Rakuno Gakuen (Demo)"],
  "キャンパスを歩いて、iNaturalist に記録された生き物を探そう（デモ版）": ["Explore the campus and discover wildlife recorded on iNaturalist (demo).", "漫步校園，尋找 iNaturalist 上有紀錄的生物（示範版）。", "漫步校园，寻找 iNaturalist 上有记录的生物（演示版）。", "Terokai kampus dan temui hidupan liar yang direkodkan di iNaturalist (demo)."],
  "言語": ["Language", "語言", "语言", "Bahasa"],
  "日本語": ["Japanese", "日文", "日语", "Bahasa Jepun", "일본어", "Japonés"],
  "読み込みの進捗": ["Loading progress", "載入進度", "加载进度", "Kemajuan pemuatan"],
  "遊ぶ": ["Play", "開始遊戲", "开始游戏", "Main"],
  "再読み込み": ["Reload", "重新載入", "重新加载", "Muat semula"],
  "キャンパスを準備しています。もうしばらくお待ちください。": ["Preparing the campus. Please wait a little longer.", "正在準備校園，請稍候。", "正在准备校园，请稍候。", "Kampus sedang disediakan. Sila tunggu sebentar lagi."],
  "3D画面の描画が中断されました。再読み込みして開き直してください。": ["3D rendering was interrupted. Reload to continue.", "3D 繪圖已中斷，請重新載入。", "3D 渲染已中断，请重新加载。", "Paparan 3D terganggu. Muat semula untuk meneruskan."],
  "3D画面を準備できませんでした。再読み込みしてください。": ["The 3D scene could not be prepared. Please reload.", "無法準備 3D 場景，請重新載入。", "无法准备 3D 场景，请重新加载。", "Pemandangan 3D tidak dapat disediakan. Sila muat semula."],
  "ゲームを読み込めませんでした。通信状況を確認して再読み込みしてください。": ["The game could not be loaded. Check your connection and reload.", "無法載入遊戲，請檢查網路連線後重新載入。", "无法加载游戏，请检查网络连接后重新加载。", "Permainan tidak dapat dimuatkan. Semak sambungan dan muat semula."],
  "3D描画を開始できませんでした。WebGL 2に対応したブラウザで開き直してください。": ["3D rendering could not start. Try a browser that supports WebGL 2.", "無法啟動 3D 繪圖。請使用支援 WebGL 2 的瀏覽器。", "无法启动 3D 渲染。请使用支持 WebGL 2 的浏览器。", "Paparan 3D tidak dapat dimulakan. Gunakan pelayar yang menyokong WebGL 2."],
  "{label}を読み込めませんでした。通信状況を確認して再読み込みしてください。": ["Could not load {label}. Check your connection and reload.", "無法載入{label}，請檢查網路連線後重新載入。", "无法加载{label}，请检查网络连接后重新加载。", "Tidak dapat memuatkan {label}. Semak sambungan dan muat semula."],
  "生き物の観察データ": ["wildlife observations", "生物觀察紀錄", "生物观察记录", "rekod pemerhatian hidupan liar"],
  "地図データ": ["map data", "地圖資料", "地图数据", "data peta"],
  "標高データ": ["elevation data", "海拔資料", "海拔数据", "data ketinggian"],
  "キャンパスの境界データ": ["campus boundaries", "校園邊界資料", "校园边界数据", "sempadan kampus"],
  "アバター（学類のおすすめ）を選ぶ": ["Choose an avatar", "選擇角色", "选择角色", "Pilih avatar"],
  "アバターの見た目を選ぶ": ["Choose an avatar appearance", "選擇角色外觀", "选择角色外观", "Pilih rupa avatar"],
  "着替える（服・帽子・小物・色）": ["Customize clothing and accessories", "更換服裝、帽子、配件和顏色", "更换服装、帽子、配饰和颜色", "Sesuaikan pakaian dan aksesori"],
  "みんなと一緒に歩く（オンライン）": ["Walk with others (online)", "和其他人一起散步（線上）", "和其他人一起散步（在线）", "Berjalan bersama pemain lain (dalam talian)"],
  "ほかの人の姿が見え、あいさつやグループで遊べます": ["See other players, greet them and play in groups.", "可以看見其他玩家、打招呼和組隊遊玩。", "可以看见其他玩家、打招呼和组队游玩。", "Lihat pemain lain, bertegur sapa dan bermain dalam kumpulan."],
  "表示名（空欄ならゲスト）": ["Display name (blank for Guest)", "顯示名稱（留空為訪客）", "显示名称（留空为访客）", "Nama paparan (kosongkan untuk Tetamu)"],
  "オンラインでの表示名": ["Online display name", "線上顯示名稱", "在线显示名称", "Nama paparan dalam talian"],
  "操作の方法": ["Input method", "操作方式", "操作方式", "Kaedah kawalan"],
  "キーボードとマウス": ["Keyboard and mouse", "鍵盤與滑鼠", "键盘和鼠标", "Papan kekunci dan tetikus"],
  "タッチ（指で操作）": ["Touch controls", "觸控操作", "触屏操作", "Kawalan sentuh"],
  "散歩コース": ["Walking route", "散步路線", "散步路线", "Laluan berjalan kaki"],
  "自由に散歩する": ["Explore freely", "自由散步", "自由散步", "Teroka secara bebas"],
  "白樺並木コース（3か所）": ["Birch Avenue (3 stops)", "白樺林蔭道（3 站）", "白桦林荫道（3 站）", "Laluan Pokok Birch (3 hentian)"],
  "白樺並木コース": ["Birch Avenue", "白樺林蔭道", "白桦林荫道", "Laluan Pokok Birch"],
  "学内の小径": ["Campus Paths", "校園小徑", "校园小径", "Laluan Kampus"],
  "森の散策路": ["Forest Trail", "森林步道", "森林步道", "Denai Hutan"],
  "自動で巡る（入口から開始）": ["Follow the route automatically (start at the entrance)", "自動沿路線行走（從入口出發）", "自动沿路线行走（从入口出发）", "Ikut laluan secara automatik (bermula di pintu masuk)"],
  "散歩をはじめる": ["Start walking", "開始散步", "开始散步", "Mula berjalan"],
  "散歩をつづける": ["Resume walking", "繼續散步", "继续散步", "Sambung berjalan"],
  "操作の練習（チュートリアル）をもう一度": ["Replay the tutorial", "重玩操作教學", "重玩操作教程", "Ulang tutorial"],
  "操作の一覧": ["Controls", "操作說明", "操作说明", "Senarai kawalan"],
  "設定（季節・時間帯・天気・生き物の記録・BGM・苦手な生き物）": ["Settings (season, time, weather, observations, music and excluded wildlife)", "設定（季節、時間、天氣、觀察紀錄、音樂與排除的生物）", "设置（季节、时间、天气、观察记录、音乐与排除的生物）", "Tetapan (musim, masa, cuaca, pemerhatian, muzik dan hidupan yang dikecualikan)"],
  "季節": ["Season", "季節", "季节", "Musim"],
  "時間帯": ["Time of day", "時段", "时段", "Waktu"],
  "天気": ["Weather", "天氣", "天气", "Cuaca"],
  "生き物の記録": ["Wildlife observations", "生物觀察紀錄", "生物观察记录", "Pemerhatian hidupan liar"],
  "早回し": ["Fast-forward", "快轉", "快进", "Percepat masa"],
  "固定": ["Fixed", "固定", "固定", "Tetap"],
  "移り変わる": ["Changing", "變化", "变化", "Berubah"],
  "今の季節から": ["From the current season", "從目前季節開始", "从当前季节开始", "Daripada musim semasa"],
  "春から": ["From spring", "從春天開始", "从春天开始", "Daripada musim bunga"],
  "夏から": ["From summer", "從夏天開始", "从夏天开始", "Daripada musim panas"],
  "秋から": ["From autumn", "從秋天開始", "从秋天开始", "Daripada musim luruh"],
  "冬から": ["From winter", "從冬天開始", "从冬天开始", "Daripada musim sejuk"],
  "現実の季節": ["Current real-world season", "現實季節", "现实季节", "Musim dunia sebenar"],
  "おまかせ": ["Random", "隨機", "随机", "Rawak"],
  "春": ["Spring", "春天", "春天", "Musim bunga"],
  "夏": ["Summer", "夏天", "夏天", "Musim panas"],
  "秋": ["Autumn", "秋天", "秋天", "Musim luruh"],
  "冬": ["Winter", "冬天", "冬天", "Musim sejuk"],
  "晴れ": ["Clear", "晴朗", "晴朗", "Cerah"],
  "くもり": ["Cloudy", "多雲", "多云", "Mendung"],
  "曇り": ["Cloudy", "多雲", "多云", "Mendung"],
  "雨": ["Rain", "下雨", "下雨", "Hujan"],
  "雪": ["Snow", "下雪", "下雪", "Salji"],
  "雪（冬だけ）": ["Snow (winter only)", "下雪（僅限冬天）", "下雪（仅限冬天）", "Salji (musim sejuk sahaja)"],
  "霧": ["Fog", "霧", "雾", "Kabus"],
  "5〜10分ごとに変わる": ["Changes every 5–10 min", "每 5–10 分鐘變化", "每 5–10 分钟变化", "Berubah setiap 5–10 minit"],
  "すべての記録": ["All observations", "所有觀察紀錄", "所有观察记录", "Semua pemerhatian"],
  "いまの季節の記録": ["Current season only", "僅目前季節", "仅当前季节", "Musim semasa sahaja"],
  "自動（場面に合わせて曲を切り替える）": ["Auto (music changes with the scene)", "自動（隨場景切換音樂）", "自动（随场景切换音乐）", "Auto (muzik mengikut suasana)"],
  "オフ（鳴らさない）": ["Off (no music)", "關閉音樂", "关闭音乐", "Matikan muzik"],
  "苦手な生き物（生き物クエストに出さない）": ["Exclude wildlife from quests", "不在任務中出現的生物", "不在任务中出现的生物", "Kecualikan hidupan liar daripada misi"],
  "外来種": ["Introduced species", "外來物種", "外来物种", "Spesies diperkenalkan"],
  "アライグマを出す（北アメリカから持ちこまれて野生化した外来種）": ["Show raccoons (introduced from North America)", "顯示浣熊（從北美引進的外來種）", "显示浣熊（从北美引入的外来种）", "Papar rakun (diperkenalkan dari Amerika Utara)"],
  "クエストの進み具合をリセット": ["Reset quest progress", "重設任務進度", "重置任务进度", "Tetapkan semula kemajuan misi"],
  "旗印の立つスタート地点に向かいましょう": ["Head to the flag at the starting point.", "請前往旗幟標示的起點。", "请前往旗帜标示的起点。", "Pergi ke bendera di titik permulaan."],
  "紫の旗": ["Purple flag", "紫色旗幟", "紫色旗帜", "Bendera ungu"],
  "自動散歩": ["Auto walk", "自動散步", "自动散步", "Jalan automatik"],
  "本館側の並木入口": ["Main Hall entrance to Birch Avenue", "本館側的林蔭道入口", "本馆侧的林荫道入口", "Pintu Laluan Birch di sisi Bangunan Utama"],
  "白樺並木の中ほど": ["Middle of Birch Avenue", "白樺林蔭道中段", "白桦林荫道中段", "Pertengahan Laluan Birch"],
  "国道側の並木入口": ["Highway entrance to Birch Avenue", "國道側的林蔭道入口", "国道侧的林荫道入口", "Pintu Laluan Birch di sisi lebuh raya"],
  "案内所そば": ["Near the information booth", "服務台旁", "服务台旁", "Berhampiran pondok maklumat"],
  "学内道路の分かれ道": ["Campus road junction", "校園道路岔口", "校园道路岔口", "Simpang jalan kampus"],
  "小径の曲がり角": ["Bend in the path", "小徑轉彎處", "小径转弯处", "Selekoh laluan"],
  "広場沿いの小径": ["Path by the plaza", "廣場旁的小徑", "广场旁的小径", "Laluan di tepi dataran"],
  "建物沿いの通り": ["Walkway by the buildings", "建築物旁的通道", "建筑物旁的通道", "Laluan di tepi bangunan"],
  "学内の小径のゴール": ["End of Campus Paths", "校園小徑終點", "校园小径终点", "Tamat Laluan Kampus"],
  "森の入口": ["Forest entrance", "森林入口", "森林入口", "Pintu masuk hutan"],
  "森の南側の小径": ["South forest path", "森林南側的小徑", "森林南侧的小径", "Denai selatan hutan"],
  "森の奥の曲がり角": ["Bend deeper in the forest", "森林深處的轉彎處", "森林深处的转弯处", "Selekoh di dalam hutan"],
  "森の東側の小径": ["East forest path", "森林東側的小徑", "森林东侧的小径", "Denai timur hutan"],
  "グラウンド脇の道": ["Path beside the sports field", "運動場旁的小徑", "运动场旁的小径", "Laluan di tepi padang"],
  "森の北側の曲がり角": ["North forest bend", "森林北側的轉彎處", "森林北侧的转弯处", "Selekoh utara hutan"],
  "入口へ下る道": ["Downhill path to the entrance", "下坡返回入口的小徑", "下坡返回入口的小径", "Laluan menurun ke pintu masuk"],
  "森の入口に戻る": ["Return to the forest entrance", "回到森林入口", "回到森林入口", "Kembali ke pintu masuk hutan"],
  "{name}に到着しました。": ["Arrived at {name}.", "已抵達：{name}。", "已抵达：{name}。", "Tiba di {name}."],
  "{name}を巡り終えました。": ["Completed the route: {name}.", "已完成路線：{name}。", "已完成路线：{name}。", "Laluan selesai: {name}."],
  "並木の奥を見渡してみましょう。": ["Look down the tree-lined avenue.", "看看林蔭道的另一端。", "看看林荫道的另一端。", "Lihat ke hujung laluan berpokok."],
  "白樺の幹や、道の両側の草木を見比べてみましょう。": ["Compare the birch trunks and the plants on both sides of the path.", "比較白樺樹幹和步道兩旁的植物。", "比较白桦树干和步道两旁的植物。", "Bandingkan batang pokok birch dan tumbuhan di kedua-dua sisi laluan."],
  "通れない場所で自動散歩を止めました。次の旗まで手動で進めます。": ["Auto walk stopped at an obstacle. Continue to the next flag manually.", "自動散步遇到障礙而停止。請手動前往下一面旗幟。", "自动散步遇到障碍而停止。请手动前往下一面旗帜。", "Jalan automatik terhenti di halangan. Teruskan ke bendera seterusnya secara manual."],
  "観察 {shown} 件を表示（位置が非公開・ぼかし済みの {hidden} 件は除外）": ["Showing {shown} observations. {hidden} with private or obscured locations are excluded.", "顯示 {shown} 筆觀察紀錄（排除 {hidden} 筆位置不公開或已模糊的紀錄）。", "显示 {shown} 条观察记录（排除 {hidden} 条位置不公开或已模糊的记录）。", "Memaparkan {shown} pemerhatian. {hidden} lokasi peribadi atau dirahsiakan tidak disertakan."],
  "まだ野帳にない生き物": ["Not yet in your field notebook", "還沒記在野帳上的生物", "还没记在野帐上的生物", "Belum ada dalam buku lapangan"],
  "押すと、見に行くリストに入れます": ["Tap to add to your list of things to go and see", "點一下加入「去看看」清單", "点一下加入「去看看」清单", "Ketik untuk tambah ke senarai untuk dilihat"],
  "{m}月": ["Month {m}", "{m}月", "{m}月", "Bulan {m}"],
  "近くの生き物": ["Nearby wildlife", "附近的生物", "附近的生物", "Hidupan liar berdekatan"],
  "全体図": ["Campus map", "校園全圖", "校园全图", "Peta kampus"],
  "地図": ["Map", "地圖", "地图", "Peta"],
  "閉じる": ["Close", "關閉", "关闭", "Tutup"],
  "戻る": ["Return", "返回", "返回", "Kembali"],
  "設定": ["Settings", "設定", "设置", "Tetapan"],
  "チャット": ["Chat", "聊天", "聊天", "Sembang"],
  "クエスト": ["Quests", "任務", "任务", "Misi"],
  "野帳": ["Field notebook", "野外筆記", "野外笔记", "Buku catatan lapangan"],
  "野帳を開く": ["Open the field notebook", "開啟野外筆記", "打开野外笔记", "Buka buku catatan lapangan"],
  "情報": ["Info", "資訊", "信息", "Maklumat"],
  "写真で表示": ["Show photos", "顯示照片", "显示照片", "Papar foto"],
  "相棒": ["Companion", "夥伴", "伙伴", "Teman"],
  "オンライン": ["Online", "線上", "在线", "Dalam talian"],
  "一時停止・メニュー": ["Pause / menu", "暫停／選單", "暂停／菜单", "Jeda / menu"],
  "全画面で遊ぶ": ["Play in fullscreen", "全螢幕遊玩", "全屏游玩", "Main dalam skrin penuh"],
  "出典・ライセンス": ["Sources and licenses", "來源與授權", "来源与许可", "Sumber dan lesen"],
  "iNaturalist で記録を見る": ["View observation on iNaturalist", "在 iNaturalist 查看觀察紀錄", "在 iNaturalist 查看观察记录", "Lihat pemerhatian di iNaturalist"],
  "iNaturalist で種のページを見る": ["View species on iNaturalist", "在 iNaturalist 查看物種頁面", "在 iNaturalist 查看物种页面", "Lihat spesies di iNaturalist"],
  "写真": ["Photo", "照片", "照片", "Foto"],
  "観察日": ["Observed on", "觀察日期", "观察日期", "Tarikh pemerhatian"],
  "不明": ["Unknown", "未知", "未知", "Tidak diketahui"],
  "研究用": ["Research grade", "研究等級", "研究级别", "Gred penyelidikan"],
  "要同定": ["Needs identification", "待鑑定", "待鉴定", "Perlu dikenal pasti"],
  "カジュアル": ["Casual", "一般紀錄", "一般记录", "Rekod biasa"],
  "植物": ["Plants", "植物", "植物", "Tumbuhan"],
  "鳥類": ["Birds", "鳥類", "鸟类", "Burung"],
  "昆虫": ["Insects", "昆蟲", "昆虫", "Serangga"],
  "菌類": ["Fungi", "真菌", "真菌", "Kulat"],
  "哺乳類": ["Mammals", "哺乳類", "哺乳类", "Mamalia"],
  "クモ類": ["Arachnids", "蛛形綱", "蛛形纲", "Araknid"],
  "両生類": ["Amphibians", "兩棲類", "两栖类", "Amfibia"],
  "爬虫類": ["Reptiles", "爬蟲類", "爬虫类", "Reptilia"],
  "魚類": ["Fish", "魚類", "鱼类", "Ikan"],
  "軟体動物": ["Mollusks", "軟體動物", "软体动物", "Moluska"],
  "その他の動物": ["Other animals", "其他動物", "其他动物", "Haiwan lain"],
  "その他": ["Other", "其他", "其他", "Lain-lain"],
  "写真は撮影者の権利保護のため、iNaturalist でご覧ください": ["View the photo on iNaturalist to respect the photographer’s rights.", "為尊重攝影者的權利，請在 iNaturalist 查看照片。", "为尊重摄影者的权利，请在 iNaturalist 查看照片。", "Lihat foto di iNaturalist untuk menghormati hak jurugambar.", "촬영자의 권리를 존중하여 iNaturalist에서 사진을 확인하세요.", "Consulta la foto en iNaturalist para respetar los derechos de su autor."],
  "苦手な生き物を除くと、今は頼めるクエストがありません。": ["No quests are available with your current wildlife exclusions.", "依照目前的生物排除設定，暫無可接受的任務。", "按照当前的生物排除设置，暂时没有可接受的任务。", "Tiada misi dengan tetapan pengecualian hidupan liar sekarang.", "현재 생물 제외 설정으로는 받을 수 있는 퀘스트가 없습니다.", "No hay misiones disponibles con tus exclusiones de especies actuales."],
  "今は頼めるクエストがありません。": ["I have no quest for you right now.", "我現在沒有可以委託的任務。", "我现在没有可以委托的任务。", "Buat masa ini, saya tiada misi untuk anda.", "지금은 부탁할 퀘스트가 없습니다.", "Por ahora no tengo ninguna misión para ti."],
  "探してほしい生き物：{name}": ["Could you look for this species? {name}", "能幫忙找找這種生物嗎？{name}", "能帮忙找找这种生物吗？{name}", "Boleh carikan spesies ini? {name}", "이 생물을 찾아 주시겠어요? {name}", "¿Puedes buscar esta especie? {name}"],
  "探している生き物：{name}": ["Current target: {name}", "目前的觀察目標：{name}", "当前的观察目标：{name}", "Sasaran semasa: {name}", "현재 관찰 대상: {name}", "Objetivo actual: {name}"],
  "報告を野帳に記録しました：{name}": ["Report logged in your field notebook: {name}", "已將回報記入野外筆記：{name}", "已将报告记入野外笔记：{name}", "Laporan dicatat dalam buku catatan: {name}", "관찰 수첩에 보고를 기록했습니다: {name}", "Informe anotado en el cuaderno de campo: {name}"],
  "同時に引き受けられるクエストは5つまでです。": ["You can have up to five active quests.", "最多可同時接受五個任務。", "最多可同时接受五个任务。", "Anda boleh mempunyai sehingga lima misi aktif.", "퀘스트는 동시에 최대 5개까지 받을 수 있습니다.", "Puedes tener hasta cinco misiones activas."],
  "どこで見たかは、もう教えないよ。自分で探してみて": ["Find it without a location hint.", "試著不靠地點提示找找看。", "试着不靠地点提示找找看。", "Cuba cari tanpa petunjuk lokasi.", "위치 힌트 없이 찾아보세요.", "Intenta buscar sin una pista de ubicación."],
  "「{place}」のあたりで記録されているよ": ["Recorded near {place}.", "曾在 {place} 附近有觀察紀錄。", "曾在 {place} 附近有观察记录。", "Direkodkan berhampiran {place}.", "{place} 부근에서 관찰되었습니다.", "Observado cerca de {place}."],
  "キャンパスのどこかで記録されているよ": ["Recorded somewhere on campus.", "校園內曾有觀察紀錄。", "校园内曾有观察记录。", "Direkodkan di suatu tempat di kampus.", "캠퍼스에서 관찰된 기록이 있습니다.", "Observado en algún lugar del campus."],
  "ミニマップの黄色い円のあたりを探してみて": ["Search around the yellow circle on the minimap.", "到小地圖上的黃色圓圈附近尋找。", "到小地图上的黄色圆圈附近寻找。", "Cari sekitar bulatan kuning pada peta mini.", "미니맵의 노란 원 주변을 찾아보세요.", "Busca cerca del círculo amarillo del minimapa."],
  "目印の {distance} m 以内で観察しよう（PC は F、スマホは目印をタップ）": ["Observe the marker within {distance} m (F on desktop, tap the marker on mobile).", "請在標記 {distance} 公尺內觀察（電腦按 F，手機點選標記）。", "请在标记 {distance} 米内观察（电脑按 F，手机点击标记）。", "Perhatikan penanda dalam jarak {distance} m (F pada komputer, ketik penanda pada telefon).", "표시에서 {distance} m 이내로 접근해 관찰하세요(PC: F, 휴대전화: 표시 터치).", "Observa a menos de {distance} m del marcador (F en PC; toca el marcador en el móvil)."],
  "むずかしさ": ["Difficulty", "難度", "难度", "Kesukaran", "난이도", "Dificultad"],
  "あとで": ["Later", "稍後", "稍后", "Nanti", "나중에", "Más tarde"],
  "探してくる": ["Keep looking", "繼續尋找", "继续寻找", "Teruskan mencari", "계속 찾기", "Seguir buscando"],
  "ヒントをもらう": ["Get a hint", "取得提示", "获取提示", "Dapatkan petunjuk", "힌트 받기", "Obtener una pista"],
  "やめる": ["Cancel", "取消", "取消", "Batal", "취소", "Cancelar"],
  "分類": ["Group", "分類", "分类", "Kumpulan", "분류", "Grupo"],
  "大学内の記録": ["Campus observations", "校園內的觀察紀錄", "校园内的观察记录", "Pemerhatian di kampus", "캠퍼스 관찰 기록", "Observaciones en el campus"],
  "記録の多い月": ["Peak observation months", "觀察紀錄最多的月份", "观察记录最多的月份", "Bulan dengan pemerhatian terbanyak", "관찰이 많은 달", "Meses con más observaciones"],
  "記録の多い場所": ["Most recorded locations", "觀察紀錄最多的地點", "观察记录最多的地点", "Lokasi dengan rekod terbanyak", "관찰이 많은 장소", "Lugares con más observaciones"],
  "見つけた日": ["Date found", "發現日期", "发现日期", "Tarikh ditemui", "발견일", "Fecha del hallazgo"],
  "野帳にもどる": ["Back to field notebook", "返回野外筆記", "返回野外笔记", "Kembali ke buku catatan", "관찰 수첩으로 돌아가기", "Volver al cuaderno de campo"],
  "地図で記録の場所を見る": ["See observations on the map", "在地圖上查看觀察地點", "在地图上查看观察地点", "Lihat lokasi pemerhatian pada peta", "지도에서 관찰 위치 보기", "Ver los lugares de observación en el mapa"],
  "この大学の記録を iNaturalist で見る": ["See campus observations on iNaturalist", "在 iNaturalist 查看校園內的觀察紀錄", "在 iNaturalist 查看校园内的观察记录", "Lihat pemerhatian kampus di iNaturalist", "iNaturalist에서 캠퍼스 관찰 기록 보기", "Ver las observaciones del campus en iNaturalist"],
  "大学内の記録の写真": ["Photos of campus observations", "校園觀察紀錄的照片", "校园观察记录的照片", "Foto pemerhatian kampus", "캠퍼스 관찰 사진", "Fotos de observaciones en el campus"],
  "見つけた生き物 {count}種類": ["Species found: {count}", "已發現 {count} 種生物", "已发现 {count} 种生物", "Spesies ditemui: {count}", "발견한 생물: {count}종", "Especies encontradas: {count}"],
  "{count}種類": ["{count} species", "{count} 種", "{count} 种", "{count} spesies", "{count}종", "{count} especies"],
  "大学で記録された {total}種類のうち、{found}種類を見つけた": ["Found {found} of {total} species recorded on campus.", "已發現校園紀錄中 {total} 種生物的 {found} 種。", "已发现校园记录中 {total} 种生物的 {found} 种。", "Menemui {found} daripada {total} spesies yang direkodkan di kampus.", "캠퍼스에 기록된 {total}종 중 {found}종을 발견했습니다.", "Has encontrado {found} de las {total} especies registradas en el campus."],
  "調査員ランク": ["Research rank", "調查員等級", "调查员等级", "Pangkat penyelidik", "조사원 등급", "Rango de investigador"],
  "ランク": ["Rank", "等級", "等级", "Pangkat", "등급", "Rango"],
  "見習い": ["Trainee", "見習生", "见习生", "Pelatih", "견습생", "Aprendiz"],
  "駆け出し調査員": ["Junior researcher", "初級調查員", "初级调查员", "Penyelidik baharu", "초보 조사원", "Investigador novel"],
  "調査員": ["Researcher", "調查員", "调查员", "Penyelidik", "조사원", "Investigador"],
  "ベテラン調査員": ["Senior researcher", "資深調查員", "资深调查员", "Penyelidik kanan", "베테랑 조사원", "Investigador veterano"],
  "フィールドの達人": ["Field expert", "野外達人", "野外达人", "Pakar lapangan", "현장 전문가", "Experto de campo"],
  "キャンパス博士": ["Campus expert", "校園博士", "校园博士", "Pakar kampus", "캠퍼스 박사", "Experto del campus"],
  "バッジ {sum} / {max} 段階": ["Badge levels {sum} / {max}", "徽章進度 {sum} / {max}", "徽章进度 {sum} / {max}", "Tahap lencana {sum} / {max}", "배지 {sum} / {max}단계", "Niveles de insignias {sum} / {max}"],
  "散歩の能力": ["Walking skills", "散步能力", "散步能力", "Kemahiran berjalan", "산책 능력", "Habilidades de paseo"],
  "走る速さ": ["Running speed", "跑步速度", "跑步速度", "Kelajuan larian", "달리기 속도", "Velocidad al correr"],
  "ジャンプの高さ": ["Jump height", "跳躍高度", "跳跃高度", "Ketinggian lompatan", "점프 높이", "Altura del salto"],
  "落下のゆるやかさ": ["Slower fall", "緩降", "缓降", "Jatuh perlahan", "느린 낙하", "Caída lenta"],
  "名札が見える距離": ["Name tag range", "名牌可見距離", "名牌可见距离", "Jarak tanda nama", "이름표 표시 거리", "Alcance de etiquetas"],
  "哺乳類・爬虫類": ["Mammals & reptiles", "哺乳類、爬蟲類", "哺乳类、爬行类", "Mamalia dan reptilia", "포유류·파충류", "Mamíferos y reptiles"],
  "昆虫・クモ類・両生類": ["Insects, arachnids & amphibians", "昆蟲、蛛形類、兩棲類", "昆虫、蛛形类、两栖类", "Serangga, araknid dan amfibia", "곤충·거미류·양서류", "Insectos, arácnidos y anfibios"],
  "植物・菌類など": ["Plants, fungi & others", "植物、真菌等", "植物、真菌等", "Tumbuhan, kulat dan lain-lain", "식물·균류 등", "Plantas, hongos y otros"],
  "図鑑に新しい種を登録すると経験値が{xp}増えます。あと{left}種類でレベルアップ。": ["Earn {xp} XP per new species in your guide. Next level in {left}.", "圖鑑每新增一種可得 {xp} XP。再收集 {left} 種就能升級。", "图鉴每新增一种可得 {xp} XP。再收集 {left} 种就能升级。", "Setiap spesies baharu dalam panduan memberi {xp} XP. Lagi {left} untuk naik tahap.", "도감에 새로 등록한 종마다 {xp} XP를 받아요. {left}종 더 등록하면 레벨이 올라요.", "Gana {xp} XP por cada especie nueva en la guía. Faltan {left} para subir de nivel."],
  "ジャンプか落下の能力を得ると、広い場所で上矢印を押してジャンプできます。": ["After gaining a jump or slow fall skill, tap the up arrow in an open area to jump.", "獲得跳躍或緩降能力後，在空曠處點擊向上箭頭就能跳躍。", "获得跳跃或缓降能力后，在空旷处点击向上箭头就能跳跃。", "Selepas mendapat kemahiran melompat atau jatuh perlahan, tekan anak panah atas di kawasan lapang untuk melompat.", "점프나 느린 낙하 능력을 얻으면 넓은 곳에서 위쪽 화살표를 눌러 점프할 수 있어요.", "Al conseguir la habilidad de salto o caída lenta, toca la flecha hacia arriba en un espacio abierto para saltar."],
  "右の生き物を図鑑に登録すると、星がついて能力がさらに伸びます。": ["Add a species on the right to earn a star and an extra boost.", "將右側的生物加入圖鑑就能獲得星星和額外的能力加成。", "将右侧的生物加入图鉴就能获得星星和额外的能力加成。", "Daftarkan spesies di sebelah kanan untuk mendapat bintang dan bonus.", "오른쪽 생물을 도감에 등록하면 별이 붙고 능력이 더 올라요.", "Registra una especie de la derecha para ganar una estrella y una mejora extra."],
  "散歩で能力を使う": ["Use skills on walks", "散步時使用能力", "散步时使用能力", "Gunakan kemahiran semasa berjalan", "산책할 때 능력 사용", "Usar habilidades en el paseo"],
  "レベルアップ": ["Level up", "升級", "升级", "Naik tahap", "레벨 업", "Subes de nivel"],
  "計{total}": ["Total {total}", "共{total}", "共{total}", "Jumlah {total}", "총 {total}", "Total {total}"],
  "今の図鑑で到達できる最高レベルです。": ["You’ve reached the highest level available in this guide.", "已達到目前圖鑑的最高等級。", "已达到当前图鉴的最高等级。", "Anda mencapai tahap tertinggi untuk panduan ini.", "현재 도감에서 가능한 최고 레벨입니다.", "Has alcanzado el nivel más alto disponible en esta guía."],
  "野帳に書きこみました": ["Added to your fieldbook", "已記入野帳", "已记入野帐", "Dicatat dalam buku lapangan", "야장에 기록했어요", "Anotado en tu cuaderno"],
  "お題のバッジ（見つけるほどレベルアップ）": ["Badges (level up by finding more species)", "徽章（發現越多，等級越高）", "徽章（发现越多，等级越高）", "Lencana (naik taraf dengan lebih banyak penemuan)", "배지 (더 많이 찾으면 등급 상승)", "Insignias (suben de nivel con los hallazgos)"],
  "すべて": ["All", "全部", "全部", "Semua", "전체", "Todo"],
  "まだ何も書いていません。頭に「！」の出ている人からクエストを受けて、生き物を見つけて報告すると、ここに書きこまれます。": ["Your notebook is empty. Accept a quest from someone marked !, find the species and report back to record it here.", "野外筆記是空的。向標有「！」的人接受任務，找到生物後回報，即可記入筆記。", "野外笔记是空的。向标有「！」的人接受任务，找到生物后报告，即可记入笔记。", "Buku catatan masih kosong. Terima misi daripada orang bertanda !, cari spesies dan laporkan untuk mencatatkannya di sini.", "관찰 수첩이 비어 있습니다. ! 표시가 있는 사람에게 퀘스트를 받고, 생물을 찾아 보고하면 여기에 기록됩니다.", "Tu cuaderno está vacío. Acepta una misión de un personaje marcado con !, encuentra la especie e informa para anotarla aquí."],
  "{name}付近": ["Near {name}", "{name} 附近", "{name} 附近", "Berhampiran {name}", "{name} 근처", "Cerca de {name}"],
  "{name}に話しかける": ["Talk to {name}", "和 {name} 交談", "和 {name} 交谈", "Bercakap dengan {name}", "{name}에게 말 걸기", "Hablar con {name}"],
  "{name}に乗る": ["Mount {name}", "騎乘 {name}", "骑乘 {name}", "Tunggang {name}", "{name} 타기", "Montar a {name}"],
  "{name}から降りる": ["Dismount from {name}", "從 {name} 下來", "从 {name} 下来", "Turun daripada {name}", "{name}에서 내리기", "Desmontar de {name}"],
  "着陸する（高さ {height}m）": ["Land (altitude {height} m)", "降落（高度 {height} 公尺）", "降落（高度 {height} 米）", "Mendarat (altitud {height} m)", "착륙 (높이 {height} m)", "Aterrizar (altura: {height} m)"],
  "着陸をやめる（高さ {height}m）": ["Stop landing (altitude {height} m)", "取消降落（高度 {height} 公尺）", "取消降落（高度 {height} 米）", "Batal mendarat (altitud {height} m)", "착륙 취소 (높이 {height} m)", "Dejar de aterrizar (altura: {height} m)"],
  "牛": ["Cow", "牛", "牛", "Lembu", "소", "Vaca"],
  "馬": ["Horse", "馬", "马", "Kuda", "말", "Caballo"],
  "ヒグマ": ["Brown bear", "棕熊", "棕熊", "Beruang perang", "불곰", "Oso pardo"],
  "エゾシカ": ["Hokkaido sika deer", "北海道梅花鹿", "北海道梅花鹿", "Rusa sika Hokkaido", "홋카이도 꽃사슴", "Ciervo sica de Hokkaido"],
  "シカ": ["Deer", "鹿", "鹿", "Rusa", "사슴", "Ciervo"],
  "オジロワシ": ["White-tailed eagle", "白尾海鵰", "白尾海雕", "Helang ekor putih", "흰꼬리수리", "Pigargo europeo"],
  "オオワシ": ["Steller’s sea eagle", "虎頭海鵰", "虎头海雕", "Helang laut Steller", "참수리", "Pigargo gigante"],
  "キタキツネ": ["Hokkaido red fox", "北海道赤狐", "北海道赤狐", "Rubah merah Hokkaido", "홋카이도 붉은여우", "Zorro rojo de Hokkaido"],
  "エゾタヌキ": ["Hokkaido raccoon dog", "北海道貉", "北海道貉", "Anjing rakun Hokkaido", "홋카이도 너구리", "Perro mapache de Hokkaido"],
  "エゾリス": ["Hokkaido red squirrel", "北海道赤松鼠", "北海道赤松鼠", "Tupai merah Hokkaido", "홋카이도 붉은다람쥐", "Ardilla roja de Hokkaido"],
  "酪農学園本館": ["Rakuno Gakuen Main Hall", "酪農學園本館", "酪农学园本馆", "Bangunan Utama Rakuno Gakuen", "라쿠노가쿠엔 본관", "Edificio principal de Rakuno Gakuen"],
  "中央館": ["Central Building", "中央館", "中央馆", "Bangunan Pusat", "중앙관", "Edificio central"],
  "白樺並木": ["Birch Avenue", "白樺林蔭道", "白桦林荫道", "Laluan Pokok Birch", "자작나무길", "Paseo de los Abedules"],
  "スティックで歩き、端まで倒すと走ります。画面をなぞると見回し、長押しすると忍び足で進みます。": ["Use the stick to walk and push it to the edge to run. Drag to look around or hold to sneak.", "用搖桿行走，推到底奔跑。滑動畫面環顧，長按則悄悄前進。", "用摇杆行走，推到底奔跑。滑动屏幕环顾，长按则悄悄前进。", "Gunakan kayu ria untuk berjalan atau tolak ke tepi untuk berlari. Seret untuk melihat sekeliling, atau tahan untuk berjalan senyap.", "스틱으로 이동하고 끝까지 밀면 달립니다. 화면을 끌어 둘러보고, 길게 눌러 살금살금 이동하세요.", "Usa la palanca para caminar y empújala al borde para correr. Desliza para mirar o mantén pulsado para avanzar sigilosamente."],
  "2本指でカメラを寄せたり引いたりできます。右下の再生ボタンで自動歩行と走行を切り替え、停止ボタンかスティックで止まります。": ["Pinch to zoom. Tap Play in the lower right to switch between automatic walking and running; use Stop or the stick to stop.", "用雙指調整視角遠近。右下角播放按鈕切換自動行走或奔跑，用停止按鈕或搖桿停下。", "用双指调整视角远近。右下角播放按钮切换自动行走或奔跑，用停止按钮或摇杆停下。", "Cubit dengan dua jari untuk mengezum. Ketik Main di kanan bawah untuk beralih antara berjalan dan berlari secara automatik; guna Henti atau kayu ria untuk berhenti.", "두 손가락으로 확대·축소합니다. 오른쪽 아래 재생 버튼으로 자동 걷기와 달리기를 전환하고, 정지 버튼이나 스틱으로 멈춥니다.", "Pellizca con dos dedos para acercar o alejar. Pulsa Reproducir para caminar o correr automáticamente; usa Detener o la palanca para parar."],
  "色の付いた目印をタップすると観察記録が開きます。左上の情報ボタンから分類を切り替えたり、写真を表示したりできます。": ["Tap a colored marker to open an observation. Use Info in the upper left to filter groups or show photos.", "點選彩色標記查看紀錄。左上角的資訊可以篩選分類或顯示照片。", "点击彩色标记查看记录。左上角的信息可以筛选分类或显示照片。", "Ketik penanda berwarna untuk melihat rekod. Gunakan Maklumat di kiri atas untuk menapis kumpulan atau memaparkan foto.", "색이 있는 표시를 터치하면 관찰 기록이 열립니다. 왼쪽 위 정보에서 분류를 선택하거나 사진을 표시할 수 있습니다.", "Toca un marcador de color para abrir una observación. Usa Información para filtrar grupos o mostrar fotos."],
  "ミニマップをタップすると全体図が開き、長押しで目印を置けます。「！」の人物をタップするとクエストを受けられます。": ["Tap the minimap for the full map or hold to place a pin. Tap characters marked ! for quests.", "點選小地圖開啟全圖，長按可放置標記。點選標有「！」的人可接受任務。", "点击小地图打开全图，长按可放置标记。点击标有「！」的人可接受任务。", "Ketik peta mini untuk membuka peta penuh, atau tahan untuk meletakkan penanda. Ketik watak bertanda ! untuk menerima misi.", "미니맵을 터치해 전체 지도를 열고, 길게 눌러 표시를 놓습니다. ! 표시가 있는 인물을 터치하면 퀘스트를 받을 수 있습니다.", "Toca el minimapa para abrir el mapa completo o mantenlo pulsado para colocar un marcador. Toca a los personajes con ! para recibir misiones."],
  "相棒のボタンで動物を選ぶと、その動物を呼べます。動物か緑の案内をタップして乗り、右下のボタンで降ります。遊覧飛行のボタンで行き先を選べます。": ["Pick a companion to call it. Tap the animal or the green prompt to mount, and the lower-right button to dismount. Use Scenic flight to choose a destination.", "選擇夥伴即可呼喚。點選動物或綠色提示即可騎乘，用右下角按鈕下來。用觀光飛行選擇目的地。", "选择伙伴即可呼唤。点击动物或绿色提示即可骑乘，用右下角按钮下来。用观光飞行选择目的地。", "Pilih teman untuk memanggilnya. Ketik haiwan atau arahan hijau untuk naik, dan butang kanan bawah untuk turun. Pilih destinasi dengan Penerbangan santai.", "동물 친구를 고르면 부를 수 있습니다. 동물이나 초록색 안내를 터치해 타고, 오른쪽 아래 버튼으로 내립니다. 관광 비행에서 목적지를 고르세요.", "Elige un compañero para llamarlo. Toca el animal o el aviso verde para montar, y el botón inferior derecho para desmontar. Elige un destino con Vuelo panorámico."],
  "右下の「…」からチャット、ジェスチャー、開始地点へ戻る操作ができます。設定と言語を変更するには、右上の一時停止ボタンを使います。": ["Open ⋯ for chat, gestures and returning to the start. Use Pause in the upper right to change settings or language.", "開啟「⋯」使用聊天、動作與返回起點。用右上角暫停按鈕更改設定或語言。", "打开「⋯」使用聊天、动作与返回起点。用右上角暂停按钮更改设置或语言。", "Buka ⋯ untuk sembang, gerak isyarat dan kembali ke titik mula. Gunakan Jeda di kanan atas untuk menukar tetapan atau bahasa.", "⋯에서 채팅, 몸짓, 시작점 복귀를 선택할 수 있습니다. 오른쪽 위 일시 정지 버튼으로 설정과 언어를 바꾸세요.", "Abre ⋯ para chatear, hacer gestos o volver al inicio. Usa Pausa para cambiar los ajustes o el idioma."],
  "歩く・見る": ["Walk and look", "行走與觀看", "行走与观看", "Berjalan dan melihat", "걷기와 둘러보기", "Caminar y mirar"],
  "マウス": ["Mouse", "滑鼠", "鼠标", "Tetikus", "마우스", "Ratón"],
  "見回す": ["Look around", "環顧四周", "环顾四周", "Lihat sekeliling", "둘러보기", "Mirar alrededor"],
  "走る（2回すばやく押すと走りっぱなし）": ["Run (double-press to keep running)", "奔跑（快按兩次持續奔跑）", "奔跑（快按两次持续奔跑）", "Berlari (tekan dua kali untuk terus berlari)", "달리기 (두 번 눌러 계속 달리기)", "Correr (pulsa dos veces para seguir corriendo)"],
  "右クリック": ["Right mouse button", "滑鼠右鍵", "鼠标右键", "Butang kanan tetikus", "마우스 오른쪽 버튼", "Botón derecho"],
  "押している間、忍び足でゆっくり進む": ["Hold to sneak", "按住以悄悄前進", "按住以悄悄前进", "Tahan untuk berjalan senyap", "누르고 있는 동안 살금살금 걷기", "Mantén pulsado para avanzar sigilosamente"],
  "ジャンプ（押したままマウスを動かすと、クイックコマンド）": ["Jump (hold and move mouse for quick actions)", "跳躍（按住並移動滑鼠以使用快捷操作）", "跳跃（按住并移动鼠标以使用快捷操作）", "Lompat (tahan dan gerakkan tetikus untuk tindakan pantas)", "점프 (누른 채 마우스를 움직이면 빠른 동작)", "Saltar (mantén pulsado y mueve el ratón para acciones rápidas)"],
  "視点を切り替え（1人称→3人称→引き→上空）": ["Cycle through camera views", "切換攝影機視角", "切换摄像机视角", "Tukar pandangan kamera", "카메라 시점 전환", "Cambiar la vista de la cámara"],
  "1人称 ⇄ 3人称、カメラの距離": ["Switch first/third person and adjust zoom", "切換第一／第三人稱並調整遠近", "切换第一／第三人称并调整远近", "Tukar orang pertama/ketiga dan laraskan zum", "1인칭/3인칭 전환 및 거리 조절", "Alternar primera/tercera persona y ajustar el zoom"],
  "上空から見る／戻る": ["Toggle aerial view", "切換鳥瞰視角", "切换鸟瞰视角", "Tukar pandangan udara", "공중 시점 전환", "Alternar vista aérea"],
  "全体図（ミニマップのクリックでも）": ["Open the campus map (or click the minimap)", "開啟校園全圖（也可點選小地圖）", "打开校园全图（也可点击小地图）", "Buka peta kampus (atau klik peta mini)", "전체 지도 열기 (미니맵 클릭 가능)", "Abrir el mapa del campus (o haz clic en el minimapa)"],
  "白樺並木の前（はじめの場所）に戻る": ["Return to the start at Birch Avenue", "返回白樺林蔭道起點", "返回白桦林荫道起点", "Kembali ke titik mula di Laluan Pokok Birch", "자작나무길 시작점으로 돌아가기", "Volver al inicio en el Paseo de los Abedules"],
  "生き物を見る": ["Observe wildlife", "觀察生物", "观察生物", "Perhatikan hidupan liar", "생물 관찰", "Observar seres vivos"],
  "いちばん近い生き物の詳細": ["Open the nearest observation", "查看最近的觀察紀錄", "查看最近的观察记录", "Buka pemerhatian terdekat", "가장 가까운 관찰 기록 열기", "Abrir la observación más cercana"],
  "目印を選んで詳細を見る": ["Select a marker to see details", "選取標記查看詳情", "选择标记查看详情", "Pilih penanda untuk melihat butiran", "표시를 선택해 자세히 보기", "Seleccionar marcador para ver detalles"],
  "目印を写真で表示／玉に戻す": ["Toggle photo markers", "切換照片標記", "切换照片标记", "Tukar penanda foto", "사진 표시 전환", "Alternar marcadores con fotos"],
  "動物と遊ぶ": ["Companions", "動物夥伴", "动物伙伴", "Haiwan teman", "동물 친구", "Compañeros"],
  "そばの動物に乗る／降りる": ["Mount or dismount a nearby animal", "騎乘附近的動物或下來", "骑乘附近的动物或下来", "Naik atau turun daripada haiwan berdekatan", "가까운 동물 타기·내리기", "Montar o desmontar de un animal cercano"],
  "相棒の動物を選ぶ": ["Choose a companion", "選擇動物夥伴", "选择动物伙伴", "Pilih haiwan teman", "동물 친구 선택", "Elegir un compañero"],
  "相棒を呼ぶ（口笛）": ["Whistle for your companion", "吹口哨呼喚夥伴", "吹口哨呼唤伙伴", "Siul untuk memanggil teman", "휘파람으로 친구 부르기", "Silbar para llamar a tu compañero"],
  "「るーるるるる」で動物を呼ぶ": ["Call nearby animals", "呼喚附近的動物", "呼唤附近的动物", "Panggil haiwan berdekatan", "주변 동물 부르기", "Llamar a los animales cercanos"],
  "遊覧飛行（行き先を選ぶ。ワシに乗っていなくてもよい）": ["Choose a scenic flight destination", "選擇觀光飛行目的地", "选择观光飞行目的地", "Pilih destinasi penerbangan santai", "관광 비행 목적지 선택", "Elegir destino para un vuelo panorámico"],
  "ワシで飛んでいるとき": ["While flying on an eagle", "騎乘鷹飛行時", "骑乘鹰飞行时", "Semasa terbang dengan helang", "독수리를 타고 비행할 때", "Al volar sobre un águila"],
  "加速": ["Accelerate", "加速", "加速", "Pecut", "가속", "Acelerar"],
  "旋回": ["Turn", "轉向", "转向", "Belok", "회전", "Girar"],
  "上昇／下降": ["Climb / descend", "上升／下降", "上升／下降", "Naik / turun", "상승·하강", "Subir / bajar"],
  "着陸": ["Land", "降落", "降落", "Mendarat", "착륙", "Aterrizar"],
  "みんなと交流": ["Social", "與人互動", "与人互动", "Interaksi", "다른 사람과 교류", "Interacción"],
  "そばの人（！や？の印）に話しかける": ["Talk to someone marked ! or ?", "和標有「！」或「？」的人交談", "和标有「！」或「？」的人交谈", "Bercakap dengan orang bertanda ! atau ?", "! 또는 ? 표시가 있는 사람과 대화", "Hablar con un personaje con ! o ?"],
  "クエストの確認": ["Review quests", "查看任務", "查看任务", "Semak misi", "퀘스트 확인", "Revisar misiones"],
  "野帳（クエストで見つけた生き物）": ["Field notebook (species found in quests)", "野外筆記（任務中發現的生物）", "野外笔记（任务中发现的生物）", "Buku catatan (spesies yang ditemui dalam misi)", "관찰 수첩 (퀘스트에서 발견한 생물)", "Cuaderno de campo (especies halladas en misiones)"],
  "オンラインの人の一覧と居場所": ["Online players and locations", "線上玩家與位置", "在线玩家与位置", "Pemain dalam talian dan lokasi", "온라인 플레이어와 위치", "Jugadores en línea y ubicaciones"],
  "チャット（定型文）→ 数字で送る": ["Open preset chat, number keys to send", "開啟快捷聊天，以數字鍵送出", "打开快捷聊天，以数字键发送", "Buka sembang pratetap, tekan nombor untuk menghantar", "정해진 문장 채팅 열기, 숫자 키로 보내기", "Abrir chat predefinido y enviar con números"],
  "アバターの見た目を切り替え": ["Switch avatar appearance", "切換角色外觀", "切换角色外观", "Tukar rupa avatar", "아바타 외모 바꾸기", "Cambiar la apariencia del avatar"],
  "そのほか": ["Other controls", "其他操作", "其他操作", "Kawalan lain", "기타 조작", "Otros controles"],
  "この操作説明を出す／しまう": ["Toggle this controls guide", "開關此操作說明", "开关此操作说明", "Papar atau tutup panduan ini", "이 조작 안내 열기·닫기", "Mostrar u ocultar esta guía"],
  "一時停止（設定の変更）": ["Pause and change settings", "暫停並更改設定", "暂停并更改设置", "Jeda dan tukar tetapan", "일시 정지 및 설정 변경", "Pausa y cambio de ajustes"],
  "循環農学類": ["Sustainable Agriculture", "循環農學", "循环农学", "Pertanian Lestari", "순환농학", "Agricultura sostenible"],
  "食と健康学類": ["Food and Health", "食品與健康", "食品与健康", "Makanan dan Kesihatan", "식품과 건강", "Alimentación y salud"],
  "環境共生学類": ["Environmental Studies", "環境共生", "环境共生", "Pengajian Alam Sekitar", "환경공생", "Estudios ambientales"],
  "農環境情報学類": ["Agro-Environmental Informatics", "農業環境資訊", "农业环境信息", "Informatik Alam Sekitar Pertanian", "농환경정보학", "Informática agroambiental"],
  "獣医学類": ["Veterinary Medicine", "獸醫學", "兽医学", "Perubatan Veterinar", "수의학", "Medicina veterinaria"],
  "獣医保健看護学類": ["Veterinary Nursing", "獸醫護理", "兽医护理", "Kejururawatan Veterinar", "수의간호학", "Enfermería veterinaria"],
  "農食環境学群": ["Agriculture, Food and Environment", "農業、食品與環境", "农业、食品与环境", "Pertanian, Makanan dan Alam Sekitar", "농업·식품·환경", "Agricultura, alimentación y medio ambiente"],
  "獣医学群": ["Veterinary Sciences", "獸醫科學", "兽医科学", "Sains Veterinar", "수의과학", "Ciencias veterinarias"],
  "つなぎ・長靴・麦わら帽子": ["Coveralls, boots and a straw hat", "連身工作服、長靴和草帽", "连体工作服、长靴和草帽", "Baju kerja terusan, but dan topi jerami", "작업복, 장화, 밀짚모자", "Mono de trabajo, botas y sombrero de paja"],
  "白衣・衛生帽・エプロン": ["Lab coat, hygiene cap and apron", "白袍、衛生帽和圍裙", "白大褂、卫生帽和围裙", "Kot makmal, topi kebersihan dan apron", "흰 가운, 위생모, 앞치마", "Bata blanca, gorro higiénico y delantal"],
  "フィールドベスト・双眼鏡・リュック": ["Field vest, binoculars and backpack", "野外背心、望遠鏡和背包", "野外背心、望远镜和背包", "Vest lapangan, teropong dan beg galas", "야외 조끼, 쌍안경, 배낭", "Chaleco de campo, prismáticos y mochila"],
  "安全ベスト・ドローンと送信機": ["Safety vest, drone and controller", "安全背心、無人機和遙控器", "安全背心、无人机和遥控器", "Vest keselamatan, dron dan alat kawalan", "안전 조끼, 드론과 조종기", "Chaleco de seguridad, dron y mando"],
  "白衣・聴診器": ["Lab coat and stethoscope", "白袍和聽診器", "白大褂和听诊器", "Kot makmal dan stetoskop", "흰 가운과 청진기", "Bata y estetoscopio"],
  "スクラブ・スクラブキャップ": ["Scrubs and scrub cap", "刷手服與手術帽", "刷手服和手术帽", "Pakaian dan topi klinikal", "수술복과 수술모", "Uniforme y gorro quirúrgicos"],
  "着替え": ["Wardrobe", "更衣", "换装", "Bilik persalinan", "옷 꾸미기", "Vestuario"],
  "決定": ["Apply", "套用", "应用", "Guna", "적용", "Aplicar"],
  "小物": ["Accessories", "配件", "配饰", "Aksesori", "액세서리", "Accesorios"],
  "色": ["Colors", "顏色", "颜色", "Warna", "색상", "Colores"],
  "髪型": ["Hairstyle", "髮型", "发型", "Gaya rambut", "머리 모양", "Peinado"],
  "髪の色": ["Hair color", "髮色", "发色", "Warna rambut", "머리 색", "Color de pelo"],
  "眼鏡": ["Glasses", "眼鏡", "眼镜", "Cermin mata", "안경", "Gafas"],
  "眼鏡の形": ["Glasses shape", "眼鏡形狀", "眼镜形状", "Bentuk cermin mata", "안경 모양", "Forma de las gafas"],
  "フレームの色": ["Frame color", "鏡框顏色", "镜框颜色", "Warna bingkai", "안경테 색", "Color de la montura"],
  "靴の形": ["Shoe style", "鞋款", "鞋款", "Gaya kasut", "신발 모양", "Tipo de calzado"],
  "靴の色": ["Shoe color", "鞋子顏色", "鞋子颜色", "Warna kasut", "신발 색", "Color del calzado"],
  "上着の色": ["Top color", "上衣顏色", "上衣颜色", "Warna baju", "상의 색", "Color de la parte superior"],
  "ズボンの色": ["Trouser color", "褲子顏色", "裤子颜色", "Warna seluar", "바지 색", "Color de los pantalones"],
  "肌の色": ["Skin tone", "膚色", "肤色", "Tona kulit", "피부색", "Tono de piel"],
  "ヘッドライト": ["Headlamp", "頭燈", "头灯", "Lampu kepala", "헤드램프", "Linterna frontal"],
  "アイヌの装い": ["Ainu attire", "阿伊努服飾", "阿伊努服饰", "Pakaian Ainu", "아이누 복식", "Indumentaria ainu"],
  "衣服": ["Clothing", "衣服", "衣服", "Pakaian", "의복", "Prendas"],
  "鉢巻": ["Headband", "頭巾", "头巾", "Ikat kepala", "머리띠", "Cinta para la cabeza"],
  "装身具・小物": ["Jewelry and accessories", "飾品和配件", "饰品和配饰", "Barang kemas dan aksesori", "장신구와 액세서리", "Adornos y accesorios"],
  "この服の組み合わせ": ["Outfit combinations", "服裝搭配", "服装搭配", "Padanan pakaian", "옷 조합", "Combinaciones de ropa"],
  "学類のおすすめに戻す": ["Restore the program outfit", "恢復學系推薦服裝", "恢复学系推荐服装", "Pulihkan pakaian program", "학과 기본 복장으로 복원", "Restaurar el atuendo del programa"],
  "{name}をもとに": ["Based on {name}", "以 {name} 為基礎", "以 {name} 为基础", "Berasaskan {name}", "{name} 바탕", "Basado en {name}"],
  "生き物争奪戦": ["Wildlife race", "生物尋找競賽", "生物寻找竞赛", "Lumba mencari hidupan liar", "생물 찾기 경주", "Carrera de búsqueda"],
  "生き物争奪戦の係": ["Race organizer", "競賽負責人", "竞赛负责人", "Pengurus perlumbaan", "경주 진행자", "Organizador de la carrera"],
  "ゲーム終了": ["Game over", "遊戲結束", "游戏结束", "Permainan tamat", "게임 종료", "Fin de la partida"],
  "ヒントまで {time}": ["Hint in {time}", "距離提示還有 {time}", "距离提示还有 {time}", "Petunjuk dalam {time}", "힌트까지 {time}", "Pista en {time}"],
  "準備OK {count}": ["Ready: {count}", "準備完成：{count}", "准备完成：{count}", "Sedia: {count}", "준비 완료: {count}", "Listos: {count}"],
  "次のお題まで {time}": ["Next round in {time}", "下一輪還有 {time}", "下一轮还有 {time}", "Pusingan seterusnya dalam {time}", "다음 라운드까지 {time}", "Siguiente ronda en {time}"],
  "{count}問先取": ["First to {count} points", "先獲得 {count} 分", "先获得 {count} 分", "Siapa dahulu mendapat {count} mata", "먼저 {count}점 획득", "Gana quien llegue antes a {count} puntos"],
  "第{round}問": ["Round {round}", "第 {round} 輪", "第 {round} 轮", "Pusingan {round}", "{round}라운드", "Ronda {round}"],
  "遊覧飛行の行き先": ["Scenic flight destination", "觀光飛行目的地", "观光飞行目的地", "Destinasi penerbangan santai", "관광 비행 목적지", "Destino del vuelo panorámico"],
  "大学をぐるっと巡る": ["Fly around campus", "飛繞校園一圈", "飞绕校园一圈", "Terbang mengelilingi kampus", "캠퍼스 한 바퀴 비행", "Volar alrededor del campus"],
  "地図で行き先を選ぶ": ["Choose a destination on the map", "在地圖上選擇目的地", "在地图上选择目的地", "Pilih destinasi pada peta", "지도에서 목적지 선택", "Elegir destino en el mapa"],
  "クモ": ["Spiders", "蜘蛛", "蜘蛛", "Labah-labah", "거미", "Arañas"],
  "ヘビ・トカゲ": ["Snakes and lizards", "蛇與蜥蜴", "蛇与蜥蜴", "Ular dan cicak", "뱀과 도마뱀", "Serpientes y lagartos"],
  "カエル": ["Frogs", "青蛙", "青蛙", "Katak", "개구리", "Ranas"],
  "カタツムリ・ナメクジ": ["Snails and slugs", "蝸牛與蛞蝓", "蜗牛与蛞蝓", "Siput dan lintah bulan", "달팽이와 민달팽이", "Caracoles y babosas"],
  "きのこ": ["Mushrooms", "菇類", "蘑菇", "Cendawan", "버섯", "Setas"],
  "わかった": ["Understood", "知道了", "知道了", "Faham", "알겠습니다", "Entendido"],
  "ちょっといいかな？": ["Do you have a moment?", "有空嗎？", "有空吗？", "Ada masa sebentar?", "잠깐 괜찮으세요?", "¿Tienes un momento?"],
  "どうだった？": ["How did it go?", "找得怎麼樣？", "找得怎么样？", "Bagaimana tadi?", "어떻게 됐어요?", "¿Cómo te fue?"],
  "キャンパスのはずれ": ["Campus outskirts", "校園外緣", "校园边缘", "Pinggir kampus", "캠퍼스 외곽", "Afueras del campus"],
  "カードを押すと、その生き物のページを開きます。大学のどこで記録されたかを地図で見たり、iNaturalist で調べたりできます。": ["Select a card to see the species, its campus locations and more on iNaturalist.", "點選卡片查看物種、校園觀察地點和 iNaturalist 詳情。", "点击卡片查看物种、校园观察地点和 iNaturalist 详情。", "Pilih kad untuk melihat spesies, lokasi kampus dan butiran di iNaturalist.", "카드를 선택하면 생물과 캠퍼스 관찰 위치, iNaturalist 정보를 볼 수 있습니다.", "Selecciona una tarjeta para ver la especie, sus ubicaciones en el campus y más información en iNaturalist."],
  "この分類は、まだ見つけていません。あと {count}種類が大学で記録されています。": ["None found in this group yet. The campus records list {count} species.", "尚未發現此分類的生物。校園紀錄中有 {count} 種。", "尚未发现此分类的生物。校园记录中有 {count} 种。", "Belum ada penemuan dalam kumpulan ini. Terdapat {count} spesies dalam rekod kampus.", "이 분류에서 아직 발견한 생물이 없습니다. 캠퍼스 기록에는 {count}종이 있습니다.", "Aún no has encontrado especies de este grupo. Hay {count} registradas en el campus."],
  "{name}の記録（{count}件）を緑の点で表示しています": ["Green dots show {count} observations of {name}.", "綠點表示 {name} 的 {count} 筆觀察紀錄。", "绿点表示 {name} 的 {count} 条观察记录。", "Titik hijau menunjukkan {count} pemerhatian {name}.", "초록색 점은 {name}의 관찰 기록 {count}건입니다.", "Los puntos verdes indican {count} observaciones de {name}."],
  "受けているクエスト": ["Active quests", "進行中的任務", "进行中的任务", "Misi aktif", "진행 중인 퀘스트", "Misiones activas"],
  "まだ受けていないよ。頭に「！」の出ている人に話しかけてみよう。": ["No active quests. Talk to someone marked ! to accept one.", "目前沒有任務。與標有「！」的人交談即可接受任務。", "目前没有任务。与标有「！」的人交谈即可接受任务。", "Tiada misi aktif. Bercakap dengan orang bertanda ! untuk menerima misi.", "진행 중인 퀘스트가 없습니다. ! 표시가 있는 사람에게 말을 걸어 보세요.", "No hay misiones activas. Habla con un personaje marcado con ! para aceptar una."],
  "話しかけるとクエストをくれる人": ["Quest givers", "任務委託人", "任务委托人", "Pemberi misi", "퀘스트를 주는 사람", "Personajes con misiones"],
  "まだ話していない人": ["Not yet met", "尚未交談", "尚未交谈", "Belum ditemui", "아직 만나지 않은 사람", "Aún sin conocer"],
  "今はいないよ": ["None available now", "目前沒有", "目前没有", "Tiada buat masa ini", "현재 없음", "Ninguno disponible"],
  "探す：{name}（依頼：{person}）": ["Find {name} for {person}.", "替 {person} 尋找 {name}。", "替 {person} 寻找 {name}。", "Cari {name} untuk {person}.", "{person}의 요청: {name} 찾기", "Busca {name} para {person}."],
  "{name}を見つけた。{person}に報告しよう": ["Found {name}. Report back to {person}.", "已找到 {name}，請向 {person} 回報。", "已找到 {name}，请向 {person} 报告。", "{name} ditemui. Laporkan kepada {person}.", "{name} 발견. {person}에게 보고하세요.", "Has encontrado {name}. Informa a {person}."],
  "ヒント：地図に場所を出す": ["Hint: show area on the map", "提示：在地圖上顯示區域", "提示：在地图上显示区域", "Petunjuk: tunjuk kawasan pada peta", "힌트: 지도에서 위치 보기", "Pista: mostrar la zona en el mapa"],
  "観察データ・写真": ["Observations and photos", "觀察紀錄與照片", "观察记录与照片", "Pemerhatian dan foto", "관찰 기록과 사진", "Observaciones y fotos"],
  "分類群の名称": ["Taxon names", "分類群名稱", "分类群名称", "Nama takson", "분류군 이름", "Nombres de taxones"],
  "和名": ["Japanese name", "日文名稱", "日文名称", "Nama Jepun", "일본어 이름", "Nombre japonés"],
  "酪農学園大学中央館": ["Rakuno Gakuen University · Central Building", "酪農學園大學中央館", "酪农学园大学中央馆", "Bangunan Pusat Universiti Rakuno Gakuen", "라쿠노가쿠엔대학교 중앙관", "Edificio central de la Universidad Rakuno Gakuen"],
  "報告": ["Report", "回報", "报告", "Lapor", "보고", "Informar"],
  "英名": ["English name", "英文名稱", "英文名称", "Nama Inggeris", "영어 이름", "Nombre en inglés"],
  "航空写真": ["Aerial imagery", "航空影像", "航空影像", "Imej udara", "항공사진", "Imágenes aéreas"],
  "地理院タイル": ["GSI Japan map tiles", "日本國土地理院圖磚", "日本国土地理院地图瓦片", "Jubin peta GSI Jepun", "일본 국토지리원 지도 타일", "Teselas del GSI de Japón"],
  "1人称": ["First person", "第一人稱", "第一人称", "Orang pertama", "1인칭", "Primera persona"],
  "3人称": ["Third person", "第三人稱", "第三人称", "Orang ketiga", "3인칭", "Tercera persona"],
  "引き": ["Wide view", "遠景", "远景", "Pandangan luas", "넓은 시야", "Vista amplia"],
  "上空": ["Aerial view", "空中視角", "空中视角", "Pandangan udara", "공중 시점", "Vista aérea"],
  "視点: {view}": ["View: {view}", "視角：{view}", "视角：{view}", "Pandangan: {view}", "시점: {view}", "Vista: {view}"],
  "白樺並木の前（はじめの場所）に戻りました": ["Returned to the starting point at Birch Avenue.", "已回到白樺林蔭道起點。", "已回到白桦林荫道起点。", "Kembali ke titik mula di Laluan Pokok Birch.", "자작나무길 시작점으로 돌아왔습니다.", "Has vuelto al punto de partida en el Paseo de los Abedules."],
  "地図で選んだ場所": ["Selected map location", "地圖上選取的位置", "地图上选取的位置", "Lokasi dipilih pada peta", "지도에서 선택한 위치", "Lugar seleccionado en el mapa"],
  "目印を置きたい場所をタップしてください（もう一度置くと移動、同じ所で消える）": ["Tap a location to place or move a pin. Tap the same location to remove it.", "點選位置即可放置或移動標記。再次點選同一位置即可移除。", "点击位置即可放置或移动标记。再次点击同一位置即可移除。", "Ketik lokasi untuk meletakkan atau memindahkan penanda. Ketik lokasi sama untuk membuangnya.", "위치를 터치해 표시를 놓거나 옮기세요. 같은 위치를 터치하면 표시가 사라집니다.", "Toca un lugar para colocar o mover el marcador. Toca el mismo lugar para quitarlo."],
  "遊覧飛行の行き先をタップしてください": ["Tap a destination for the scenic flight.", "點選觀光飛行的目的地。", "点击观光飞行的目的地。", "Ketik destinasi penerbangan santai.", "관광 비행 목적지를 터치하세요.", "Toca el destino del vuelo panorámico."],
  "手動の飛行に戻ります": ["Returning to manual flight.", "返回手動飛行。", "返回手动飞行。", "Kembali ke penerbangan manual.", "수동 비행으로 돌아갑니다.", "Volviendo al vuelo manual."],
  "また話しかけてね。次の生き物を頼みたいんだ。": ["Come back for another wildlife quest.", "歡迎再來接受另一個生物任務。", "欢迎再来接受另一个生物任务。", "Datang lagi untuk misi hidupan liar yang lain.", "다음 생물 퀘스트를 받으러 다시 오세요.", "Vuelve para otra misión de observación."],
  "色違い": ["Color variant", "配色變體", "配色变体", "Variasi warna", "색상 변형", "Variante de color"],
  "バッジの条件を満たすと着られます": ["Earn the required badge level to wear this item.", "達到指定徽章等級即可穿戴。", "达到指定徽章等级即可穿戴。", "Capai tahap lencana yang diperlukan untuk memakai item ini.", "필요한 배지 등급에 도달하면 착용할 수 있습니다.", "Alcanza el nivel de insignia necesario para usar este artículo."],
  "ワン！": ["Woof!", "汪！", "汪！", "Guk!", "멍!", "¡Guau!"],
  "見つかった？": ["Did you find it?", "找到了嗎？", "找到了吗？", "Sudah jumpa?", "찾았어요?", "¿Lo encontraste?"],
  "おーい！": ["Hey!", "喂！", "喂！", "Hei!", "여기요!", "¡Eh!"],
  "まだ着られないものを試着しています。保存するには、着られるものに替えてください。": ["You are trying on a locked item. Choose an unlocked item to save.", "你正在試穿鎖定的物品。請換成已解鎖的物品再儲存。", "你正在试穿锁定的物品。请换成已解锁的物品再保存。", "Anda sedang mencuba item terkunci. Pilih item yang sudah dibuka untuk menyimpan.", "잠긴 아이템을 착용해 보고 있습니다. 저장하려면 잠금이 해제된 아이템을 선택하세요.", "Estás probando un artículo bloqueado. Elige uno desbloqueado para guardar."],
  "の付いたものは、野帳のバッジの段階が上がると着られます。押すと見本で試着できます。": ["Items with a lock require a field notebook badge. Select an item to try it on.", "有鎖頭的物品需取得野外筆記徽章。選取物品即可試穿。", "有锁的物品需取得野外笔记徽章。选择物品即可试穿。", "Item bertanda kunci memerlukan lencana buku catatan. Pilih item untuk mencubanya.", "자물쇠 표시가 있는 아이템에는 관찰 수첩 배지가 필요합니다. 선택해 착용해 볼 수 있습니다.", "Los artículos con candado requieren una insignia del cuaderno. Selecciona un artículo para probarlo."],
  "音楽": ["Music", "音樂", "音乐", "Muzik", "음악", "Música"],
  "音源を取り出して、ゲームとは別の用途で使うことは禁止されています。": ["Extracting audio from the game for use elsewhere is prohibited.", "禁止從遊戲中擷取音訊作其他用途。", "禁止从游戏中提取音频作其他用途。", "Mengeluarkan audio daripada permainan untuk kegunaan lain adalah dilarang.", "게임에서 음원을 추출해 다른 용도로 사용하는 것은 금지됩니다.", "Está prohibido extraer el audio del juego para utilizarlo con otros fines."],
  "写真の著作権は各撮影者にあります。CC ライセンス付きの写真のみ表示し、撮影者とライセンスは観察の詳細に記載します。": ["Photographs belong to their respective photographers. Only CC-licensed photos appear here; credit and license are shown in the observation details.", "照片著作權屬於各攝影者。此處僅顯示採用 CC 授權的照片，觀察詳情會列明攝影者與授權。", "照片版权属于各摄影者。此处仅显示采用 CC 许可的照片，观察详情会注明摄影者及许可。", "Hak cipta foto milik jurugambar masing-masing. Hanya foto berlesen CC dipaparkan, dengan kredit dan lesen dalam butiran pemerhatian.", "사진의 저작권은 각 촬영자에게 있습니다. CC 라이선스 사진만 표시하며 관찰 상세에 촬영자와 라이선스를 표시합니다.", "Los derechos de las fotos pertenecen a sus autores. Solo se muestran fotos con licencia CC; el crédito y la licencia figuran en los detalles."],
  "iNaturalist 酪農学園大学の生き物マップ": ["iNaturalist · Rakuno Gakuen University biodiversity project", "iNaturalist・酪農學園大學生物多樣性專案", "iNaturalist·酪农学园大学生物多样性项目", "iNaturalist · Projek biodiversiti Universiti Rakuno Gakuen", "iNaturalist · 라쿠노가쿠엔대학교 생물다양성 프로젝트", "iNaturalist · Proyecto de biodiversidad de la Universidad Rakuno Gakuen"],
  "翻訳は準備中です": ["Translation unavailable", "暫無翻譯", "暂无翻译", "Terjemahan belum tersedia", "번역 준비 중", "Traducción no disponible"],
  "キャンパスの建物": ["Campus building", "校園建築", "校园建筑", "Bangunan kampus", "캠퍼스 건물", "Edificio del campus"],
  "キャンパスの施設": ["Campus location", "校園地點", "校园地点", "Lokasi kampus", "캠퍼스 장소", "Lugar del campus"],
  "キャンパス": ["Campus", "校園", "校园", "Kampus", "캠퍼스", "Campus"],
  "観察された生き物": ["Observed organism", "觀察到的生物", "观察到的生物", "Hidupan yang diperhatikan", "관찰된 생물", "Organismo observado"],
  "{kind} {number}": ["{kind} {number}", "{kind} {number}", "{kind} {number}", "{kind} {number}", "{kind} {number}", "{kind} {number}"],
  "茶色": ["Brown", "棕色", "棕色", "Perang", "갈색", "Marrón"],
  "黒": ["Black", "黑色", "黑色", "Hitam", "검정", "Negro"],
  "白": ["White", "白色", "白色", "Putih", "흰색", "Blanco"],
  "紺": ["Navy", "深藍色", "深蓝色", "Biru tua", "남색", "Azul marino"],
  "なし": ["None", "無", "无", "Tiada", "없음", "Ninguno"],
  "各言語の名称は iNaturalist に登録されたものを使用しています。": ["Localized names come from iNaturalist.", "各語言名稱取自 iNaturalist。", "各语言名称来自 iNaturalist。", "Nama dalam setiap bahasa datang daripada iNaturalist.", "언어별 이름은 iNaturalist에 등록된 이름을 사용합니다.", "Los nombres en cada idioma proceden de iNaturalist."],
  "早回し（1時間＝1分）": ["Fast-forward (1 hour per minute)", "快轉（每分鐘 1 小時）", "快进（每分钟 1 小时）", "Percepat masa (1 jam seminit)"],
  "現実の時刻": ["Real time in Japan", "日本實際時間", "日本实际时间", "Waktu sebenar Jepun"],
  "朝": ["Morning", "早晨", "早晨", "Pagi"],
  "昼": ["Midday", "中午", "中午", "Tengah hari"],
  "夕方": ["Evening", "傍晚", "傍晚", "Petang"],
  "夜": ["Night", "夜晚", "夜晚", "Malam"],
  "（早回し）": [" (fast-forward)", "（快轉）", "（快进）", " (dipercepat)"],
  "（移り変わる）": [" (changing)", "（變化中）", "（变化中）", " (berubah)"],
  "{season}の記録": ["{season} observations", "{season}的觀察紀錄", "{season}的观察记录", "Pemerhatian {season}"],
  "歩く": ["Walk", "行走", "行走", "Berjalan"],
  "走る": ["Run", "奔跑", "奔跑", "Berlari"],
  "ジャンプ": ["Jump", "跳躍", "跳跃", "Lompat"],
  "視点": ["View", "視角", "视角", "Pandangan"],
  "ホイール": ["Scroll", "滾輪", "滚轮", "Roda tetikus"],
  "話す・乗る": ["Talk / mount", "交談／騎乘", "交谈／骑乘", "Bercakap / tunggang"],
  "マウスで選ぶ": ["Select with mouse", "用滑鼠選取", "用鼠标选择", "Pilih dengan tetikus"],
  "すべての操作": ["All controls", "全部操作", "全部操作", "Semua kawalan"],
  "（長押しでクイック）": [" (hold for quick actions)", "（長按開啟快捷操作）", "（长按打开快捷操作）", " (tahan untuk tindakan pantas)"],
  "拡大": ["Zoom in", "放大", "放大", "Zum masuk"],
  "縮小": ["Zoom out", "縮小", "缩小", "Zum keluar"],
  "自分の位置へ": ["Center on me", "置中於自己", "居中于自己", "Pusatkan pada saya"],
  "全体に戻す": ["Reset map view", "重設地圖視圖", "重置地图视图", "Tetapkan semula paparan peta"],
  "目印を置く": ["Place a pin", "放置標記", "放置标记", "Letak penanda"],
  "近くの生き物の詳細": ["Details of nearby wildlife", "附近生物的詳情", "附近生物的详情", "Butiran hidupan liar berdekatan"],
  "視点を切り替える": ["Switch camera view", "切換視角", "切换视角", "Tukar pandangan kamera"],
  "自動で歩く": ["Walk automatically", "自動行走", "自动行走", "Berjalan secara automatik"],
  "自動で走る": ["Run automatically", "自動奔跑", "自动奔跑", "Berlari secara automatik"],
  "自動移動を止める": ["Stop automatic movement", "停止自動移動", "停止自动移动", "Hentikan gerakan automatik"],
  "遊覧飛行": ["Scenic flight", "觀光飛行", "观光飞行", "Penerbangan santai"],
  "ジェスチャー": ["Gestures", "動作", "动作", "Gerak isyarat"],
  "全画面": ["Fullscreen", "全螢幕", "全屏", "Skrin penuh"],
  "元に戻す": ["Restore", "還原", "还原", "Pulihkan"],
  "（準備中）": ["(Preparing)", "（準備中）", "（准备中）", "(Sedang disediakan)"],
  "つないでいます…": ["Connecting…", "連線中…", "连接中…", "Menyambung…"],
  "つなぎ直しています…": ["Reconnecting…", "重新連線中…", "重新连接中…", "Menyambung semula…"],
  "ひとりで散歩中": ["Walking solo", "單人散步中", "单人散步中", "Berjalan sendiri", "혼자 산책 중", "Paseo en solitario"],
  "接続を待たずに散歩できます。オンラインには自動でつなぎ直します。": ["You can keep walking. We’ll reconnect automatically.", "可以繼續散步，系統會自動重新連線。", "可以继续散步，系统会自动重新连接。", "Teruskan berjalan. Sambungan akan dipulihkan secara automatik.", "계속 산책할 수 있어요. 자동으로 다시 연결됩니다.", "Puedes seguir paseando. Volveremos a conectarte automáticamente."],
  "つながりました": ["Connected", "已連線", "已连接", "Disambungkan"],
  "服": ["Clothes", "服裝", "服装", "Pakaian"],
  "帽子": ["Hats", "帽子", "帽子", "Topi"],
  "基本の組み合わせ": ["Default outfit combination", "基本搭配", "基本搭配", "Padanan pakaian asas"],
  "変更を保存しますか？": ["Save changes?", "要儲存變更嗎？", "要保存更改吗？", "Simpan perubahan?"],
  "着替えに戻る": ["Back to customization", "返回更衣介面", "返回换装界面", "Kembali ke penyesuaian pakaian"],
  "保存せず閉じる": ["Close without saving", "關閉且不儲存", "关闭且不保存", "Tutup tanpa menyimpan"],
  "保存する": ["Save", "儲存", "保存", "Simpan"],
  "引き受ける": ["Accept", "接受", "接受", "Terima"],
  "報告する": ["Report back", "回報", "报告", "Laporkan"],
  "次へ": ["Next", "下一步", "下一步", "Seterusnya"],
  "とばす": ["Skip", "略過", "跳过", "Langkau"],
  "とばして次へ": ["Skip to next step", "略過並繼續", "跳过并继续", "Langkau ke langkah seterusnya"],
  "はじめる": ["Begin", "開始", "开始", "Mula"],
  "操作の練習": ["Tutorial", "操作教學", "操作教程", "Tutorial"],
  "歩いてみよう": ["Try walking", "試著走一走", "试着走一走", "Cuba berjalan"],
  "見回してみよう": ["Look around", "看看四周", "看看四周", "Lihat sekeliling"],
  "相棒を呼ぼう": ["Call your companion", "呼喚夥伴", "呼唤伙伴", "Panggil teman anda"],
  "相棒に乗ろう": ["Mount your companion", "騎上夥伴", "骑上伙伴", "Tunggang teman anda"],
  "降りよう": ["Dismount", "下來", "下来", "Turun"],
  "忍び足": ["Sneak", "悄悄走", "悄悄走", "Berjalan senyap"],
  "生き物を見てみよう": ["Look at nearby wildlife", "看看附近的生物", "看看附近的生物", "Lihat hidupan liar berdekatan"],
  "マウスで目印を選ぶ": ["Select a marker with the mouse", "用滑鼠選取標記", "用鼠标选择标记", "Pilih penanda dengan tetikus"],
  "止まる": ["Stop", "停下", "停下", "Berhenti"],
  "クエスト: 人に話しかけよう": ["Quests: talk to someone", "任務：和人交談", "任务：和人交谈", "Misi: bercakap dengan seseorang"],
  "クエストを引き受けよう": ["Accept a quest", "接受任務", "接受任务", "Terima misi"],
  "クエストの流れ": ["How quests work", "任務流程", "任务流程", "Cara misi berfungsi"],
  "遊覧飛行の行き先を選ぼう": ["Choose a flight destination", "選擇觀光飛行目的地", "选择观光飞行目的地", "Pilih destinasi penerbangan"],
  "迷ったら戻ろう": ["Return if you get lost", "迷路就回到起點", "迷路就回到起点", "Kembali jika tersesat"],
  "準備できました": ["You're ready", "準備好了", "准备好了", "Anda sudah bersedia"],
  "左下のスティックを倒すと歩きます。いちばん端まで倒すと走ります。": ["Move the lower-left stick to walk. Push it all the way to run.", "推動左下角搖桿行走，推到底即可奔跑。", "推动左下角摇杆行走，推到底即可奔跑。", "Gerakkan kayu ria di kiri bawah untuk berjalan. Tolak sepenuhnya untuk berlari."],
  "W A S D（または矢印キー）で歩きます。": ["Use WASD or the arrow keys to walk.", "用 WASD 或方向鍵行走。", "用 WASD 或方向键行走。", "Gunakan WASD atau kekunci anak panah untuk berjalan."],
  "画面を指でなぞると、まわりを見回せます。": ["Drag on the screen to look around.", "在畫面上滑動手指來環顧四周。", "在屏幕上滑动手指来环顾四周。", "Seret jari pada skrin untuk melihat sekeliling."],
  "マウスを動かすと、まわりを見回せます。": ["Move the mouse to look around.", "移動滑鼠來環顧四周。", "移动鼠标来环顾四周。", "Gerakkan tetikus untuk melihat sekeliling."],
  "左下の相棒のボタンを、すばやく2回押す（ダブルタップ）と、相棒の動物が走ってきます。一覧を開いて、ほかの動物を押すと、その動物を相棒にして呼べます。": ["Double-tap the companion button in the lower left to call your companion. Open the list and tap another animal to choose and call it.", "快點左下角的夥伴按鈕兩下即可呼喚夥伴。打開清單點選其他動物，即可更換並呼喚牠。", "快点左下角的伙伴按钮两下即可呼唤伙伴。打开列表点击其他动物，即可更换并呼唤它。", "Ketik dua kali butang teman di kiri bawah untuk memanggil teman. Buka senarai dan ketik haiwan lain untuk memilih dan memanggilnya."],
  "Q キーで、相棒の動物を呼べます。画面下の動物の一覧をクリックすると、その動物を相棒にして呼べます（1〜6 キーで選ぶこともできます）。": ["Press Q to call your companion. Click another animal at the bottom to choose and call it, or select one with keys 1–6.", "按 Q 呼喚夥伴。點選畫面下方的其他動物以選擇並呼喚牠，也可用 1–6 鍵選擇。", "按 Q 呼唤伙伴。点击屏幕下方的其他动物以选择并呼唤它，也可用 1–6 键选择。", "Tekan Q untuk memanggil teman. Klik haiwan lain di bawah untuk memilih dan memanggilnya, atau pilih dengan kekunci 1–6."],
  "相棒が来たら、動物をタップするか、下に出る緑の案内（「〇〇に乗る」）をタップすると乗れます。": ["Tap your companion or the green prompt at the bottom to mount it.", "點選夥伴或畫面下方的綠色提示即可騎乘。", "点击伙伴或屏幕下方的绿色提示即可骑乘。", "Ketik teman anda atau arahan hijau di bawah untuk menunggang."],
  "相棒のそばで E キーを押すか、Ctrl を押しながら動物をクリックすると乗れます。": ["Press E near your companion or Ctrl-click it to mount.", "在夥伴身旁按 E，或按住 Ctrl 點選牠，即可騎乘。", "在伙伴身旁按 E，或按住 Ctrl 点击它，即可骑乘。", "Tekan E berhampiran teman, atau klik padanya sambil menahan Ctrl untuk menunggang."],
  "乗っている間は、右下のボタンで降ります。ワシに乗ると空を飛べます。": ["Tap the lower-right button to dismount. You can fly on an eagle.", "點選右下角按鈕即可下來。騎乘鷹可飛行。", "点击右下角按钮即可下来。骑乘鹰可飞行。", "Ketik butang kanan bawah untuk turun. Anda boleh terbang dengan helang."],
  "もう一度 E キーを押すと降ります。ワシに乗ると空を飛べます（Space で上昇、C で下降）。": ["Press E again to dismount. On an eagle, press Space to climb and C to descend.", "再按一次 E 即可下來。騎乘鷹時，按空白鍵上升、按 C 下降。", "再按一次 E 即可下来。骑乘鹰时，按空格键上升、按 C 下降。", "Tekan E sekali lagi untuk turun. Semasa menaiki helang, tekan Space untuk naik dan C untuk turun."],
  "画面を長押ししている間、忍び足でゆっくり進みます。生き物に近づくときに。": ["Hold the screen to sneak slowly toward wildlife.", "長按畫面，悄悄接近生物。", "长按屏幕，悄悄接近生物。", "Tekan dan tahan skrin untuk menghampiri hidupan liar secara perlahan."],
  "右クリックを押している間、忍び足でゆっくり進みます。生き物に近づくときに。": ["Hold the right mouse button to sneak slowly toward wildlife.", "按住滑鼠右鍵，悄悄接近生物。", "按住鼠标右键，悄悄接近生物。", "Tahan butang kanan tetikus untuk menghampiri hidupan liar secara perlahan."],
  "色の付いた玉が、生き物の記録です。右下の ⓘ を押すと、いちばん近い生き物の写真と名前が出ます。": ["Colored markers are wildlife observations. Tap ⓘ in the lower right to see the nearest observation.", "彩色標記代表生物觀察紀錄。點選右下角的 ⓘ 查看最近的紀錄。", "彩色标记代表生物观察记录。点击右下角的 ⓘ 查看最近的记录。", "Penanda berwarna ialah rekod pemerhatian. Ketik ⓘ di kanan bawah untuk melihat rekod terdekat."],
  "色の付いた玉が、生き物の記録です。F キーで、いちばん近い生き物の写真と名前が出ます。": ["Colored markers are wildlife observations. Press F to see the nearest observation.", "彩色標記代表生物觀察紀錄。按 F 查看最近的紀錄。", "彩色标记代表生物观察记录。按 F 查看最近的记录。", "Penanda berwarna ialah rekod pemerhatian. Tekan F untuk melihat rekod terdekat."],
  "Ctrl を押すと、マウスのカーソルが出ます。Ctrl を押したまま、見たい目印（色の付いた玉や写真）をクリックすると、その生き物の詳細が出ます。Ctrl を放して画面をクリックすると、歩く操作に戻ります。": ["Hold Ctrl to show the cursor and click a marker for details. Release Ctrl and click the scene to return to walking.", "按住 Ctrl 顯示游標，點選標記以看詳情。放開 Ctrl 並點選場景即可繼續行走。", "按住 Ctrl 显示光标，点击标记查看详情。松开 Ctrl 并点击场景即可继续行走。", "Tahan Ctrl untuk memaparkan kursor dan klik penanda untuk melihat butiran. Lepaskan Ctrl dan klik pemandangan untuk kembali berjalan."],
  "右下の ▶（光っているボタン）を押すと、向いている方へ歩き続けます。画面をなぞると曲がれます。": ["Tap ▶ in the lower right to keep walking. Drag on the screen to steer.", "點選右下角的 ▶ 以繼續前進。在畫面上滑動可轉向。", "点击右下角的 ▶ 以继续前进。在屏幕上滑动可转向。", "Ketik ▶ di kanan bawah untuk terus berjalan. Seret pada skrin untuk membelok."],
  "歩いている間に、同じボタンをもう一度押すと、走り続けます。": ["Tap the same button again while walking to keep running.", "行走時再次點選同一按鈕即可持續奔跑。", "行走时再次点击同一按钮即可持续奔跑。", "Ketik butang yang sama sekali lagi ketika berjalan untuk terus berlari."],
  "止まるときは、光っているボタン（四角）を押します。スティックを動かしても止まります。": ["Tap the square button or move the stick to stop.", "點選方形按鈕或移動搖桿即可停止。", "点击方形按钮或移动摇杆即可停止。", "Ketik butang petak atau gerakkan kayu ria untuk berhenti."],
  "Shift を押している間は走ります。2回すばやく押すと、走りっぱなしになります。": ["Hold Shift to run. Press it twice quickly to keep running.", "按住 Shift 奔跑，快速按兩次可持續奔跑。", "按住 Shift 奔跑，快速按两次可持续奔跑。", "Tahan Shift untuk berlari. Tekan dua kali dengan pantas untuk terus berlari."],
  "頭に「！」が出ている人は、生き物探しを頼みたい人です。ミニマップの「！」を目指して歩き、その人をタップするか、緑の案内をタップして話しかけます。": ["Follow a ! on the minimap to a quest giver. Tap the person or the green prompt to talk.", "前往小地圖上的「！」尋找任務委託人。點選人物或綠色提示即可交談。", "前往小地图上的「！」寻找任务委托人。点击人物或绿色提示即可交谈。", "Ikut tanda ! pada peta mini untuk mencari pemberi misi. Ketik orang itu atau arahan hijau untuk bercakap."],
  "頭に「！」が出ている人は、生き物探しを頼みたい人です。ミニマップの「！」を目指して歩き、そばで E キーを押して話しかけます。": ["Follow a ! on the minimap to a quest giver. Press E nearby to talk.", "前往小地圖上的「！」尋找任務委託人。在附近按 E 即可交談。", "前往小地图上的「！」寻找任务委托人。在附近按 E 即可交谈。", "Ikut tanda ! pada peta mini untuk mencari pemberi misi. Tekan E berhampirannya untuk bercakap."],
  "頼まれた生き物の写真と、記録された場所・時期のヒントが出ます。「引き受ける」を押しましょう（同時に5つまで受けられます）。": ["Review the photo and clues about where and when the wildlife was observed. Select Accept. You can have up to five active quests.", "查看照片及出現地點、時間的提示，再按「接受」。最多可同時接受五個任務。", "查看照片及出现地点、时间的提示，再按「接受」。最多可同时接受五个任务。", "Lihat foto dan petunjuk lokasi serta masa pemerhatian. Pilih Terima. Anda boleh menerima sehingga lima misi serentak."],
  "右下の「…」の中の飛行機のボタンを押すと、遊覧飛行の行き先を選べます。ワシに乗っていなくても、相棒をワシにして飛び立ちます。": ["Open ⋯ in the lower right and tap the flight button to choose a destination. An eagle will take you there.", "開啟右下角的「⋯」，點選飛行按鈕來選擇目的地。鷹會載你前往。", "打开右下角的「⋯」，点击飞行按钮来选择目的地。鹰会载你前往。", "Buka ⋯ di kanan bawah dan ketik butang penerbangan untuk memilih destinasi. Helang akan membawa anda ke sana."],
  "T キーで、遊覧飛行の行き先を選べます。ワシに乗っていなくても、相棒をワシにして飛び立ちます。": ["Press T to choose a flight destination. An eagle will take you there.", "按 T 選擇飛行目的地。鷹會載你前往。", "按 T 选择飞行目的地。鹰会载你前往。", "Tekan T untuk memilih destinasi penerbangan. Helang akan membawa anda ke sana."],
  "どこにいるかわからなくなったら、右下の「…」の中の「戻る」で、白樺並木の前（はじめの場所）に戻れます。試してみましょう。": ["If you get lost, open ⋯ and select Return to go back to Birch Avenue.", "如果迷路，開啟「⋯」並選擇「返回」，即可回到白樺林蔭道。", "如果迷路，打开「⋯」并选择「返回」，即可回到白桦林荫道。", "Jika tersesat, buka ⋯ dan pilih Kembali untuk pulang ke Laluan Pokok Birch."],
  "どこにいるかわからなくなったら、L キーか左下の「戻る」で、白樺並木の前（はじめの場所）に戻れます。試してみましょう。": ["If you get lost, press L or select Return to go back to Birch Avenue.", "如果迷路，按 L 或選擇「返回」，即可回到白樺林蔭道。", "如果迷路，按 L 或选择「返回」，即可回到白桦林荫道。", "Jika tersesat, tekan L atau pilih Kembali untuk pulang ke Laluan Pokok Birch."],
  "ほかの操作は、右上の一時停止ボタン（丸に縦線2本）から「操作の一覧」で見られます。チュートリアルは、スタート画面からもう一度見られます。": ["Open the pause menu in the upper right to see more controls. You can replay the tutorial from the start menu.", "開啟右上角暫停選單可查看更多操作。你可從開始選單重玩教學。", "打开右上角暂停菜单可查看更多操作。你可从开始菜单重玩教程。", "Buka menu jeda di kanan atas untuk melihat kawalan lain. Tutorial boleh diulang daripada menu mula."],
  "ほかの操作は H キーで見られます。チュートリアルは、スタート画面からもう一度見られます。": ["Press H to see more controls. You can replay the tutorial from the start menu.", "按 H 查看更多操作。你可從開始選單重玩教學。", "按 H 查看更多操作。你可从开始菜单重玩教程。", "Tekan H untuk melihat kawalan lain. Tutorial boleh diulang daripada menu mula."],
  "あいさつ": ["Greetings", "問候", "问候", "Ucapan"],
  "生き物": ["Wildlife", "生物", "生物", "Hidupan liar"],
  "さそう": ["Invitations", "邀請", "邀请", "Jemputan"],
  "きもち": ["Reactions", "感想", "感想", "Reaksi"],
  "こたえる": ["Replies", "回覆", "回复", "Balasan"],
  "こんにちは！": ["Hello!", "你好！", "你好！", "Helo!"],
  "はじめまして！": ["Nice to meet you!", "初次見面！", "初次见面！", "Selamat berkenalan!"],
  "よろしくね！": ["Glad to be here with you!", "請多指教！", "请多关照！", "Gembira dapat bersama anda!"],
  "ありがとう！": ["Thank you!", "謝謝！", "谢谢！", "Terima kasih!"],
  "またね！": ["See you!", "再見！", "再见！", "Jumpa lagi!"],
  "おつかれさま！": ["Good work!", "辛苦了！", "辛苦了！", "Syabas!"],
  "生き物を見つけたよ！": ["I found some wildlife!", "我發現生物了！", "我发现生物了！", "Saya jumpa hidupan liar!"],
  "ここに何かいるよ！": ["There's something here!", "這裡有東西！", "这里有东西！", "Ada sesuatu di sini!"],
  "鳥の声が聞こえる！": ["I can hear birds!", "聽得到鳥叫聲！", "听得到鸟叫声！", "Saya dengar bunyi burung!"],
  "きれいな花が咲いてるね": ["Those flowers are lovely.", "這些花開得真漂亮。", "这些花开得真漂亮。", "Cantiknya bunga itu."],
  "この生き物、なんだろう？": ["What could this be?", "這是什麼生物呢？", "这是什么生物呢？", "Hidupan apakah ini?"],
  "写真を撮りたいな": ["I'd like to take a photo.", "我想拍張照。", "我想拍张照。", "Saya ingin mengambil gambar."],
  "静かに…逃げちゃうよ": ["Quiet… it'll run away.", "安靜一點……牠會跑掉。", "安静一点……它会跑掉。", "Senyap… nanti ia lari."],
  "めずらしい！": ["That's rare!", "真少見！", "真少见！", "Jarang dijumpai!"],
  "一緒に行こう！": ["Let's go together!", "一起走吧！", "一起走吧！", "Mari pergi bersama!"],
  "こっちに来て！": ["Come over here!", "到這裡來！", "到这里来！", "Mari ke sini!"],
  "ついていくね": ["I'll follow you.", "我跟著你。", "我跟着你。", "Saya akan ikut anda."],
  "ちょっと待って！": ["Wait a moment!", "等一下！", "等一下！", "Tunggu sebentar!"],
  "白樺並木に行こう": ["Let's go to Birch Avenue.", "去白樺林蔭道吧。", "去白桦林荫道吧。", "Mari ke Laluan Pokok Birch."],
  "牛を見に行こう": ["Let's go see the cows.", "去看牛吧。", "去看牛吧。", "Mari lihat lembu."],
  "すごい！": ["Amazing!", "好厲害！", "好厉害！", "Hebat!"],
  "たのしいね！": ["This is fun!", "真好玩！", "真好玩！", "Seronoknya!"],
  "きれいだね": ["That's beautiful.", "真漂亮。", "真漂亮。", "Cantiknya."],
  "かわいい！": ["So cute!", "好可愛！", "好可爱！", "Comelnya!"],
  "おもしろいね": ["That's interesting.", "真有趣。", "真有趣。", "Menariknya."],
  "びっくりした！": ["That surprised me!", "嚇我一跳！", "吓我一跳！", "Terkejut saya!"],
  "いいね！": ["Sounds good!", "好主意！", "好主意！", "Bagus!"],
  "うん！": ["Yes!", "嗯！", "嗯！", "Ya!"],
  "わかった！": ["Got it!", "明白了！", "明白了！", "Faham!"],
  "ナイス発見！": ["Great find!", "好發現！", "好发现！", "Penemuan yang hebat!"],
  "どういたしまして": ["You're welcome.", "不客氣。", "不客气。", "Sama-sama."],
  "ごめんね、今は行けない": ["Sorry, I can't go right now.", "抱歉，我現在不能去。", "抱歉，我现在不能去。", "Maaf, saya tidak dapat pergi sekarang."],
};

const languages = ["en", "zh-Hant", "zh-Hans", "ms", "ko", "es"];
const preferenceKey = "rakuno-language";
let language = "ja";
try {
  const saved = localStorage.getItem(preferenceKey);
  if (languages.includes(saved)) language = saved;
} catch { /* 保存機能を使えない環境でも、選択はその場で反映する。 */ }

export function t(source = "", values = {}) {
  const entry = messages[source];
  const index = languages.indexOf(language);
  const template = (index >= 0 ? (index < 4 ? entry?.[index] : koEs[source]?.[index - 4] ?? entry?.[index]) ?? entry?.[0] : undefined) ?? source;
  const text = template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? values[key] : match);
  if (template !== source && language.startsWith("zh-") &&
      Object.values(values).every((value) => (String(value).match(hanWords) || []).every((word) => allowedHan.has(word)))) {
    allowLocalizedHan(text);
  }
  return text;
}
export const getLanguage = () => language;
let taxonNames = {};
export function setTaxonNames(names) { taxonNames = names; }
const japaneseScript = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const hanWords = /\p{Script=Han}+/gu;
let allowedHan = new Set();
function allowLocalizedHan(text) {
  if (language.startsWith("zh-")) {
    for (const word of text.match(hanWords) || []) allowedHan.add(word);
  }
  return text;
}
export function observationNames(observation, fallback = "") {
  const names = taxonNames[observation?.taxonId] || {};
  const source = observation?.name || fallback;
  const japanese = names.ja || (source !== "不明" && japaneseScript.test(source) ? source : "");
  const english = names.en || "";
  const scientific = observation?.sci || "";
  const common = (language === "ja" ? japanese : names[language]) || english;
  return {
    primary: allowLocalizedHan(common || scientific || t("観察された生き物")),
    isScientific: !common && !!scientific,
    japanese, english, scientific,
  };
}
export function speciesName(observation, fallback = "") {
  return observationNames(observation, fallback).primary;
}
export function placeName(source, fallback = "キャンパスの施設") {
  if (!source) return t(fallback);
  if (language === "ja" || !japaneseScript.test(source)) return source;
  return allowLocalizedHan(Object.hasOwn(messages, source) ? t(source) : t(fallback));
}
export function optionName(source, kind, number) {
  if (language === "ja" || !japaneseScript.test(source) || Object.hasOwn(messages, source) || Object.hasOwn(koEs, source)) return t(source);
  return t("{kind} {number}", { kind: t(kind), number });
}

const originals = new WeakMap();
const attributes = ["aria-label", "title", "placeholder"];
function translateValue(node, key, value) {
  const state = originals.get(node) || {};
  const previous = state[key];
  const source = previous?.shown === value ? previous.source : value.trim();
  const mapped = Object.hasOwn(messages, source) || Object.hasOwn(koEs, source);
  if (!mapped && (language === "ja" || !japaneseScript.test(source) ||
      (language.startsWith("zh-") && !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(source) &&
       (source.match(hanWords) || []).every((word) => allowedHan.has(word))))) {
    if (!previous || previous.shown !== value) return value;
  }
  const translated = mapped ? t(source) : language === "ja" ? source : t("翻訳は準備中です");
  const shown = value.replace(value.trim(), allowLocalizedHan(translated));
  state[key] = { source, shown };
  originals.set(node, state);
  return shown;
}
function translateNode(node) {
  if (node.nodeType === Node.TEXT_NODE && !node.parentElement?.closest("script, style, [translate=no]")) {
    const next = translateValue(node, "text", node.data);
    if (next !== node.data) node.data = next;
  }
  if (node.nodeType === Node.ELEMENT_NODE && !node.closest("[translate=no]")) {
    for (const attr of attributes) {
      const value = node.getAttribute(attr);
      if (value === null) continue;
      const next = translateValue(node, attr, value);
      if (next !== value) node.setAttribute(attr, next);
    }
  }
}
function translateTree(root) {
  translateNode(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateNode(walker.currentNode);
}

export function setupLanguage(select, settingsSelect) {
  // 実行中に作られるボタンにも、辞書にあるラベルだけを反映する。
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "childList") {
        for (const child of change.addedNodes) translateTree(child);
      } else translateNode(change.target);
    }
  });
  function apply() {
    observer.disconnect();
    document.documentElement.lang = language;
    select.value = settingsSelect.value = language;
    allowedHan = new Set();
    if (language.startsWith("zh-")) {
      for (const source of Object.keys(messages)) allowLocalizedHan(t(source));
    }
    document.title = t("酪農学園大学 いきもの散歩（デモ）");
    translateTree(document.body);
    if (language !== "ja") observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes,
    });
  }
  settingsSelect.replaceChildren(...Array.from(select.options, (option) => option.cloneNode(true)));
  function change(event) {
    language = languages.includes(event.target.value) ? event.target.value : "ja";
    try { localStorage.setItem(preferenceKey, language); } catch { /* 次回への保存だけ省く。 */ }
    apply();
    document.dispatchEvent(new Event("languagechange"));
  }
  select.addEventListener("change", change);
  settingsSelect.addEventListener("change", change);
  apply();
}
