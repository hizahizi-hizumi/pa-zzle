import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { listNumberSnakeLinks } from "@/games/number-snake/puzzle/rules";
import { animatePlacement } from "@/games/number-snake/ui/board/NumberSnakeBoard/animate-placement";

function createFigure(rows: readonly string[]) {
  const numbers = parseNumberSnakeNumbers(rows);
  return { numbers, links: listNumberSnakeLinks(rows.length, numbers) };
}

describe("animatePlacement", () => {
  const animate = vi.fn<(keyframes: Keyframe[]) => void>();
  const boardElement = document.createElement("div");

  /** 伸ばし始めの、破線をずらす量。線は小さい数字の側から始まる。 */
  function listGrowthStarts() {
    return animate.mock.contexts.map((element, call) => {
      const [first] = animate.mock.calls[call]?.[0] ?? [];
      return [(element as HTMLElement).dataset.link, first?.strokeDashoffset];
    });
  }

  beforeEach(() => {
    animate.mockClear();
    Object.assign(Element.prototype, { animate });
    boardElement.innerHTML =
      '<i data-link="1"></i><i data-link="2"></i><i data-link="3"></i>';
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  const cases = [
    [
      "間に置くと、前後の線を、置いた数字の側から",
      ["1 . 3", ". 4 .", ". . 9"],
      ["1 2 3", ". 4 .", ". . 9"],
      [
        ["1", -1],
        ["2", 1],
      ],
    ],
    [
      "続けて2つ置くと、新しくつながった線を全部",
      ["1 . .", ". 4 .", ". . 9"],
      ["1 2 3", ". 4 .", ". . 9"],
      [
        ["1", -1],
        ["2", 1],
        ["3", 1],
      ],
    ],
  ] as const;

  test.each(cases)("%s伸ばすこと", (_, before, after, expected) => {
    animatePlacement(
      boardElement,
      3,
      createFigure(before),
      createFigure(after),
    );
    const starts = listGrowthStarts();

    expect(starts).toEqual(expected);
  });

  const connected = createFigure(["1 2 3", ". 4 .", ". . 9"]);
  const removed = createFigure(["1 . 3", ". 4 .", ". . 9"]);

  test("数字を外すと、何も動かさないこと", () => {
    animatePlacement(boardElement, 3, connected, removed);

    expect(animate).not.toHaveBeenCalled();
  });
});
