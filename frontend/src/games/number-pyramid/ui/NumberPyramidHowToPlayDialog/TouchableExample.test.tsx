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
  fillRuleExample,
  memoOperationExample,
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

/** 手がかりを順に押し、押した所の名前を返す。 */
function followHints(): (string | null)[] {
  const names: (string | null)[] = [];
  for (let hinted = findHinted(); hinted !== null; hinted = findHinted()) {
    names.push(readHinted());
    fireEvent.click(hinted);
    if (names.length > 10) {
      throw new Error("手がかりが終わらない");
    }
  }
  return names;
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
    const pressed = followHints();

    expect(pressed).toEqual(["下から3段目の左から1番目、9", "8"]);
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

  test("元の数に直すと、もう一度手がかりを出すこと", () => {
    followHints();
    pressDigit(9);

    const hinted = readHinted();

    expect(hinted).toBe("8");
    expect(readVerdicts()[0]).toBe("合っている 5＋4＝9");
  });

  test("桁の足りない数を書いている間は、途中と出すこと", () => {
    fireEvent.click(listCells()[0]!);
    pressDigit(1);

    const [verdict] = readVerdicts();

    expect(verdict).toBe("途中");
  });

  test("隣の盤のマスを選ぶと、そこへ数字を入れること", () => {
    fireEvent.click(listCells()[0]!);
    fireEvent.click(listCells(1)[0]!);
    pressDigit(9);

    const verdicts = readVerdicts();

    expect(verdicts).toEqual(["合っている 5＋4＝9", "合っている 5＋4＝9"]);
  });

  test("元に戻すと、触る前の盤と手がかりに戻ること", () => {
    followHints();
    fireEvent.click(getReset());

    const hinted = readHinted();

    expect(hinted).toBe("下から3段目の左から1番目、9");
    expect(readCells()[0]).toBe("9");
    expect(getReset().disabled).toBe(true);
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
    followHints();

    const cells = readCells();

    expect(cells).toEqual(readCells(1));
    expect(readVerdicts()[0]).toBe("同じ数がある 4が2つ");
  });
});

describe("残りが自動で埋まるルールの例", () => {
  beforeEach(() => {
    renderExample(fillRuleExample);
    followHints();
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
  const cases: readonly [
    string,
    NumberPyramidHowToPlayExample,
    readonly string[],
    number,
    string,
  ][] = [
    [
      "マスを選んで数字を入れる",
      enterOperationExample,
      ["下から1段目の左から2番目、空き", "3"],
      4,
      "3",
    ],
    [
      "2桁の数を続けて入れる",
      multiDigitOperationExample,
      ["下から2段目の左から1番目、空き", "1", "2"],
      1,
      "12",
    ],
    [
      "入れた数を変えてから、1桁ずつ消す",
      changeOperationExample,
      ["下から2段目の左から1番目、12", "1", "3", "消す", "消す"],
      1,
      "空き",
    ],
    [
      "メモを書いて1つ消し、数の入力に戻す",
      memoOperationExample,
      ["下から1段目の左から2番目、空き", "メモ", "2", "3", "2", "メモ"],
      4,
      "空き、メモ 3",
    ],
    [
      "数で隠れたメモを、数を消して出してから、全部消す",
      eraseMemoOperationExample,
      ["下から1段目の左から2番目、空き、メモ 2・3・5", "3", "消す", "消す"],
      4,
      "空き",
    ],
  ];

  test.each(cases)(
    "%sまでを、手がかりで順に示すこと",
    (_, example, expected, cell, result) => {
      renderExample(example);

      const pressed = followHints();

      expect(pressed).toEqual(expected);
      expect(readCells()[cell]).toBe(result);
    },
  );

  describe("マスにフォーカスを置いた場合", () => {
    beforeEach(() => {
      renderExample(enterOperationExample);
      listCells()[4]!.focus();
    });

    test("矢印キーで選んだマスに、数字のキーで入れること", () => {
      fireEvent.click(listCells()[4]!);
      fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
      fireEvent.keyDown(document.activeElement!, { key: "5" });

      const cells = readCells();

      expect(cells.slice(3)).toEqual(["9、最初からある数", "空き", "5"]);
    });
  });

  test("例の外のキーを受けないこと", () => {
    renderExample(enterOperationExample);
    fireEvent.click(listCells()[4]!);
    fireEvent.keyDown(document.body, { key: "3" });

    const cells = readCells();

    expect(cells[4]).toBe("空き");
  });
});
