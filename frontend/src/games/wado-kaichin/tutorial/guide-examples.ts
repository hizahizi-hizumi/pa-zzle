import { parseWadoKaichinSurroundings } from "@/games/wado-kaichin/problem/problem";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

/** チュートリアルと遊び方で見せる硬貨。同じ答えを先に見せないよう、問題集には入れない。 */
export const wadoKaichinGuideExamples = {
  /** 「大」では下だけが、「生」では4つとも熟語になる。 */
  practice: parseWadoKaichinSurroundings("人学命物"),
  /** 「日」で4つとも熟語になる。 */
  solved: parseWadoKaichinSurroundings("毎今本時"),
} as const;

/**
 * 本番の一覧のうち、見せる硬貨と読みに要る分。一覧を読み込む前にも開けるように、別に持つ。
 * 熟語は、ここにある読みのどの漢字を見せる硬貨に入れても、本番と同じ判定になるだけ並べる。
 */
export const wadoKaichinGuideDictionaryFile = {
  words: [
    "一命時本物",
    "人口名命工物生",
    "今一世夏後日更生",
    "動物",
    "名物",
    "夏物",
    "大本物",
    "好物",
    "学名校生",
    "小物",
    "御物",
    "日時本",
    "正時本",
    "毎夏日",
    "水物",
    "汚物",
    "生命物",
    "男物",
    "製本",
    "貢物",
    "鉱物",
    "青物",
    "静物",
  ],
  readings: [
    "いきる生活",
    "いぬ犬",
    "うごく動",
    "おお大",
    "お小男悪尾御汚緒雄",
    "こう口校交光公工広後考行高黄向幸港候功好岡康香効厚構耕興航講鉱后孝皇紅鋼降乞仰侯勾喉坑孔巧恋恒慌抗拘控攻更梗江洪溝甲硬稿絞綱耗肯荒虹衡請貢購較郊酵項",
    "せい正生青声星晴西世整井成清省静制勢性政精製済盛聖背誠凄姓婿征斉牲誓請逝醒",
    "せ世背施瀬畝脊",
    "なつ夏",
    "ひと一人",
    "な名奈菜那",
    "みず水",
  ],
} as const;

export const wadoKaichinGuideDictionary = createWadoKaichinDictionary(
  wadoKaichinGuideDictionaryFile,
);
