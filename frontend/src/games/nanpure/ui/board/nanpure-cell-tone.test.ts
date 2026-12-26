import {
  getNanpureCellToneClassName,
  nanpureCellToneClassNames,
} from "@/games/nanpure/ui/board/nanpure-cell-tone";

describe("getNanpureCellToneClassName", () => {
  const conflictingCell = {
    value: 5,
    clue: false,
    selected: false,
    sameUnitAsSelected: false,
    sameDigitAsSelected: false,
    mistake: true,
    conflict: true,
  } as const;

  test.each([
    ["入れた数字", conflictingCell],
    ["最初からある数字", { ...conflictingCell, clue: true, mistake: false }],
  ])("ほかと重なった%sを、赤い字と赤い面にすること", (_name, cell) => {
    const classNames = getNanpureCellToneClassName(cell).split(" ");

    expect(classNames).toEqual(
      expect.arrayContaining(["text-play-wrong", "bg-play-wrong-face"]),
    );
  });

  test("選んだ間違いのマスを、赤い面のまま選択の輪郭で囲むこと", () => {
    const className = getNanpureCellToneClassName({
      ...conflictingCell,
      selected: true,
    });

    expect(className).toContain("bg-play-wrong-face");
    expect(className).toContain(nanpureCellToneClassNames.selectedWrong);
  });
});
