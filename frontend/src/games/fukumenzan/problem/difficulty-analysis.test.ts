import { fukumenzanAnalysisScope } from "@/games/fukumenzan/difficulty";
import {
  _private,
  analyzeFukumenzanDifficulty,
  countFukumenzanOpeningLetters,
} from "@/games/fukumenzan/problem/difficulty-analysis";
import {
  createFukumenzanColumnModel,
  createInitialDomains,
} from "@/games/fukumenzan/problem/generation/column-model";
import {
  closeFukumenzanDomains,
  createFukumenzanReader,
} from "@/games/fukumenzan/problem/generation/column-readers";
import researchCases from "@/games/fukumenzan/problem/generation/research-difficulty-cases.json";
import { parseFukumenzanEquation } from "@/games/fukumenzan/problem/problem";

const { readerSettings } = _private;

describe("analyzeFukumenzanDifficulty", () => {
  describe.each(researchCases.classification)(
    "期待値の $equation の場合",
    ({ equation, scale, readingClass, readers }) => {
      const analysis = analyzeFukumenzanDifficulty(
        parseFukumenzanEquation(equation)!,
        fukumenzanAnalysisScope,
      );

      test("同じ読み手を同じ順に当て、同じ結果・規模・読みの組を返すこと", () => {
        const { status } = analysis;

        expect(status).not.toBe("invalid");
        expect(analysis).toMatchObject({
          scale: { scale },
          readers,
          ...(status === "analyzed" ? { readingClass } : {}),
        });
      });
    },
  );

  describe("最上位の桁と隣でない桁が答えの先頭の文字を共有する場合", () => {
    // 十の位 N＋H＋繰り上がり＝10 と、最上位 2N＋繰り上がり＝G＋10H を突き合わせると H＝2 が消える。
    const problem = parseFukumenzanEquation("NNKNL+NCDCK+CGHN=HGDHCD")!;

    test("まとめる読みの強い端が、場合分けなしで解くこと", () => {
      const analysis = analyzeFukumenzanDifficulty(
        problem,
        fukumenzanAnalysisScope,
      );

      expect(analysis).toMatchObject({
        readingClass: "mH",
        readers: { strongCombined: "solved" },
      });
    });
  });

  describe("隣り合わない3つの桁をまとめれば値を仮に置かずに決まる場合", () => {
    // 一の位 T＋X＝10 と千の位 K＋X＋繰り上がり＝10 の差 T＝K＋繰り上がりを百の位へ入れると 3K＝G＋7 になる。
    const problem = parseFukumenzanEquation("BKTBT+LXTLK+BKKX=LJBGKK")!;

    test("まとめる読みの強い端が、場合分けなしで解くこと", () => {
      const analysis = analyzeFukumenzanDifficulty(
        problem,
        fukumenzanAnalysisScope,
      );

      expect(analysis).toMatchObject({
        readingClass: "mH",
        readers: { strongCombined: "solved" },
      });
    });
  });

  describe("許した場合分けでは進めない式の場合", () => {
    const problem = parseFukumenzanEquation("PHVPN+XUCXP+VCBH=JBNPUP")!;

    test("場合分けの重さを測れない理由を、進めないと返すこと", () => {
      const analysis = analyzeFukumenzanDifficulty(
        problem,
        fukumenzanAnalysisScope,
      );

      expect(analysis).toMatchObject({
        status: "unsupported",
        cause: "stalled",
      });
    });
  });

  describe("解が2つある式の場合", () => {
    const problem = parseFukumenzanEquation("AB+BA=CC")!;

    test("成り立たない問題として返すこと", () => {
      const analysis = analyzeFukumenzanDifficulty(
        problem,
        fukumenzanAnalysisScope,
      );

      expect(analysis).toEqual({ status: "invalid" });
    });
  });
});

describe("読み手の閉包", () => {
  // 読みのクラス E・H1・mH・H2 ごとに1つの式で、どの読み手も候補を絞る。規模の 2s・3s・2l・3l も1つずつ。
  // H2 の式は、式を読む読み手がまとめる読みより多く絞る。
  const representativeEquations = new Set([
    "BYK+KTK=TKHH",
    "GHL+LGF+FFF=GHFW",
    "PXXBR+TGPNG=VGVVMB",
    "PHVPN+XUCXP+VCBH=JBNPUP",
  ]);
  const solvedCases = researchCases.classification.flatMap(
    ({ equation, solution }) =>
      solution === undefined || !representativeEquations.has(equation)
        ? []
        : [[equation, solution] as const],
  );

  describe.each(Object.entries(readerSettings))("%s の場合", (_, settings) => {
    test.each(solvedCases)(
      "%s の解の数字を候補から消さないこと",
      (equation, solution) => {
        const model = createFukumenzanColumnModel(
          parseFukumenzanEquation(equation)!,
        );
        const { status, domains } = closeFukumenzanDomains(
          createFukumenzanReader(model, settings),
          createInitialDomains(model),
        );
        const lost = [...solution].filter(
          (digit, letter) => !((domains[letter]! >> Number(digit)) & 1),
        );

        expect({ status, lost }).toEqual({ status: "stuck", lost: [] });
      },
    );
  });
});

describe("countFukumenzanOpeningLetters", () => {
  // 千の位の T は繰り上がりの1に、百の位の B＋K＋繰り上がり＝K＋10 から B は9に決まる。
  const problem = parseFukumenzanEquation("BYK+KTK=TKHH")!;

  test("解き始めに各桁を1回ずつ読んで決まる文字を数えること", () => {
    const count = countFukumenzanOpeningLetters(problem);

    expect(count).toBe(2);
  });
});
