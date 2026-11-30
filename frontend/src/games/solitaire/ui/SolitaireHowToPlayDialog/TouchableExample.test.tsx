import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  emptyColumnExamples,
  foundationOrderExamples,
  foundationReturnExamples,
  moveOperationExample,
  runAmountExamples,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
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
  teaches: ["not-king", "bottom-king"],
} as const satisfies TouchableExampleCaption;

const returnCaption = {
  ...placeCaption,
  teaches: [],
} as const satisfies TouchableExampleCaption;

const carryCaption = {
  kind: "verdict",
  labels: { allowed: "運べる", disallowed: "運べない" },
  movedLabels: { allowed: "運べた", disallowed: "運べない" },
  teaches: [],
} as const satisfies TouchableExampleCaption;

/** 押す山。本番の盤面と同じ読み上げ名で探す。 */
function getPile(name: RegExp): HTMLElement {
  return screen.getByRole("button", { name });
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
    const answers = screen
      .getAllByText(/^列\d: /)
      .map((answer) => answer.textContent);
    const reasons = readShownColumnReasons();

    expect(answers).toEqual(["列2: 置ける", "列3: 置けない", "列4: 置けない"]);
    expect(reasons).toEqual(["・同じ色", "・数違い"]);
  });

  test("最初は置き先の列に手がかりを付けること", () => {
    const hinted = readHintedPiles();

    expect(hinted).toEqual(["column"]);
  });

  test("置けない列を押すと、選んだ札を当てて戻し、手がかりを消し、元に戻すボタンは使えないままにすること", () => {
    fireEvent.click(getPile(/^列3、/));

    expect(animated.length).toBeGreaterThan(0);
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

  test("置いた後に2枚の並びを選ぶと、並びのうち数の合う札で比べたわけに替えること", () => {
    fireEvent.click(getPile(/^列2、/));

    fireEvent.click(getPile(/^列2、/));

    expect(readShownColumnReasons()).toEqual([
      "・Kでない",
      "・同じ色",
      "・同じ色",
    ]);
  });

  test("選ぶのをやめて別の札を選ぶと、手がかりを消し、元に戻すボタンを使えるようにすること", () => {
    fireEvent.click(getPile(/^列1、/));

    fireEvent.click(getPile(/^列4、/));

    expect(readHintedPiles()).toEqual([]);
    expect(isResetEnabled()).toBe(true);
  });
});

describe("空いた列の対の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={emptyColumnExamples[0]}
          caption={placeCaption}
        />
        <TouchableExample
          example={emptyColumnExamples[1]}
          caption={placeCaption}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("押す前は、例が見せる手を本番の判定で判定し、置けない手には教えるルールのわけを添えること", () => {
    const captions = readShownCaptions();
    const verdicts = [
      ...document.querySelectorAll<HTMLElement>("[data-how-to-play-verdict]"),
    ].map((verdict) => verdict.textContent);

    expect(captions).toEqual(["置ける", "置けない"]);
    expect(verdicts[1]).toContain("Kでない");
  });

  test("置いた後は、試した手の結果として置けたと言い、2枚の並びの音を重ねること", () => {
    const [left] = screen.getAllByRole("button", { name: /^列2、空/ });

    fireEvent.click(left!);

    expect(readShownCaptions()).toEqual(["置けた", "置けない"]);
    expect(listPlayedSounds()).toEqual(["cards-slid", "card-placed"]);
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
      </HowToPlayExamplePanel>,
    );
  });

  test("運んだ後は運べたと言い、組札へ運ぶ音を鳴らすこと", () => {
    fireEvent.click(getPile(/^♥の組札、/));

    expect(readShownCaptions()).toEqual(["運べた"]);
    expect(listPlayedSounds()).toEqual(["card-founded-1"]);
  });
});

describe("組札から列へ置く対の場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={foundationReturnExamples[0]}
          caption={returnCaption}
        />
        <TouchableExample
          example={foundationReturnExamples[1]}
          caption={returnCaption}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("置けない手には、別のルールで弾かれたわけとして同じ色を添えること", () => {
    const verdicts = [
      ...document.querySelectorAll<HTMLElement>("[data-how-to-play-verdict]"),
    ].map((verdict) => verdict.textContent);

    expect(verdicts[1]).toContain("同じ色");
  });

  test("置いた札を組札へ運び直して最初の盤面に戻すと、置けたを消して最初の判定に戻すこと", () => {
    const [left] = screen.getAllByRole("button", { name: /^列1、♥6/ });
    fireEvent.click(left!);
    fireEvent.click(screen.getAllByRole("button", { name: /^列1、♥6 ♠5/ })[0]!);

    fireEvent.click(screen.getAllByRole("button", { name: /^♠の組札、/ })[0]!);

    expect(readShownCaptions()).toEqual(["置ける", "置けない"]);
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

  test("押す前は、置く所で変わる、どの札から何枚が動くかを添えること", () => {
    const captions = readShownCaptions();

    expect(captions).toEqual(["♠9から\n3枚が動く", "♥8から\n2枚が動く"]);
  });

  test("動かした後は、動いた札と枚数を添えること", () => {
    fireEvent.click(getPile(/^列2、♣9/));

    expect(readShownCaptions()).toEqual([
      "♠9から\n3枚が動く",
      "♥8から\n2枚が動いた",
    ]);
  });

  test("動かした並びを元の列へ戻すと、動いたを消して今の盤面で動く枚数に戻すこと", () => {
    fireEvent.click(getPile(/^列2、♣9/));
    fireEvent.click(getPile(/^列2、♣9 ♥8 ♣7/));

    fireEvent.click(getPile(/^列1、♠9$/));

    expect(readShownCaptions()).toEqual([
      "♠9から\n3枚が動く",
      "♥8から\n2枚が動く",
    ]);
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

  test("押す前は何も添えず、山札を押すとめくれたと言い、めくる音を鳴らすこと", () => {
    const before = readShownCaptions();

    fireEvent.click(getPile(/^山札、/));

    expect(before).toEqual([]);
    expect(readShownCaptions()).toEqual(["1枚めくれた"]);
    expect(listPlayedSounds()).toEqual(["card-drawn"]);
  });

  test("めくった後に捨て札を押すと、いちばん上の札を選んだと言うこと", () => {
    fireEvent.click(getPile(/^山札、/));

    fireEvent.click(getPile(/^捨て札、/));

    expect(readShownCaptions()).toEqual(["♠8を選んだ"]);
    expect(readHintedPiles()).toEqual([]);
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

  test("戻してから2枚めくると最初の盤面に戻り、元に戻すボタンを使えないままにすること", () => {
    fireEvent.click(getPile(/^山札、/));
    fireEvent.click(getPile(/^山札、/));

    fireEvent.click(getPile(/^山札、/));

    expect(getPile(/^捨て札、/).getAttribute("aria-label")).toBe("捨て札、♠8");
    expect(readHintedPiles()).toEqual(["stock"]);
    expect(isResetEnabled()).toBe(false);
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

  test("置いた後は置いた札に手がかりを付け、選んでからもう一度押すと選ぶのをやめて手がかりを消すこと", () => {
    fireEvent.click(getPile(/^列1、/));
    fireEvent.click(getPile(/^列2、/));
    const afterPlace = readHintedPiles();
    fireEvent.click(getPile(/^列2、/));

    fireEvent.click(getPile(/^列2、/));

    expect(afterPlace).toEqual(["column"]);
    expect(getPile(/^列2、/).getAttribute("aria-pressed")).toBe("false");
    expect(readHintedPiles()).toEqual([]);
  });

  test("元に戻すと、最初の盤面と手がかりに戻すこと", () => {
    fireEvent.click(getPile(/^列1、/));
    fireEvent.click(getPile(/^列2、/));

    fireEvent.click(getResetButton());

    expect(getPile(/^列1、/).getAttribute("aria-label")).toBe("列1、♣4 ♥8");
    expect(readHintedPiles()).toEqual(["column"]);
  });
});

describe("札の無い山を選ぼうとした場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={emptyColumnExamples[0]}
          caption={placeCaption}
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("本番と同じく山を揺らし、置けない音を鳴らすこと", () => {
    fireEvent.click(getPile(/^列1、/));

    fireEvent.click(getPile(/^列2、空/));

    expect(animated).toContain(getPile(/^列2、空/));
    expect(listPlayedSounds()).toEqual(["placement-rejected"]);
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
