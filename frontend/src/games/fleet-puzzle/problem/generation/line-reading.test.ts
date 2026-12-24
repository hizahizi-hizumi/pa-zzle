import { createInitialReading } from "@/games/fleet-puzzle/problem/generation/basic-reading";
import { listCells } from "@/games/fleet-puzzle/problem/generation/cell-set";
import {
  createInitialSlotCandidates,
  narrowRemainingFleet,
} from "@/games/fleet-puzzle/problem/generation/fleet-reading";
import { applyLineFillingReading } from "@/games/fleet-puzzle/problem/generation/line-reading";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";

/** 1行目は右端が海で、残りの5マスに船が4マス入る。 */
function readFirstRow(fleet: string) {
  const board = createFleetPuzzleReadingBoard(
    parseFleetPuzzleBoard(`6x6|${fleet}|420220|222220|.....~${".".repeat(30)}`),
  );
  const initial = createInitialReading(board, true);
  const remaining = narrowRemainingFleet(
    board,
    initial,
    createInitialSlotCandidates(board, initial, true),
  );
  const reading =
    remaining && applyLineFillingReading(board, initial, remaining);
  if (reading === null) {
    return null;
  }
  return {
    ships: listCells(reading.ships).filter((cellIndex) => cellIndex < 6),
    water: listCells(reading.water).filter((cellIndex) => cellIndex < 6),
  };
}

describe("applyLineFillingReading", () => {
  test("2マスの船が1隻だけなら、2マスずつに分かれる埋め方を除いて、残りの埋め方に共通する船を決めること", () => {
    const result = readFirstRow("33211");

    expect(result).toEqual({ ships: [0, 2, 4], water: [5] });
  });

  test("最も長い船が2マスなら、2マスずつに分かれる埋め方に決めること", () => {
    const result = readFirstRow("222211");

    expect(result).toEqual({ ships: [0, 1, 3, 4], water: [2, 5] });
  });
});
