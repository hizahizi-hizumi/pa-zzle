import { animateLineConnectNotice } from "@/games/line-connect/ui/board/animate-notice";
import {
  LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE,
  LINE_CONNECT_PART_CELL_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";

const cut = { line: 2, route: [6, 7, 8], brokenCells: [7] };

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
  tighteningThread: { [lineConnectFigureParts.tighteningThread]: "1" },
  finishedCloth: { [lineConnectFigureParts.finishedCloth]: "1" },
  cutLine: { [lineConnectFigureParts.unravelingLine]: "2" },
  cutCloth: {
    [lineConnectFigureParts.unravelingCloth]: "2",
    [LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE]: "1",
  },
  cutStitches: {
    [lineConnectFigureParts.unravelingStitches]: "2",
    [LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE]: "-1",
  },
  uncutLine: { [lineConnectFigureParts.unravelingLine]: "3" },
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
      "つながったとき、その線の縫い目と布と両端のボタン、余りの印",
      { change: "connected", line: 1 },
      [
        "tighteningThread",
        "connectedStitches",
        "connectedThread",
        "finishedCloth",
        "blockedButton",
        "partnerButton",
        "leftoverCell",
      ],
    ],
    [
      "離す前から見せていた姿でつながったとき、縫い目と両端のボタン、余りの印だけ",
      { change: "connected", line: 1, previewed: true },
      ["connectedStitches", "blockedButton", "partnerButton", "leftoverCell"],
    ],
    [
      "ほかの線を切ったとき、切れた線のほどける縫い目と布",
      { change: "cut", cuts: [cut], line: 0, head: 7 },
      ["cutLine", "cutCloth", "cutStitches"],
    ],
    [
      "離す前につながった姿を見せ始めたとき、その線の縫い目と布",
      { change: "extended", line: 1, head: 9, previewedFrom: 8 },
      [
        "tighteningThread",
        "connectedStitches",
        "connectedThread",
        "finishedCloth",
      ],
    ],
    ["延びたとき、無し", { change: "extended", line: 1, head: 7 }, []],
  ] as const;

  test.each(cases)("%sを動かすこと", (_, notice, expected) => {
    animateLineConnectNotice(figure, notice);

    expect(animatedParts).toEqual(expected);
  });

  describe("線の途中でつないだ場合", () => {
    const delays = new Map<number, number>();

    beforeEach(() => {
      delays.clear();
      for (const cell of [4, 5, 6, 7]) {
        const stitches = document.createElementNS(svgNamespace, "path");
        stitches.setAttribute(lineConnectFigureParts.connectedStitches, "0");
        stitches.setAttribute(LINE_CONNECT_PART_CELL_ATTRIBUTE, String(cell));
        stitches.animate = vi.fn(function recordDelay(_keyframes, timing) {
          delays.set(
            cell,
            Number((timing as KeyframeAnimationOptions).delay ?? 0),
          );
          return {} as Animation;
        });
        figure.append(stitches);
      }
    });

    test("つないだ先端から離れるマスほど、遅れて締まること", () => {
      animateLineConnectNotice(figure, {
        change: "connected",
        line: 0,
        from: 6,
      });
      const cells = [...delays]
        .toSorted(([, left], [, right]) => left - right)
        .map(([cell]) => cell);

      expect(cells[0]).toBe(6);
      expect(cells.at(-1)).toBe(4);
      expect(delays.get(5)).toBe(delays.get(7));
    });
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
      [
        "ほかの線を切ったとき、動かさない",
        { change: "cut", cuts: [cut], line: 0, head: 7 },
        [],
      ],
    ] as const;

    test.each(reducedCases)("%sこと", (_, notice, expected) => {
      animateLineConnectNotice(figure, notice);

      expect(animatedParts).toEqual(expected);
    });
  });
});
