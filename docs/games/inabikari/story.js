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
  // 全能学園
  nanzoin: { name: '南蔵院', face: 'nanzoin' },
  tsuhaguro: { name: '津波黒', face: 'tsuhaguro' },
  sho: { name: '庄', face: 'sho' },
  nehan: { name: '涅槃', face: 'nehan' },
  isurugi: { name: '石動', face: null },
  makabe: { name: '真壁', face: null },
  takatori: { name: '鷹取', face: null },
  mikage: { name: '御影', face: null },
  ichijo: { name: '一条', face: null },
  kuga: { name: '久我', face: null },
  kagura: { name: '神楽', face: null },
  mother: { name: '母', face: null },
  teacher: { name: '先生', face: null },
  oba: { name: '八百屋のおばちゃん', face: null },
  student1: { name: 'クラスメイト', face: null },
  student2: { name: 'クラスメイト', face: null },
  student3: { name: 'クラスメイト', face: null },
  all: { name: '全員', face: null },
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
  // 全能学園の部員（名前だけの選手）
  isurugi: { hair: '#1c1a22', style: 'flat', skin: 'light', team: 'zenno' },
  makabe: { hair: '#2a2228', style: 'neat', skin: 'light', team: 'zenno' },
  takatori: { hair: '#3a2a20', style: 'swept', skin: 'tan', team: 'zenno' },
  mikage: { hair: '#16141c', style: 'short', skin: 'light', team: 'zenno' },
  ichijo: { hair: '#4a3a5a', style: 'slick', skin: 'light', team: 'zenno' },
  kuga: { hair: '#1c1a22', style: 'buzz', skin: 'light', team: 'zenno' },
  kagura: { hair: '#5a3a2a', style: 'messy', skin: 'light', team: 'zenno' },
};
// 全能学園の11人（バスから降りる順）
export const ZENNO = ['nanzoin', 'sho', 'tsuhaguro', 'nehan', 'isurugi', 'makabe', 'takatori', 'mikage', 'ichijo', 'kuga', 'kagura'];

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
    { at: [6, 0], label: 'ポスター', say: [{ think: 'yoneno', t: '去年のカミナリ杯の決勝。全能学園と、{江戸川青洲|えどがわせいしゅう}……' }] },
    { at: [6, 11], label: 'かばん', say: [{ think: 'yoneno', t: 'スパイクとボール。毎朝ちゃんと磨いとる。相棒たい' }] },
    { at: [9, 5], area: [8, 0, 4, 6], label: 'ベッド', say: [{ think: 'yoneno', t: 'まだ寝る時間やない' }] },
  ],
};

// --- 第一章 ---
// 場面（step）ごとに: 目的、人の配置、時間帯、入ったときの出来事、話しかけたときの会話、出入口の止め方
// 台本の命令:
//   { say: 人, t: 文, face?: 顔 }  会話 / { think: 人, t } 心の声 / { sys: 文 } 説明 / { caption: 文 } 暗転して文字
//   { fade: 'out' | 'in' } / { bg: 一枚絵 | null } / { warp: [場所, x, y, 向き] } / { step: 次の場面 } / { set: しるし }
//   { sfx: 音 } / { wait: 秒 } / { anim: 名前 } / { savePrompt: 文 }（はい・いいえでセーブをすすめる。章の切れ目で使う） / { bgmove: 人, to: [x, y], speed }（一枚絵の上で歩く）
//   { move: 人, to: [x, y] | 'hero', speed, leave }（leave: 去るとき。画面から消えて2秒で先へ）
//   { ask: 問い, yes: 台本, no: 台本 }（はい・いいえ） / { match: 試合, lose: 負けたときの台本 }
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
      wanaka: [{ say: 'wanaka', t: '{一意専心|いちいせんしん}！ 本日も精進あるのみです！' }],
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
        { step: 'd2_class' }, { warp: ['school', 15, 29, 'up'] }, { fade: 'in' },
        { think: 'yoneno', t: '昨日のあいつ、どこの中学やろ……。また会えるかな' },
      ],
    },
  },
  // 2-1 朝・教室（転校生）。席に着くと始まる
  d2_class: {
    day: '2日目 朝', goal: '教室の自分の席に着く', target: ['classroom', 3, 9], tone: { school: 'day', classroom: 'day', town: 'day' },
    actors: {
      school: [{ who: 'student1', x: 12, y: 10, dir: 'up' }],
      classroom: [{ who: 'teacher', x: 9, y: 4, dir: 'down' }, { who: 'kikuchi', x: 4, y: 8, dir: 'left' }, { who: 'student1', x: 7, y: 6, dir: 'up' }, { who: 'student2', x: 11, y: 8, dir: 'up' }, { who: 'student3', x: 13, y: 6, dir: 'up' }],
    },
    talk: {
      student1: [{ say: 'student1', t: '聞いた？ 今日、うちのクラスに転校生が来るらしいよ' }],
      student2: [{ say: 'student2', t: '転校生、男子なんやって！ どんな子やろ〜' }],
      student3: [{ say: 'student3', t: '黒板に「転校生」って書いてあるね' }],
      teacher: [{ say: 'teacher', t: '米野、早よ席に着け。今日は大事な話があるけんな' }],
      kikuchi: [{ say: 'kikuchi', t: 'おはよ、剛。転校生が来るらしいよ' }, { say: 'yoneno', t: 'へえ〜。サッカーやっとるやつやったらよかなあ' }],
    },
    lock: { '通学路へ': '学校に来たっちゃけん、教室に行かな', '部室': '部活は放課後たい', '廊下へ': 'ホームルームが始まるばい' },
    lookOverride: {
      '剛の席': [
        { hero: [3, 10, 'up'] },
        { say: 'teacher', t: 'はい静かに〜。今日から、このクラスに転校生が来ます。……入ってきなさい' },
        { actor: { who: 'wakasugi', x: 9, y: 12, dir: 'up' } }, { move: 'wakasugi', to: [8, 4], speed: 2.4 }, { turn: 'wakasugi', dir: 'down' },
        { say: 'teacher', t: '神奈川から来た、若杉 {雅也|まさや}くんです' },
        { say: 'wakasugi', t: '……若杉です。よろしく' },
        { say: 'student2', t: 'ちょっ、イケメンやん……！' },
        { say: 'student3', t: '白い髪、地毛なんかな!?' },
        { say: 'student1', t: 'なんか、こわそうやね' },
        { say: 'yoneno', t: 'あーーーっ！！ おまえ、昨日の！', face: 'yoneno-shout' },
        { say: 'teacher', t: '米野、うるさい' },
        { say: 'wakasugi', t: '……' },
        { think: 'yoneno', t: '同じクラス……！ これは運命ばい！' },
        { say: 'teacher', t: '若杉の席は……米野の隣が空いとるな。あそこに座りなさい' },
        { move: 'wakasugi', to: [6, 9], speed: 2.4 }, { turn: 'wakasugi', dir: 'up' },
        { move: 'kikuchi', to: [4, 9], speed: 2 }, { turn: 'kikuchi', dir: 'left' },
        { say: 'kikuchi', t: '剛、知り合い？' },
        { say: 'yoneno', t: '昨日、河川敷ですごかシュート打っとったと！ あいつ、絶対サッカーやっとった！' },
        { fade: 'out' }, { caption: '〜昼休み〜' }, { step: 'd2_lunch' }, { hero: [3, 10, 'up'] }, { fade: 'in' },
        { think: 'yoneno', t: 'よし……昼休みのうちに、若杉を誘うぞ！' },
      ],
    },
  },
  // 2-2 若杉を誘う（1回目・昼休みの教室）
  d2_lunch: {
    day: '2日目 昼休み', goal: '若杉をサッカー部に誘う', target: ['classroom', 6, 9], tone: { classroom: 'day', school: 'day' },
    actors: {
      classroom: [
        { who: 'wakasugi', x: 6, y: 9, dir: 'left' }, { who: 'kikuchi', x: 4, y: 6, dir: 'down' },
        { who: 'student1', x: 12, y: 4, dir: 'down' }, { who: 'student2', x: 13, y: 10, dir: 'left' }, { who: 'student3', x: 12, y: 10, dir: 'right' },
      ],
    },
    talk: {
      kikuchi: [{ say: 'kikuchi', t: '若杉くん、さっきからずっと窓の外見とるね' }],
      student1: [{ say: 'student1', t: '若杉くん、話しかけても「ああ」しか言わんっちゃん' }],
      student2: [{ say: 'student2', t: 'ねえ、若杉くんって彼女おるんかな？' }, { say: 'student3', t: 'そればっかりやん' }],
      student3: [{ say: 'student3', t: '米野くん、まさか若杉くんもサッカー部に誘う気？' }],
      wakasugi: [
        { say: 'yoneno', t: '若杉！ サッカー部、入らんや？' },
        { say: 'wakasugi', t: '入らない' },
        { say: 'yoneno', t: 'なしてや！', face: 'yoneno-shout' },
        { say: 'wakasugi', t: '言う必要ある？' },
        { move: 'wakasugi', to: [9, 12], speed: 2.6, leave: true }, { remove: 'wakasugi' },
        { think: 'yoneno', t: '……あきらめんぞ。放課後、もう一回たい！' },
        { fade: 'out' }, { caption: '〜放課後〜' }, { step: 'd2_after' }, { warp: ['school', 15, 9, 'down'] }, { fade: 'in' },
      ],
    },
    lock: { '廊下へ': '昼休みのうちに若杉を誘わな' },
  },
  // 2回目（放課後・校舎前）。帰ろうとしている若杉に声をかける
  d2_after: {
    day: '2日目 放課後', goal: '帰ろうとしている若杉に声をかける', target: ['school', 18, 10], tone: { school: 'day', classroom: 'day' },
    actors: { school: [{ who: 'wakasugi', x: 18, y: 10, dir: 'down' }, { who: 'student2', x: 11, y: 10, dir: 'right' }, { who: 'imhs', x: 22, y: 9, dir: 'down' }] },
    talk: {
      student2: [{ say: 'student2', t: '米野くん、また若杉くん誘うと？ がんばるね〜' }],
      imhs: [{ say: 'imhs', t: 'こんにちは。熱心ですね。……あの転校生、いい目をしています' }],
      wakasugi: [
        { say: 'yoneno', t: '若杉ー！ 今日こそ見学だけでも！' },
        { say: 'wakasugi', t: 'しつこい' },
        { say: 'yoneno', t: 'しつこいのが俺の取り柄やけん！', face: 'yoneno-shout' },
        { say: 'wakasugi', t: '……取り柄じゃないだろ、それ' },
        { move: 'wakasugi', to: [15, 29], speed: 2.6, leave: true }, { remove: 'wakasugi' },
        { think: 'yoneno', t: 'くっそ〜……。よし、今日は部活のあとも、特訓たい！' },
        { fade: 'out' }, { caption: '〜部活のあと〜' }, { step: 'd2_river' }, { warp: ['school', 15, 29, 'down'] }, { fade: 'in' },
      ],
    },
    lock: { '通学路へ': '若杉、まだそこにおる！', '部室': '先に若杉たい！', '教室': '若杉は外におる' },
  },
  // 3回目（帰り道・河川敷）。今日も広場でボールを蹴っている
  d2_river: {
    day: '2日目 夕方', goal: '公園で特訓する（河川敷を通って）', target: ['riverbank', 14, 13], tone: { school: 'evening', town: 'evening', riverbank: 'evening' },
    actors: { riverbank: [{ who: 'wakasugi', x: 14, y: 13, dir: 'up' }] },
    ambient: { riverbank: 'kick' },
    enter: { riverbank: [{ think: 'yoneno', t: 'この音……今日もおる！' }] },
    lock: { '剛の家': '特訓が先たい！', '教室': 'もう放課後たい', '部室': 'もう片付けた', '公園へ': '若杉に声かけてから行こ' },
    talk: {
      wakasugi: [
        { say: 'yoneno', t: 'おまえ、去年のカミナリ杯に出とったっちゃないと？ {江戸川青洲|えどがわせいしゅう}の……' },
        { say: 'wakasugi', t: '……' },
        { say: 'wakasugi', t: '人違いだ' },
        { move: 'wakasugi', to: [25, 22], speed: 2.6, leave: true }, { remove: 'wakasugi' },
        { actor: { who: 'kikuchi', x: 25, y: 21, dir: 'down' } }, { move: 'kikuchi', to: 'hero', speed: 2.6 },
        { say: 'kikuchi', t: '剛、あんまり無理に誘うと、余計に来んくなるよ' },
        { say: 'yoneno', t: 'わかっとう。ばってん……あいつ、ボール蹴っとるとき、楽しそうやなかった' },
        { say: 'yoneno', t: 'なんか、苦しそうやった' },
        { say: 'kikuchi', t: '……そっか。剛は、よう見とるね' },
        { fade: 'out' }, { caption: '〜特訓のあと・夜〜' }, { step: 'd2_night' }, { warp: ['room', 6, 9, 'up'] }, { fade: 'in' },
      ],
    },
  },
  d2_night: {
    day: '2日目 夜', goal: '寝る', target: ['room', 9, 5], tone: { room: 'night', town: 'night' },
    lock: { '家を出る': 'もう夜たい。明日にそなえて寝よ' },
    lookOverride: {
      'ベッド': [
        { think: 'yoneno', t: 'あいつ、なしてサッカーやめたっちゃろ……' },
        { fade: 'out' }, { sfx: 'sleep' },
        { caption: 'それから数日、剛は若杉を誘い続けた。\n返事は、いつも同じだった。' },
        { step: 'd3_club' }, { warp: ['school', 4, 18, 'up'] }, { fade: 'in' },
        { think: 'yoneno', t: '今日も、来んかったな……。よし、部室行こ' },
      ],
    },
  },
  // 2-3 部室（全能学園から練習試合の申し出）。部室で菊池に話しかけると、先生が入ってくる
  d3_club: {
    day: '数日後 放課後', goal: '部室でみんなと話す', target: ['clubroom', 3, 6], kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day' },
    actors: {
      clubroom: [
        { who: 'kikuchi', x: 3, y: 6, dir: 'right' }, { who: 'iwayama', x: 10, y: 6, dir: 'left' }, { who: 'dewa', x: 11, y: 6, dir: 'left' },
        { who: 'kagemura', x: 2, y: 4, dir: 'down' }, { who: 'kotouge', x: 4, y: 4, dir: 'down' }, { who: 'kobayashi', x: 5, y: 4, dir: 'down' },
        { who: 'kurusu', x: 9, y: 7, dir: 'left' }, { who: 'noda', x: 8, y: 4, dir: 'down' }, { who: 'kudo', x: 11, y: 8, dir: 'left' }, { who: 'wanaka', x: 10, y: 8, dir: 'up' },
      ],
    },
    talk: {
      iwayama: [{ say: 'iwayama', t: 'キャプテン、今日の練習終わったら、みんなでラーメン行こうや！' }],
      dewa: [{ say: 'dewa', t: '剛先輩、例の転校生、まだ誘いよると？ 根性あるね〜' }],
      kagemura: [{ say: 'kagemura', t: '……転校生、うちのクラスでも噂になっとる' }],
      kotouge: [{ say: 'kotouge', t: 'キャプテン、ボールの空気、入れておきました' }],
      kobayashi: [{ say: 'kobayashi', t: '今日って、なんか起こりそうな気がせん？ なんとなくやけど〜' }],
      kurusu: [{ say: 'kurusu', t: 'その若杉ってやつ、ほんとにそんなすごいんすか？ 俺よりも？' }],
      noda: [{ say: 'noda', t: '{江戸川青洲|えどがわせいしゅう}中……去年の全国準優勝校ですね。少し調べてみます' }],
      kudo: [{ say: 'kudo', t: '何度断られても頭を下げに行く。剛、おまえのそういうとこ、嫌いじゃねえ' }],
      wanaka: [{ say: 'wanaka', t: '{七転八起|しちてんはっき}！ キャプテンの姿勢、見習います！' }],
      kikuchi: [
        { say: 'kikuchi', t: '剛、来たね。……さっき、先生が剛のこと探しよったよ' },
        { say: 'yoneno', t: '先生が？ なんやろ' },
        { say: 'teacher', t: 'おーい、サッカー部！ おるか！' },
        { actor: { who: 'teacher', x: 6, y: 9, dir: 'up' } }, { move: 'teacher', to: 'hero', speed: 3 },
        { say: 'teacher', t: 'おまえらに、練習試合の申し込みが来とるぞ' },
        { say: 'yoneno', t: '練習試合！？ どこからですか！', face: 'yoneno-shout' },
        { say: 'teacher', t: '全能学園' },
        { say: 'dewa', t: '…………え？' },
        { say: 'noda', t: '全能学園って……去年のカミナリ杯の優勝校です。優勝回数、歴代最多' },
        { say: 'dewa', t: 'なんでそげなとこが、うちみたいな弱小に……' },
        { say: 'kurusu', t: '間違いメールやないっすか' },
        { say: 'teacher', t: '試合は一週間後、うちのグラウンドでやるそうだ' },
        { say: 'iwayama', t: '……ぼろ負けして、笑い者になるだけばい' },
        { say: 'kotouge', t: 'そうですね……' },
        { say: 'yoneno', t: 'なん言いよっと！ 全国トップの技を、目の前で見られるとばい！', face: 'yoneno-shout' },
        { say: 'yoneno', t: 'こげなチャンス、二度となかぞ！ 一週間、みっちり練習するけん！' },
        { say: 'kudo', t: '……キャプテンがそう言うなら、やるしかねえな' },
        { say: 'wanaka', t: '{背水之陣|はいすいのじん}！ 受けて立ちましょう！' },
        { step: 'd3_practice' },
      ],
    },
    lock: { '通学路へ': '部活に行かな', '教室': '部室はこっちやない' },
  },
  // 3-1 グラウンド（1年生 対 2年生のミニゲーム）。グラウンドで2年生と1年生に分かれて待っている。菊池に話しかけると始まる
  d3_practice: {
    day: '数日後 放課後', goal: 'グラウンドで菊池に話しかける', target: ['school', 13, 18], kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day' },
    actors: {
      school: [
        { who: 'kikuchi', x: 13, y: 18, dir: 'down' }, { who: 'kagemura', x: 11, y: 19, dir: 'right' }, { who: 'kobayashi', x: 12, y: 20, dir: 'up' }, { who: 'kudo', x: 14, y: 20, dir: 'up' },
        { who: 'iwayama', x: 20, y: 18, dir: 'left' }, { who: 'dewa', x: 21, y: 19, dir: 'left' }, { who: 'kotouge', x: 22, y: 18, dir: 'down' },
        { who: 'kurusu', x: 19, y: 20, dir: 'left' }, { who: 'noda', x: 21, y: 21, dir: 'up' }, { who: 'wanaka', x: 22, y: 20, dir: 'left' },
      ],
    },
    talk: {
      kagemura: [{ say: 'kagemura', t: '……2年は5人、1年は6人。……ちょっと不利' }],
      kobayashi: [{ say: 'kobayashi', t: 'ミニゲームって、なんかワクワクするね〜' }],
      kudo: [{ say: 'kudo', t: '1年に負けるわけにはいかねえ。先輩の意地ってもんよ' }],
      iwayama: [{ say: 'iwayama', t: 'おいがキーパーやるばい！ この体で、ゴールをふさぐったい！' }],
      dewa: [{ say: 'dewa', t: '2年生に勝ったら、ジュースおごってもらえるっちゃろ？' }],
      kotouge: [{ say: 'kotouge', t: 'ルールは、先に1点取ったほうの勝ちです' }],
      kurusu: [{ say: 'kurusu', t: '1年の方が一人多いっすよ。2年生、負けても文句なしっすからね' }],
      noda: [{ say: 'noda', t: '2年生の動き、よく見ておきます' }],
      wanaka: [{ say: 'wanaka', t: '真剣勝負！ 先輩といえど、手加減はいたしません！' }],
      kikuchi: [
        { say: 'kikuchi', t: '剛、みんなそろったよ' },
        { say: 'yoneno', t: 'よし！ 練習試合まで一週間。まずは1年対2年のミニゲームで、試合の感覚をつかむぞ！', face: 'yoneno-shout' },
        { say: 'kurusu', t: '1年の方が一人多いっすよ。2年生、負けても文句なしっすからね' },
        { say: 'kudo', t: '上等だ' },
        { say: 'noda', t: '……作戦、考えておきます' },
        { fade: 'out' },
        {
          match: 'mini',
          lose: [
            { fade: 'in' },
            { say: 'kurusu', t: 'どうっすか、2年生！ 1年の勝ちっすね！' },
            { say: 'yoneno', t: 'くっそー……もう一回や！', face: 'yoneno-shout' },
            { sys: '何度でも挑戦できます。2回目からは、操作の説明は出ません。' },
            { fade: 'out' },
          ],
        },
        { fade: 'in' },
        { say: 'kurusu', t: 'くっ……2年生、やるやないっすか' },
        { say: 'noda', t: '今の動き、記録しときました。……試合で使えそうです' },
        { say: 'yoneno', t: 'よーし！ この調子で一週間がんばるぞ！', face: 'yoneno-shout' },
        { fade: 'out' }, { caption: '〜練習試合の4日前〜' }, { step: 'd4_week' }, { warp: ['school', 15, 21, 'up'] }, { fade: 'in' },
        { say: 'kudo', t: 'もう一本！ 岩山、止めてみろ！' },
        { say: 'iwayama', t: 'うおおっ！ ……と、届かんばい〜' },
        { say: 'kotouge', t: 'キャプテン、全能学園の去年の試合の点差を調べました。……平均で、9点差です' },
        { say: 'dewa', t: 'きゅ、9点……' },
        { say: 'noda', t: 'それと、キャプテンの{南蔵院|なんぞういん} {遥斗|はると}には『{八十八ヶ砲|はちじゅうはっかほう}』というシュートがあります' },
        { say: 'noda', t: '……公式戦で、止めたキーパーはまだいません' },
        { say: 'yoneno', t: '止めたやつがおらんなら、俺が最初になるだけたい！', face: 'yoneno-shout' },
        { say: 'kurusu', t: '……キャプテンのそういうとこ、ちょっとだけ尊敬するっす' },
        { fade: 'out' }, { caption: '〜練習試合の3日前・部活のあと〜' }, { step: 'd4_river' }, { warp: ['school', 15, 29, 'down'] }, { fade: 'in' },
        { think: 'yoneno', t: '試合のこと、若杉にも言うとこ。今日も河川敷におるかもしれん' },
      ],
    },
    lock: { '通学路へ': '練習が先たい！', '教室': '練習が先たい！' },
  },
  // 一週間の練習（短い場面の切り替え）。ミニゲームのあと、そのままグラウンドの練習の場面へ
  d4_week: {
    day: '練習試合の4日前', goal: '練習する', kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day' },
    actors: {
      school: [
        { who: 'kikuchi', x: 13, y: 19, dir: 'up' }, { who: 'iwayama', x: 18, y: 14, dir: 'down' }, { who: 'dewa', x: 21, y: 20, dir: 'left' },
        { who: 'kagemura', x: 11, y: 21, dir: 'up' }, { who: 'kotouge', x: 9, y: 23, dir: 'right' }, { who: 'kobayashi', x: 20, y: 21, dir: 'up' },
        { who: 'kurusu', x: 16, y: 17, dir: 'up' }, { who: 'noda', x: 10, y: 23, dir: 'right' }, { who: 'kudo', x: 18, y: 18, dir: 'up' }, { who: 'wanaka', x: 22, y: 19, dir: 'left' },
      ],
    },
  },
  // 試合の3日前・部活のあと。河川敷で若杉をもう一度だけ誘う
  d4_river: {
    day: '練習試合の3日前 夕方', goal: '河川敷で若杉を誘う', target: ['riverbank', 14, 13], tone: { school: 'evening', town: 'evening', riverbank: 'evening' },
    actors: { riverbank: [{ who: 'wakasugi', x: 14, y: 13, dir: 'up' }] },
    ambient: { riverbank: 'kick' },
    enter: { riverbank: [{ think: 'yoneno', t: 'やっぱり今日もおる……。よし、もう一回だけ' }] },
    lock: { '剛の家': '先に河川敷たい', '教室': 'もう放課後たい', '部室': '今日の練習は終わった', '公園へ': '若杉に声かけてから行こ' },
    talk: {
      wakasugi: [
        { say: 'yoneno', t: '若杉、来週、全能学園と練習試合するっちゃん。見に来るだけでもよかけん！' },
        { say: 'wakasugi', t: '……全能学園？' },
        { say: 'wakasugi', t: 'やめとけ。あいつらは、おまえらが相手にできるチームじゃない' },
        { say: 'yoneno', t: 'やってみらんとわからんやろうが！', face: 'yoneno-shout' },
        { say: 'wakasugi', t: '……わかるよ。俺は、わかる' },
        { move: 'wakasugi', to: [25, 22], speed: 2.6, leave: true }, { remove: 'wakasugi' },
        { think: 'yoneno', t: '「俺は、わかる」……か。あいつ、全能学園と戦ったことがあるとかな' },
        { fade: 'out' }, { caption: '〜試合の前の夜〜' }, { step: 'd4_eve' }, { warp: ['room', 6, 9, 'up'] }, { fade: 'in' },
      ],
    },
  },
  d4_eve: {
    day: '練習試合の前の夜', goal: '寝る', target: ['room', 9, 5], tone: { room: 'night', town: 'night' },
    lock: { '家を出る': '明日は試合たい。早よ寝よ' },
    lookOverride: {
      'ベッド': [
        { think: 'yoneno', t: 'いよいよ明日か……全国一の全能学園' },
        { think: 'yoneno', t: 'どげなシュートでも、止めちゃる。……俺がゴールを守るったい' },
        { fade: 'out' }, { sfx: 'sleep' }, { caption: '〜練習試合の日〜' },
        { step: 'd5_arrive' }, { warp: ['school', 15, 29, 'up'] }, { fade: 'in' },
        { think: 'yoneno', t: '試合まで、あと一時間……。みんなもう来とるかな' },
      ],
    },
  },
  // 4-1 試合当日の朝。校門の近くで待っている菊池に話しかけると、全能学園のバスが来る（校舎側から校門の外の道を見る一枚絵）
  d5_arrive: {
    day: '練習試合の日 朝', goal: '校門の近くでみんなと待つ', target: ['school', 13, 25], kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day', town: 'day' },
    actors: {
      school: [
        { who: 'kikuchi', x: 13, y: 25, dir: 'down' }, { who: 'iwayama', x: 11, y: 25, dir: 'right' }, { who: 'dewa', x: 12, y: 24, dir: 'down' },
        { who: 'kagemura', x: 22, y: 24, dir: 'left' }, { who: 'kotouge', x: 18, y: 24, dir: 'down' }, { who: 'kobayashi', x: 19, y: 24, dir: 'left' },
        { who: 'kurusu', x: 17, y: 23, dir: 'down' }, { who: 'noda', x: 10, y: 23, dir: 'right' }, { who: 'kudo', x: 22, y: 23, dir: 'down' }, { who: 'wanaka', x: 14, y: 23, dir: 'down' },
      ],
    },
    talk: {
      iwayama: [{ say: 'iwayama', t: '緊張して、朝ごはん三杯しか食べられんかったばい……' }],
      dewa: [{ say: 'dewa', t: 'なあ剛先輩、今から腹痛くなったことにしてもよか？' }],
      kagemura: [{ say: 'kagemura', t: '……昨日、眠れんかった' }],
      kotouge: [{ say: 'kotouge', t: 'ライン、朝のうちに引き直しておきました。曲がってないはずです' }],
      kobayashi: [{ say: 'kobayashi', t: '全能学園って、どんな人たちなんやろね〜。ちょっと楽しみ〜' }],
      kurusu: [{ say: 'kurusu', t: '全国一だか何だか知らんっすけど、俺の足についてこれますかね' }],
      noda: [{ say: 'noda', t: '全能学園、去年の公式戦は負けなしです。……一度も' }],
      kudo: [{ say: 'kudo', t: '相手が誰だろうと、売られた試合は買う。それが筋ってもんよ' }],
      wanaka: [{ say: 'wanaka', t: '{明鏡止水|めいきょうしすい}！ 心を静めて、迎え撃ちます！' }],
      kikuchi: [
        { say: 'kikuchi', t: 'おはよ、剛。全能学園、もうすぐ着くって' },
        { say: 'yoneno', t: 'おう。いよいよやな' },
        { sfx: 'bus' }, { think: 'yoneno', t: '……ん？ なんの音や' },
        { bg: 'gate', kit: true, actors: [{ who: 'dewa', x: 38, y: 344, dir: 'up' }, { who: 'kikuchi', x: 80, y: 350, dir: 'up' }, { who: 'yoneno', x: 122, y: 354, dir: 'up' }, { who: 'iwayama', x: 180, y: 346, dir: 'up' }] },
        { anim: 'busArrive' },
        { say: 'dewa', t: 'な、なんかバス、ピカピカしとる……' },
        { say: 'iwayama', t: 'おいたちは、自転車で来たとに……' },
        { say: 'sho', t: 'うわ、ほんとに土のグラウンドじゃん。南蔵院、なんでこんなとこ選んだんだよ' },
        { say: 'tsuhaguro', t: '……' },
        { say: 'sho', t: 'いや、なんか言えよ！' },
        { say: 'nehan', t: '……よき風が吹いておりますね' },
        { bgmove: 'nanzoin', to: [122, 308], speed: 40 },
        { say: 'nanzoin', t: '君が、米野 剛か' },
        { say: 'yoneno', t: 'お、おう！ 甘栗中キャプテン、米野 剛ばい！ 今日はよろしく頼む！', face: 'yoneno-shout' },
        { say: 'nanzoin', t: 'よろしく。……今日は、確かめに来ただけだ' },
        { say: 'yoneno', t: '確かめる？ 何をや' },
        { say: 'nanzoin', t: 'すぐにわかる', face: 'nanzoin-grin' },
        { fade: 'out' }, { bg: null }, { step: 'd5_ready' }, { warp: ['school', 17, 22, 'up'] }, { fade: 'in' },
        { think: 'yoneno', t: '若杉……やっぱり来んかったか' },
        { think: 'yoneno', t: '……いや、今は試合に集中たい！' },
      ],
    },
    lock: { '通学路へ': '試合はもうすぐたい！', '教室': '今日は試合の日たい', '部室': '準備はもうできとる' },
  },
  // 試合の前のグラウンド。全能学園のキャプテン（南蔵院）に話しかけると試合を始められる（練習試合は負けても先へ進む）
  d5_ready: {
    day: '練習試合の日 朝', goal: '全能学園のキャプテンに話しかける', target: ['school', 17, 18], kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day', town: 'day' },
    actors: {
      school: [
        { who: 'nanzoin', x: 17, y: 18, dir: 'down' }, { who: 'sho', x: 14, y: 17, dir: 'down' }, { who: 'tsuhaguro', x: 20, y: 17, dir: 'down' }, { who: 'nehan', x: 17, y: 14, dir: 'down' },
        { who: 'isurugi', x: 11, y: 15, dir: 'down' }, { who: 'makabe', x: 13, y: 15, dir: 'down' }, { who: 'takatori', x: 15, y: 15, dir: 'down' },
        { who: 'mikage', x: 19, y: 15, dir: 'down' }, { who: 'ichijo', x: 21, y: 15, dir: 'down' }, { who: 'kuga', x: 23, y: 15, dir: 'down' }, { who: 'kagura', x: 23, y: 17, dir: 'down' },
        { who: 'kikuchi', x: 15, y: 22, dir: 'up' }, { who: 'dewa', x: 12, y: 22, dir: 'up' }, { who: 'iwayama', x: 13, y: 23, dir: 'up' },
        { who: 'kagemura', x: 21, y: 23, dir: 'up' }, { who: 'kotouge', x: 22, y: 22, dir: 'up' }, { who: 'kobayashi', x: 20, y: 22, dir: 'up' },
        { who: 'kurusu', x: 14, y: 24, dir: 'up' }, { who: 'noda', x: 11, y: 23, dir: 'up' }, { who: 'kudo', x: 19, y: 23, dir: 'up' }, { who: 'wanaka', x: 16, y: 24, dir: 'up' },
      ],
    },
    talk: {
      sho: [{ say: 'sho', t: 'よろしくー。……ってか、ほんとにここでやんの？ ボール、変な方に跳ねそう' }],
      tsuhaguro: [{ say: 'tsuhaguro', t: '……' }, { think: 'yoneno', t: 'で、でかい……。目が合っただけで押しつぶされそうや' }],
      nehan: [{ say: 'nehan', t: 'あなたが、あちらのキーパーですか。……よき手をしておられる' }],
      isurugi: [{ say: 'isurugi', t: '前半で終わらせる。南蔵院さんが、そう言っていた' }],
      makabe: [{ say: 'makabe', t: '甘栗中？ 地図で探しても、なかなか見つからなかったよ' }],
      takatori: [{ say: 'takatori', t: '……' }],
      mikage: [{ say: 'mikage', t: '練習試合でも、手は抜かない。それが全能学園だ' }],
      ichijo: [{ say: 'ichijo', t: 'キャプテンがわざわざ選んだ相手だ。何かあるんだろうな' }],
      kuga: [{ say: 'kuga', t: 'アップは済ませた。いつでもいいぞ' }],
      kagura: [{ say: 'kagura', t: 'ここ、ベンチもないんだね……' }],
      kikuchi: [{ say: 'kikuchi', t: '剛……。みんな、ちょっと固まっとる' }, { say: 'yoneno', t: '大丈夫たい。俺らは、俺らのサッカーをするだけや' }],
      iwayama: [{ say: 'iwayama', t: '近くで見たら、みんな大人みたいばい……' }],
      dewa: [{ say: 'dewa', t: 'あのでかい人、ほんとに中学生なん……？' }],
      kagemura: [{ say: 'kagemura', t: '……あの坊主の人、さっきからずっと目つぶっとる' }],
      kotouge: [{ say: 'kotouge', t: 'ユニフォームの金色、本物の刺繍ですね……' }],
      kobayashi: [{ say: 'kobayashi', t: '白いユニフォーム、かっこよかね〜。汚れたら大変そう〜' }],
      kurusu: [{ say: 'kurusu', t: '……ま、まあ、見た目だけなら負けてないっすよ' }],
      noda: [{ say: 'noda', t: '14番が{南蔵院|なんぞういん} {遥斗|はると}。全能学園のキャプテンで、司令塔です' }],
      kudo: [{ say: 'kudo', t: '剛。行ってこい。キャプテン同士のあいさつだ' }],
      wanaka: [{ say: 'wanaka', t: '{堅忍不抜|けんにんふばつ}！ 最後まで、あきらめません！' }],
      nanzoin: [
        { say: 'nanzoin', t: '準備はいいか、米野 剛' },
        {
          ask: '練習試合を始めますか？',
          yes: [
            { say: 'yoneno', t: 'おう！ いつでも来い！', face: 'yoneno-shout' },
            { fade: 'out' },
            { match: 'zenno' },
            // 4-3 河川敷の土手: 試合をこっそり見ていた若杉
            { bg: 'riverbank', actors: [{ who: 'wakasugi', x: 150, y: 176, dir: 'down' }] },
            { fade: 'in' },
            { think: 'wakasugi', t: '何点取られても、立ち上がって……最後の一本を、止めた' },
            { think: 'wakasugi', t: '俺がいたチームには……あんなやつは、いなかった' },
            { say: 'wakasugi', t: '……米野 剛、か' },
            { fade: 'out' }, { bg: null }, { caption: '〜次の日〜' },
            { step: 'd6_club' }, { warp: ['clubroom', 6, 8, 'up'] }, { fade: 'in' },
            { think: 'yoneno', t: '0対10……。あれが、全国一……' },
          ],
          no: [
            { say: 'yoneno', t: 'ちょ、ちょっと待ってくれ！' },
            { say: 'nanzoin', t: 'かまわない。準備ができたら、声をかけてくれ' },
          ],
        },
      ],
    },
    lock: { '通学路へ': '試合はもうすぐたい！', '教室': '今日は試合の日たい', '部室': '準備はもうできとる' },
  },
  // 5-1 次の日・部室（若杉の入部・カミナリ杯への決意）。うつむいている菊池に話しかけると始まる
  d6_club: {
    day: '練習試合の次の日 放課後', goal: '部室でみんなと話す', target: ['clubroom', 3, 6], kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day' },
    actors: {
      clubroom: [
        { who: 'kikuchi', x: 3, y: 6, dir: 'down' }, { who: 'iwayama', x: 10, y: 6, dir: 'down' }, { who: 'dewa', x: 11, y: 6, dir: 'down' },
        { who: 'kagemura', x: 2, y: 4, dir: 'down' }, { who: 'kotouge', x: 4, y: 4, dir: 'down' }, { who: 'kobayashi', x: 5, y: 4, dir: 'down' },
        { who: 'kurusu', x: 9, y: 7, dir: 'down' }, { who: 'noda', x: 8, y: 4, dir: 'down' }, { who: 'kudo', x: 11, y: 8, dir: 'left' }, { who: 'wanaka', x: 10, y: 8, dir: 'down' },
      ],
    },
    talk: {
      iwayama: [{ say: 'iwayama', t: '……' }],
      dewa: [{ say: 'dewa', t: '……' }],
      kagemura: [{ say: 'kagemura', t: '……' }],
      kotouge: [{ say: 'kotouge', t: '……0対10、でしたね' }],
      kobayashi: [{ say: 'kobayashi', t: '……昨日のこと、まだ夢みたいやね' }],
      kurusu: [{ say: 'kurusu', t: '……ボールに、一回も触れんかった' }],
      noda: [{ say: 'noda', t: '……記録、つけられませんでした。何も' }],
      kudo: [{ say: 'kudo', t: '……' }],
      wanaka: [{ say: 'wanaka', t: '……' }],
      kikuchi: [
        { say: 'kikuchi', t: '……剛' },
        { say: 'iwayama', t: '……' }, { say: 'dewa', t: '……' }, { say: 'yoneno', t: '……' },
        { sfx: 'door' },
        { actor: { who: 'wakasugi', x: 6, y: 9, dir: 'up', kit: false } }, { move: 'wakasugi', to: 'hero', speed: 2.4 },
        { say: 'wakasugi', t: '入部届、ここに出せばいいのか' },
        { say: 'all', t: '…………え！？' },
        { say: 'yoneno', t: 'わ、若杉！？', face: 'yoneno-shout' },
        { say: 'wakasugi', t: '昨日の試合、見てた。……おまえのいるチームで、もう一度、やってみたくなった', face: 'wakasugi-smile' },
        { say: 'yoneno', t: '若杉……！' },
        { say: 'kurusu', t: 'ちょ、ちょっと待ってください。こいつ誰っすか' },
        { say: 'noda', t: '……思い出しました。去年のカミナリ杯準優勝、{江戸川青洲|えどがわせいしゅう}中の10番' },
        { say: 'noda', t: '『{煉獄|れんごく}の戦士』、若杉 {雅也|まさや}……' },
        { say: 'all', t: 'えええーーっ！？' },
        { say: 'kikuchi', t: '……なあ、みんな' },
        { say: 'kikuchi', t: '昨日、すごい悔しかったよね。俺、あげん悔しかったの、初めてやった' },
        { say: 'kikuchi', t: '出ようや、カミナリ杯' },
        { say: 'kudo', t: '……おう。やられっぱなしじゃ、筋が通らねえ' },
        { say: 'wanaka', t: '{臥薪嘗胆|がしんしょうたん}！ この屈辱、必ず晴らしましょう！' },
        { say: 'iwayama', t: 'おいも出るばい！' },
        { say: 'dewa', t: 'しゃあないなあ、付き合っちゃるよ' },
        { say: 'kurusu', t: '……俺の本気、見せる時が来たみたいっすね' },
        { say: 'kotouge', t: '僕、エントリーの書類、調べておきます' },
        { say: 'noda', t: '全能学園の試合の記録、全部見直します' },
        { say: 'kobayashi', t: 'なんか、楽しくなってきたね〜' },
        { say: 'kagemura', t: '……やろう' },
        { say: 'yoneno', t: 'みんな……！' },
        { say: 'yoneno', t: 'よーし！ 目指すは、カミナリ杯優勝ばい！！', face: 'yoneno-shout' },
        { say: 'all', t: 'おおーーっ！！' },
        { fade: 'out' }, { caption: '第一章 〜伝説のはじまり〜\nおわり' },
        { step: 'ch1_end' }, { warp: ['school', 4, 17, 'down'] },
        { savePrompt: '第一章 クリア！\nここまでの記録をセーブしますか？' },
        { caption: '第二章は準備中です' }, { fade: 'in' },
      ],
    },
    lock: { 'グラウンドへ': 'みんな、うつむいとる……。なんか声かけな' },
  },
  // 第一章のおわり。町を自由に歩ける（第二章は準備中）
  ch1_end: {
    day: '第一章 おわり', goal: '第二章は準備中です', kit: ['school', 'clubroom'], tone: { school: 'day', clubroom: 'day' },
    actors: {
      school: [
        { who: 'wakasugi', x: 13, y: 19, dir: 'down', talk: [{ say: 'wakasugi', t: '……練習、始めないのか。キャプテン' }] },
        { who: 'kikuchi', x: 15, y: 19, dir: 'down', talk: [{ say: 'kikuchi', t: '剛、これからが本番やね' }] },
        { who: 'imhs', x: 11, y: 9, dir: 'down', talk: [{ say: 'imhs', t: 'こんにちは。わたしは IMHS。この学校の前で、練習試合のお手伝いをしています' }, { say: 'imhs', t: '練習試合の相手は、いま準備しています。もう少し待っていてくださいね' }] },
      ],
    },
  },
};
export const FIRST_STEP = 'd1_room';
export const FIRST_POS = ['room', 6, 9, 'down'];
