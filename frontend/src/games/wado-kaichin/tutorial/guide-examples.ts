import { parseWadoKaichinSurroundings } from "@/games/wado-kaichin/problem/problem";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

/** チュートリアルと遊び方で見せる硬貨。同じ答えを先に見せないよう、問題集には入れない。 */
export const wadoKaichinGuideExamples = {
  /** 「大」では下だけが、「生」では4つとも熟語になる。 */
  practice: parseWadoKaichinSurroundings("人学命物"),
  /** チュートリアルで解く硬貨。「物」だけで4つとも熟語になる。遊び方では、この答えを見せない。 */
  lesson: parseWadoKaichinSurroundings("本動質語"),
  /** 「日」で4つとも熟語になる。 */
  solved: parseWadoKaichinSurroundings("毎今本時"),
} as const;

/**
 * 本番の一覧のうち、見せる硬貨と読みに要る分。一覧を読み込む前にも開けるように、別に持つ。
 * 熟語は、ここにある読みのどの漢字を見せる硬貨に入れても、本番と同じ判定になるだけ並べる。
 */
export const wadoKaichinGuideDictionaryFile = {
  words: [
    "一命時本物語",
    "人体口名命士工物生語質",
    "今一夏後日更生",
    "代物",
    "体質",
    "使命",
    "動体向態物詞",
    "口語",
    "台本",
    "名物",
    "品物質",
    "夏物",
    "大本物",
    "好物",
    "学名士校生者費資",
    "対物",
    "干物",
    "日時本",
    "本人体名市日旨校物田稿紙誌隊",
    "死語",
    "毎夏日",
    "水物質",
    "物語質",
    "生命物",
    "皮質",
    "硬質",
    "私物語",
    "紙質",
    "脂質",
    "貢物",
    "貸本",
    "資本質",
    "賜物",
    "鉱物",
  ],
  readings: [
    "いきる生活",
    "いぬ犬",
    "うごく動",
    "こう口校交光公工広後考行高黄向幸港候功好岡康香効厚構耕興航講鉱后孝皇紅鋼降乞仰侯勾喉坑孔巧恋恒慌抗拘控攻更梗江洪溝甲硬稿絞綱耗肯荒虹衡請貢購較郊酵項",
    "し四子糸姉市思止矢紙自仕使始指次歯死詩司氏試史士師志支枝示資飼姿私至視詞誌伺侍刺嗣恣摯施旨祉紫肢脂芝諮賜雌",
    "しな品",
    "た田多太他汰誰駄",
    "たい大体台太代対待帯隊態貸退堆怠戴替泰滞耐胎袋諦逮",
    "な名奈菜那",
    "なつ夏",
    "ひ日火悲氷皮陽灯飛比肥費非否干批秘卑妃彼扉披泌疲碑罷被避",
    "ひと一人",
    "みず水",
    "も模喪茂藻",
    "もの物者",
  ],
} as const;

export const wadoKaichinGuideDictionary = createWadoKaichinDictionary(
  wadoKaichinGuideDictionaryFile,
);
