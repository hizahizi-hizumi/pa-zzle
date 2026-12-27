import {
  animateLineConnectLeftoverText,
  animateLineConnectNotice,
} from "@/games/line-connect/ui/board/animate-notice";
import {
  LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE,
  LINE_CONNECT_THREAD_LAYER_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";

const cut = { line: 2, route: [6, 7, 8], brokenCells: [7] };

const svgNamespace = "http://www.w3.org/2000/svg";

const parts = {
  heldHead: { [lineConnectFigureParts.heldHead]: "0" },
  blockedTerminal: {
    [lineConnectFigureParts.terminal]: "3",
    [lineConnectFigureParts.terminalLine]: "1",
  },
  partnerTerminal: {
    [lineConnectFigureParts.terminal]: "9",
    [lineConnectFigureParts.terminalLine]: "1",
  },
  otherTerminal: {
    [lineConnectFigureParts.terminal]: "5",
    [lineConnectFigureParts.terminalLine]: "0",
  },
  refusedTerminal: { [lineConnectFigureParts.refusedTerminal]: "3" },
  unreachedMark: { [lineConnectFigureParts.unreachedMark]: "7" },
  thinThread: {
    [lineConnectFigureParts.connectedThread]: "1",
    [LINE_CONNECT_THREAD_LAYER_ATTRIBUTE]: "0",
  },
  thickThread: {
    [lineConnectFigureParts.connectedThread]: "1",
    [LINE_CONNECT_THREAD_LAYER_ATTRIBUTE]: "4",
  },
  tighteningThread: { [lineConnectFigureParts.tighteningThread]: "1" },
  cutLine: { [lineConnectFigureParts.unravelingLine]: "2" },
  cutThread: {
    [lineConnectFigureParts.unravelingThread]: "2",
    [LINE_CONNECT_THREAD_LAYER_ATTRIBUTE]: "0",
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
      "ほかの丸へ進めなかったとき、その組の両方の丸と、丸の塗り",
      { change: "blocked", cell: 3, reason: "other-terminal" },
      ["blockedTerminal", "partnerTerminal", "refusedTerminal"],
    ],
    [
      "盤面の外へ進めなかったとき、先端",
      { change: "blocked", cell: null, reason: "outside-board" },
      ["heldHead"],
    ],
    [
      "離れたマスへ届かなかったとき、先端とそのマス",
      { change: "blocked", cell: 7, reason: "not-adjacent" },
      ["heldHead", "unreachedMark"],
    ],
    [
      "下書きの線が線へ入れなかったとき、先端とそのマス",
      { change: "blocked", cell: 7, reason: "stitched-line" },
      ["heldHead", "unreachedMark"],
    ],
    [
      "つながったとき、その線の細い姿と太い姿、両端の丸、余りの印",
      { change: "connected", line: 1 },
      [
        "tighteningThread",
        "thinThread",
        "thickThread",
        "blockedTerminal",
        "partnerTerminal",
        "leftoverCell",
      ],
    ],
    [
      "離す前から見せていた姿でつながったとき、線と両端の丸、余りの印だけ",
      { change: "connected", line: 1, previewed: true },
      ["thickThread", "blockedTerminal", "partnerTerminal", "leftoverCell"],
    ],
    [
      "ほかの線を切ったとき、切れる前の太い線",
      { change: "cut", cuts: [cut], line: 0, head: 7 },
      ["cutLine", "cutThread"],
    ],
    [
      "離す前につながった姿を見せ始めたとき、その線の細い姿と太い姿",
      { change: "extended", line: 1, head: 9, previewedFrom: 8 },
      ["tighteningThread", "thinThread", "thickThread"],
    ],
    ["延びたとき、無し", { change: "extended", line: 1, head: 7 }, []],
  ] as const;

  test.each(cases)("%sを動かすこと", (_, notice, expected) => {
    animateLineConnectNotice(figure, notice);

    expect(animatedParts).toEqual(expected);
  });

  describe("線の途中でつないだ場合", () => {
    let startOffset: string | undefined;

    beforeEach(() => {
      const line = document.createElementNS(svgNamespace, "g");
      line.setAttribute(LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE, "4-5-6-7-8");
      const thread = document.createElementNS(svgNamespace, "path");
      thread.setAttribute(lineConnectFigureParts.connectedThread, "0");
      thread.animate = vi.fn(function recordStart(keyframes) {
        startOffset = String((keyframes as Keyframe[])[0]?.strokeDashoffset);
        return {} as Animation;
      });
      line.append(thread);
      figure.append(line);
    });

    test("つないだ先端の所から太くすること", () => {
      animateLineConnectNotice(figure, {
        change: "connected",
        line: 0,
        from: 5,
      });

      expect(startOffset).toBe("-0.25");
    });
  });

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

describe("animateLineConnectLeftoverText", () => {
  const cases = [
    ["つながったとき、文を動かす", { change: "connected", line: 1 }, 1],
    [
      "進めなかったとき、文を動かさない",
      { change: "blocked", cell: 7, reason: "not-adjacent" },
      0,
    ],
  ] as const;

  test.each(cases)("%sこと", (_, notice, expected) => {
    const text = document.createElement("p");
    const animate = vi.fn();
    text.animate = animate;

    animateLineConnectLeftoverText(text, notice);

    expect(animate).toHaveBeenCalledTimes(expected);
  });
});
