import type {
  CastCharacter,
  DialogueTemplate,
  StylePreset,
  VoiceOption,
} from "../types/voice";

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Kore",
    displayName: "Kore · 沉穩知性",
    genderLabel: "女聲",
    timbre: "中低音域、咬字清晰均衡",
    bestFor: "新聞播報、專題紀錄片、企業簡報",
    previewText: "您好，歡迎收聽今天的科技與人文專題，讓我們一起探索聲音的無限可能。",
  },
  {
    id: "Zephyr",
    displayName: "Zephyr · 明朗清亮",
    genderLabel: "女聲",
    timbre: "中高音域、輕快富有朝氣",
    bestFor: "生活風格 Podcast、產品導覽、教學課程",
    previewText: "早安！準備好開始今天的設計靈感之旅了嗎？我們馬上出發。",
  },
  {
    id: "Puck",
    displayName: "Puck · 活力親切",
    genderLabel: "男聲",
    timbre: "中音域、語調生動具對話感",
    bestFor: "雙人對談、短影音旁白、角色對話",
    previewText: "嘿，你聽說了嗎？現在只要輸入一段劇本，就能立刻合成自然生動的對話。",
  },
  {
    id: "Charon",
    displayName: "Charon · 低沉磁性",
    genderLabel: "男聲",
    timbre: "低音域、厚實穩重富張力",
    bestFor: "有聲書旁白、深夜廣播、預告片配音",
    previewText: "夜色漸深，城市的燈火緩緩熄滅，只剩下錄音室裡微弱的訊號燈還在閃爍。",
  },
  {
    id: "Fenrir",
    displayName: "Fenrir · 剛毅敘事",
    genderLabel: "男聲",
    timbre: "中低音域、果斷且具權威感",
    bestFor: "紀實旁白、遊戲敘事、深度評論",
    previewText: "在過去十年間，聲學工程與人工智慧的結合，徹底改寫了數位媒體的製作流程。",
  },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "yinzhen-bear",
    label: "隱真的聲音・小熊許願",
    recommendedVoice: "Zephyr",
    useExpressiveModel: true,
    stylePrompt:
      "A bright, clear, and warm Taiwanese female voice with a natural, conversational tone. Moderate speaking pace with slight authentic speed-ups and brief thoughtful pauses between phrases, conveying a gentle and upbeat storytelling mood. 明朗清亮且溫暖的台灣女聲，語氣自然親切，語速適中並帶有自然的節奏變化與短暫停頓。",
    sampleText: `下雪的夜晚，小熊一個人站在山坡上，抬頭看著滿天的星星。

哇，好亮的一顆流星！聽說對著它許願，願望就會成真喔。

小熊閉上眼睛，輕輕地說：我希望明天的早餐，有很多很多蜂蜜。

星星眨了眨眼，好像在說：我聽見了。`,
  },
  {
    id: "mr-owl-raspy",
    label: "沙啞慢語・貓頭鷹先生",
    recommendedVoice: "Fenrir",
    useExpressiveModel: true,
    stylePrompt:
      "Very slow-paced, raspy, gravelly and breathy wise male voice like a nocturnal owl guide, deliberate unhurried rhythm, gentle calm forest tone. 語速非常慢、聲音沙啞低沉且從容穩重的男聲，像森林裡指引方向的貓頭鷹先生。",
    sampleText: "咕咕～往最亮的那顆星星走，就會看到村莊的燈光囉！",
  },
  {
    id: "kindly-grandpa",
    label: "慈祥老爺爺",
    recommendedVoice: "Charon",
    useExpressiveModel: true,
    stylePrompt:
      "Warm, kindly 75-year-old grandfather voice, gentle weathered gravelly texture, unhurried wise tempo, mildly worried at first then hearty, cheerful and grateful. 慈祥和藹的老爺爺聲音，微帶歲月沙啞感與從容語速，先略帶煩惱後轉為開朗親切。",
    sampleText: `哎呀，前面的路都看不見了，這可怎麼辦呢？

哈哈，雪地上有一串發亮的腳印！

貓頭鷹先生，請問往村子要怎麼走呢？

太謝謝你了！我們出發吧！`,
  },
  {
    id: "little-squirrel-child",
    label: "活潑童聲・小松鼠",
    recommendedVoice: "Fenrir",
    useExpressiveModel: true,
    stylePrompt:
      "Playful, spirited 7-year-old boyish child voice, slightly husky and energetic, anxious and teary on the first line then excited and joyful on the second line. 活潑略帶沙啞感的小男孩童聲，第一句焦急想哭、第二句驚喜雀躍。",
    sampleText: `嗚……天這麼黑，我的家到底在哪裡呢？

我看見了！我的家在那邊！謝謝你們！`,
  },
  {
    id: "little-bird-child",
    label: "稚嫩童聲・小鳥",
    recommendedVoice: "Kore",
    useExpressiveModel: true,
    stylePrompt:
      "Tiny, delicate 4-year-old child voice, soft, gentle and slightly trembling with cold on the first line, then cheerful, relieved and chirpy on the second line. 嬌小稚嫩的小朋友童聲，第一句輕聲微抖、第二句愉悅雀躍。",
    sampleText: `啾……我飛不動了，翅膀凍僵了……

啾啾！好舒服，謝謝你！`,
  },
  {
    id: "cute-girl-bunny",
    label: "可愛小女孩・小兔子",
    recommendedVoice: "Zephyr",
    useExpressiveModel: true,
    stylePrompt:
      "Cute, sweet 5-year-old little girl voice, high-pitched, soft and innocent childlike tone, shivering gently on the first line then joyful and warm. 可愛甜美的小女孩童聲，音調清脆偏高，先微微發抖再轉為開心溫暖。",
    sampleText: `好、好冷喔……我的耳朵都快結冰了……

哇，好暖和！謝謝你，小雪人！

換我們來陪你！`,
  },
  {
    id: "kindly-grandma",
    label: "慈祥阿嬤・老奶奶",
    recommendedVoice: "Zephyr",
    useExpressiveModel: true,
    stylePrompt:
      "Affectionate, gentle 80-year-old Taiwanese grandmother voice (elderly woman), soft fragile breathy warmth, slightly lower relaxed elderly female pitch with subtle natural age tremor, slow unhurried comforting pace, warm smiling tone like talking to beloved grandchildren. 慈祥和藹的台灣老阿嬤聲音，比原本更柔和溫暖、微帶年長長輩的輕柔氣音與慈愛笑意，語速慢條斯理、親切叮嚀。",
    sampleText: `買之前，先寫三行。

第一行：我為什麼買。

沒有標準答案。先問自己，賠多少，晚上還睡得著？停損不是認輸，是先替自己留一條路。`,
  },
  {
    id: "cute-boy-meteor",
    label: "可愛小男孩・流星願望",
    recommendedVoice: "Puck",
    useExpressiveModel: true,
    stylePrompt:
      "Cute, innocent 6-year-old little boy voice, bright childlike pitch, gentle, warm and playful tone, brief pause between sentences. 可愛天真的小男孩童聲，語調清脆溫暖，句間稍作停頓。",
    sampleText: `哇！是流星！聽說對著流星許願，願望就會成真喔！

流星你好！我有一個小小的願望，等我想一想。

我的願望還沒說呢，可是小兔子比願望更需要幫忙。

別怕，我的帽子裡暖暖的，借你躲一躲！

星星，可以請你幫幫他嗎？

沒關係，大家都暖和了，我就很開心了。

星星，我的願望是……讓每一個人，在冬天都不會覺得冷。`,
  },
  {
    id: "bedtime-snowman",
    label: "睡前故事・小雪人的願望",
    recommendedVoice: "Kore",
    stylePrompt:
      "溫暖的說故事女聲，語速稍慢，語氣柔和，像在睡前講故事給小朋友聽。每句之間停頓一下。",
    sampleText: `下雪的夜晚，小雪人一個人站在雪地裡，抬頭看著滿天的星星。

小雪人正想開口許願，卻聽見旁邊傳來細細的發抖聲。

走著走著，樹枝上傳來細細的鳥叫聲。一隻小鳥縮成一團，羽毛上都是雪。

夜越來越深，森林裡黑漆漆的。一隻小松鼠抱著橡果，找不到回家的路。

小雪人沒有了圍巾，也沒有了帽子。風一吹，他有點冷，也有點孤單。

這時，小兔子、小鳥和小松鼠都跑回來了。

星星一直都在聽，它看見了小雪人最溫柔的心。

星星飛到樹頂，一盞一盞的燈亮了起來，整座森林都變得好溫暖。

願望沒有等很久很久，因為一顆溫暖的心，早就讓願望實現了。`,
  },
  {
    id: "news",
    label: "專業新聞主播",
    stylePrompt: "Clear, composed, authoritative broadcast news anchor with crisp pacing",
    sampleText:
      "晚間頭條消息。隨著語音合成技術邁入高傳真時代，創作者現在能在數秒內製作出媲美專業錄音棚的多層次旁白與廣播節目。",
  },
  {
    id: "audiobook",
    label: "溫暖有聲書旁白",
    stylePrompt: "Warm, intimate, reflective audiobook narrator with gentle pauses",
    sampleText:
      "推開老書店的木門，空氣中瀰漫著紙張與舊時光的氣息。雨滴輕輕敲打著窗台，彷彿正在替這座城市朗讀一首未完的詩。",
  },
  {
    id: "podcast",
    label: "自然談話主持人",
    stylePrompt: "Friendly, conversational, upbeat podcast host speaking naturally",
    sampleText:
      "歡迎回到本週的創作筆記！今天我們要聊的主題非常有趣，就是怎麼只靠文字腳本，打造出充滿臨場感的聲音作品。",
  },
  {
    id: "commercial",
    label: "質感品牌廣告",
    stylePrompt: "Polished, inspiring, emotionally resonant commercial voiceover",
    sampleText:
      "每一道細節，都值得被聽見。從清晨的第一道微光，到深夜裡的專注時刻，讓純粹的好聲音陪你走過每一段旅程。",
  },
];

export const VOICE_DESIGN_PRESETS: StylePreset[] = [
  {
    id: "yinzhen-bear",
    label: "隱真的聲音・小熊許願",
    recommendedVoice: "Zephyr",
    useExpressiveModel: true,
    stylePrompt:
      "A bright, clear, and warm Taiwanese female voice with a natural, conversational tone. Moderate speaking pace with slight authentic speed-ups and brief thoughtful pauses between phrases, conveying a gentle and upbeat storytelling mood. 明朗清亮且溫暖的台灣女聲，語氣自然親切，語速適中並帶有自然的節奏變化與短暫停頓。",
    sampleText: `下雪的夜晚，小熊一個人站在山坡上，抬頭看著滿天的星星。

哇，好亮的一顆流星！聽說對著它許願，願望就會成真喔。

小熊閉上眼睛，輕輕地說：我希望明天的早餐，有很多很多蜂蜜。

星星眨了眨眼，好像在說：我聽見了。`,
  },
  {
    id: "mr-owl-raspy",
    label: "沙啞慢語・貓頭鷹先生",
    recommendedVoice: "Fenrir",
    useExpressiveModel: true,
    stylePrompt:
      "Very slow-paced, raspy, gravelly and breathy wise male voice like a nocturnal owl guide, deliberate unhurried rhythm, gentle calm forest tone. 語速非常慢、聲音沙啞低沉且從容穩重的男聲，像森林裡指引方向的貓頭鷹先生。",
    sampleText: "咕咕～往最亮的那顆星星走，就會看到村莊的燈光囉！",
  },
  {
    id: "kindly-grandpa",
    label: "慈祥老爺爺",
    recommendedVoice: "Charon",
    useExpressiveModel: true,
    stylePrompt:
      "Warm, kindly 75-year-old grandfather voice, gentle weathered gravelly texture, unhurried wise tempo, mildly worried at first then hearty, cheerful and grateful. 慈祥和藹的老爺爺聲音，微帶歲月沙啞感與從容語速，先略帶煩惱後轉為開朗親切。",
    sampleText: `哎呀，前面的路都看不見了，這可怎麼辦呢？

哈哈，雪地上有一串發亮的腳印！

貓頭鷹先生，請問往村子要怎麼走呢？

太謝謝你了！我們出發吧！`,
  },
  {
    id: "little-squirrel-child",
    label: "活潑童聲・小松鼠",
    recommendedVoice: "Fenrir",
    useExpressiveModel: true,
    stylePrompt:
      "Playful, spirited 7-year-old boyish child voice, slightly husky and energetic, anxious and teary on the first line then excited and joyful on the second line. 活潑略帶沙啞感的小男孩童聲，第一句焦急想哭、第二句驚喜雀躍。",
    sampleText: `嗚……天這麼黑，我的家到底在哪裡呢？

我看見了！我的家在那邊！謝謝你們！`,
  },
  {
    id: "little-bird-child",
    label: "稚嫩童聲・小鳥",
    recommendedVoice: "Kore",
    useExpressiveModel: true,
    stylePrompt:
      "Tiny, delicate 4-year-old child voice, soft, gentle and slightly trembling with cold on the first line, then cheerful, relieved and chirpy on the second line. 嬌小稚嫩的小朋友童聲，第一句輕聲微抖、第二句愉悅雀躍。",
    sampleText: `啾……我飛不動了，翅膀凍僵了……

啾啾！好舒服，謝謝你！`,
  },
  {
    id: "cute-girl-bunny",
    label: "可愛小女孩・小兔子",
    recommendedVoice: "Zephyr",
    useExpressiveModel: true,
    stylePrompt:
      "Cute, sweet 5-year-old little girl voice, high-pitched, soft and innocent childlike tone, shivering gently on the first line then joyful and warm. 可愛甜美的小女孩童聲，音調清脆偏高，先微微發抖再轉為開心溫暖。",
    sampleText: `好、好冷喔……我的耳朵都快結冰了……

哇，好暖和！謝謝你，小雪人！

換我們來陪你！`,
  },
  {
    id: "kindly-grandma",
    label: "慈祥阿嬤・老奶奶",
    recommendedVoice: "Zephyr",
    useExpressiveModel: true,
    stylePrompt:
      "Affectionate, gentle 80-year-old Taiwanese grandmother voice (elderly woman), soft fragile breathy warmth, slightly lower relaxed elderly female pitch with subtle natural age tremor, slow unhurried comforting pace, warm smiling tone like talking to beloved grandchildren. 慈祥和藹的台灣老阿嬤聲音，比原本更柔和溫暖、微帶年長長輩的輕柔氣音與慈愛笑意，語速慢條斯理、親切叮嚀。",
    sampleText: `買之前，先寫三行。

第一行：我為什麼買。

沒有標準答案。先問自己，賠多少，晚上還睡得著？停損不是認輸，是先替自己留一條路。`,
  },
  {
    id: "cute-boy-meteor",
    label: "可愛小男孩・流星願望",
    recommendedVoice: "Puck",
    useExpressiveModel: true,
    stylePrompt:
      "Cute, innocent 6-year-old little boy voice, bright childlike pitch, gentle, warm and playful tone, brief pause between sentences. 可愛天真的小男孩童聲，語調清脆溫暖，句間稍作停頓。",
    sampleText: `哇！是流星！聽說對著流星許願，願望就會成真喔！

流星你好！我有一個小小的願望，等我想一想。

我的願望還沒說呢，可是小兔子比願望更需要幫忙。

別怕，我的帽子裡暖暖的，借你躲一躲！

星星，可以請你幫幫他嗎？

沒關係，大家都暖和了，我就很開心了。

星星，我的願望是……讓每一個人，在冬天都不會覺得冷。`,
  },
  {
    id: "late-night-radio",
    label: "深夜 FM 電台主持人",
    stylePrompt:
      "Soft-spoken, velvety late-night FM radio DJ, slightly breathy, unhurried tempo, comforting and nostalgic tone",
    sampleText:
      "現在是凌晨一點十五分，無論你此刻正準備休息，還是還在為明天的計畫忙碌。<breath> 謝謝你在這個安靜的夜晚，依然選擇打開收音機陪我聊聊天。",
  },
  {
    id: "tech-keynote",
    label: "旗艦發表會主講人",
    stylePrompt:
      "Charismatic, confident tech keynote presenter, dynamic emphasis on key phrases, energetic yet measured cadence",
    sampleText:
      "今天，我們不只是重新設計了一個工具，而是徹底改變了聲音創作的起點。<breath> 請聽聽看這段完全即時生成的音色表現。",
  },
  {
    id: "mystery-storyteller",
    label: "懸疑劇場說書人",
    stylePrompt:
      "Atmospheric, hushed, suspenseful thriller narrator with dramatic micro-pauses and controlled intensity",
    sampleText:
      "門鎖轉動的聲音在走廊盡頭響起。<gasp> 他立刻屏住呼吸，因為這棟房子裡，理應沒有第二個人的存在。",
  },
  {
    id: "cheerful-guide",
    label: "博物館兒童導覽員",
    stylePrompt:
      "Bright, playful, expressive museum storyteller for curious young listeners, animated pitch variation",
    sampleText:
      "哇，快看這顆來自深海的發光礦石！<laugh> 猜猜看，如果把室內的燈全部關掉，它會變成什麼顏色呢？",
  },
];

export const DIALOGUE_TEMPLATES: DialogueTemplate[] = [
  {
    id: "podcast-tech",
    title: "科技趨勢 Podcast 對談",
    description: "兩位主持人討論聲音設計與自然對話節奏的實際應用",
    speakers: [
      {
        name: "晨曦",
        voiceName: "Zephyr",
        style: "Enthusiastic, articulate female podcast host with bright energy",
      },
      {
        name: "柏宇",
        voiceName: "Puck",
        style: "Curious, thoughtful male co-host with warm conversational cadence",
      },
    ],
    turns: [
      {
        speaker: "晨曦",
        text: "哈囉大家好，歡迎回到聲音實驗室！<breath> 今天我們要實測最新的雙人語音對話生成。",
      },
      {
        speaker: "柏宇",
        text: "|yeah| 我剛才試寫了一段腳本，最讓我驚訝的是連換氣跟插話的節奏都聽起來很像真人在錄音室聊天。",
      },
      {
        speaker: "晨曦",
        text: "沒錯！<laugh> 以前都要兩個人約好時間進棚，現在只要把每個角色的口吻設定好，就能直接產出成品。",
      },
      {
        speaker: "柏宇",
        text: "|mhm| 而且還能針對不同片段微調語氣，對獨立創作者來說真的省下超多時間。",
      },
    ],
  },
  {
    id: "product-review",
    title: "設計好物開箱訪談",
    description: "設計師與訪談者輕鬆介紹新產品的聲學質感",
    speakers: [
      {
        name: "品妤",
        voiceName: "Kore",
        style: "Calm, perceptive interviewer with clear diction",
      },
      {
        name: "志豪",
        voiceName: "Charon",
        style: "Relaxed, experienced industrial designer with steady low tone",
      },
    ],
    turns: [
      {
        speaker: "品妤",
        text: "志豪，這次你們在音響外殼上改用整塊鋁合金切削，主要想解決什麼問題？",
      },
      {
        speaker: "志豪",
        text: "我們希望把不必要的箱體共振降到最低。<breath> 當你按下播放鍵的瞬間，聽到的只有最乾淨的人聲與樂器細節。",
      },
      {
        speaker: "品妤",
        text: "|mhm| 難怪剛才在試聽室裡，低頻聽起來特別收斂而且有層次。",
      },
    ],
  },
  {
    id: "mystery-scene",
    title: "廣播劇懸疑短劇",
    description: "兩位角色在雨夜車站月台相遇的戲劇張力片段",
    speakers: [
      {
        name: "林探員",
        voiceName: "Fenrir",
        style: "Tense, focused detective speaking quietly in the rain",
      },
      {
        name: "線人",
        voiceName: "Kore",
        style: "Guarded, hushed, slightly anxious informant",
      },
    ],
    turns: [
      {
        speaker: "林探員",
        text: "末班車還有兩分鐘進站。你要給我的錄音帶帶來了嗎？",
      },
      {
        speaker: "線人",
        text: "小聲一點。<gasp> 月台對面有人一直在看這邊，東西我已經放在寄物櫃裡了。",
      },
      {
        speaker: "林探員",
        text: "密碼呢？",
      },
      {
        speaker: "線人",
        text: "跟我們上次在舊碼頭約定的時間一樣。<breath> 拿到之後立刻離開，不要回頭。",
      },
    ],
  },
];

export const INITIAL_CAST_CHARACTERS: CastCharacter[] = [
  {
    id: "char_xiaohua",
    name: "小花（小女孩）",
    voiceName: "Zephyr",
    style:
      "Cute, sweet 5-year-old little girl voice, high-pitched, airy, soft and innocent girlish tone, gentle and curious. 可愛甜美的小女孩童聲，音調清脆偏高、輕柔天真。",
    useExpressiveModel: true,
  },
  {
    id: "char_afu",
    name: "阿福（小男孩）",
    voiceName: "Fenrir",
    style:
      "Energetic 9-year-old boy voice, noticeably lower boyish chest pitch, slightly husky and lively, brisk playful delivery (distinctly boyish, NOT high-pitched or girlish). 活潑有精神的 9 歲小男孩聲音，音高明顯比小花低、微帶男孩特有的沙啞胸聲與朝氣，語速輕快。",
    useExpressiveModel: true,
  },
  {
    id: "char_ama",
    name: "阿嬤（老奶奶）",
    voiceName: "Zephyr",
    style:
      "Affectionate, gentle 80-year-old Taiwanese grandmother voice (elderly woman), soft fragile breathy warmth, slightly lower relaxed elderly female pitch with subtle natural age tremor, slow unhurried comforting pace, warm smiling tone like talking to beloved grandchildren. 慈祥和藹的台灣老阿嬤聲音，比原本更柔和溫暖、微帶年長長輩的輕柔氣音與慈愛笑意，語速慢條斯理、親切叮嚀。",
    useExpressiveModel: true,
  },
  {
    id: "char_narrator_story",
    name: "說故事旁白",
    voiceName: "Kore",
    style:
      "A clear, calm, and warm Taiwanese female storytelling voice with a natural, conversational tone and gentle pauses between phrases. 清晰溫潤且自然的台灣女聲旁白，節奏平穩從容。",
    useExpressiveModel: true,
  },
];

export const INITIAL_BATCH_LINES: Array<{
  characterId: string;
  text: string;
}> = [
  {
    characterId: "char_xiaohua",
    text: "阿福的股票跌了一成，要賣嗎？",
  },
  {
    characterId: "char_afu",
    text: "再等等，會漲回來的！",
  },
  {
    characterId: "char_narrator_story",
    text: "第二天又跌，第三天又跌。阿福每天看盤，越看越慌。",
  },
  {
    characterId: "char_narrator_story",
    text: "阿嬤拿出小本子。",
  },
  {
    characterId: "char_ama",
    text: "買之前，先寫三行。",
  },
  {
    characterId: "char_ama",
    text: "第一行：我為什麼買。",
  },
  {
    characterId: "char_ama",
    text: "第二行：跌到哪裡，我就走。這個數字，看你賠得起多少，每個人不一樣。",
  },
  {
    characterId: "char_ama",
    text: "第三行：走了以後，錢要放去哪。",
  },
  {
    characterId: "char_ama",
    text: "為什麼難？因為賣掉，賠就變成真的了。所以人才會捨不得。",
  },
  {
    characterId: "char_ama",
    text: "規則先寫好，跌到就照做，不用每天自己跟自己吵架。",
  },
  {
    characterId: "char_xiaohua",
    text: "那阿福該設跌多少就賣？",
  },
  {
    characterId: "char_ama",
    text: "沒有標準答案。先問自己，賠多少，晚上還睡得著？停損不是認輸，是先替自己留一條路。",
  },
  {
    characterId: "char_afu",
    text: "那賺了呢？下集告訴你！",
  },
];

export const SNOWMAN_CAST_CHARACTERS: CastCharacter[] = [
  {
    id: "char_yinzhen",
    name: "隱真的聲音",
    voiceName: "Zephyr",
    style:
      "A bright, clear, and warm Taiwanese female voice with a natural, conversational tone and thoughtful pauses. 明朗清亮且溫暖的台灣女聲，語氣自然親切並帶有自然停頓。",
    useExpressiveModel: true,
  },
  {
    id: "char_narrator",
    name: "說故事旁白",
    voiceName: "Kore",
    style:
      "溫暖的說故事女聲，語速稍慢，語氣柔和，像在睡前講故事給小朋友聽。每句之間停頓一下。",
    useExpressiveModel: true,
  },
  {
    id: "char_boy",
    name: "小雪人（小男孩）",
    voiceName: "Puck",
    style:
      "Cute, innocent 6-year-old little boy voice, bright childlike pitch, gentle, warm and playful tone. 可愛天真的小男孩童聲，語調清脆溫暖。",
    useExpressiveModel: true,
  },
  {
    id: "char_girl",
    name: "小兔子（小女孩）",
    voiceName: "Zephyr",
    style:
      "Cute, sweet 5-year-old little girl voice, high-pitched, soft and innocent childlike tone. 可愛甜美的小女孩童聲，音調清脆偏高。",
    useExpressiveModel: true,
  },
  {
    id: "char_bird",
    name: "小鳥",
    voiceName: "Kore",
    style:
      "Tiny, delicate 4-year-old child voice, soft, fragile and chirpy. 嬌小稚嫩的小朋友童聲，輕柔雀躍。",
    useExpressiveModel: true,
  },
  {
    id: "char_squirrel",
    name: "小松鼠",
    voiceName: "Fenrir",
    style:
      "Playful, spirited 7-year-old child voice, slightly husky and energetic. 活潑略帶沙啞感的小朋友童聲。",
    useExpressiveModel: true,
  },
  {
    id: "char_grandpa",
    name: "老爺爺",
    voiceName: "Charon",
    style:
      "Warm, kindly 75-year-old grandfather voice, gentle weathered gravelly texture, unhurried wise tempo. 慈祥和藹的老爺爺聲音，從容親切。",
    useExpressiveModel: true,
  },
  {
    id: "char_owl",
    name: "貓頭鷹先生",
    voiceName: "Fenrir",
    style:
      "Very slow-paced, raspy, gravelly wise male voice like a nocturnal owl guide. 語速非常慢、聲音沙啞低沉且從容穩重的男聲。",
    useExpressiveModel: true,
  },
];

export const SNOWMAN_BATCH_LINES: Array<{
  characterId: string;
  text: string;
}> = [
  {
    characterId: "char_narrator",
    text: "下雪的夜晚，小雪人一個人站在雪地裡，抬頭看著滿天的星星。",
  },
  {
    characterId: "char_boy",
    text: "哇！是流星！聽說對著流星許願，願望就會成真喔！",
  },
  {
    characterId: "char_girl",
    text: "好、好冷喔……我的耳朵都快結冰了……",
  },
  {
    characterId: "char_boy",
    text: "別怕，我的帽子裡暖暖的，借你躲一躲！",
  },
  {
    characterId: "char_bird",
    text: "啾……我飛不動了，翅膀凍僵了……",
  },
  {
    characterId: "char_squirrel",
    text: "嗚……天這麼黑，我的家到底在哪裡呢？",
  },
  {
    characterId: "char_grandpa",
    text: "哎呀，前面的路都看不見了，這可怎麼辦呢？",
  },
  {
    characterId: "char_owl",
    text: "咕咕～往最亮的那顆星星走，就會看到村莊的燈光囉！",
  },
];


