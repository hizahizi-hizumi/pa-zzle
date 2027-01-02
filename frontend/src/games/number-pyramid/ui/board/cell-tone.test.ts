import { getNumberPyramidCellToneClassName } from "@/games/number-pyramid/ui/board/cell-tone";

describe("getNumberPyramidCellToneClassName", () => {
  const cases = [
    ["自分で入れた数は、面を塗る", "entered", true],
    ["最初からある数は、面を塗らない", "clue", false],
    ["足し算で埋まった数は、面を塗らない", "sum", false],
  ] as const;

  test.each(cases)("合わない所の%sこと", (_, source, filled) => {
    const classNames = getNumberPyramidCellToneClassName({
      source,
      selected: false,
      violating: true,
    }).split(" ");
    const fillsFace = classNames.includes("bg-play-wrong");

    expect(fillsFace).toBe(filled);
  });
});
