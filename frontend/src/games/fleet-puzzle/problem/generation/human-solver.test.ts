import {
  type FleetPuzzleStall,
  traceFleetPuzzleHumanSolve,
} from "@/games/fleet-puzzle/problem/generation/human-solver";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import researchCases from "@/games/fleet-puzzle/problem/generation/research-difficulty-cases.json";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

function formatStall({
  tier,
  undecidedCount,
  decidedCount,
  effectiveTrialCount,
}: FleetPuzzleStall): string {
  return `${tier}:${undecidedCount}:${decidedCount}:${effectiveTrialCount}`;
}

function readBoard(encodedBoard: string) {
  return createFleetPuzzleReadingBoard(parseFleetPuzzleBoard(encodedBoard));
}

describe("traceFleetPuzzleHumanSolve", () => {
  test("数字が合っても見えている船の形に合わない盤面は、解けたとしないこと", () => {
    const trace = traceFleetPuzzleHumanSolve(
      readBoard("3x3|11|101|101|M........"),
    );

    expect(trace.status).toBe("stuck");
  });

  test.each(researchCases.cases)(
    "調査の読むモデルと同じ所で、同じ段の読みが要ること（$source）",
    ({ board, stalls }) => {
      const trace = traceFleetPuzzleHumanSolve(readBoard(board));

      expect(trace.stalls.map(formatStall)).toEqual(stalls);
    },
  );

  const solvedCases = researchCases.cases.filter(
    ({ features }) => features !== null,
  );

  test.each(solvedCases)(
    "言えることを1マスずつ当てても、同じ答えになること（$source）",
    ({ board, source }) => {
      const readingBoard = readBoard(board);

      const together = traceFleetPuzzleHumanSolve(readingBoard);
      const oneAtATime = traceFleetPuzzleHumanSolve(readingBoard, {
        decideOneAtATime: createProblemSeededRandom(source),
      });

      expect(oneAtATime.status).toBe("solved");
      expect(oneAtATime.reading).toEqual(together.reading);
    },
  );

  const joinedPlacementCases = [
    [
      "どの置き方でも通るマスを、その長さの船のマスと覚えてほかの長さの場所を絞り、先読みを使わずに解けること",
      "9x9|543322111|144133222|240610405|.................T.......................................T....................O..",
      "placement",
    ],
    [
      "どの置き方でも数字を使い切る行と列の残りを海にして、先読みを使わずに解けること",
      "10x10|54433222111|4340232424|3342351160|O................................................................T......R.................O.........",
      "placement",
    ],
    [
      "同じ長さの2隻を数字に合わせて置く組を見比べて、先読みを使わずに解けること",
      "8x8|43322111|21603311|33140411|.................................~.......................O......",
      "line-filling",
    ],
    [
      "長さの違う船をまとめて数字に合わせて置き、2手先を使わずに解けること",
      "10x10|54433222111|6142232512|6152210713|T...M....R...........................................................T....~.........................",
      "one-step-fleet",
    ],
  ] as const;

  test.each(joinedPlacementCases)("%s", (_, board, hardestTier) => {
    const trace = traceFleetPuzzleHumanSolve(readBoard(board), { hardestTier });

    expect(trace.status).toBe("solved");
  });

  describe("置き場所の読みが要る盤面の場合", () => {
    const placementCase = researchCases.cases.find(
      ({ assessment }) => assessment === "level-2",
    );
    const readingBoard = readBoard(placementCase?.board ?? "");

    test("使う段の上限を下げると、読みで進めなくなること", () => {
      const trace = traceFleetPuzzleHumanSolve(readingBoard, {
        hardestTier: "shape",
      });

      expect(trace.status).toBe("stuck");
    });
  });
});
