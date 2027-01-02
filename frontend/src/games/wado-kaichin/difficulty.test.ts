import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assessWadoKaichinDifficulty,
  findWadoKaichinLevel,
} from "@/games/wado-kaichin/difficulty";
import {
  analyzeWadoKaichinDifficulty,
  type WadoKaichinDifficultyAnalysis,
  type WadoKaichinLevelFeatures,
} from "@/games/wado-kaichin/problem/difficulty-analysis";
import researchReference from "@/games/wado-kaichin/problem/generation/research-reference.json";
import {
  createWadoKaichinWordLinks,
  type WadoKaichinWordLinks,
} from "@/games/wado-kaichin/problem/generation/word-links";
import { parseWadoKaichinWordList } from "@/games/wado-kaichin/problem/generation/word-list";
import { parseWadoKaichinSurroundings } from "@/games/wado-kaichin/problem/problem";

function readWordLinks(...names: string[]): WadoKaichinWordLinks {
  // Vite は `new URL(..., import.meta.url)` を配信用の URL へ書き換えるので、ファイルのパスから求める。
  const directory = path.dirname(fileURLToPath(import.meta.url));
  return createWadoKaichinWordLinks(
    names.flatMap((name) =>
      parseWadoKaichinWordList(
        readFileSync(
          path.resolve(directory, "problem/generation", name),
          "utf8",
        ),
      ),
    ),
  );
}

/** research-reference.json の `problems` の1行と同じ形で書く。 */
function describeAnalysis(
  text: string,
  analysis: WadoKaichinDifficultyAnalysis,
): unknown[] {
  const assessment = assessWadoKaichinDifficulty(analysis);
  if (analysis.status !== "analyzed") {
    return [analysis.status];
  }
  const { answer, features } = analysis;
  return [
    answer,
    text,
    assessment.status === "classified" ? Number(assessment.difficulty) : null,
    features.earliestRank,
    features.secondRank,
    features.narrowestRank,
    features.fewestContinuationCount,
    features.twoPlaceDecoyCount,
    features.threePlaceDecoyCount,
    features.undecidedPairCount,
  ];
}

describe("assessWadoKaichinDifficulty", () => {
  const words = {
    possible: readWordLinks("accepted-words.txt", "wide-words.txt"),
    recalled: readWordLinks("recall-words.txt"),
  };

  test("調査の全問で、答え・特徴・レベルが調査コードと一致すること", () => {
    const described = researchReference.problems.map(([, text]) =>
      describeAnalysis(
        String(text),
        analyzeWadoKaichinDifficulty(
          parseWadoKaichinSurroundings(String(text)),
          words,
        ),
      ),
    );

    expect(described).toEqual(researchReference.problems);
  });

  test("答えが1字に決まらない調査の問題を、成立しないとすること", () => {
    const statuses = researchReference.notUnique.map(
      (text) =>
        assessWadoKaichinDifficulty(
          analyzeWadoKaichinDifficulty(
            parseWadoKaichinSurroundings(text),
            words,
          ),
        ).status,
    );

    expect(new Set(statuses)).toEqual(new Set(["invalid"]));
  });

  test("続く字が答えしか無い漢字があると、漢字1つで決まる問題として提供範囲から外すこと", () => {
    const assessment = assessWadoKaichinDifficulty({
      status: "analyzed",
      answer: "定",
      features: {
        earliestRank: 1,
        secondRank: 1,
        fewestContinuationCount: 1,
        twoPlaceDecoyCount: 0,
        narrowestRank: 1,
        threePlaceDecoyCount: 0,
        undecidedPairCount: 0,
      },
    });

    expect(assessment).toEqual({
      status: "out-of-range",
      reason: "decided-by-one-kanji",
    });
  });
});

describe("findWadoKaichinLevel", () => {
  const levelFour = {
    earliestRank: 6,
    secondRank: 10,
    fewestContinuationCount: 14,
    twoPlaceDecoyCount: 5,
  } as const satisfies WadoKaichinLevelFeatures;

  test.each([
    ["答えが6番目に浮かぶ問題", levelFour, "4"],
    ["答えが7番目に浮かぶ問題", { ...levelFour, earliestRank: 7 }, null],
    ["答えが8番目に浮かぶ問題", { ...levelFour, earliestRank: 8 }, "5"],
    [
      "答えが8番目に浮かび、続く字がどの漢字でも30より多い問題",
      { ...levelFour, earliestRank: 8, fewestContinuationCount: 31 },
      null,
    ],
    [
      "続く字が多くても、答えが真っ先に浮かぶ問題",
      { ...levelFour, earliestRank: 1, secondRank: 1 },
      null,
    ],
  ])("%sを分けること", (_, features, expected) => {
    const level = findWadoKaichinLevel(features);

    expect(level).toBe(expected);
  });
});
