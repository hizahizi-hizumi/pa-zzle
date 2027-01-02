import { parseWadoKaichinSurroundings } from "@/games/wado-kaichin/problem/problem";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

/** チュートリアルと遊び方で見せる硬貨。同じ答えを先に見せないよう、問題集には入れない。 */
export const wadoKaichinGuideExamples = {
  /** 「大」では下だけが、「生」では4つとも熟語になる。 */
  practice: parseWadoKaichinSurroundings("人学命物"),
  /** 「日」で4つとも熟語になる。 */
  solved: parseWadoKaichinSurroundings("毎今本時"),
} as const;

/** 本番の一覧のうち、見せる硬貨と読みに要る分。一覧を読み込む前にも開けるように、別に持つ。 */
export const wadoKaichinGuideDictionaryFile = {
  words: ["人生", "学生", "生命物", "大物", "毎日", "今日", "日本時"],
  readings: [
    "お小男悪伯叔尾御汚緒雄麻",
    "おお大",
    "せ世背施瀬畝脊",
    "せい正生青声星晴西世整井成清省静制勢性政精製済盛聖背誠凄姓婿征斉牲誓請逝醒",
  ],
} as const;

export const wadoKaichinGuideDictionary = createWadoKaichinDictionary(
  wadoKaichinGuideDictionaryFile,
);
