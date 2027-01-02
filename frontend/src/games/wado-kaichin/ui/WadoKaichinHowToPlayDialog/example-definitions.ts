import type { Kana } from "@/games/kana";
import type { WadoKaichinSurroundings } from "@/games/wado-kaichin/puzzle/rules";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";

export type WadoKaichinExampleStep =
  | { type: "kana"; kana: Kana }
  | { type: "change-form" }
  | { type: "erase" }
  | { type: "kanji"; kanji: string };

export type WadoKaichinHowToPlayExample = {
  /** 硬貨のまわりの漢字。読みの打ち方だけを見せる例では、硬貨を置かないので null。 */
  surroundings: WadoKaichinSurroundings | null;
  /** 始めから硬貨の真ん中に入れてある漢字。 */
  center: string | null;
  /** 始めから打ってある読み。 */
  reading: string;
  /** 手がかりで順に示す操作。 */
  steps: readonly WadoKaichinExampleStep[];
  /** 読みを打つ所のうち、見せる物。 */
  input: "candidates" | "buttons" | "keys";
  /** 候補の漢字を見せる段の数。1段で足りる例では、空いた段を残さない。 */
  candidateRows: 1 | 2;
};

const { practice, solved } = wadoKaichinGuideExamples;

/** 4つとも熟語になった硬貨。 */
export const solvedFigure = { surroundings: solved, center: "日" } as const;

export const missingWordRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: "大",
  reading: "いきる",
  steps: [{ type: "kanji", kanji: "生" }],
  input: "candidates",
  candidateRows: 1,
};

export const arrowRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "な",
  steps: [
    { type: "kanji", kanji: "名" },
    { type: "kanji", kanji: "菜" },
  ],
  input: "candidates",
  candidateRows: 1,
};

export const nativeReadingRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "なつ",
  steps: [{ type: "kanji", kanji: "夏" }],
  input: "candidates",
  candidateRows: 1,
};

export const doubledKanjiRuleExample: WadoKaichinHowToPlayExample = {
  surroundings: practice,
  center: null,
  reading: "ひと",
  steps: [{ type: "kanji", kanji: "人" }],
  input: "candidates",
  candidateRows: 1,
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
  candidateRows: 1,
};

export const okuriganaOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: null,
  center: null,
  reading: "うご",
  steps: [{ type: "kana", kana: "く" }],
  input: "keys",
  candidateRows: 1,
};

export const changeFormOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: null,
  center: null,
  reading: "みす",
  steps: [{ type: "change-form" }],
  input: "buttons",
  candidateRows: 1,
};

export const eraseOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: null,
  center: null,
  reading: "いぬぬ",
  steps: [{ type: "erase" }],
  input: "buttons",
  candidateRows: 1,
};

export const scrollOperationExample: WadoKaichinHowToPlayExample = {
  surroundings: null,
  center: null,
  reading: "こう",
  steps: [],
  input: "buttons",
  candidateRows: 2,
};

/** 合わなかった字の数え方の図。コマの間で順に押す漢字ごとに、押し終えた硬貨を見せる。 */
export const repeatedKanjiFigure = {
  surroundings: practice,
  presses: [["大", "名"], ["大"]],
} as const;

/** ゴールの盤面で、順に入れる漢字。 */
export const goalFigure = {
  surroundings: practice,
  centers: [null, "大", "名", "生"],
} as const;
