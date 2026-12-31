import { animateLineConnectNotice } from "@/games/line-connect/ui/board/animate-notice";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

const board = { width: 5 };

const svgNamespace = "http://www.w3.org/2000/svg";

const parts = {
  heldHead: { [lineConnectFigureParts.heldHead]: "2" },
  heldTerminal: {
    [lineConnectFigureParts.terminal]: "2",
  },
  blockedTerminal: {
    [lineConnectFigureParts.terminal]: "3",
  },
  refusedTerminal: { [lineConnectFigureParts.refusedTerminal]: "3" },
  unreachedMark: { [lineConnectFigureParts.unreachedMark]: "7" },
};

describe("animateLineConnectNotice", () => {
  const animatedParts: string[] = [];
  let figure: SVGSVGElement;

  beforeEach(() => {
    animatedParts.length = 0;
    figure = document.createElementNS(svgNamespace, "svg");
    for (const [name, attributes] of Object.entries(parts)) {
      const part = document.createElementNS(svgNamespace, "g");
      for (const [attribute, value] of Object.entries(attributes)) {
        part.setAttribute(attribute, value);
      }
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
    [
      "ほかの丸へ進めなかったとき、握っている丸と、進めなかった丸の塗り",
      { change: "blocked", cell: 3, reason: "other-terminal" },
      ["heldHead", "heldTerminal", "refusedTerminal"],
    ],
    [
      "盤面の外へ進めなかったとき、先端",
      { change: "blocked", cell: null, reason: "outside-board" },
      ["heldHead", "heldTerminal"],
    ],
    [
      "離れたマスへ届かなかったとき、先端とそのマス",
      { change: "blocked", cell: 7, reason: "not-adjacent" },
      ["heldHead", "heldTerminal", "unreachedMark"],
    ],
    [
      "下書きの線が線へ入れなかったとき、先端とそのマス",
      { change: "blocked", cell: 7, reason: "stitched-line" },
      ["heldHead", "heldTerminal", "unreachedMark"],
    ],
    ["つながったとき、無し", { change: "connected", line: 1 }, []],
    ["ほかの線を切ったとき、無し", { change: "cut", line: 0, head: 7 }, []],
    ["延びたとき、無し", { change: "extended", line: 1, head: 7 }, []],
  ] as const;

  test.each(cases)("%sを動かすこと", (_, notice, expected) => {
    animateLineConnectNotice(figure, board, notice);

    expect(animatedParts).toEqual(expected);
  });

  const directionCases = [
    ["右隣の丸へ進めなかったとき、右", 3, "other-terminal", "5px 0px"],
    ["下のマスへ届かなかったとき、下", 12, "not-adjacent", "0px 5px"],
    ["盤面の外へ進めなかったとき、横", null, "outside-board", "5px 0px"],
  ] as const;

  test.each(directionCases)(
    "%sへ1回だけ寄せること",
    (_, cell, reason, expected) => {
      animateLineConnectNotice(figure, board, {
        change: "blocked",
        cell,
        reason,
      });
      const held = figure.querySelector(`[${lineConnectFigureParts.heldHead}]`);
      const [keyframes] = vi.mocked(held!.animate).mock.calls[0]!;

      expect(
        (keyframes as Keyframe[]).map(({ translate }) => translate),
      ).toEqual(["0px 0px", expected, "0px 0px"]);
    },
  );

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    const reducedCases = [
      [
        "ほかの丸へ進めなかったとき、丸の塗りを出して消すだけにする",
        { change: "blocked", cell: 3, reason: "other-terminal" },
        ["refusedTerminal"],
      ],
      ["つながったとき、動かさない", { change: "connected", line: 1 }, []],
    ] as const;

    test.each(reducedCases)("%sこと", (_, notice, expected) => {
      animateLineConnectNotice(figure, board, notice);

      expect(animatedParts).toEqual(expected);
    });
  });
});
