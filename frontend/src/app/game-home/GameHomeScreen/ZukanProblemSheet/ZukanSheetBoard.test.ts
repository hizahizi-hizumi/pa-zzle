import { _private } from "@/app/game-home/GameHomeScreen/ZukanProblemSheet/ZukanSheetBoard";
import type { ZukanSheetDrawing } from "@/features/zukan/ui/zukan-sheet-preview";

const { listChangedPositions } = _private;

describe("listChangedPositions", () => {
  const placement = { offset: 0, matchedCount: 3, problemCount: 3 };
  const painted: ZukanSheetDrawing = {
    statuses: ["perfect", "untouched", "good"],
    columnCount: 3,
    placement,
  };

  describe("並びが同じ場合", () => {
    test("状態の変わったマスの位置だけを返すこと", () => {
      const positions = listChangedPositions(painted, {
        ...painted,
        statuses: ["perfect", "great", "good"],
      });

      expect(positions).toEqual([1]);
    });
  });

  describe.each<[string, Partial<ZukanSheetDrawing>]>([
    ["列の数", { columnCount: 2 }],
    ["問題の数", { statuses: ["perfect", "untouched"] }],
    ["分ける前の並びで占める位置", { placement: { ...placement, offset: 1 } }],
  ])("%sが違う場合", (_, difference) => {
    test("全体を描き直すよう null を返すこと", () => {
      const positions = listChangedPositions(painted, {
        ...painted,
        ...difference,
      });

      expect(positions).toBeNull();
    });
  });
});
