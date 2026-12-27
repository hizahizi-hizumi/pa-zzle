import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  emptyColumnExamples,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  foundationRunExample,
  moveOperationExample,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  stackDestinationExample,
  stockDrawExample,
  stockPreviewExample,
  stockRecycleExample,
  stockWhileSelectedExample,
  wasteTopExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  _private,
  TouchableExample,
  type TouchableExampleCaption,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample";
import {
  createSolitaireExampleBoard,
  pressSolitaireExamplePile,
  type SolitaireExampleBoard,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/example-board";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

const animated: HTMLElement[] = [];

beforeEach(() => {
  animated.length = 0;
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value(this: HTMLElement) {
      animated.push(this);
      return {
        finished: new Promise<void>(() => undefined),
        finish() {},
        cancel() {},
      } as unknown as Animation;
    },
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
});

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  vi.unstubAllGlobals();
});

const placeCaption = {
  kind: "verdict",
  labels: { allowed: "置ける", disallowed: "置けない" },
  movedLabels: { allowed: "置けた", disallowed: "置けない" },
  teaches: [],
} as const satisfies TouchableExampleCaption;

const emptyColumnCaption = {
  kind: "verdict",
  labels: { allowed: "置ける", disallowed: "置けない" },
  movedLabels: { allowed: "置けた", disallowed: "置けない" },
  teaches: ["bottom-king"],
} as const satisfies TouchableExampleCaption;

const carryCaption = {
  kind: "verdict",
  labels: { allowed: "運べる", disallowed: "運べない" },
  movedLabels: { allowed: "運べた", disallowed: "運べない" },
  teaches: ["rank"],
} as const satisfies TouchableExampleCaption;

function column(columnIndex: number): SolitairePile {
  return { pile: "column", columnIndex };
}

const stock = { pile: "stock" } as const satisfies SolitairePile;
const waste = { pile: "waste" } as const satisfies SolitairePile;

function pressAll(
  example: SolitaireHowToPlayExample,
  piles: readonly SolitairePile[],
): SolitaireExampleBoard {
  return piles.reduce(
    (board, pile) => pressSolitaireExamplePile(board, pile, example).board,
    createSolitaireExampleBoard(example),
  );
}

function getPile(name: RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

function getPairPile(name: RegExp, index: number): HTMLElement {
  return screen.getAllByRole("button", { name })[index]!;
}

function readShownCaptions(): string[] {
  return [
    ...document.querySelectorAll<HTMLElement>(
      '[data-how-to-play-caption-layer]:not([aria-hidden="true"])',
    ),
  ].map((layer) => layer.textContent ?? "");
}

function readHintedPiles(): (string | null)[] {
  return [...document.querySelectorAll("[data-hinted-pile]")].map((hint) =>
    hint.getAttribute("data-hinted-pile"),
  );
}

function readLandingPreviews(): (string | null)[] {
  return [...document.querySelectorAll("[data-landing-preview]")].map(
    (preview) => preview.getAttribute("data-landing-preview"),
  );
}

function readHintedColumns(): (string | null)[] {
  return [...document.querySelectorAll("[data-hinted-column]")].map((hint) =>
    hint.getAttribute("data-hinted-column"),
  );
}

function readVerdictReasons(): string[] {
  return [
    ...document.querySelectorAll<HTMLElement>(
      "[data-how-to-play-verdict-reason]",
    ),
  ].map((reason) => reason.textContent ?? "");
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function getResetButton(): HTMLElement {
  return screen.getByRole("button", { name: "例を元に戻す" });
}

function getStockPreviewButton(): HTMLElement {
  return screen.getByRole("button", { name: "山札の中身を見る" });
}

function isResetEnabled(): boolean {
  return !getResetButton().hasAttribute("disabled");
}

function readColumnAnswers(): (string | null)[] {
  return screen.getAllByText(/^列\d: /).map((answer) => answer.textContent);
}

function readShownColumnReasons(): string[] {
  return screen
    .getAllByText(/^・/, { exact: false })
    .filter((reason) => reason.closest('[aria-hidden="true"]') === null)
    .map((reason) => reason.parentElement?.textContent ?? "");
}

describe("列に重ねる例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={stackDestinationExample}
          caption={{ kind: "columns" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前から、いちばん手前の札で比べた列ごとの置けるかと置けないわけを添えること", () => {
    const answers = readColumnAnswers();
    const reasons = readShownColumnReasons();

    expect(answers).toEqual(["列2: 置けない", "列3: 置ける", "列4: 置けない"]);
    expect(reasons).toEqual(["・同じ色", "・数違い"]);
  });

  test("最初は置き先の列に手がかりを付けること", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["column"]);
  });

  test("置けない列を押すと、選んだ札を当てて戻し、答えとわけを残して手がかりを消し、元に戻すボタンは使えないままにすること", () => {
    fireEvent.click(getPile(/^列2、/));

    expect(animated.length).toBeGreaterThan(0);
    expect(readShownColumnReasons()).toEqual(["・同じ色", "・数違い"]);
    expect(readHintedPiles()).toEqual([]);
    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("true");
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
    expect(isResetEnabled()).toBe(false);
  });

  test("置ける列を押すと、札を移して置いた列に置けたと添え、手がかりを消し、元に戻すボタンを使えるようにすること", () => {
    fireEvent.click(getPile(/^列3、/));

    expect(getPile(/^列3、/).getAttribute("aria-label")).toBe("列3、♦Q ♠8 ♥7");
    expect(screen.getByText("列3: 置けた")).toBeTruthy();
    expect(animated.length).toBeGreaterThan(0);
    expect(listPlayedSounds()).toEqual(["card-placed"]);
    expect(readHintedPiles()).toEqual([]);
    expect(isResetEnabled()).toBe(true);
  });

  test("選んでいる札をもう一度押すと、音を鳴らさずに選ぶのをやめること", () => {
    fireEvent.click(getPile(/^列1、/));

    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("false");
    expect(listPlayedSounds()).toEqual([]);
  });
});

describe("空いた列の対の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={emptyColumnExamples[0]}
          caption={emptyColumnCaption}
        />
        <TouchableExample
          example={emptyColumnExamples[1]}
          caption={emptyColumnCaption}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前は、K から始まる並びは置けて、いちばん奥の K から始まる列は置けないわけを添えること", () => {
    const captions = readShownCaptions();
    const reasons = readVerdictReasons();

    expect(captions).toEqual(["置ける", "置けない"]);
    expect(reasons).toEqual(["・奥のK"]);
  });

  test("置ける例の空いた列にだけ手がかりを付け、置けない例には付けないこと", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["column"]);
  });

  test("置ける例の空いた列を押すと、並びを動かして置けたと言い、並びの音を重ね、手がかりを消すこと", () => {
    fireEvent.click(getPairPile(/^列2、空/, 0));

    expect(getPairPile(/^列2、/, 0).getAttribute("aria-label")).toBe(
      "列2、♥K ♠Q",
    );
    expect(readShownCaptions()).toEqual(["置けた", "置けない"]);
    expect(listPlayedSounds()).toEqual(["cards-slid", "card-placed"]);
    expect(readHintedPiles()).toEqual([]);
  });

  test("置けない例の空いた列を押すと、当てて戻し、置けない音を鳴らし、判定とわけを残すこと", () => {
    fireEvent.click(getPairPile(/^列2、空/, 1));

    expect(animated.length).toBeGreaterThan(0);
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
    expect(readShownCaptions()).toEqual(["置ける", "置けない"]);
    expect(readVerdictReasons()).toEqual(["・奥のK"]);
  });
});

describe("何も選ばずに空いた列を押す例の場合", () => {
  const [emptyColumnExample] = emptyColumnExamples;
  const unselectedExample = {
    state: emptyColumnExample.state,
    layout: emptyColumnExample.layout,
    columnCardCapacity: emptyColumnExample.columnCardCapacity,
    presses: [column(0), column(1)],
  } as const satisfies SolitaireHowToPlayExample;

  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={unselectedExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("空いた列を押すと、本番と同じく列を揺らし、置けない音を鳴らすこと", () => {
    fireEvent.click(getPile(/^列2、空/));
    const emptyColumn = getPile(/^列2、空/);
    const sounds = listPlayedSounds();

    expect(animated).toContain(emptyColumn);
    expect(sounds).toEqual(["placement-rejected"]);
  });
});

describe("組札の順の対の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={foundationOrderExamples[0]}
          caption={carryCaption}
        />
        <TouchableExample
          example={foundationOrderExamples[1]}
          caption={carryCaption}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前は、運べる手と運べない手を本番の判定で判定し、運べない手に数違いのわけを添えること", () => {
    const captions = readShownCaptions();
    const reasons = readVerdictReasons();

    expect(captions).toEqual(["運べる", "運べない"]);
    expect(reasons).toEqual(["・数違い"]);
  });

  test("例が使う空の組札だけを並べ、本番と同じくマークの跡を見せること", () => {
    const foundations = screen
      .getAllByRole("button", { name: /の組札、/ })
      .map((pile) => pile.getAttribute("aria-label"));
    const marks = [...document.querySelectorAll("[data-suit-mark]")]
      .filter((mark) => mark.closest("[aria-label^='♥の組札']") !== null)
      .map((mark) => mark.getAttribute("data-suit-mark"));

    expect(foundations).toEqual(["♥の組札、なし", "♥の組札、なし"]);
    expect(marks).toEqual(["hearts", "hearts"]);
  });

  test("運べる例の組札にだけ手がかりを付けること", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["foundation"]);
  });

  test("運べる手を運ぶと運べたと言い、組札へ運ぶ音を鳴らすこと", () => {
    fireEvent.click(getPairPile(/^♥の組札、/, 0));

    expect(readShownCaptions()).toEqual(["運べた", "運べない"]);
    expect(listPlayedSounds()).toEqual(["card-founded-1"]);
  });

  test("運べない手を運ぼうとすると、当てて戻し、置けない音を鳴らし、判定とわけを残すこと", () => {
    fireEvent.click(getPairPile(/^♥の組札、/, 1));

    expect(animated.length).toBeGreaterThan(0);
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
    expect(readShownCaptions()).toEqual(["運べる", "運べない"]);
    expect(readVerdictReasons()).toEqual(["・数違い"]);
    expect(readHintedPiles()).toEqual(["foundation"]);
  });
});

describe("組札から列へ置く対の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={foundationReturnExamples[0]}
          caption={placeCaption}
        />
        <TouchableExample
          example={foundationReturnExamples[1]}
          caption={placeCaption}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("置けない手には、別のルールで弾かれたわけとして同じ色を添え、置ける例にだけ手がかりを付けること", () => {
    const reasons = readVerdictReasons();
    const hinted = readHintedPiles();

    expect(reasons).toEqual(["・同じ色"]);
    expect(hinted).toEqual(["column"]);
  });

  test("置けない例の列を押すと、選んだ札を当てて戻し、置けない音を鳴らし、判定とわけを残すこと", () => {
    fireEvent.click(getPile(/^列1、♣6/));

    expect(animated.length).toBeGreaterThan(0);
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
    expect(readShownCaptions()).toEqual(["置ける", "置けない"]);
    expect(readVerdictReasons()).toEqual(["・同じ色"]);
  });
});

describe("並びの対の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={runAmountExamples[0]}
          caption={{ kind: "amount" }}
        />
        <TouchableExample
          example={runAmountExamples[1]}
          caption={{ kind: "amount" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前は、置く所で変わる、どの札から何枚が動くかを言葉と動いた後の姿の予告で示すこと", () => {
    const captions = readShownCaptions();
    const previews = readLandingPreviews();

    expect(captions).toEqual(["9♠から3枚が動く", "8♥から2枚が動く"]);
    expect(previews).toEqual(["3", "2"]);
  });

  test("右の例で選ぶのをやめると、右の例の言葉と予告を消すこと", () => {
    fireEvent.click(getPairPile(/^列1、♠9 ♥8 ♣7/, 1));
    const captions = readShownCaptions();
    const previews = readLandingPreviews();

    expect(captions).toEqual(["9♠から3枚が動く"]);
    expect(previews).toEqual(["3"]);
  });

  test("どちらの例も、置く所の列に手がかりを付けること", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["column", "column"]);
  });

  test("動かすと、動いた札と枚数を添え、動かした例の予告と手がかりを消すこと", () => {
    fireEvent.click(getPile(/^列2、♣9/));

    expect(readShownCaptions()).toEqual([
      "9♠から3枚が動く",
      "8♥から2枚が動いた",
    ]);
    expect(readLandingPreviews()).toEqual(["3"]);
    expect(readHintedPiles()).toEqual(["column"]);
  });
});

describe("山札をめくる例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={stockDrawExample}
          caption={{ kind: "events" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前は何も添えず、山札に手がかりを付けること", () => {
    const captions = readShownCaptions();
    const hinted = readHintedPiles();

    expect(captions).toEqual([]);
    expect(hinted).toEqual(["stock"]);
  });

  test("山札を押すと、めくれた札を言い、めくる音を鳴らし、手がかりを消すこと", () => {
    fireEvent.click(getPile(/^山札、/));

    expect(readShownCaptions()).toEqual(["8♠がめくれた"]);
    expect(getPile(/^捨て札、/).getAttribute("aria-label")).toBe("捨て札、♠8");
    expect(listPlayedSounds()).toEqual(["card-drawn"]);
    expect(readHintedPiles()).toEqual([]);
  });
});

describe("捨て札のいちばん上を動かす例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={wasteTopExample}
          caption={{ kind: "events" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("最初は何も選ばず、言葉を添えずに、山札と並べた捨て札に手がかりを付けること", () => {
    const stockName = getPile(/^山札、/).getAttribute("aria-label");
    const pressed = getPile(/^捨て札、/).getAttribute("aria-pressed");
    const captions = readShownCaptions();
    const hinted = readHintedPiles();

    expect(stockName).toBe("山札、残り1枚");
    expect(pressed).toBe("false");
    expect(captions).toEqual([]);
    expect(hinted).toEqual(["waste"]);
  });

  test("捨て札を押すと、選んだいちばん上の札を言い、手がかりを列へ移すこと", () => {
    fireEvent.click(getPile(/^捨て札、/));

    expect(getPile(/^捨て札、/).getAttribute("aria-pressed")).toBe("true");
    expect(readShownCaptions()).toEqual(["8♠を選んだ"]);
    expect(readHintedPiles()).toEqual(["column"]);
  });

  describe("捨て札を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^捨て札、/));
    });

    test("列へ置くと、下から出た札を言い、置く音を鳴らし、下の札を捨て札のいちばん上に出し、手がかりを消すこと", () => {
      fireEvent.click(getPile(/^列1、/));
      const captions = readShownCaptions();
      const playedSounds = listPlayedSounds();
      const wasteLabel = getPile(/^捨て札、/).getAttribute("aria-label");
      const hinted = readHintedPiles();

      expect(captions).toEqual(["5♣が出た"]);
      expect(playedSounds).toEqual(["card-placed"]);
      expect(wasteLabel).toBe("捨て札、♣5");
      expect(hinted).toEqual([]);
    });
  });
});

describe("捨て札を山札に戻す例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={stockRecycleExample}
          caption={{ kind: "events" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("空の山札を押すと山札に戻ったと言い、戻す音を鳴らし、山札に手がかりを残すこと", () => {
    fireEvent.click(getPile(/^山札、/));

    expect(readShownCaptions()).toEqual(["山札に戻った"]);
    expect(listPlayedSounds()).toEqual(["stock-recycled"]);
    expect(readHintedPiles()).toEqual(["stock"]);
  });
});

describe("動かし方の例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={moveOperationExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("最初は置き元の列に手がかりを付けること", () => {
    const hinted = readHintedColumns();

    expect(hinted).toEqual(["1"]);
  });

  test("置き元を選ぶと、音を鳴らさずに選び、選ぶのをやめる手の手がかりを選んだ札に付け、元に戻すボタンは使えないままにすること", () => {
    fireEvent.click(getPile(/^列1、/));
    const hintedPiles = readHintedPiles();
    const hintedColumns = readHintedColumns();
    const pressed = getPile(/^列1、/).getAttribute("aria-pressed");
    const playedSounds = listPlayedSounds();
    const resetEnabled = isResetEnabled();

    expect(hintedPiles).toEqual(["column"]);
    expect(hintedColumns).toEqual(["1"]);
    expect(pressed).toBe("true");
    expect(playedSounds).toEqual([]);
    expect(resetEnabled).toBe(false);
  });
});

describe("選んでいる間に山札を押す例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={stockWhileSelectedExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("最初は札を選んだまま、山札に手がかりを付けること", () => {
    const pressed = getPile(/^列1、/).getAttribute("aria-pressed");
    const hinted = readHintedPiles();

    expect(pressed).toBe("true");
    expect(hinted).toEqual(["stock"]);
  });

  test("山札を押すと、選ぶのをやめてめくり、めくる音を鳴らし、もう一度選ぶ札に手がかりを移し、元に戻すボタンを使えるようにすること", () => {
    fireEvent.click(getPile(/^山札、/));

    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("false");
    expect(getPile(/^捨て札、/).getAttribute("aria-label")).toBe("捨て札、♠2");
    expect(listPlayedSounds()).toEqual(["card-drawn"]);
    expect(readHintedPiles()).toEqual(["column"]);
    expect(isResetEnabled()).toBe(true);
  });
});

describe("山札の中身を見る例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={stockPreviewExample} stockPreview />
      </HowToPlayExamplePanel>,
    );
  });

  test("虫眼鏡を押すと山札の中身を出し、元に戻すボタンを使えるようにすること", () => {
    fireEvent.click(getStockPreviewButton());
    const list = screen.queryByRole("list", { name: "山札の中身" });
    const resetEnabled = isResetEnabled();

    expect(list).not.toBeNull();
    expect(resetEnabled).toBe(true);
  });

  describe("山札の中身を出している場合", () => {
    beforeEach(() => {
      fireEvent.click(getStockPreviewButton());
    });

    test("虫眼鏡を押すと閉じ、元に戻すボタンを使えなくすること", () => {
      fireEvent.click(getStockPreviewButton());
      const list = screen.queryByRole("list", { name: "山札の中身" });
      const resetEnabled = isResetEnabled();

      expect(list).toBeNull();
      expect(resetEnabled).toBe(false);
    });
  });
});

describe("組札の押し方の例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={foundationPressExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("最初は列に手がかりを付けること", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["column"]);
  });

  test("札を選ぶと、♠ の組札に手がかりを移すこと", () => {
    fireEvent.click(getPile(/^列1、/));

    const hinted = readHintedPiles();

    expect(hinted).toEqual(["foundation"]);
  });

  describe("札を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列1、/));
    });

    test("♠ の組札を押すと、札のマークの組札へ運び、運ぶ音を鳴らし、手がかりを消し、元に戻すボタンを使えるようにすること", () => {
      fireEvent.click(getPile(/^♠の組札、/));

      expect(getPile(/^♥の組札、/).getAttribute("aria-label")).toBe(
        "♥の組札、♥3",
      );
      expect(getPile(/^♠の組札、/).getAttribute("aria-label")).toBe(
        "♠の組札、なし",
      );
      expect(listPlayedSounds()).toEqual(["card-founded-1"]);
      expect(readHintedPiles()).toEqual([]);
      expect(isResetEnabled()).toBe(true);
    });
  });
});

describe("並びを組札へ運ぶ例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={foundationRunExample} />
      </HowToPlayExamplePanel>,
    );
    fireEvent.click(getPile(/^列1、/));
  });

  test("並びを選んで組札を押すと、いちばん手前の札だけを運び、残りを列に残すこと", () => {
    fireEvent.click(getPile(/^♥の組札、/));

    expect(getPile(/^♥の組札、/).getAttribute("aria-label")).toBe(
      "♥の組札、♥3",
    );
    expect(getPile(/^列1、/).getAttribute("aria-label")).toBe("列1、♣4");
    expect(readHintedPiles()).toEqual([]);
  });
});

describe("動きを減らす設定の場合", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true })),
    );
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={stackDestinationExample}
          caption={{ kind: "columns" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("置けない列を押すと、一番手前の札だけで返し、置けない音を鳴らすこと", () => {
    fireEvent.click(getPile(/^列2、/));

    expect(animated.map((element) => element.textContent)).toEqual(["8"]);
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
  });
});

function listLayoutPiles(example: SolitaireHowToPlayExample): SolitairePile[] {
  return [
    ...example.layout.topRow.filter((pile) => pile !== null),
    ...example.layout.columns.map(
      (columnIndex): SolitairePile => ({ pile: "column", columnIndex }),
    ),
  ];
}

function listReachableBoards(
  example: SolitaireHowToPlayExample,
): SolitaireExampleBoard[] {
  const piles = listLayoutPiles(example);
  const seen = new Map<string, SolitaireExampleBoard>();
  const queue = [createSolitaireExampleBoard(example)];
  for (let board = queue.shift(); board; board = queue.shift()) {
    const key = JSON.stringify(board);
    if (seen.has(key)) {
      continue;
    }
    seen.set(key, board);
    for (const pile of piles) {
      queue.push(pressSolitaireExamplePile(board, pile, example).board);
    }
  }
  return [...seen.values()];
}

describe("入れ替える言葉の層", () => {
  const { describeAmount, describeEvent, listAmountTexts, listEventTexts } =
    _private;
  const eventExamples = [
    ["山札をめくる", stockDrawExample],
    ["捨て札のいちばん上を動かす", wasteTopExample],
    ["捨て札を山札へ戻す", stockRecycleExample],
  ] as const;

  test.each(eventExamples)(
    "%sの例で、どう押しても届く姿の起きたことの言葉を、すべて層に持つこと",
    (_, example) => {
      const layers = new Set([...listEventTexts(example), ""]);

      const missing = listReachableBoards(example)
        .map((board) => describeEvent(board, example))
        .filter((text) => !layers.has(text));

      expect(missing).toEqual([]);
    },
  );

  test.each(runAmountExamples.map((example, index) => [index + 1, example]))(
    "並びの例%iで、どう押しても届く姿の動く札と枚数の言葉を、すべて層に持つこと",
    (_, example) => {
      const layers = new Set([...listAmountTexts(example), ""]);

      const missing = listReachableBoards(example)
        .map((board) => describeAmount(board, example))
        .filter((text) => !layers.has(text));

      expect(missing).toEqual([]);
    },
  );
});

describe("describeAmount", () => {
  const { describeAmount } = _private;
  const [, partialRun] = runAmountExamples;
  const cases = [
    [
      "選ぶのをやめて例が見せる手と別の列を選んだ姿は、言わないこと",
      [column(0), column(1)],
      "",
    ],
    [
      "動かした並びを元の列へ戻した姿は、置き元を選び直すまで言わないこと",
      [column(1), column(1), column(0)],
      "",
    ],
    [
      "元の列へ戻して置き元を選び直した姿は、今の盤面で動く札と枚数を言うこと",
      [column(1), column(1), column(0), column(0)],
      "8♥から2枚が動く",
    ],
  ] as const;

  test.each(cases)("%s", (_, piles, expected) => {
    const text = describeAmount(pressAll(partialRun, piles), partialRun);

    expect(text).toBe(expected);
  });
});

describe("describeEvent", () => {
  const { describeEvent } = _private;
  const cases = [
    [
      "めくってから捨て札を選んだ姿は、選んだ札を言うこと",
      stockDrawExample,
      [stock, waste],
      "8♠を選んだ",
    ],
    [
      "めくってから捨て札を選び、選ぶのをやめた姿は、めくれた札の言葉に戻さず何も言わないこと",
      stockDrawExample,
      [stock, waste, waste],
      "",
    ],
    [
      "捨て札の札を列へ置いてから置いた列を選んだ姿は、選んだ並びのいちばん奥の札と枚数を言うこと",
      wasteTopExample,
      [waste, column(0), column(0)],
      "9♦から2枚を選んだ",
    ],
    [
      "置いた列を選んでから捨て札を押して弾かれた姿は、選んだ札の言葉を残すこと",
      wasteTopExample,
      [waste, column(0), column(0), waste],
      "9♦から2枚を選んだ",
    ],
    [
      "山札に戻してからめくった姿は、捨て札のいちばん下にあった札から同じ順にめくれたと言うこと",
      stockRecycleExample,
      [stock, stock],
      "5♣がめくれた",
    ],
    [
      "山札に戻して最後の札までめくり、最初の盤面に戻った姿は、最後にめくれた札を言うこと",
      stockRecycleExample,
      [stock, stock, stock, stock],
      "2♥がめくれた",
    ],
  ] as const;

  test.each(cases)("%s", (_, example, piles, expected) => {
    const text = describeEvent(pressAll(example, piles), example);

    expect(text).toBe(expected);
  });
});
