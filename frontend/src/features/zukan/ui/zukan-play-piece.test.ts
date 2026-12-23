import {
  findZukanPieceShape,
  getZukanPiecePath,
} from "@/features/zukan/ui/zukan-piece-shape";
import {
  getZukanPlacedPiecePath,
  rememberZukanPlayPiece,
} from "@/features/zukan/ui/zukan-play-piece";
import type { ZukanSheetPlace } from "@/features/zukan/zukan-collection";

const place: ZukanSheetPlace = {
  gameId: "nanpure",
  difficulty: "3",
  problemId: "next-problem",
  index: 17,
  problemCount: 300,
};

describe("getZukanPlacedPiecePath", () => {
  beforeEach(() => {
    vi.stubGlobal("innerWidth", 390);
    rememberZukanPlayPiece("chosen-problem", "M0,0 Z");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("台紙から持ち出した問題の場合", () => {
    test("持ち出したピースの形を返すこと", () => {
      const path = getZukanPlacedPiecePath({
        ...place,
        problemId: "chosen-problem",
      });

      expect(path).toBe("M0,0 Z");
    });
  });

  describe("台紙から持ち出していない問題の場合", () => {
    const squareShape = findZukanPieceShape(17, 300, 300, 14);

    test("これから開く台紙ではまる枠の形を返すこと", () => {
      const path = getZukanPlacedPiecePath(place);

      expect(path).toBe(getZukanPiecePath(squareShape));
    });
  });
});
