import { traceLineConnectHumanSolve } from "@/games/line-connect/problem/generation/human-solver";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";

function trace(rows: readonly string[], maximumDepth?: number) {
  const { width, height, pairs } = parseLineConnectBoard(rows);
  return traceLineConnectHumanSolve(
    getLineConnectReadingGrid(width, height),
    pairs,
    maximumDepth === undefined ? {} : { maximumDepth },
  );
}

describe("traceLineConnectHumanSolve", () => {
  const chainCase = researchCases.cases.find(({ stalls }) =>
    stalls.some((stall) => stall.startsWith("chain:4:")),
  )!;

  test("要る深さまで読まなければ、途中で止まること", () => {
    const stuck = trace(chainCase.rows, 1);

    expect(stuck.status).toBe("stuck");
  });

  test("丸どうしを線が横切らないとつながらない盤面は、矛盾とすること", () => {
    const crossed = trace(["AB", "BA"]);

    expect(crossed.status).toBe("contradiction");
  });
});
