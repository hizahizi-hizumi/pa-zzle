import type { Kana } from "@/games/kana";
import type { WadoKaichinSurroundings } from "@/games/wado-kaichin/puzzle/rules";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";

export type WadoKaichinExampleStep =
  | { type: "kana"; kana: Kana }
  | { type: "change-form" }
  | { type: "erase" }
  | { type: "kanji"; kanji: string };

export type WadoKaichinHowToPlayExample = {
  surroundings: WadoKaichinSurroundings;
  /** 始めから硬貨の真ん中に入れてある漢字。 */
  center: string | null;
  /** 始めから打ってある読み。 */
  reading: string;
  /** 手がかりで順に示す操作。 */
  steps: readonly WadoKaichinExampleStep[];
  /** 読みを打つ所のうち、見せる物。 */
  input: "candidates" | "buttons" | "keys";
};

const { practice, solved } = wadoKaichinGuideExamples;

/** 4つとも熟語になった硬貨。 */
export const solvedFigure = { surroundings: solved, center: "日" } as const;

export const missingWordRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: "大",
  reading: "せい",
  steps: [{ type: "kanji", kanji: "生" }],
  input: "candidates",
};

export const arrowRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "めい",
  steps: [
    { type: "kanji", kanji: "名" },
    { type: "kanji", kanji: "明" },
  ],
  input: "candidates",
};

export const nativeReadingRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: solved,
  center: null,
  reading: "とし",
  steps: [{ type: "kanji", kanji: "年" }],
  input: "candidates",
};

export const placeOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "",
  steps: [
    { type: "kana", kana: "な" },
    { type: "kanji", kanji: "名" },
  ],
  input: "keys",
};

export const okuriganaOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "いき",
  steps: [
    { type: "kana", kana: "る" },
    { type: "kanji", kanji: "生" },
  ],
  input: "keys",
};

export const changeFormOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "みす",
  steps: [{ type: "change-form" }],
  input: "buttons",
};

export const eraseOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "かか",
  steps: [{ type: "erase" }],
  input: "buttons",
};

export const scrollOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "こう",
  steps: [],
  input: "buttons",
};

/** 合わなかった字の数え方の図で、順に入れてある漢字。 */
export const repeatedKanjiFigure = {
  surroundings: practice,
  centers: ["大", "名", "大"],
} as const;

/** ゴールの盤面で、順に入れる漢字。 */
export const goalFigure = {
  surroundings: practice,
  centers: [null, "大", "名", "生"],
} as const;
