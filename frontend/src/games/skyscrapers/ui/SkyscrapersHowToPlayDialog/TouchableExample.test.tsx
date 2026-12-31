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
  hiddenMemoOperationExample,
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
  cancelPendingSounds: vi.fn(),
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

// 判定の言葉が入れ子になっている場合は、読み上げ対象の最も内側の可視層を読む。
function readVerdicts(): string[] {
  return screen.getAllByRole("figure").map((figure) => {
    const layers = [
      ...figure.querySelectorAll('figcaption [aria-hidden="false"]'),
    ].filter(
      (layer) =>
        layer.parentElement?.closest('figcaption [aria-hidden="true"]') ===
          null && layer.querySelector('[aria-hidden="false"]') === null,
    );
    const reason = [
      ...figure.querySelectorAll("[data-how-to-play-verdict-reason]"),
    ].find((element) => element.closest('[aria-hidden="true"]') === null);
    return [
      ...layers.map((layer) => layer.textContent),
      reason?.textContent?.replace("・", ""),
    ]
      .filter(Boolean)
      .join(" ");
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
    names.push(hinted.getAttribute("aria-label") ?? hinted.textContent);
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
      verdicts: [
        "数字と合う 光っている2棟が見える",
        "数字と合わない 3棟見える",
      ],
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

  test("数は合っても同じ高さがある街は、本番の札と同じく合うとも合わないとも言わず、同じ高さがあると言うこと", () => {
    fireEvent.click(getLot(4, 0));
    fireEvent.click(getHeight(1));

    const [verdict] = readVerdicts();

    expect(verdict).toBe("同じ高さがある");
    expect(readClue(0)).toBe("1行目の左から見える数 2");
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

    expect(verdicts).toEqual(["全部違う高さ", "同じ高さがある"]);
    expect(readLots(1)).toEqual([
      "高さ3",
      "高さ1 同じ高さがある",
      "高さ4",
      "高さ1 同じ高さがある",
    ]);
    expect(findHinted()).toEqual([getLot(4, 0)]);
  });

  test("手がかりどおりに押すと、本番の建てる音を鳴らし、同じ高さがあると言うこと", () => {
    const names = followHints();

    expect(names).toEqual(["1行4列 高さ2", "高さ1"]);
    expect(readVerdicts()[0]).toBe("同じ高さがある");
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
  beforeEach(() => {
    renderExample(matchRuleExample, "view");
  });

  test("最初は、どちらの街も途中とすること", () => {
    const shown = { verdicts: readVerdicts(), clue: readClue(1) };

    expect(shown).toEqual({
      verdicts: ["途中", "途中"],
      clue: "1行目の左から見える数 2",
    });
  });

  test("手がかりどおりに全部建てると、合った数字と合わない数字に分かれること", () => {
    followHints();

    const shown = {
      verdicts: readVerdicts(),
      clues: [readClue(0), readClue(1)],
    };

    expect(shown).toEqual({
      verdicts: ["数字と合う 2棟見える", "数字と合わない 3棟見える"],
      clues: [
        "1行目の左から見える数 2 合った",
        "1行目の左から見える数 2 合わない",
      ],
    });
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
      ["メモ", "1行3列 空き地", "高さ1", "高さ2", "高さ2", "メモ"],
      ["高さ3", "高さ4", "空き地 メモ 1", "空き地"],
      ["memo-written", "memo-written", "memo-erased"],
    ],
    [
      "メモを隠して戻す",
      hiddenMemoOperationExample,
      ["1行3列 空き地 メモ 1 2", "高さ2", "高さ2"],
      ["高さ3", "高さ4", "空き地 メモ 1 2", "空き地"],
      ["built", "demolished"],
    ],
  ] as const;

  describe.each(cases)(
    "%s 例の場合",
    (_, example, expectedHints, expectedLots, expectedSounds) => {
      beforeEach(() => {
        renderExample(example);
      });

      test("手がかりどおりに押すと、本番と同じ姿と音になること", () => {
        const names = followHints();

        expect(names).toEqual(expectedHints);
        expect(readLots()).toEqual(expectedLots);
        expect(readSounds()).toEqual(expectedSounds);
      });
    },
  );
});

describe("見えるビルを光らせる操作の例", () => {
  beforeEach(() => {
    renderExample(viewOperationExample);
  });

  test("外の数字を1度押すと、空き地の奥まで、今見えるビルを光らせること", () => {
    fireEvent.click(getClue());

    const lots = readLots();

    expect(lots).toEqual(["高さ1 見える", "空き地", "高さ4 見える", "高さ2"]);
  });

  test("高さのボタンを置かないこと", () => {
    const pad = screen.queryByRole("group", { name: "高さ" });

    expect(pad).toBeNull();
  });

  describe("外の数字を押して光らせた場合", () => {
    beforeEach(() => {
      fireEvent.click(getClue());
    });

    test("光の外のマスを選ぶと、光が消えること", () => {
      fireEvent.click(
        within(getCity(0)).getByRole("button", { name: "2行1列 高さ3" }),
      );

      const lots = readLots();

      expect(lots).toEqual(["高さ1", "空き地", "高さ4", "高さ2"]);
    });
  });

  describe("空き地を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getLot(2));
    });

    test("高さのボタンが無くても、本番と同じキーで建てて消せること", () => {
      fireEvent.keyDown(getLot(2), { key: "3" });
      const built = readLots()[1];
      fireEvent.keyDown(getLot(2), { key: "Delete" });
      const cleared = readLots()[1];

      expect([built, cleared]).toEqual(["高さ3", "空き地"]);
    });
  });
});

describe("建てる操作の例", () => {
  beforeEach(() => {
    renderExample(buildOperationExample);
  });

  test("マスを選ぶまで、高さのボタンを押せなくすること", () => {
    const before = getHeight(1).disabled;
    fireEvent.click(getLot(2));
    const after = getHeight(1).disabled;

    expect([before, after]).toEqual([true, false]);
  });

  describe("空き地を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getLot(2));
    });

    test("高さのボタンを押した後も、矢印キーで選んだマスから隣へ動き、見せていない行へは動かないこと", () => {
      const button = getHeight(1);
      fireEvent.click(button);
      fireEvent.keyDown(button, { key: "ArrowRight" });
      fireEvent.keyDown(button, { key: "ArrowDown" });

      const pressed = [getLot(2), getLot(3)].map((lot) =>
        lot.getAttribute("aria-pressed"),
      );

      expect(pressed).toEqual(["false", "true"]);
    });

    test("メモの切り替えが無いので、メモのキーを受けないこと", () => {
      fireEvent.keyDown(getLot(2), { key: "m" });
      fireEvent.keyDown(getLot(2), { key: "1" });

      const lot = readLots()[1];

      expect(lot).toBe("高さ1");
    });
  });
});

describe("メモの操作の例", () => {
  beforeEach(() => {
    renderExample(memoOperationExample);
  });

  describe("空き地を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getLot(3));
    });

    test("本番と同じキーで、メモを書き、ビルを建て、消すキーでは音を鳴らさないこと", () => {
      const target = getLot(3);
      fireEvent.keyDown(target, { key: "m" });
      fireEvent.keyDown(target, { key: "2" });
      const noted = readLots()[2];
      fireEvent.keyDown(target, { key: "m" });
      fireEvent.keyDown(target, { key: "1" });
      const built = readLots()[2];
      fireEvent.keyDown(target, { key: "Delete" });
      const cleared = readLots()[2];

      expect([noted, built, cleared]).toEqual([
        "空き地 メモ 2",
        "高さ1",
        "空き地 メモ 2",
      ]);
      expect(readSounds()).toEqual(["memo-written", "built"]);
    });
  });

  describe("手がかりどおりに終えた場合", () => {
    beforeEach(() => {
      followHints();
    });

    test("元に戻すと、メモと切り替えを消し、最初の手がかりを出すこと", () => {
      fireEvent.click(getReset());

      const shown = {
        lot: readLots()[2],
        hinted: findHinted(),
        resetDisabled: getReset().disabled,
      };

      expect(shown).toEqual({
        lot: "空き地",
        hinted: [getMemo()],
        resetDisabled: true,
      });
    });
  });
});
