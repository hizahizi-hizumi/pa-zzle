import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  changeOperationExample,
  distinctRuleExample,
  enterOperationExample,
  eraseMemoOperationExample,
  eraseOperationExample,
  fillRuleExample,
  hiddenMemoOperationExample,
  memoOperationExample,
  multiDigitMemoOperationExample,
  multiDigitOperationExample,
  type NumberPyramidHowToPlayExample,
  sumRuleExample,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/TouchableExample";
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
  example: NumberPyramidHowToPlayExample,
  rule?: "sum" | "distinct",
): void {
  render(
    <HowToPlayExamplePanel resettable arrangement={example.arrangement}>
      <TouchableExample example={example} rule={rule} />
    </HowToPlayExamplePanel>,
  );
}

function listCells(board = 0): HTMLElement[] {
  return within(
    screen.getAllByRole("group", { name: "数字ピラミッド盤面" })[board]!,
  ).getAllByRole("button");
}

/** 上の段から順の、位置を除いた読み上げ名。 */
function readCells(board = 0): (string | undefined)[] {
  return listCells(board).map((cell) =>
    cell.getAttribute("aria-label")?.replace(/^.+?番目、/, ""),
  );
}

function pressDigit(digit: number): void {
  fireEvent.click(
    within(screen.getByRole("group", { name: "数字入力" })).getByRole(
      "button",
      { name: String(digit) },
    ),
  );
}

function getReset(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

function findHinted(): HTMLElement | null {
  return (
    document
      .querySelector("[data-how-to-play-press-hint]")
      ?.closest("button") ?? null
  );
}

function readHinted(): string | null {
  const hinted = findHinted();
  return hinted?.getAttribute("aria-label") ?? hinted?.textContent ?? null;
}

/** 手がかりを順に押し、押した所の名前と、押した後に `readShown` で読んだものを返す。 */
function followHints<Shown>(readShown: () => Shown): [string | null, Shown][] {
  const followed: [string | null, Shown][] = [];
  for (let hinted = findHinted(); hinted !== null; hinted = findHinted()) {
    const name = readHinted();
    fireEvent.click(hinted);
    followed.push([name, readShown()]);
    if (followed.length > 10) {
      throw new Error("手がかりが終わらない");
    }
  }
  return followed;
}

// 判定は言葉を全部重ねて持ち、出しているものだけを読み上げに出す。
function readVerdicts(): string[] {
  return screen.getAllByRole("figure").map((figure) => {
    const layer = figure.querySelector(
      'figcaption [data-how-to-play-caption-layer][aria-hidden="false"]',
    );
    const reason = figure.querySelector("[data-how-to-play-verdict-reason]");
    return [layer?.textContent, reason?.textContent?.replace("・", "")]
      .filter(Boolean)
      .join(" ");
  });
}

function readSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => (sound as unknown as { url: string }).url)
    .map((url) => /([a-z-]+)\.flac/.exec(url)?.[1] ?? url);
}

describe("足し算のルールの例", () => {
  beforeEach(() => {
    renderExample(sumRuleExample, "sum");
  });

  test("触る前は、合っている盤と、下の3マスを全部足した盤を並べること", () => {
    const verdicts = readVerdicts();

    expect(verdicts).toEqual(["合っている 5＋4＝9", "合っていない 5＋4＝9"]);
    expect(getReset().disabled).toBe(true);
  });

  test("手がかりどおりに押すと、本番と同じ3マスが合っていない印になり、手がかりを消すこと", () => {
    const followed = followHints(() => readCells()[0]);

    expect(followed).toEqual([
      ["下から3段目の左から1番目、9", "9"],
      ["8", "8、合っていない"],
    ]);
    expect(readCells()).toEqual([
      "8、合っていない",
      "5、最初からある数、合っていない",
      "4、最初からある数、合っていない",
      "4、最初からある数",
      "1、最初からある数",
      "3、最初からある数",
    ]);
    expect(readVerdicts()[0]).toBe("合っていない 5＋4＝9");
  });

  describe("手がかりどおりに押し終えた場合", () => {
    beforeEach(() => {
      followHints(() => null);
    });

    test("元の数に直すと、もう一度手がかりを出すこと", () => {
      pressDigit(9);

      const hinted = readHinted();

      expect(hinted).toBe("8");
      expect(readVerdicts()[0]).toBe("合っている 5＋4＝9");
    });

    test("元に戻すと、触る前の盤と手がかりに戻ること", () => {
      fireEvent.click(getReset());

      const hinted = readHinted();

      expect(hinted).toBe("下から3段目の左から1番目、9");
      expect(readCells()[0]).toBe("9");
      expect(getReset().disabled).toBe(true);
    });
  });

  describe("左の盤のマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(listCells()[0]!);
    });

    test("桁の足りない数を書いている間は、途中と出すこと", () => {
      pressDigit(1);

      const [verdict] = readVerdicts();

      expect(verdict).toBe("途中");
    });

    test("隣の盤のマスを選ぶと、そこへ数字を入れること", () => {
      fireEvent.click(listCells(1)[0]!);
      pressDigit(9);

      const verdicts = readVerdicts();

      expect(verdicts).toEqual(["合っている 5＋4＝9", "合っている 5＋4＝9"]);
    });
  });
});

describe("いちばん下の段のルールの例", () => {
  beforeEach(() => {
    renderExample(distinctRuleExample, "distinct");
  });

  test("触る前は、全部違う数の盤と、足し算は合っていても同じ数がある盤を並べること", () => {
    const verdicts = readVerdicts();

    expect(verdicts).toEqual(["全部違う数", "同じ数がある 4が2つ"]);
    expect(readCells(1)).toEqual([
      "10、足し算で埋まった数",
      "5、足し算で埋まった数",
      "5、足し算で埋まった数",
      "4、最初からある数、合っていない",
      "1、最初からある数",
      "4、合っていない",
    ]);
  });

  test("手がかりどおりに押すと、重なった数だけが合っていない印になること", () => {
    followHints(() => null);

    const cells = readCells();

    expect(cells).toEqual(readCells(1));
    expect(readVerdicts()[0]).toBe("同じ数がある 4が2つ");
  });
});

describe("いちばん下の段のルールの例で、足し算を合わなくした場合", () => {
  beforeEach(() => {
    renderExample(distinctRuleExample, "distinct");
    fireEvent.click(listCells()[1]!);
    pressDigit(7);
  });

  test("判定は変えずに、赤くなったわけを添えること", () => {
    const [verdict] = readVerdicts();

    expect(verdict).toBe("全部違う数 足し算が合っていない");
  });

  test("同じ数もあるときは、この例のルールのわけだけを出すこと", () => {
    fireEvent.click(listCells()[5]!);
    pressDigit(4);

    const [verdict] = readVerdicts();

    expect(verdict).toBe("同じ数がある 4が2つ");
  });
});

describe("いちばん下の段のルールの例で、判定しない上のマスを書きかけにした場合", () => {
  beforeEach(() => {
    renderExample(distinctRuleExample, "distinct");
    fireEvent.click(listCells()[1]!);
    pressDigit(1);
  });

  test("いちばん下の段が全部違う数なら、判定を変えないこと", () => {
    const [verdict] = readVerdicts();

    expect(verdict).toBe("全部違う数");
  });
});

describe("残りが自動で埋まるルールの例", () => {
  beforeEach(() => {
    renderExample(fillRuleExample);
    followHints(() => null);
  });

  test("いちばん下の段を埋めると、上の空いたマスが足し算で埋まること", () => {
    const cells = readCells();

    expect(cells).toEqual([
      "9、最初からある数",
      "5、足し算で埋まった数",
      "4、足し算で埋まった数",
      "4、最初からある数",
      "1、最初からある数",
      "3",
    ]);
  });

  test("本番の入れる音と埋まる音を鳴らし、クリアの仕上げの音は鳴らさないこと", () => {
    const sounds = readSounds();

    expect(sounds).toEqual(["placed", "cleared-row"]);
  });

  test("全部埋まった後も、続けて別の数字に変えられること", () => {
    pressDigit(5);

    const [total, , right] = readCells();

    expect([total, right]).toEqual([
      "9、最初からある数、合っていない",
      "6、足し算で埋まった数、合っていない",
    ]);
  });
});

describe("操作の例", () => {
  const cases: readonly {
    name: string;
    example: NumberPyramidHowToPlayExample;
    cell: number;
    steps: readonly (readonly [pressed: string, shown: string])[];
    sounds: readonly string[];
  }[] = [
    {
      name: "マスを選んで数字を入れる",
      example: enterOperationExample,
      cell: 4,
      steps: [
        ["下から1段目の左から2番目、空き", "空き"],
        ["3", "3"],
      ],
      sounds: ["placed"],
    },
    {
      name: "2桁の数を続けて入れる",
      example: multiDigitOperationExample,
      cell: 1,
      steps: [
        ["下から2段目の左から1番目、空き", "空き"],
        ["1", "1"],
        ["2", "12"],
      ],
      sounds: ["placed", "placed"],
    },
    {
      name: "入れた数を変える",
      example: changeOperationExample,
      cell: 1,
      steps: [
        ["下から2段目の左から1番目、12", "12"],
        ["5", "5"],
      ],
      sounds: ["placed"],
    },
    {
      name: "入れた数を1桁ずつ、音を鳴らさずに消す",
      example: eraseOperationExample,
      cell: 1,
      steps: [
        ["下から2段目の左から1番目、12", "12"],
        ["消す", "1"],
        ["消す", "空き"],
      ],
      sounds: [],
    },
    {
      name: "メモを書いて1つ消し、数の入力に戻す",
      example: memoOperationExample,
      cell: 4,
      steps: [
        ["メモ", "空き"],
        ["下から1段目の左から2番目、空き", "空き"],
        ["2", "空き、メモ 2"],
        ["3", "空き、メモ 2・3"],
        ["2", "空き、メモ 3"],
        ["メモ", "空き、メモ 3"],
      ],
      sounds: ["memo-written", "memo-written", "memo-erased"],
    },
    {
      name: "2桁のメモを続けて2つ書く",
      example: multiDigitMemoOperationExample,
      cell: 1,
      steps: [
        ["メモ", "空き"],
        ["下から2段目の左から1番目、空き", "空き"],
        ["1", "空き、メモ 書きかけの1"],
        ["2", "空き、メモ 12"],
        ["1", "空き、メモ 12・書きかけの1"],
        ["3", "空き、メモ 12・13"],
      ],
      sounds: ["memo-written", "memo-written", "memo-written", "memo-written"],
    },
    {
      name: "数を入れてメモを隠し、消してまた出す",
      example: hiddenMemoOperationExample,
      cell: 4,
      steps: [
        ["下から1段目の左から2番目、空き、メモ 2・3・5", "空き、メモ 2・3・5"],
        ["3", "3"],
        ["消す", "空き、メモ 2・3・5"],
      ],
      sounds: ["placed"],
    },
    {
      name: "メモを全部、音を鳴らさずに消す",
      example: eraseMemoOperationExample,
      cell: 4,
      steps: [
        ["下から1段目の左から2番目、空き、メモ 2・3・5", "空き、メモ 2・3・5"],
        ["消す", "空き"],
      ],
      sounds: [],
    },
  ];

  describe.each(cases)("$name例の場合", ({ example, cell, steps, sounds }) => {
    beforeEach(() => {
      renderExample(example);
    });

    test("手がかりで順に示すこと", () => {
      const followed = followHints(() => readCells()[cell]);

      expect(followed).toEqual(steps);
      expect(readSounds()).toEqual(sounds);
    });

    describe("手がかりどおりに押し終えた場合", () => {
      let before: ReturnType<typeof readCells>;

      beforeEach(() => {
        before = readCells();
        followHints(() => null);
      });

      test("元に戻すと、最初の姿と手がかりに戻ること", () => {
        fireEvent.click(getReset());

        const after = readCells();

        expect(after).toEqual(before);
        expect(readHinted()).toBe(steps[0]?.[0]);
        expect(getReset().disabled).toBe(true);
      });
    });
  });
});

describe("例の盤でのキーボードの操作", () => {
  describe("マスを選んでフォーカスを置いた場合", () => {
    beforeEach(() => {
      renderExample(enterOperationExample);
      listCells()[4]!.focus();
      fireEvent.click(listCells()[4]!);
    });

    test("矢印キーで選んだマスに、数字のキーで入れること", () => {
      fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
      fireEvent.keyDown(document.activeElement!, { key: "5" });

      const cells = readCells();

      expect(cells.slice(3)).toEqual(["9、最初からある数", "空き", "5"]);
    });

    test("例の外のキーを受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "3" });

      const cells = readCells();

      expect(cells[4]).toBe("空き");
    });
  });

  describe("隣の盤のマスを選んだ場合", () => {
    beforeEach(() => {
      renderExample(distinctRuleExample, "distinct");
      fireEvent.click(listCells(1)[5]!);
    });

    test("こちらの盤で押した数字のキーを受けないこと", () => {
      fireEvent.keyDown(listCells()[5]!, { key: "6" });

      const entered = [readCells()[5], readCells(1)[5]];

      expect(entered).toEqual(["3", "4、合っていない"]);
    });
  });
});
