import { animateLineConnectNotice } from "@/games/line-connect/ui/board/animate-notice";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

const svgNamespace = "http://www.w3.org/2000/svg";

const parts = {
  heldHead: { [lineConnectFigureParts.heldHead]: "0" },
  blockedButton: {
    [lineConnectFigureParts.terminal]: "3",
    [lineConnectFigureParts.terminalLine]: "1",
  },
  partnerButton: {
    [lineConnectFigureParts.terminal]: "9",
    [lineConnectFigureParts.terminalLine]: "1",
  },
  otherButton: {
    [lineConnectFigureParts.terminal]: "5",
    [lineConnectFigureParts.terminalLine]: "0",
  },
  refusalRing: { [lineConnectFigureParts.refusalRing]: "3" },
  unreachedMark: { [lineConnectFigureParts.unreachedMark]: "7" },
  connectedThread: { [lineConnectFigureParts.connectedThread]: "1" },
  connectedStitches: { [lineConnectFigureParts.connectedStitches]: "1" },
  finishedCloth: { [lineConnectFigureParts.finishedCloth]: "1" },
  leftoverCell: { [lineConnectFigureParts.leftoverCell]: "8" },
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
      "ほかの丸へ進めなかったとき、その組の両方のボタンと、丸のまわりに広がる輪",
      { change: "blocked", cell: 3, reason: "other-terminal" },
      ["blockedButton", "partnerButton", "refusalRing"],
    ],
    [
      "盤面の外へ進めなかったとき、先端",
      { change: "blocked", cell: null, reason: "outside-board" },
      ["heldHead", "refusalRing"],
    ],
    [
      "離れたマスへ届かなかったとき、先端とそのマス",
      { change: "blocked", cell: 7, reason: "not-adjacent" },
      ["heldHead", "refusalRing", "unreachedMark"],
    ],
    [
      "しつけ糸が線へ入れなかったとき、先端とそのマス",
      { change: "blocked", cell: 7, reason: "stitched-line" },
      ["heldHead", "refusalRing", "unreachedMark"],
    ],
    [
      "つながったとき、その線の帯と布と両端のボタン、余りの印",
      { change: "connected", line: 1 },
      [
        "connectedThread",
        "connectedStitches",
        "finishedCloth",
        "blockedButton",
        "partnerButton",
        "leftoverCell",
      ],
    ],
    [
      "離す前から見せていた姿でつながったとき、帯と両端のボタン、余りの印だけ",
      { change: "connected", line: 1, previewed: true },
      ["connectedThread", "blockedButton", "partnerButton", "leftoverCell"],
    ],
    ["延びたとき、無し", { change: "extended", line: 1, head: 7 }, []],
  ] as const;

  test.each(cases)("%sを動かすこと", (_, notice, expected) => {
    animateLineConnectNotice(figure, notice);

    expect(animatedParts).toEqual(expected);
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    const reducedCases = [
      [
        "ほかの丸へ進めなかったとき、輪を出して消すだけにする",
        { change: "blocked", cell: 3, reason: "other-terminal" },
        ["refusalRing"],
      ],
      ["つながったとき、動かさない", { change: "connected", line: 1 }, []],
    ] as const;

    test.each(reducedCases)("%sこと", (_, notice, expected) => {
      animateLineConnectNotice(figure, notice);

      expect(animatedParts).toEqual(expected);
    });
  });
});
