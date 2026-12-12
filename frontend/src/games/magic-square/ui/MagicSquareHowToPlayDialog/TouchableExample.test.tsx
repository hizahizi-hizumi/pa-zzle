import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  type MagicSquareInputMode,
  selectMagicSquareSessionCell,
} from "@/games/magic-square/session/session";
import {
  createMagicSquareExampleSession,
  getMagicSquareExampleCellIndex,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import type { MagicSquareExampleGroupState } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-hint";
import {
  _private as figureBoardsPrivate,
  givenRuleExample,
  lineRuleExample,
  type MagicSquareHowToPlayExample,
  memoClearedOperationExample,
  memoOperationExample,
  placeOperationExample,
  replaceOperationExample,
  usedValueRuleExample,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/TouchableExample";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";
import { playRejectionShake } from "@/lib/motion";

const { onFirstRow, wholeBoard } = figureBoardsPrivate;

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  playRejectionShake: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.mocked(playLayeredSound).mockClear();
  vi.mocked(playRejectionShake).mockClear();
});

/** 受け付けなかった押し方で揺らした要素（マスか数の札）。 */
function readShaken(): (Element | null | undefined)[] {
  return vi.mocked(playRejectionShake).mock.calls.map(([element]) => element);
}

function readPlayedSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => (sound as unknown as { url: string }).url);
}

/**
 * 例ごとの、見えている判定の言葉と、判定の下に添えたわけ。判定の言葉はどれも同じ場所に重ね、見えていない言葉は読み上げから外す。
 * 重ねた言葉の中にさらに重ねた言葉があるときは、いちばん内側の見えている言葉を読む。
 * わけは、判定の言葉の後ろに空白で区切って続ける。
 */
function readCaptions(): string[] {
  return screen.getAllByRole("figure").map((figure) => {
    const caption = figure.querySelector("figcaption");
    const shown = [
      ...(caption?.querySelectorAll('[aria-hidden="false"]') ?? []),
    ]
      .filter(
        (layer) =>
          layer.parentElement?.closest('[aria-hidden="true"]') == null &&
          layer.querySelector('[aria-hidden="false"]') === null,
      )
      .map((layer) => layer.textContent);
    const reason = caption
      ?.querySelector("[data-how-to-play-verdict-reason]")
      ?.textContent?.replace("・", "");
    return [...shown, ...(reason ? [reason] : [])].join(" ");
  });
}

function getBoard(index: number): HTMLElement {
  const board = screen.getAllByRole("group", { name: "魔方陣の盤面" })[index];
  if (board === undefined) {
    throw new Error(`board ${index} is missing`);
  }
  return board;
}

function getCell(board: number, row: number, column: number): HTMLElement {
  return within(getBoard(board)).getByRole("button", {
    name: new RegExp(`^${row}行${column}列`),
  });
}

/** `board` 番目の盤面の下に並んだ数の札。 */
function getValue(value: number, board = 0): HTMLButtonElement {
  const pad = screen.getAllByRole("group", { name: "盤面の下に並んだ数" })[
    board
  ];
  if (pad === undefined) {
    throw new Error(`pad ${board} is missing`);
  }
  return within(pad).getByRole("button", { name: String(value) });
}

function readRowSum(board: number): string | undefined {
  return within(getBoard(board))
    .getAllByText(/^1行目の合計/)
    .map((label) => label.textContent ?? "")[0];
}

/** 手がかり（破線の枠と指）を付けた所の要素。 */
function findHinted(): Element[] {
  return [...document.querySelectorAll("[data-how-to-play-press-hint]")].map(
    (hint) => hint.closest("button") ?? hint,
  );
}

/** ✓ / ✕ の印を付けた所（マスか数の札）の読み上げ名と、印の向き。 */
function readMarks(): string[] {
  return [...document.querySelectorAll("[data-how-to-play-verdict-mark]")]
    .flatMap((mark) => {
      const button = mark.closest("button");
      return button === null
        ? []
        : [
            `${button.getAttribute("aria-label") ?? button.textContent} ${mark.getAttribute("data-how-to-play-verdict-mark")}`,
          ];
    })
    .map((text) => text.replace(/\s+/g, " "));
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

function getMemoButton(): HTMLElement {
  return screen.getByRole("button", { name: "メモ" });
}

function getUndoButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: "待った" });
}

function readCellLabel(board: number, row: number, column: number) {
  return getCell(board, row, column).getAttribute("aria-label");
}

/** 例の盤面から作った面で、1つ目の盤面の `at`（0始まりの行と列）のマスを選んだ状態。 */
function selectCellState(
  example: MagicSquareHowToPlayExample,
  at: readonly [number, number],
  inputMode: MagicSquareInputMode = "value",
): MagicSquareExampleGroupState {
  return {
    sessions: example.boards.map((board, index) => {
      const session = createMagicSquareExampleSession(board);
      return index === 0
        ? selectMagicSquareSessionCell(
            session,
            getMagicSquareExampleCellIndex(at),
          )
        : session;
    }),
    inputMode,
  };
}

function renderExample(
  example: MagicSquareHowToPlayExample,
  caption?: "line" | "given" | "used-values" | "memo",
  startState?: MagicSquareExampleGroupState,
) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample
        example={example}
        caption={caption}
        startState={startState}
      />
    </HowToPlayExamplePanel>,
  );
}

describe("列の合計のルールの例を描いた場合", () => {
  beforeEach(() => {
    renderExample(lineRuleExample, "line");
  });

  test("最初は、盤面ごとに数を並べ、そろった行をそろう、空きがあるのに合計に届いた行をそろわないとし、そろった行の右端に手がかりを付けること", () => {
    const pads = screen.getAllByRole("group", { name: "盤面の下に並んだ数" });
    const captions = readCaptions();
    const rowSum = readRowSum(1);
    const hinted = findHinted();
    const resetDisabled = getResetButton().disabled;

    expect(pads).toHaveLength(2);
    expect(captions).toEqual([
      "そろう",
      "そろわない 空きがあるのに合計に届いた",
    ]);
    expect(rowSum).toBe("1行目の合計 34 空きがあるのに合計に届いた");
    expect(hinted).toEqual([getCell(0, 1, 4)]);
    expect(resetDisabled).toBe(true);
  });

  test("盤面の下に並んだ数は、盤面ごとに、その盤面にある数をくぼみにすること", () => {
    const disabled = [getValue(16, 0), getValue(16, 1), getValue(5, 1)].map(
      (button) => button.disabled,
    );

    expect(disabled).toEqual([false, true, false]);
  });

  test("マスを選ぶ前に数を押すと、本番と同じく受け付けずに受け付けない音を鳴らすこと", () => {
    fireEvent.click(getValue(12));

    const rowSum = readRowSum(0);
    const sounds = readPlayedSounds();

    expect(rowSum).toBe("1行目の合計 34 そろった");
    expect(sounds).toEqual([expect.stringContaining("rejected")]);
  });

  describe("手がかりのマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(0, 1, 4));
    });

    test("マスを選んだ姿にし、手がかりをその盤面の下に並んだ数の札へ移し、元に戻すボタンを出すこと", () => {
      const pressed = getCell(0, 1, 4).getAttribute("aria-pressed");
      const hinted = findHinted();
      const resetDisabled = getResetButton().disabled;

      expect(pressed).toBe("true");
      expect(hinted).toEqual([getValue(12, 0)]);
      expect(resetDisabled).toBe(false);
    });

    test("ほかの盤面の下に並んだ数を押すと、その盤面のマスを選んでいないので、受け付けずに盤面を変えず、手がかりを残すこと", () => {
      fireEvent.click(getValue(12, 1));

      const rowSums = [readRowSum(0), readRowSum(1)];
      const sounds = readPlayedSounds();
      const hinted = findHinted();

      expect(rowSums).toEqual([
        "1行目の合計 34 そろった",
        "1行目の合計 34 空きがあるのに合計に届いた",
      ]);
      expect(sounds).toEqual([expect.stringContaining("rejected")]);
      expect(hinted).toEqual([getValue(12, 0)]);
    });

    test("ほかの盤面の下に並んだ数を押すと、本番でマスを選ばずに押したときと同じく、押した盤面の下の数の札だけを揺らすこと", () => {
      fireEvent.click(getValue(12, 1));

      const shaken = readShaken();

      expect(shaken).toEqual([getValue(12, 1)]);
    });

    test("手がかりの数を押すと、置き換えた数で行の合計を出し直し、埋まって合計が合わないとしてそろわないにし、手がかりを消すこと", () => {
      fireEvent.click(getValue(12, 0));

      const rowSum = readRowSum(0);
      const caption = readCaptions()[0];
      const hinted = findHinted();

      expect(rowSum).toBe("1行目の合計 35 埋まって合計が合わない");
      expect(caption).toBe("そろわない 埋まって合計が合わない");
      expect(hinted).toEqual([]);
    });

    test("手がかりの数を押すと、本番の数を置く音を鳴らすこと", () => {
      fireEvent.click(getValue(12, 0));

      const played = readPlayedSounds();

      expect(played).toEqual([expect.stringContaining("placed")]);
    });

    test("選んだマスの数を押すと、外して、埋まり切らない途中の行として判定し直すこと", () => {
      fireEvent.click(getValue(11, 0));

      const caption = readCaptions()[0];

      expect(caption).toBe("途中");
    });
  });

  describe("そろわない行の空きのマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(1, 1, 3));
    });

    test("数を置いて埋めると、埋まって合計が合わない行として判定し直すこと", () => {
      fireEvent.click(getValue(1, 1));

      const caption = readCaptions()[1];

      expect(caption).toBe("そろわない 埋まって合計が合わない");
    });
  });
});

describe("数を1回ずつ使うルールの例を描いた場合", () => {
  beforeEach(() => {
    renderExample(usedValueRuleExample, "used-values");
  });

  test("最初は、盤面にある数の札に ✕、ほかの札に ✓ を付け、盤面にある数を押せなくし、両方の凡例を出すこと", () => {
    const marks = readMarks();
    const disabled = getValue(4).disabled;
    const captions = readCaptions();

    expect(marks.filter((mark) => mark.endsWith("disallowed"))).toEqual([
      "4 disallowed",
      "5 disallowed",
      "14 disallowed",
    ]);
    expect(marks.filter((mark) => mark.endsWith(" allowed"))).toHaveLength(13);
    expect(disabled).toBe(true);
    expect(captions).toEqual(["まだ置ける、もう置いてある"]);
  });

  describe("空きのマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(0, 1, 4));
    });

    test("手がかりの数を置くと、行をそろった合計にし、置いた数の札を本番と同じく選んだマスの数として縁取り、印を付けないこと", () => {
      fireEvent.click(getValue(11));

      const shown = {
        rowSum: readRowSum(0),
        selected: getValue(11).getAttribute("aria-pressed"),
        marks: readMarks().filter((mark) => mark.startsWith("11 ")),
      };

      expect(shown).toEqual({
        rowSum: "1行目の合計 34 そろった",
        selected: "true",
        marks: [],
      });
    });
  });

  describe("最初から置いてある数のマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(0, 1, 1));
    });

    test("✓ の札を押すと、受け付けずにそのマスを揺らし、凡例の場所に最初から置いてある数と出すこと", () => {
      fireEvent.click(getValue(6));

      const shown = {
        cell: readCellLabel(0, 1, 1),
        shaken: readShaken(),
        captions: readCaptions(),
      };

      expect(shown).toEqual({
        cell: "1行1列 14",
        shaken: [getCell(0, 1, 1)],
        captions: ["最初から置いてある数"],
      });
    });
  });
});

describe("数を1回ずつ使うルールの例で最初から置いてある数のマスを選んで ✓ の札を押した場合", () => {
  beforeEach(() => {
    renderExample(
      usedValueRuleExample,
      "used-values",
      selectCellState(usedValueRuleExample, [0, 0]),
    );
    fireEvent.click(getValue(6));
  });

  test("置いた数のマスを選ぶと、わけを消して凡例に戻すこと", () => {
    fireEvent.click(getCell(0, 1, 2));

    const captions = readCaptions();

    expect(captions).toEqual(["まだ置ける、もう置いてある"]);
  });
});

describe("数を1回ずつ使うルールの例で空きのマスに数を置いた盤面の場合", () => {
  const filledExample: MagicSquareHowToPlayExample = {
    ...usedValueRuleExample,
    boards: [onFirstRow("14 +4 +5 +11")],
  };

  beforeEach(() => {
    renderExample(filledExample, "used-values");
  });

  test("置いた4のマスを選ぶと、置いた11の札にも ✕ を付け、選んだマスの4の札を縁取って印を外すこと", () => {
    fireEvent.click(getCell(0, 1, 2));

    const shown = {
      disallowed: readMarks().filter((mark) => mark.endsWith("disallowed")),
      selected: getValue(4).getAttribute("aria-pressed"),
    };

    expect(shown).toEqual({
      disallowed: ["5 disallowed", "11 disallowed", "14 disallowed"],
      selected: "true",
    });
  });

  describe("置いた4のマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(0, 1, 2));
    });

    test("✓ の札を押すと、選んだマスの置いた数と置き換えて本番の置く音を鳴らし、凡例を出したままにすること", () => {
      fireEvent.click(getValue(6));

      const shown = {
        cell: readCellLabel(0, 1, 2),
        sounds: readPlayedSounds(),
        captions: readCaptions(),
      };

      expect(shown).toEqual({
        cell: "1行2列 6",
        sounds: [expect.stringContaining("placed")],
        captions: ["まだ置ける、もう置いてある"],
      });
    });
  });
});

describe("最初から置いてある数のルールの例を描いた場合", () => {
  beforeEach(() => {
    renderExample(givenRuleExample, "given");
  });

  test("最初は、最初から置いてある数に ✕、置いた数に ✓ を付け、両方の凡例を出し、最初から置いてある数に手がかりを付けること", () => {
    const marks = readMarks();
    const captions = readCaptions();
    const hinted = findHinted();

    expect(marks).toEqual([
      "1行1列 14 disallowed",
      "1行2列 4 disallowed",
      "1行3列 5 allowed",
    ]);
    expect(captions).toEqual(["変えられる、変えられない"]);
    expect(hinted).toEqual([getCell(0, 1, 1)]);
  });

  describe("最初から置いてある数を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(0, 1, 1));
    });

    test("手がかりの数を押すと、数を変えずにそのマスを揺らして受け付けない音を鳴らし、凡例の場所にわけを出し、手がかりを置いた数のマスへ移すこと", () => {
      fireEvent.click(getValue(6));

      const shown = {
        cell: readCellLabel(0, 1, 1),
        shaken: readShaken(),
        sounds: readPlayedSounds(),
        captions: readCaptions(),
        hinted: findHinted(),
      };

      expect(shown).toEqual({
        cell: "1行1列 14",
        shaken: [getCell(0, 1, 1)],
        sounds: [expect.stringContaining("rejected")],
        captions: ["最初から置いてある数"],
        hinted: [getCell(0, 1, 3)],
      });
    });
  });

  describe("置いた数のマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(getCell(0, 1, 3));
    });

    test("別の数を押すと、置き換えて ✓ を付けたままにすること", () => {
      fireEvent.click(getValue(6));

      const marks = readMarks();

      expect(marks).toContain("1行3列 6 allowed");
    });
  });
});

describe("最初から置いてある数のルールの例で最初から置いてある数を選んで手がかりの数を押した場合", () => {
  beforeEach(() => {
    renderExample(
      givenRuleExample,
      "given",
      selectCellState(givenRuleExample, [0, 0]),
    );
    fireEvent.click(getValue(6));
  });

  test("置いた数のマスを選ぶと、わけを消して凡例に戻すこと", () => {
    fireEvent.click(getCell(0, 1, 3));

    const captions = readCaptions();

    expect(captions).toEqual(["変えられる、変えられない"]);
  });
});

describe("メモの操作の例を描いてマスを選んだ場合", () => {
  beforeEach(() => {
    renderExample(memoOperationExample);
    fireEvent.click(getCell(0, 1, 3));
  });

  test("手がかりをメモのボタンへ移すこと", () => {
    const hinted = findHinted();

    expect(hinted).toEqual([getMemoButton()]);
  });

  test("本番と同じく、盤面の下に並んだ数の後ろにメモ・待ったの順にボタンを置くこと", () => {
    const pad = screen.getByRole("group", { name: "盤面の下に並んだ数" });

    const names = within(pad)
      .getAllByRole("button")
      .slice(-2)
      .map((button) => button.getAttribute("aria-label"));

    expect(names).toEqual(["メモ", "待った"]);
  });

  test("まだ盤面を変えていないので、待ったを押せなくすること", () => {
    const disabled = getUndoButton().disabled;

    expect(disabled).toBe(true);
  });

  test("メモを押すと、メモを書く入れ方にし、手がかりを数の札へ移すこと", () => {
    fireEvent.click(getMemoButton());

    const pressed = getMemoButton().getAttribute("aria-pressed");
    const hinted = findHinted();

    expect(pressed).toBe("true");
    expect(hinted).toEqual([getValue(5)]);
  });
});

describe("メモの操作の例でメモを書く入れ方にして空きのマスを選んだ場合", () => {
  beforeEach(() => {
    renderExample(
      memoOperationExample,
      undefined,
      selectCellState(memoOperationExample, [0, 2], "memo"),
    );
  });

  test("数を押すと、メモを書き、本番のメモを書く音を鳴らすこと", () => {
    fireEvent.click(getValue(5));

    const cell = readCellLabel(0, 1, 3);
    const sounds = readPlayedSounds();

    expect(cell).toBe("1行3列 空き メモ 5");
    expect(sounds).toEqual([expect.stringContaining("memo-written")]);
  });

  test("メモのボタンを押すと、数を置く入れ方に戻すこと", () => {
    fireEvent.click(getMemoButton());

    const pressed = getMemoButton().getAttribute("aria-pressed");

    expect(pressed).toBe("false");
  });

  describe("数を押してメモを書いた場合", () => {
    beforeEach(() => {
      fireEvent.click(getValue(5));
    });

    test("待ったを押すと、書いたメモを消して1つ前の盤面に戻し、待ったを押せなくすること", () => {
      fireEvent.click(getUndoButton());

      const cell = readCellLabel(0, 1, 3);
      const disabled = getUndoButton().disabled;

      expect(cell).toBe("1行3列 空き");
      expect(disabled).toBe(true);
    });
  });
});

describe("メモの操作の例でメモを書く入れ方にしてメモを書いたマスを選んだ場合", () => {
  const memoExample: MagicSquareHowToPlayExample = {
    ...memoOperationExample,
    boards: [onFirstRow("+14 +4 . .", [{ at: [0, 2], values: [5] }])],
  };

  beforeEach(() => {
    renderExample(
      memoExample,
      undefined,
      selectCellState(memoExample, [0, 2], "memo"),
    );
  });

  test("書いたメモの数を押すと、メモを消し、本番のメモを消す音を鳴らすこと", () => {
    fireEvent.click(getValue(5));

    const cell = readCellLabel(0, 1, 3);
    const sounds = readPlayedSounds();

    expect(cell).toBe("1行3列 空き");
    expect(sounds).toEqual([expect.stringContaining("memo-erased")]);
  });
});

describe("メモの例でメモを書く入れ方にして、3つ書いたマスを選んだ場合", () => {
  const threeMemosExample: MagicSquareHowToPlayExample = {
    ...memoOperationExample,
    boards: [onFirstRow("+14 +4 . .", [{ at: [0, 2], values: [1, 2, 3] }])],
  };

  beforeEach(() => {
    renderExample(
      threeMemosExample,
      "memo",
      selectCellState(threeMemosExample, [0, 2], "memo"),
    );
  });

  test("4つ目を押すと、メモを書き、例の下に何も出さないこと", () => {
    fireEvent.click(getValue(5));

    const cell = readCellLabel(0, 1, 3);
    const caption = readCaptions()[0];

    expect(cell).toBe("1行3列 空き メモ 1 2 3 5");
    expect(caption).toBe("");
  });
});

describe("メモの例でメモを書く入れ方にして、4つ書いたマスを選んだ場合", () => {
  const fourMemosExample: MagicSquareHowToPlayExample = {
    ...memoOperationExample,
    boards: [onFirstRow("+14 +4 . .", [{ at: [0, 2], values: [1, 2, 3, 5] }])],
  };

  beforeEach(() => {
    renderExample(
      fourMemosExample,
      "memo",
      selectCellState(fourMemosExample, [0, 2], "memo"),
    );
  });

  test("5つ目は本番と同じく受け付けずにそのマスを揺らして受け付けない音を鳴らし、例の下にメモは4つまでと出すこと", () => {
    fireEvent.click(getValue(6));

    const shown = {
      cell: readCellLabel(0, 1, 3),
      shaken: readShaken(),
      sounds: readPlayedSounds(),
      caption: readCaptions()[0],
    };

    expect(shown).toEqual({
      cell: "1行3列 空き メモ 1 2 3 5",
      shaken: [getCell(0, 1, 3)],
      sounds: [expect.stringContaining("rejected")],
      caption: "メモは4つまで",
    });
  });
});

describe("メモの例でメモを書く入れ方にして、置いた数のマスを選んだ場合", () => {
  beforeEach(() => {
    renderExample(
      memoOperationExample,
      "memo",
      selectCellState(memoOperationExample, [0, 0], "memo"),
    );
  });

  test("数を押すと、本番と同じく受け付けずにそのマスを揺らし、例の下にメモは空いたマスだけと出すこと", () => {
    fireEvent.click(getValue(5));

    const shown = {
      cell: readCellLabel(0, 1, 1),
      shaken: readShaken(),
      caption: readCaptions()[0],
    };

    expect(shown).toEqual({
      cell: "1行1列 14",
      shaken: [getCell(0, 1, 1)],
      caption: "メモは空いたマスだけ",
    });
  });
});

describe("数を置くとメモが消える例でメモを書いたマスを選んだ場合", () => {
  beforeEach(() => {
    renderExample(memoClearedOperationExample);
    fireEvent.click(getCell(0, 1, 3));
  });

  test("数を置くと、置いた数と同じ数のメモを、ほかのマスからも消すこと", () => {
    fireEvent.click(getValue(5));

    const otherCell = readCellLabel(0, 1, 4);

    expect(otherCell).toBe("1行4列 空き メモ 11");
  });
});

describe("置き換えの例で置いた数のマスを選んだ場合", () => {
  beforeEach(() => {
    renderExample(replaceOperationExample);
    fireEvent.click(getCell(0, 1, 4));
  });

  test("置いてある数と同じ数を押すと、数を外して空きにし、本番と同じく外す音を鳴らすこと", () => {
    fireEvent.click(getValue(9));

    const cell = readCellLabel(0, 1, 4);
    const sounds = readPlayedSounds();

    expect(cell).toBe("1行4列 空き");
    expect(sounds).toEqual([expect.stringContaining("removed")]);
  });
});

describe("置き方の例で、空きを1つ残して最後の空きのマスを選んだ場合", () => {
  const lastEmptyExample: MagicSquareHowToPlayExample = {
    ...placeOperationExample,
    boards: [
      {
        region: wholeBoard,
        rows: ["14 +4 +5 11", "9 +2 7 16", "8 +13 . 1", "+3 15 +10 +6"],
      },
    ],
  };

  beforeEach(() => {
    renderExample(
      lastEmptyExample,
      undefined,
      selectCellState(lastEmptyExample, [2, 2]),
    );
  });

  test("答えの数を置くと、本番と同じく、すべての列を合計にそろえてクリアの音を鳴らすこと", () => {
    fireEvent.click(getValue(12));

    const rowSum = readRowSum(0);
    const clearSoundCount = vi.mocked(playLayeredSound).mock.calls.length;

    expect(rowSum).toBe("1行目の合計 34 そろった");
    expect(clearSoundCount).toBe(1);
  });

  describe("答えの数を置いて解き終えた場合", () => {
    beforeEach(() => {
      fireEvent.click(getValue(12));
    });

    test("本番と同じく、マスを押しても選ばないこと", () => {
      fireEvent.click(getCell(0, 1, 2));

      const pressed = getCell(0, 1, 2).getAttribute("aria-pressed");

      expect(pressed).not.toBe("true");
    });
  });
});
