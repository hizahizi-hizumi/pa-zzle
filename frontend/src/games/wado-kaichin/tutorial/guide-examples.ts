import { parseWadoKaichinSurroundings } from "@/games/wado-kaichin/problem/problem";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

/** チュートリアルと遊び方で見せる硬貨。同じ答えを先に見せないよう、問題集には入れない。 */
export const wadoKaichinGuideExamples = {
  /** 「大」では下だけが、「生」では4つとも熟語になる。 */
  practice: parseWadoKaichinSurroundings("人学命物"),
  /** チュートリアルで解く硬貨。「日」だけで4つとも熟語になる。遊び方では、この答えを見せない。 */
  lesson: parseWadoKaichinSurroundings("本平曜付"),
  /** 「物」で4つとも熟語になる。 */
  solved: parseWadoKaichinSurroundings("本動質語"),
} as const;

/**
 * 本番の一覧のうち、見せる硬貨と読みに要る分。一覧を読み込む前にも開けるように、別に持つ。
 * 熟語は、ここにある読みのどの漢字を見せる硬貨に入れても、本番と同じ判定になるだけ並べる。
 */
export const wadoKaichinGuideDictionaryFile = {
  words: [
    "一命物語",
    "万物",
    "交付",
    "人口名命工月波物生語質馬",
    "刃物",
    "動向物",
    "口語",
    "名付物",
    "夏物",
    "大物",
    "好物",
    "学名校派生費",
    "干物",
    "平場岡日板生行衡",
    "後付",
    "日付曜",
    "月曜",
    "本人名場日校物番稿音",
    "根付本",
    "水曜物質",
    "火付曜",
    "物語質",
    "生命物",
    "番付",
    "皮質",
    "硬質",
    "葉物",
    "貢物",
    "鉱物",
    "音質",
  ],
  readings: [
    "いきる生活",
    "いぬ犬",
    "うごく動",
    "こう口校交光公工広後考行高黄向幸港候功好岡康香効厚構耕興航講鉱后孝皇紅鋼降乞仰侯勾喉坑孔巧恋恒慌抗拘控攻更梗江洪溝甲硬稿絞綱耗肯荒虹衡請貢購較郊酵項",
    "つ津",
    "つき月付築突衝附",
    "な名奈菜那",
    "なつ夏",
    "ね子音根値寝",
    "は羽歯波葉破派刃把端覇",
    "ば場馬婆罵",
    "ばん万番板晩伴盤蛮",
    "ひ日火悲氷皮陽灯飛比肥費非否干批秘卑妃彼扉披泌疲碑罷被避",
    "ひと一人",
    "みず水",
  ],
} as const;

export const wadoKaichinGuideDictionary = createWadoKaichinDictionary(
  wadoKaichinGuideDictionaryFile,
);
