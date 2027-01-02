import { analyzeWadoKaichinDifficulty } from "@/games/wado-kaichin/problem/difficulty-analysis";
import { createWadoKaichinWordLinks } from "@/games/wado-kaichin/problem/generation/word-links";

const acceptedWords = ["決定", "限定", "定住", "定着"];
const surroundings = { left: "決", top: "限", right: "住", bottom: "着" };

describe("analyzeWadoKaichinDifficulty", () => {
  test("よく使う熟語の順で、答えの順番と、答えではない字の合い方を数えること", () => {
    const analysis = analyzeWadoKaichinDifficulty(surroundings, {
      accepted: createWadoKaichinWordLinks(acceptedWords),
      recalled: createWadoKaichinWordLinks([
        "決心",
        "決断",
        "限界",
        "在住",
        "心住",
        ...acceptedWords,
        "到着",
      ]),
    });

    expect(analysis).toEqual({
      status: "analyzed",
      answer: "定",
      features: {
        earliestRank: 1,
        secondRank: 2,
        fewestContinuationCount: 2,
        twoPlaceDecoyCount: 1,
        // 続く字が同じ2字の「限」と「着」のうち、早く浮かぶ「着」で数える。
        narrowestRank: 1,
        threePlaceDecoyCount: 0,
        undecidedPairCount: 1,
      },
    });
  });

  test.each([
    [
      "同じ漢字が2か所にある問題を成立しない",
      { ...surroundings, top: "決" },
      acceptedWords,
      "invalid",
    ],
    [
      "4つとも熟語になる字が無い問題を成立しない",
      surroundings,
      acceptedWords.slice(1),
      "invalid",
    ],
    [
      "答えの熟語が思い浮かべる一覧に無い問題を評価できない",
      surroundings,
      acceptedWords,
      "unsupported",
    ],
  ])("%sとすること", (_, problem, words, expected) => {
    const { status } = analyzeWadoKaichinDifficulty(problem, {
      accepted: createWadoKaichinWordLinks(words),
      recalled: createWadoKaichinWordLinks(acceptedWords.slice(1)),
    });

    expect(status).toBe(expected);
  });
});
