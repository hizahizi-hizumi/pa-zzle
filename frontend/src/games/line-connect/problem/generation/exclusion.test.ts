import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import {
  listLineConnectExclusions,
  measureLineIndependence,
} from "@/games/line-connect/problem/generation/exclusion";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";

describe("measureLineIndependence", () => {
  test.each(researchCases.cases)(
    "1本だけ見て決まる線の数と打ち切りの回数が、調査と同じになること（$source）",
    ({ rows, independence }) => {
      const { width, height, pairs } = parseLineConnectBoard(rows);

      const measured = measureLineIndependence(
        getLineConnectReadingGrid(width, height),
        pairs,
      );

      expect(measured).toEqual(independence);
    },
  );
});

describe("listLineConnectExclusions", () => {
  const classifiedCases = researchCases.cases.filter(({ level }) =>
    difficultyLevels.some(({ id }) => id === level),
  );

  test.each(classifiedCases)(
    "除く理由が、調査と同じになること（$source）",
    ({ rows, level, lines, independence, exclusions }) => {
      const { width, height } = parseLineConnectBoard(rows);

      const listed = listLineConnectExclusions(
        level as DifficultyLevel,
        getLineConnectReadingGrid(width, height),
        lines,
        independence,
      );

      expect(listed).toEqual(exclusions);
    },
  );
});
