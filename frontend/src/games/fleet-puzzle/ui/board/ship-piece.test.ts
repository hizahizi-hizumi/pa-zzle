import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

describe("getShipPiece", () => {
  const cases = [
    ["1マスの船", "single", [], { kind: "gunboat" }],
    ["左端", "left", ["right"], { kind: "bow", rotation: 0 }],
    ["上端", "top", [], { kind: "bow", rotation: 90 }],
    ["右端", "right", ["left"], { kind: "stern", rotation: 0 }],
    ["下端", "bottom", ["up"], { kind: "stern", rotation: 90 }],
    ["向きの分からない途中", "middle", [], { kind: "block" }],
    ["横に続く途中", "middle", ["right"], { kind: "body", rotation: 0 }],
    ["縦に続く途中", "middle", ["up"], { kind: "body", rotation: 90 }],
    [
      "曲がった船",
      "bent",
      ["left", "down"],
      { kind: "bent", armRotations: [0, 270] },
    ],
    [
      "縦と横の両方へ続く途中",
      "middle",
      ["right", "up"],
      { kind: "bent", armRotations: [180, 90] },
    ],
  ] as const;

  test.each(cases)(
    "%s を描く形を返すこと",
    (_, shape, connectedSides, expected) => {
      const result = getShipPiece({ shape, connectedSides });

      expect(result).toEqual(expected);
    },
  );
});
