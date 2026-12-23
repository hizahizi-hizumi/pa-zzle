import {
  copyHandedZukanSheet,
  handOverZukanSheet,
} from "@/features/zukan/ui/zukan-sheet-handover";
import type { ZukanSheetDrawing } from "@/features/zukan/ui/zukan-sheet-preview";

describe("copyHandedZukanSheet", () => {
  const drawing: ZukanSheetDrawing = {
    statuses: ["perfect", "attempted", "good", "clear"],
    columnCount: 2,
  };
  const picture = { width: 200, height: 100 } as ImageBitmap;
  const drawImage = vi.fn();
  const board = document.createElement("canvas");
  const patch = document.createElement("canvas");

  beforeEach(() => {
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => ({ drawImage });
        transferToImageBitmap = () => picture;
      },
    );
    handOverZukanSheet({
      drawing,
      parts: [
        { canvas: board, left: 0, top: 0, width: 1, height: 1 },
        { canvas: patch, left: 0.5, top: 0.25, width: 0.5, height: 0.5 },
      ],
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe("渡された台紙と同じ中身の場合", () => {
    const same = { ...drawing, statuses: [...drawing.statuses] };

    test("重ねた絵も含めて、頼まれた大きさに写すこと", () => {
      const copied = copyHandedZukanSheet(same, 200, 100);

      expect(copied).toBe(picture);
      expect(drawImage.mock.calls).toEqual([
        [board, 0, 0, 200, 100],
        [patch, 100, 25, 100, 50],
      ]);
    });
  });

  describe("渡された台紙と中身が違う場合", () => {
    test.each<[string, ZukanSheetDrawing]>([
      [
        "状態の違う問題がある",
        { ...drawing, statuses: ["perfect", "good", "good", "clear"] },
      ],
      ["列の数が違う", { ...drawing, columnCount: 4 }],
      [
        "絞り込みで分けた",
        {
          ...drawing,
          placement: { offset: 0, matchedCount: 4, problemCount: 9 },
        },
      ],
    ])("%s台紙には写さないこと", (_, other) => {
      const copied = copyHandedZukanSheet(other, 200, 100);

      expect(copied).toBeNull();
    });
  });
});
