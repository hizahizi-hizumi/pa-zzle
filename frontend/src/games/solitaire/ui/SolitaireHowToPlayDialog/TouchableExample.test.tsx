import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  emptyColumnExample,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  moveOperationExample,
  runAmountExamples,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
  stockWhileSelectedExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  TouchableExample,
  type TouchableExampleCaption,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

/** 札を動かした要素を記録する。 */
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

const carryCaption = {
  kind: "verdict",
  labels: { allowed: "運べる", disallowed: "運べない" },
  movedLabels: { allowed: "運べた", disallowed: "運べない" },
  teaches: ["rank"],
} as const satisfies TouchableExampleCaption;

/** 押す山。本番の盤面と同じ読み上げ名で探す。 */
function getPile(name: RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

/** 対の例のうち、左から `index` 番目（0始まり）の例の山。対の例は同じ読み上げ名の山を持つ。 */
function getPairPile(name: RegExp, index: number): HTMLElement {
  return screen.getAllByRole("button", { name })[index]!;
}

/** 図の下に見えている言葉。入れ替える言葉の層のうち、見せている層だけを読む。 */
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

/** 盤面に引いた、動く札の帯が示す枚数。 */
function readMovingRuns(): (string | null)[] {
  return [...document.querySelectorAll("[data-moving-run]")].map((band) =>
    band.getAttribute("data-moving-run"),
  );
}

/** 判定に添えたわけ。 */
function readVerdictReasons(): string[] {
  return [
    ...document.querySelectorAll<HTMLElement>(
      "[data-how-to-play-verdict-reason]",
    ),
  ].map((reason) => reason.textContent ?? "");
}

/** 鳴らした音の名前。本番と同じフックで鳴らすので、本番と同じ音のファイルの名前になる。 */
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

function isResetEnabled(): boolean {
  return !getResetButton().hasAttribute("disabled");
}

/** 列ごとの答え（読み上げの「列N: 答え」）。 */
function readColumnAnswers(): (string | null)[] {
  return screen.getAllByText(/^列\d: /).map((answer) => answer.textContent);
}

/** 列ごとの答えのうち、✕ の真下に見えているわけ。わけは層に重ね、見せる層だけを読み上げる。 */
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

  test("押す前から、列ごとに置けるかと置けないわけを添えること", () => {
    const answers = readColumnAnswers();
    const reasons = readShownColumnReasons();

    expect(answers).toEqual(["列2: 置ける", "列3: 置けない", "列4: 置けない"]);
    expect(reasons).toEqual(["・同じ色", "・数違い"]);
  });

  test("最初は置き先の列に手がかりを付けること", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["column"]);
  });

  test("置けない列を押すと、選んだ札を当てて戻し、答えとわけを残し、手がかりを消し、元に戻すボタンは使えないままにすること", () => {
    fireEvent.click(getPile(/^列3、/));

    expect(animated.length).toBeGreaterThan(0);
    expect(readShownColumnReasons()).toEqual(["・同じ色", "・数違い"]);
    expect(readHintedPiles()).toEqual([]);
    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("true");
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
    expect(isResetEnabled()).toBe(false);
  });

  test("置ける列を押すと、札を移して置いた列に置けたと添え、元に戻すボタンを使えるようにすること", () => {
    fireEvent.click(getPile(/^列2、/));

    expect(getPile(/^列2、/).getAttribute("aria-label")).toBe("列2、♠8 ♥7");
    expect(screen.getByText("列2: 置けた")).toBeTruthy();
    expect(animated.length).toBeGreaterThan(0);
    expect(listPlayedSounds()).toEqual(["card-placed"]);
    expect(isResetEnabled()).toBe(true);
  });

  test("選んでいる札をもう一度押すと、音を鳴らさずに選ぶのをやめること", () => {
    fireEvent.click(getPile(/^列1、/));

    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("false");
    expect(listPlayedSounds()).toEqual([]);
  });

  describe("置いた後の場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列2、/));
    });

    test("2枚の並びを選ぶと、並びのうち数の合う札で比べたわけに替えること", () => {
      fireEvent.click(getPile(/^列2、/));

      expect(readShownColumnReasons()).toEqual([
        "・Kでない",
        "・同じ色",
        "・同じ色",
      ]);
    });
  });

  describe("選ぶのをやめた場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列1、/));
    });

    test("別の札を選ぶと、音を鳴らさずに選び、手がかりを消し、元に戻すボタンを使えるようにすること", () => {
      fireEvent.click(getPile(/^列4、/));

      expect(getPile(/^列4、/).getAttribute("aria-pressed")).toBe("true");
      expect(listPlayedSounds()).toEqual([]);
      expect(readHintedPiles()).toEqual([]);
      expect(isResetEnabled()).toBe(true);
    });
  });
});

describe("空いた列の例の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={emptyColumnExample}
          caption={{ kind: "sources" }}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前から、列ごとに空いた列へ動かせるかと動かせないわけを添えること", () => {
    const answers = readColumnAnswers();
    const reasons = readShownColumnReasons();

    expect(answers).toEqual(["列1: 置けない", "列2: 置ける", "列3: 置けない"]);
    expect(reasons).toEqual(["・奥のK", "・Kでない"]);
  });

  test("何も選ばずに空いた列を押すと、本番と同じく列を揺らし、置けない音を鳴らすこと", () => {
    fireEvent.click(getPile(/^列4、空/));

    expect(animated).toContain(getPile(/^列4、空/));
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
  });

  describe("いちばん奥に K のある列を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列1、/));
    });

    test("空いた列を押すと、当てて戻し、置けない音を鳴らし、答えとわけを残すこと", () => {
      fireEvent.click(getPile(/^列4、空/));

      expect(animated.length).toBeGreaterThan(0);
      expect(listPlayedSounds()).toEqual(["placement-rejected"]);
      expect(readColumnAnswers()).toEqual([
        "列1: 置けない",
        "列2: 置ける",
        "列3: 置けない",
      ]);
      expect(readShownColumnReasons()).toEqual(["・奥のK", "・Kでない"]);
    });
  });

  describe("K から始まる並びを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列2、/));
    });

    test("空いた列を押すと、並びを動かして置いた列に置けたと添え、並びの音を重ね、手がかりを消すこと", () => {
      fireEvent.click(getPile(/^列4、空/));

      expect(getPile(/^列4、/).getAttribute("aria-label")).toBe("列4、♥K ♠Q");
      expect(readColumnAnswers()).toEqual(["列4: 置けた"]);
      expect(listPlayedSounds()).toEqual(["cards-slid", "card-placed"]);
      expect(readHintedPiles()).toEqual([]);
    });
  });

  describe("並びを空いた列へ動かした場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列2、/));
      fireEvent.click(getPile(/^列4、空/));
    });

    test("別の列を選んでも、置いた列の置けたを残すこと", () => {
      fireEvent.click(getPile(/^列1、/));

      expect(readColumnAnswers()).toEqual(["列4: 置けた"]);
    });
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

  test("例が使う組札だけを並べること", () => {
    const foundations = screen
      .getAllByRole("button", { name: /の組札、/ })
      .map((pile) => pile.getAttribute("aria-label"));

    expect(foundations).toEqual(["♥の組札、♥3", "♥の組札、♥3"]);
  });

  test("運べる手を運ぶと運べたと言い、組札へ運ぶ音を鳴らすこと", () => {
    fireEvent.click(getPairPile(/^♥の組札、/, 0));

    expect(readShownCaptions()).toEqual(["運べた", "運べない"]);
    expect(listPlayedSounds()).toEqual(["card-founded-1"]);
  });

  test("運べない手を運ぼうとすると、当てて戻し、置けない音を鳴らし、判定とわけを残し、その例の手がかりを消すこと", () => {
    fireEvent.click(getPairPile(/^♥の組札、/, 1));

    expect(animated.length).toBeGreaterThan(0);
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
    expect(readShownCaptions()).toEqual(["運べる", "運べない"]);
    expect(readVerdictReasons()).toEqual(["・数違い"]);
    expect(readHintedPiles()).toEqual(["foundation"]);
  });

  describe("運んだ後の場合", () => {
    beforeEach(() => {
      fireEvent.click(getPairPile(/^♥の組札、/, 0));
    });

    test("運んだ札を組札から選んでも、運べたを残すこと", () => {
      fireEvent.click(getPairPile(/^♥の組札、/, 0));

      expect(readShownCaptions()).toEqual(["運べた", "運べない"]);
    });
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

  test("置けない手には、別のルールで弾かれたわけとして同じ色を添えること", () => {
    const reasons = readVerdictReasons();

    expect(reasons).toEqual(["・同じ色"]);
  });

  describe("置いた後の場合", () => {
    beforeEach(() => {
      fireEvent.click(getPairPile(/^列1、♥6/, 0));
    });

    test("置いた列を選んでも、置けたを残すこと", () => {
      fireEvent.click(getPairPile(/^列1、♥6 ♠5/, 0));

      expect(readShownCaptions()).toEqual(["置けた", "置けない"]);
    });
  });

  describe("置いた札を選び直した場合", () => {
    beforeEach(() => {
      fireEvent.click(getPairPile(/^列1、♥6/, 0));
      fireEvent.click(getPairPile(/^列1、♥6 ♠5/, 0));
    });

    test("組札へ運び直して最初の盤面に戻すと、置けたを消して最初の判定に戻すこと", () => {
      fireEvent.click(getPairPile(/^♠の組札、/, 0));

      expect(readShownCaptions()).toEqual(["置ける", "置けない"]);
    });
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

  test("押す前は、置く所で変わる、どの札から何枚が動くかを言葉と帯で示すこと", () => {
    const captions = readShownCaptions();
    const bands = readMovingRuns();

    expect(captions).toEqual(["9♠から\n3枚が動く", "8♥から\n2枚が動く"]);
    expect(bands).toEqual(["3", "2"]);
  });

  test("動かすと、動いた札と枚数を添え、動かした例の帯を消すこと", () => {
    fireEvent.click(getPile(/^列2、♣9/));

    expect(readShownCaptions()).toEqual([
      "9♠から\n3枚が動く",
      "8♥から\n2枚が動いた",
    ]);
    expect(readMovingRuns()).toEqual(["3"]);
  });

  describe("動かした並びを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列2、♣9/));
      fireEvent.click(getPile(/^列2、♣9 ♥8 ♣7/));
    });

    test("元の列へ戻すと、動いたを消して今の盤面で動く枚数に戻すこと", () => {
      fireEvent.click(getPile(/^列1、♠9$/));

      expect(readShownCaptions()).toEqual([
        "9♠から\n3枚が動く",
        "8♥から\n2枚が動く",
      ]);
      expect(readMovingRuns()).toEqual(["3", "2"]);
    });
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

  test("押す前は何も添えないこと", () => {
    const captions = readShownCaptions();

    expect(captions).toEqual([]);
  });

  test("山札を押すと、めくれた札を言い、めくる音を鳴らし、捨て札に手がかりを移すこと", () => {
    fireEvent.click(getPile(/^山札、/));

    expect(readShownCaptions()).toEqual(["8♠がめくれた"]);
    expect(listPlayedSounds()).toEqual(["card-drawn"]);
    expect(readHintedPiles()).toEqual(["waste"]);
  });

  describe("めくった後の場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^山札、/));
      vi.mocked(playSound).mockClear();
    });

    test("捨て札を押すと、音を鳴らさずにいちばん上の札を選んだと言い、手がかりを消すこと", () => {
      fireEvent.click(getPile(/^捨て札、/));

      expect(readShownCaptions()).toEqual(["8♠を選んだ"]);
      expect(listPlayedSounds()).toEqual([]);
      expect(readHintedPiles()).toEqual([]);
    });
  });

  describe("捨て札を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^山札、/));
      fireEvent.click(getPile(/^捨て札、/));
      vi.mocked(playSound).mockClear();
    });

    test("列へ置くと、置けた札を言い、置く音を鳴らすこと", () => {
      fireEvent.click(getPile(/^列1、/));

      expect(readShownCaptions()).toEqual(["8♠を置けた"]);
      expect(listPlayedSounds()).toEqual(["card-placed"]);
    });
  });

  describe("捨て札の札を列へ置いた場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^山札、/));
      fireEvent.click(getPile(/^捨て札、/));
      fireEvent.click(getPile(/^列1、/));
    });

    test("置いた列を選ぶと、選んだ並びのいちばん奥の札と枚数を言うこと", () => {
      fireEvent.click(getPile(/^列1、/));

      expect(readShownCaptions()).toEqual(["9♦から2枚を選んだ"]);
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

  describe("山札に戻した場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^山札、/));
    });

    test("めくると、捨て札のいちばん下にあった札から同じ順にめくれること", () => {
      fireEvent.click(getPile(/^山札、/));

      expect(readShownCaptions()).toEqual(["5♣がめくれた"]);
    });
  });

  describe("山札に戻して2枚めくった場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^山札、/));
      fireEvent.click(getPile(/^山札、/));
      fireEvent.click(getPile(/^山札、/));
    });

    test("最後の札をめくると最初の盤面に戻り、手がかりを山札に残し、元に戻すボタンを使えないままにすること", () => {
      fireEvent.click(getPile(/^山札、/));

      expect(readShownCaptions()).toEqual(["2♥がめくれた"]);
      expect(getPile(/^捨て札、/).getAttribute("aria-label")).toBe(
        "捨て札、♥2",
      );
      expect(readHintedPiles()).toEqual(["stock"]);
      expect(isResetEnabled()).toBe(false);
    });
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

  test("置き元を選ぶと、手がかりを置き先へ移し、元に戻すボタンは使えないままにすること", () => {
    fireEvent.click(getPile(/^列1、/));

    expect(readHintedPiles()).toEqual(["column"]);
    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("true");
    expect(isResetEnabled()).toBe(false);
  });

  describe("置いた後の場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列1、/));
      fireEvent.click(getPile(/^列2、/));
    });

    test("残った札を選ぶと、置いた並びは選ばずに残った1枚を選び、手がかりを残すこと", () => {
      fireEvent.click(getPile(/^列1、/));

      expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("true");
      expect(getPile(/^列2、/).getAttribute("aria-pressed")).toBe("false");
      expect(readHintedPiles()).toEqual(["column"]);
    });

    test("元に戻すと、最初の盤面と手がかりに戻すこと", () => {
      fireEvent.click(getResetButton());

      expect(getPile(/^列1、/).getAttribute("aria-label")).toBe("列1、♣4 ♥8");
      expect(readHintedPiles()).toEqual(["column"]);
    });
  });

  describe("置いた後に残った札を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列1、/));
      fireEvent.click(getPile(/^列2、/));
      fireEvent.click(getPile(/^列1、/));
      vi.mocked(playSound).mockClear();
    });

    test("もう一度押すと、音を鳴らさずに選ぶのをやめ、手がかりを消すこと", () => {
      fireEvent.click(getPile(/^列1、/));

      expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("false");
      expect(listPlayedSounds()).toEqual([]);
      expect(readHintedPiles()).toEqual([]);
    });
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

  test("山札を押すと、選ぶのをやめてめくり、めくる音を鳴らし、手がかりを消し、元に戻すボタンを使えるようにすること", () => {
    fireEvent.click(getPile(/^山札、/));

    expect(getPile(/^列1、/).getAttribute("aria-pressed")).toBe("false");
    expect(getPile(/^捨て札、/).getAttribute("aria-label")).toBe("捨て札、♠2");
    expect(listPlayedSounds()).toEqual(["card-drawn"]);
    expect(readHintedPiles()).toEqual([]);
    expect(isResetEnabled()).toBe(true);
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

  describe("並びを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getPile(/^列1、/));
    });

    test("♠ の組札に手がかりを移すこと", () => {
      const hinted = readHintedPiles();

      expect(hinted).toEqual(["foundation"]);
    });

    test("♠ の組札を押すと、いちばん手前の札だけを同じマークの組札へ運び、運ぶ音を鳴らし、手がかりを消し、元に戻すボタンを使えるようにすること", () => {
      fireEvent.click(getPile(/^♠の組札、/));

      expect(getPile(/^♥の組札、/).getAttribute("aria-label")).toBe(
        "♥の組札、♥3",
      );
      expect(getPile(/^列1、/).getAttribute("aria-label")).toBe("列1、♣4");
      expect(listPlayedSounds()).toEqual(["card-founded-1"]);
      expect(readHintedPiles()).toEqual([]);
      expect(isResetEnabled()).toBe(true);
    });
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

  test("置けない列を押しても、当てて戻す動きと置けない音を出さないこと", () => {
    fireEvent.click(getPile(/^列3、/));

    expect(animated).toEqual([]);
    expect(listPlayedSounds()).toEqual([]);
  });
});
