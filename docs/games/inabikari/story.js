// イナビカリ: 物語のデータ（人物・場所・出入口・第一章の台本）
// 台本は plans/inabikari/chapter1.md。セリフを直すときはここと台本の両方を直す。

// --- 人物（会話の名前と顔）。face は faces.png の顔、なければ名前だけ ---
export const CAST = {
  yoneno: { name: '剛', face: 'yoneno' },
  wakasugi: { name: '若杉', face: 'wakasugi' },
  boy: { name: '白髪の少年', face: 'wakasugi' },
  kikuchi: { name: '菊池', face: 'kikuchi' },
  iwayama: { name: '岩山', face: 'iwayama' },
  dewa: { name: '出羽', face: 'dewa' },
  kagemura: { name: '影村', face: 'kagemura' },
  kotouge: { name: '小峠', face: 'kotouge' },
  kobayashi: { name: '小林', face: 'kobayashi' },
  kurusu: { name: '来栖', face: 'kurusu' },
  noda: { name: '野田', face: 'noda' },
  kudo: { name: '工藤', face: 'kudo' },
  wanaka: { name: '和中', face: 'wanaka' },
  imhs: { name: 'IMHS', face: 'imhs' },
  mother: { name: '母', face: null },
  teacher: { name: '先生', face: null },
  oba: { name: '八百屋のおばちゃん', face: null },
  student1: { name: 'クラスメイト', face: null },
  student2: { name: 'クラスメイト', face: null },
  student3: { name: 'クラスメイト', face: null },
};
// 2年生と1年生（部員）
export const MEMBERS = ['kikuchi', 'iwayama', 'dewa', 'kagemura', 'kotouge', 'kobayashi', 'kurusu', 'noda', 'kudo', 'wanaka'];

// 町を歩くときの見た目（sprites.js の LOOKS に無い人）
export const EXTRA_LOOKS = {
  teacher: { hair: '#3a3036', style: 'neat', skin: 'light', team: 'suit', adult: true },
  oba: { hair: '#8a8088', style: 'long', skin: 'light', team: 'casual', adult: true },
  student1: { hair: '#2a2228', style: 'short', skin: 'light', team: 'student' },
  student2: { hair: '#4a3022', style: 'long', skin: 'light', team: 'student' },
  student3: { hair: '#1c1a22', style: 'pony', skin: 'light', team: 'student' },
};

// --- 場所: MAPS3D の番号と、時間帯ごとの空の色 ---
export const PLACES = {
  room: { map3d: 6, name: '剛の部屋', indoor: true },
  town: { map3d: 1, name: '通学路・商店街' },
  school: { map3d: 0, name: '甘栗中学校' },
  riverbank: { map3d: 2, name: '河川敷' },
  park: { map3d: 3, name: '公園' },
  classroom: { map3d: 4, name: '2年の教室', indoor: true },
  clubroom: { map3d: 5, name: 'サッカー部の部室', indoor: true },
};
export const SKY = { day: [0.55, 0.78, 0.95], evening: [0.95, 0.62, 0.42], night: [0.04, 0.05, 0.12] };

// --- 出入口 ---
// 出口（exit）: 歩いて入ると移動する範囲 [x, y, w, h]。扉（door）: 歩けない壁のマス。前に立って押す・タップすると入る
// to: [行き先, x, y, 向き]
export const LINKS = [
  { map: 'room', kind: 'exit', rect: [2, 12, 3, 1], label: '家を出る', to: ['town', 3, 17, 'down'] },
  { map: 'town', kind: 'door', at: [3, 15], label: '剛の家', to: ['room', 3, 11, 'up'] },
  { map: 'town', kind: 'exit', rect: [0, 3, 1, 7], label: '甘栗中へ', to: ['school', 15, 29, 'up'] },
  { map: 'town', kind: 'exit', rect: [31, 17, 1, 4], label: '河川敷へ', to: ['riverbank', 1, 23, 'right'] },
  { map: 'school', kind: 'exit', rect: [10, 31, 10, 1], label: '通学路へ', to: ['town', 1, 6, 'right'] },
  { map: 'school', kind: 'door', at: [4, 16], label: '部室', to: ['clubroom', 6, 8, 'up'] },
  { map: 'school', kind: 'door', at: [15, 8], label: '教室', to: ['classroom', 9, 11, 'up'] },
  { map: 'clubroom', kind: 'exit', rect: [6, 9, 2, 1], label: 'グラウンドへ', to: ['school', 4, 17, 'down'] },
  { map: 'classroom', kind: 'exit', rect: [9, 12, 2, 1], label: '廊下へ', to: ['school', 15, 9, 'down'] },
  { map: 'riverbank', kind: 'exit', rect: [0, 23, 1, 3], label: '通学路へ', to: ['town', 30, 18, 'left'] },
  { map: 'riverbank', kind: 'exit', rect: [33, 23, 1, 3], label: '公園へ', to: ['park', 13, 15, 'up'] },
  { map: 'park', kind: 'exit', rect: [0, 17, 26, 1], label: '河川敷へ', to: ['riverbank', 32, 23, 'left'] },
];

// --- 調べられる物（look）。場面に関係なくいつでも調べられる ---
export const LOOKS_AT = {
  park: [
    { at: [21, 5], area: [19, 2, 4, 4], label: 'タイヤ', say: [{ think: 'yoneno', t: '毎日の特訓に使うタイヤ。ボロボロやけど、まだまだいける' }] },
  ],
  classroom: [
    { at: [3, 9], label: '剛の席', say: [{ think: 'yoneno', t: '窓ぎわの、俺の席。グラウンドがよう見える' }] },
  ],
  room: [
    { at: [4, 1], area: [3, 0, 3, 2], label: '机', say: [{ think: 'yoneno', t: '『カミナリ杯 優勝までの道』……一ページ目しか書いとらん' }] },
    { at: [6, 0], label: 'ポスター', say: [{ think: 'yoneno', t: '去年のカミナリ杯の決勝。全能学園と、江戸川青洲……' }] },
    { at: [6, 11], label: 'かばん', say: [{ think: 'yoneno', t: 'スパイクとボール。毎朝ちゃんと磨いとる。相棒たい' }] },
    { at: [9, 5], area: [8, 0, 4, 6], label: 'ベッド', say: [{ think: 'yoneno', t: 'まだ寝る時間やない' }] },
  ],
};

// --- 第一章 ---
// 場面（step）ごとに: 目的、人の配置、時間帯、入ったときの出来事、話しかけたときの会話、出入口の止め方
// 台本の命令:
//   { say: 人, t: 文, face?: 顔 }  会話 / { think: 人, t } 心の声 / { sys: 文 } 説明 / { caption: 文 } 暗転して文字
//   { fade: 'out' | 'in' } / { bg: 一枚絵 | null } / { warp: [場所, x, y, 向き] } / { step: 次の場面 } / { set: しるし }
//   { sfx: 音 } / { wait: 秒 } / { anim: 名前 } / { goal: 目的 }（場面の目的を上書き）/ { save: true }
export const STEPS = {
  // 1-1 朝・剛の部屋
  d1_room: {
    day: '1日目 朝', goal: '学校へ行く', target: ['room', 3, 12], tone: { room: 'day' },
    enter: {
      room: [
        { sfx: 'alarm' },
        { say: 'mother', t: '剛ー！ いつまで寝とうと！ 遅刻するばい！' },
        { say: 'yoneno', t: 'やべっ！ もうこげな時間や！', face: 'yoneno-shout' },
        { sys: '画面を押したまま指を動かすと、その向きへ歩きます。行きたい所をタップしても歩きます。' },
        { sys: '人や物をタップすると、話しかけたり調べたりできます。' },
      ],
    },
    leave: { 'town': { step: 'd1_town' } },
  },
  // 1-2 通学路。八百屋のおばちゃんとの会話は、学校へ向かう出口の前（おばちゃんが見える所）で
  d1_town: {
    day: '1日目 朝', goal: '甘栗中へ行く', target: ['town', 0, 6], tone: { room: 'day', town: 'day' },
    actors: { town: [{ who: 'oba', x: 2, y: 4, dir: 'down', talk: [{ say: 'oba', t: '気をつけて行きんしゃいよ〜' }] }] },
    enter: { town: [{ sys: '上の画面の地図の ★ が行き先、赤い印が自分です。目的もいつでも見られます。' }] },
    lock: { '剛の家': '学校に遅れるばい！', '河川敷へ': '学校はそっちやない！' },
    leave: {
      school: [
        { say: 'oba', t: '剛くん、今日も朝から走りよるね。サッカー部、がんばりよる？' },
        { say: 'yoneno', t: 'おう！ 今年こそは一回戦突破するけん！' },
        { say: 'oba', t: 'そげん言うて、去年も負けとったやん' },
        { say: 'yoneno', t: '……今年は違うっちゃ！', face: 'yoneno-shout' },
        { step: 'd1_school' },
      ],
    },
  },
  // 学校に着いたら、教室の自分の席へ
  d1_school: {
    day: '1日目 朝', goal: '教室の自分の席に着く', target: ['classroom', 3, 9], tone: { town: 'day', school: 'day', classroom: 'day' },
    actors: {
      school: [{ who: 'student1', x: 12, y: 10, dir: 'up' }, { who: 'student2', x: 19, y: 9, dir: 'left' }],
      classroom: [
        { who: 'teacher', x: 9, y: 4, dir: 'down' }, { who: 'kikuchi', x: 4, y: 8, dir: 'left' },
        { who: 'student1', x: 7, y: 6, dir: 'up' }, { who: 'student2', x: 11, y: 8, dir: 'up' }, { who: 'student3', x: 13, y: 6, dir: 'up' },
      ],
    },
    talk: {
      student1: [{ say: 'student1', t: 'おはよー、米野。今日も朝からボール持っとるやん' }],
      student2: [{ say: 'student2', t: '一時間目、数学の小テストやって。最悪〜' }],
      student3: [{ say: 'student3', t: '米野くんって、ほんとサッカー好きやね' }],
      teacher: [{ say: 'teacher', t: '米野、早よ席に着け。ホームルーム始めるぞ' }],
      kikuchi: [{ say: 'kikuchi', t: 'おはよ、剛。今日もギリギリやったね' }, { say: 'yoneno', t: '母ちゃんの声で起きたけん、セーフたい！' }],
    },
    lock: { '通学路へ': '学校に来たっちゃけん、教室に行かな', '部室': '部活は放課後たい' },
    lookOverride: {
      '剛の席': [
        { think: 'yoneno', t: 'よし、間に合った！' },
        { fade: 'out' }, { caption: '〜授業中〜' }, { fade: 'in' },
        { say: 'teacher', t: '……で、この式を、ここに入れると……米野、聞いとるか？' },
        { say: 'yoneno', t: 'は、はい！ 聞いとります！', face: 'yoneno-shout' },
        { think: 'yoneno', t: '早よ放課後にならんかな……。今日は新しいキャッチの練習、試したいっちゃん' },
        { say: 'teacher', t: '……はあ。おまえは本当に、サッカーのことしか頭にないな' },
        { fade: 'out' }, { caption: '〜放課後〜' }, { step: 'd1_members' }, { warp: ['school', 4, 17, 'down'] }, { fade: 'in' },
        { think: 'yoneno', t: 'よーし、部活ばい！ まずはみんなに声かけるか' },
      ],
    },
  },
  // 1-3 放課後・部員紹介
  d1_members: {
    day: '1日目 放課後', goal: '部員みんなと話す', kit: ['school'], count: { of: MEMBERS, label: '話した部員' }, tone: { school: 'day', town: 'day' },
    actors: {
      school: [
        { who: 'kikuchi', x: 10, y: 17, dir: 'left' }, { who: 'iwayama', x: 18, y: 16, dir: 'right' }, { who: 'dewa', x: 19, y: 16, dir: 'left' },
        { who: 'kagemura', x: 26, y: 24, dir: 'down' }, { who: 'kotouge', x: 13, y: 22, dir: 'right' }, { who: 'kobayashi', x: 14, y: 22, dir: 'left' },
        { who: 'kurusu', x: 22, y: 20, dir: 'down' }, { who: 'noda', x: 7, y: 21, dir: 'down' }, { who: 'kudo', x: 24, y: 14, dir: 'down' },
        { who: 'wanaka', x: 11, y: 25, dir: 'up' }, { who: 'imhs', x: 11, y: 9, dir: 'down' },
      ],
    },
    talk: {
      kikuchi: [{ say: 'kikuchi', t: '剛、今日も気合い入っとるね。……ほどほどにしときよ' }],
      iwayama: [{ say: 'iwayama', t: 'キャプテン！ 練習のあとのラーメン、今日は替え玉三つまでいけるばい！' }],
      dewa: [{ say: 'dewa', t: 'なあなあ剛先輩、岩山の弁当に唐辛子入れたら、気づくと思う？' }],
      kagemura: [
        { say: 'kagemura', t: '……' },
        { say: 'yoneno', t: 'うわっ！ 影村、おったとや！', face: 'yoneno-shout' },
        { say: 'kagemura', t: '……最初からおったよ' },
      ],
      kotouge: [{ say: 'kotouge', t: 'キャプテン、今日の練習メニューは何ですか。ちゃんと書いておきたいんです' }],
      kobayashi: [
        { say: 'kobayashi', t: '小峠〜、今日も眼鏡、光っとるね〜' },
        { say: 'kotouge', t: 'ほっといてください……' },
      ],
      kurusu: [{ say: 'kurusu', t: '俺が本気出したら、この辺のチームなんか相手にならんっすよ。まあ、出さんけど' }],
      noda: [{ say: 'noda', t: 'キャプテン、去年の地区予選の記録、まとめときました。……全敗です' }],
      kudo: [{ say: 'kudo', t: '剛。おまえがキャプテンなら、俺はついていく。それが筋ってもんよ' }],
      wanaka: [{ say: 'wanaka', t: '一意専心！ 本日も精進あるのみです！' }],
      imhs: [
        { say: 'imhs', t: 'こんにちは。わたしは IMHS。この学校の前で、練習試合のお手伝いをしています' },
        { say: 'imhs', t: '戦ったことのある相手となら、いつでも試合を組めますよ。……今はまだ、相手がいないようですね' },
      ],
    },
    lock: { '通学路へ': 'まだ部員みんなと話しとらん', '教室': '今は部活の時間たい', '部室': 'みんなグラウンドにおる' },
    done: [
      { fade: 'out' }, { gather: true }, { fade: 'in' },
      { say: 'yoneno', t: 'みんな！ 今年は出るぞ、カミナリ杯！', face: 'yoneno-shout' },
      { say: 'kurusu', t: 'またその話っすか' },
      { say: 'dewa', t: '無理無理。うちら十一人しかおらんし、去年全敗やん' },
      { say: 'iwayama', t: 'おいはサッカーできたら、それでよかばい！' },
      { say: 'kobayashi', t: '楽しかったら、それでいいっちゃない？' },
      { say: 'yoneno', t: '……そっか。そうやな！ よし、練習するぞ！' },
      { think: 'kikuchi', t: '剛……ほんとは、本気なんよね' },
      { fade: 'out' }, { caption: '〜練習のあと〜' },
      { think: 'yoneno', t: 'みんなが楽しんでくれたら、それでいい。……ばってん、俺は、あの舞台に立ちたい', face: 'yoneno-cry' },
      { step: 'd1_toPark' }, { warp: ['school', 15, 29, 'down'] }, { fade: 'in' },
    ],
  },
  // 1-4 夕方・河川敷へ（若杉との出会い）
  d1_toPark: {
    day: '1日目 夕方', goal: '公園で特訓する（河川敷を通って）', target: ['riverbank', 14, 13], tone: { school: 'evening', town: 'evening', riverbank: 'evening' },
    lock: { '剛の家': '特訓が先たい！', '教室': 'もう放課後たい', '部室': 'もう片付けた', '公園へ': 'あいつ、何者や……？ ちょっと声かけてみよ' },
    // 河川敷に着くと、広場で白髪の少年がひとりでボールを蹴っている（ドンッという音が聞こえる）
    actors: { riverbank: [{ who: 'boy', x: 14, y: 13, dir: 'up' }] },
    ambient: { riverbank: 'kick' },
    enter: { riverbank: [{ think: 'yoneno', t: 'なんや、今のすごか音……？ 広場の方からや' }] },
    talk: {
      boy: [
        { bg: 'riverbank', actors: [{ who: 'boy', x: 172, y: 262, dir: 'left' }, { who: 'yoneno', x: 212, y: 336, dir: 'up' }] },
        { sfx: 'kick' }, { anim: 'boyShot' },
        { say: 'yoneno', t: 'な、なんちゅうシュートや……！', face: 'yoneno-shout' },
        { say: 'yoneno', t: 'おーい！ おまえ、すごかね！ どこの中学や？' },
        { say: 'boy', t: '……' },
        { say: 'yoneno', t: '俺、甘栗中の米野 剛！ サッカー部のキャプテンばい！ 一緒にサッカーせんや？' },
        { say: 'boy', t: '……サッカーは、もうやらない' },
        { say: 'yoneno', t: 'え？ あんなシュート打てるとに？' },
        { say: 'boy', t: '関係ないだろ' },
        { anim: 'boyLeave' },
        { think: 'yoneno', t: '……行ってしもうた' },
        { bg: null }, { step: 'd1_park' },
      ],
    },
  },
  d1_park: {
    day: '1日目 夕方', goal: '公園で特訓する', target: ['park', 21, 6], tone: { town: 'evening', riverbank: 'evening', park: 'night' },
    lock: { '通学路へ': '特訓が先たい！', '河川敷へ': '特訓が先たい！' },
    // 公園の隅の吊るしたタイヤを調べると特訓
    lookOverride: {
      'タイヤ': [
        { think: 'yoneno', t: 'よし、今日もやるか！' },
        { bg: 'park', actors: [{ who: 'yoneno', x: 116, y: 290, dir: 'up' }] },
        { anim: 'tireTraining' },
        { say: 'yoneno', t: 'まだまだ……！ こげなボール止められんで、全国で通用するわけなかろうが！', face: 'yoneno-shout' },
        { fade: 'out' }, { bg: null }, { step: 'd1_home' }, { fade: 'in' },
      ],
    },
  },
  // 1-5 夜・家に帰る
  d1_home: {
    day: '1日目 夜', goal: '家に帰って寝る', target: ['town', 3, 15], tone: { town: 'night', riverbank: 'night', park: 'night', room: 'night', school: 'night' },
    lock: { '甘栗中へ': 'こげな時間に学校には行かん' },
    lookOverride: {
      'ベッド': [
        { think: 'yoneno', t: 'あいつと組めたら……カミナリ杯、優勝できるっちゃないか？' },
        { think: 'yoneno', t: '……なんてな。ばかげとる。寝よ寝よ' },
        { fade: 'out' }, { sfx: 'sleep' }, { caption: '〜次の日〜' },
        { step: 'd2_class' }, { warp: ['classroom', 3, 10, 'up'] }, { fade: 'in' },
      ],
    },
  },
  // 2-1 朝・教室（ここから先は次の段階で作る）
  d2_class: {
    day: '2日目 朝', goal: 'つづきは準備中です', tone: { classroom: 'day' },
    enter: { classroom: [{ sys: '第一章のつづきは、いま作っています。' }] },
    lock: { '廊下へ': 'つづきは準備中です' },
  },
};
export const FIRST_STEP = 'd1_room';
export const FIRST_POS = ['room', 6, 9, 'down'];
