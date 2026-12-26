import {
  getNanpureCellToneClassName,
  nanpureCellToneClassNames,
} from "@/games/nanpure/ui/board/nanpure-cell-tone";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const conflictingEntry = {
  value: 5,
  clue: false,
  selected: false,
  sameUnitAsSelected: false,
  sameDigitAsSelected: false,
  mistake: true,
  conflict: true,
} as const;
const conflictingClue = {
  ...conflictingEntry,
  clue: true,
  mistake: false,
} as const;

function listToneClassNames(
  cell: Parameters<typeof getNanpureCellToneClassName>[0],
): string[] {
  return getNanpureCellToneClassName(cell).split(" ");
}

describe("getNanpureCellToneClassName", () => {
  test("ほかと重なった入れた数字を、赤い面の白い字にすること", () => {
    expect(listToneClassNames(conflictingEntry)).toEqual(
      expect.arrayContaining(["text-play-touch", "bg-play-wrong"]),
    );
  });

  test("ほかと重なった最初からある数字は、面を塗らずに字だけを赤くすること", () => {
    const classNames = listToneClassNames(conflictingClue);

    expect(classNames).toContain("text-play-wrong");
    expect(classNames).not.toContain("bg-play-wrong");
  });

  test("選んだ数字と重なった最初からある数字に、同じ数字の面を重ねないこと", () => {
    const classNames = listToneClassNames({
      ...conflictingClue,
      sameUnitAsSelected: true,
      sameDigitAsSelected: true,
    });

    expect(classNames).toContain("bg-play-related");
    expect(classNames).not.toContain("bg-play-selected");
  });

  test("どこにも重ならない誤りを、重なりと違う面にすること", () => {
    const classNames = listToneClassNames({
      ...conflictingEntry,
      conflict: false,
    });

    expect(classNames).toContain("text-play-wrong");
    expect(classNames).not.toContain("bg-play-wrong");
  });

  test("選んだ間違いのマスを、赤い面のまま選択の輪郭で囲むこと", () => {
    const className = getNanpureCellToneClassName({
      ...conflictingEntry,
      selected: true,
    });

    expect(className).toContain("bg-play-wrong");
    expect(className).toContain(nanpureCellToneClassNames.selectedWrong);
  });
});

describe("ナンプレの色", () => {
  const { getContrastRatio, getContrastRatioAcrossSplit } =
    createPlayColorMeter(nanpureGroundDesign);
  const ground = "var(--play-ground-color)";
  const related = "var(--play-related)";
  const selected = "var(--play-selected)";
  const own = "var(--play-own-color)";
  const given = "var(--play-given)";
  const memo = "var(--play-memo)";
  const wrong = "var(--play-wrong)";

  test.each([
    ["同じ行・列・ブロックの面と背景", related, ground],
    ["同じ数字の面と、同じ行・列・ブロックの面", selected, related],
  ])("%sを見分けられること", (_, face, base) => {
    expect(getContrastRatio(face, base)).toBeGreaterThanOrEqual(1.26);
  });

  test("境目の明るい側の塗ったマスと、濃い側の何も無いマスを見分けられること", () => {
    expect(getContrastRatioAcrossSplit(related, ground)).toBeGreaterThanOrEqual(
      1.1,
    );
  });

  test.each([
    ["入れた数字", own, related, 3],
    ["選んだ面の上の入れた数字", "var(--play-own-on-selected)", selected, 3],
    ["メモ", memo, related, 4],
    [
      "選んでいない数字のメモ",
      "color-mix(in oklab, var(--play-given) 72%, transparent)",
      ground,
      4,
    ],
    ["重なった最初からある数字", wrong, related, 3],
    [
      "選んだ面の上の、重なった最初からある数字",
      "color-mix(in oklab, var(--play-wrong) 75%, black)",
      selected,
      3,
    ],
    [
      "どこにも重ならない誤り",
      wrong,
      "color-mix(in oklab, var(--play-wrong) 18%, var(--play-touch))",
      3,
    ],
  ])("%sを読めること", (_, text, face, minimum) => {
    expect(getContrastRatio(text, face)).toBeGreaterThanOrEqual(minimum);
  });

  test("最初からある数字と入れた数字を、明るさでも見分けられること", () => {
    expect(getContrastRatio(own, given)).toBeGreaterThanOrEqual(1.8);
  });
});
