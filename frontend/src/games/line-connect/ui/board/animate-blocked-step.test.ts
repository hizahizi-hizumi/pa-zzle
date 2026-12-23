import { animateBlockedStep } from "@/games/line-connect/ui/board/animate-blocked-step";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/LineConnectFigure";

const parts = {
  terminal: [lineConnectFigureParts.terminal, "3"],
  heldHead: [lineConnectFigureParts.heldHead, "0"],
  unreachedMark: [lineConnectFigureParts.unreachedMark, "7"],
} as const;

describe("animateBlockedStep", () => {
  const animatedParts: string[] = [];
  let figure: SVGSVGElement;

  beforeEach(() => {
    animatedParts.length = 0;
    const svgNamespace = "http://www.w3.org/2000/svg";
    figure = document.createElementNS(svgNamespace, "svg");
    for (const [name, [attribute, value]] of Object.entries(parts)) {
      const part = document.createElementNS(svgNamespace, "g");
      part.setAttribute(attribute, value);
      part.animate = vi.fn(function recordPart() {
        animatedParts.push(name);
        return {} as Animation;
      });
      figure.append(part);
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const cases = [
    ["ほかの丸", { cell: 3, reason: "other-terminal" }, ["terminal"]],
    ["盤面の外", { cell: null, reason: "outside-board" }, ["heldHead"]],
    ["自分の線", { cell: 5, reason: "own-line" }, ["heldHead"]],
    [
      "離れたマス",
      { cell: 7, reason: "not-adjacent" },
      ["heldHead", "unreachedMark"],
    ],
  ] as const;

  test.each(cases)(
    "%sへ進めないことを、盤面の部品の動きで返すこと",
    (_, blockedStep, expected) => {
      animateBlockedStep(figure, blockedStep);

      expect(animatedParts).toEqual(expected);
    },
  );

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    test("揺らさずに、離れたマスの色だけを変えること", () => {
      animateBlockedStep(figure, { cell: 7, reason: "not-adjacent" });

      expect(animatedParts).toEqual(["unreachedMark"]);
    });
  });
});
