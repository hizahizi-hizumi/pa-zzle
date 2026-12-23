import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  buildOperationExample,
  heightsRuleExample,
  matchRuleExample,
  memoOperationExample,
  rebuildOperationExample,
  type SkyscrapersHowToPlayExample,
  viewOperationExample,
  viewRuleExample,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(
  example: SkyscrapersHowToPlayExample,
  rule?: "view" | "heights",
): void {
  render(
    <HowToPlayExamplePanel resettable arrangement="stacked">
      <TouchableExample example={example} rule={rule} />
    </HowToPlayExamplePanel>,
  );
}

function getCity(city: number): HTMLElement {
  return screen.getAllByRole("group", {
    name: "ビルディングパズルの盤面",
  })[city]!;
}

function getLot(column: number, city = 0): HTMLElement {
  return within(getCity(city)).getByRole("button", {
    name: new RegExp(`^1行${column}列`),
  });
}

function getClue(city = 0): HTMLElement {
  return within(getCity(city)).getByRole("button", { name: /から見える数/ });
}

function getHeight(height: number): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: `高さ${height}`,
  });
}

function getMemo(): HTMLElement {
  return screen.getByRole("button", { name: "メモ" });
}

function getReset(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

function readLots(city = 0): (string | undefined)[] {
  return within(getCity(city))
    .getAllByRole("button", { name: /^1行\d列/ })
    .map((lot) => lot.getAttribute("aria-label")?.replace(/^1行\d列 /, ""));
}

function readClue(city = 0): string | null {
  return getClue(city).getAttribute("aria-label");
}

function readVerdicts(): string[] {
  return screen.getAllByRole("figure").map((figure) => {
    const caption = figure.querySelector("figcaption");
    const verdict = caption?.querySelector(
      '[aria-hidden="false"]',
    )?.textContent;
    const reason = caption
      ?.querySelector("[data-how-to-play-verdict-reason]")
      ?.textContent?.replace("・", "");
    return [verdict, reason].filter(Boolean).join(" ");
  });
}

function findHinted(): Element[] {
  return [...document.querySelectorAll("[data-how-to-play-press-hint]")].map(
    (hint) => hint.closest("button") ?? hint,
  );
}

/** 手がかりを順に押し、押した所の名前を返す。 */
function followHints(): (string | null)[] {
  const names: (string | null)[] = [];
  for (let [hinted] = findHinted(); hinted; [hinted] = findHinted()) {
    names.push(hinted.getAttribute("aria-label"));
    fireEvent.click(hinted);
    if (names.length > 10) {
      throw new Error("手がかりが終わらない");
    }
  }
  return names;
}

function readSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => (sound as unknown as { url: string }).url)
    .map((url) => /([a-z-]+)\.flac/.exec(url)?.[1] ?? url);
}

describe("外の数字のルールの例", () => {
  beforeEach(() => {
    renderExample(viewRuleExample, "view");
  });

  test("最初は、合う街の見えるビルを光らせ、合わない街の数字に手がかりを付けること", () => {
    const shown = {
      lots: readLots(0),
      clues: [readClue(0), readClue(1)],
      verdicts: readVerdicts(),
      hinted: findHinted(),
      resetDisabled: getReset().disabled,
    };

    expect(shown).toEqual({
      lots: ["高さ2 見える", "高さ1", "高さ4 見える", "高さ3"],
      clues: [
        "1行目の左から見える数 2 合った",
        "1行目の左から見える数 2 合わない",
      ],
      verdicts: ["数字と合う 2棟見える", "数字と合わない 3棟見える"],
      hinted: [getClue(1)],
      resetDisabled: true,
    });
  });

  test("手がかりの数字を押すと、合わない街の見えるビルも光らせ、手がかりを消して、音は鳴らさないこと", () => {
    fireEvent.click(getClue(1));

    const lots = readLots(1);

    expect(lots).toEqual([
      "高さ1 見える",
      "高さ2 見える",
      "高さ4 見える",
      "高さ3",
    ]);
    expect(findHinted()).toEqual([]);
    expect(readSounds()).toEqual([]);
  });

  test("数だけ合わせても同じ高さが並ぶ街は、別のルールのわけを添えて合わないとすること", () => {
    fireEvent.click(getLot(4, 0));
    fireEvent.click(getHeight(1));

    const [verdict] = readVerdicts();

    expect(verdict).toBe("数字と合わない 同じ高さが並んでいる");
  });

  test("最初に光らせた街の数字を押して消した後に元に戻すと、光らせた姿へ戻すこと", () => {
    fireEvent.click(getClue(0));
    fireEvent.click(getReset());

    const lots = readLots(0);

    expect(lots).toContain("高さ2 見える");
    expect(getReset().disabled).toBe(true);
  });
});

describe("違う高さのルールの例", () => {
  beforeEach(() => {
    renderExample(heightsRuleExample, "heights");
  });

  test("最初は、全部違う街と、同じ高さが赤く並ぶ街を比べ、違う街のマスに手がかりを付けること", () => {
    const verdicts = readVerdicts();

    expect(verdicts).toEqual(["全部違う高さ", "同じ高さが並ぶ"]);
    expect(readLots(1)).toEqual([
      "高さ3",
      "高さ1 同じ高さが並ぶ",
      "高さ4",
      "高さ1 同じ高さが並ぶ",
    ]);
    expect(findHinted()).toEqual([getLot(4, 0)]);
  });

  test("手がかりどおりに押すと、本番の建てる音を鳴らし、同じ高さが並ぶとすること", () => {
    const names = followHints();

    expect(names).toEqual(["1行4列 高さ2", "高さ1"]);
    expect(readVerdicts()[0]).toBe("同じ高さが並ぶ");
    expect(readSounds()).toEqual(["built"]);
  });

  test("ビルを消すと、同じ高さが並んでいなくても途中とすること", () => {
    fireEvent.click(getLot(4, 0));
    fireEvent.click(getHeight(2));

    const [verdict] = readVerdicts();

    expect(verdict).toBe("途中");
  });

  test("高さのボタンは、選んだマスのある街だけを変え、選んだマスは面の中で1つにすること", () => {
    fireEvent.click(getLot(4, 0));
    fireEvent.click(getLot(4, 1));
    fireEvent.click(getHeight(2));

    const pressed = [getLot(4, 0), getLot(4, 1)].map((lot) =>
      lot.getAttribute("aria-pressed"),
    );

    expect(pressed).toEqual(["false", "true"]);
    expect([readLots(0)[3], readLots(1)[3]]).toEqual(["高さ2", "高さ2"]);
    expect(readVerdicts()).toEqual(["全部違う高さ", "全部違う高さ"]);
  });
});

describe("数字が薄くなるか赤くなるルールの例", () => {
  test("最初はどちらも途中とし、手がかりどおりに全部建てると、合った数字と合わない数字に分かれること", () => {
    renderExample(matchRuleExample, "view");
    const before = { verdicts: readVerdicts(), clue: readClue(1) };

    followHints();

    expect(before).toEqual({
      verdicts: ["途中", "途中"],
      clue: "1行目の左から見える数 2",
    });
    expect([readClue(0), readClue(1)]).toEqual([
      "1行目の左から見える数 2 合った",
      "1行目の左から見える数 2 合わない",
    ]);
    expect(readVerdicts()).toEqual([
      "数字と合う 2棟見える",
      "数字と合わない 3棟見える",
    ]);
  });
});

describe("操作の例", () => {
  const cases = [
    [
      "建てる",
      buildOperationExample,
      ["1行2列 空き地", "高さ1"],
      ["高さ3", "高さ1", "高さ4", "高さ2"],
      ["built"],
    ],
    [
      "建て替えて消す",
      rebuildOperationExample,
      ["1行2列 高さ1", "高さ2", "高さ2"],
      ["高さ3", "空き地", "空き地", "空き地"],
      ["built", "demolished"],
    ],
    [
      "見えるビルを光らせて消す",
      viewOperationExample,
      ["1行目の左から見える数 3", "1行目の左から見える数 3"],
      ["高さ1", "空き地", "高さ4", "高さ2"],
      [],
    ],
    [
      "メモを書いて消す",
      memoOperationExample,
      ["メモ", "1行3列 空き地", "高さ2", "高さ4", "高さ4", "メモ"],
      ["高さ3", "高さ1", "空き地 メモ 2", "空き地"],
      ["memo-written", "memo-written", "memo-erased"],
    ],
  ] as const;

  test.each(cases)(
    "%s 例は、手がかりどおりに押すと、本番と同じ姿と音になること",
    (_, example, expectedHints, expectedLots, expectedSounds) => {
      renderExample(example);

      const names = followHints();

      expect(names).toEqual(expectedHints);
      expect(readLots()).toEqual(expectedLots);
      expect(readSounds()).toEqual(expectedSounds);
    },
  );

  test("外の数字を1度押すと、空き地の奥まで、今見えるビルを光らせること", () => {
    renderExample(viewOperationExample);

    fireEvent.click(getClue());

    expect(readLots()).toEqual([
      "高さ1 見える",
      "空き地",
      "高さ4 見える",
      "高さ2",
    ]);
  });

  test("マスを選ぶまで、高さのボタンを押せなくすること", () => {
    renderExample(buildOperationExample);
    const before = getHeight(1).disabled;

    fireEvent.click(getLot(2));

    expect([before, getHeight(1).disabled]).toEqual([true, false]);
  });

  test("元に戻すと、メモと切り替えを消し、最初の手がかりを出すこと", () => {
    renderExample(memoOperationExample);
    followHints();

    fireEvent.click(getReset());

    expect(readLots()[2]).toBe("空き地");
    expect(findHinted()).toEqual([getMemo()]);
    expect(getReset().disabled).toBe(true);
  });
});
