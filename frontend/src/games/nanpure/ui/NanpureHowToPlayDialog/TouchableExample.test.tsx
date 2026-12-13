import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  eraseOperationExample,
  givenRuleExample,
  notesOperationExample,
  rowRuleExample,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/nanpure/ui/NanpureHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

/** 例ごとの、見えている判定の言葉。判定の言葉はどれも同じ場所に重ね、見えていない言葉は読み上げから外す。 */
function readVerdicts(): string[] {
  return screen
    .getAllByRole("figure")
    .map(
      (figure) =>
        figure.querySelector('figcaption [aria-hidden="false"]')?.textContent ??
        "",
    );
}

function getBoard(index: number): HTMLElement {
  const board = screen
    .getAllByRole("group")
    .filter((group) => group.tagName !== "FIELDSET")[index];
  if (board === undefined) {
    throw new Error(`board ${index} is missing`);
  }
  return board;
}

function getDigit(digit: number): HTMLButtonElement {
  return within(screen.getByRole("group", { name: "数字入力" })).getByText(
    String(digit),
  ) as HTMLButtonElement;
}

/** 手がかり（破線の枠と指）を付けた所の要素。 */
function findHinted(): Element[] {
  return [...document.querySelectorAll("[data-how-to-play-press-hint]")].map(
    (hint) => hint.closest("button") ?? hint,
  );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

function listPlayedSoundUrls(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => (sound as unknown as { url: string }).url);
}

describe("形のルールの例を描いた場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={rowRuleExample} caption="unit" />
      </HowToPlayExamplePanel>,
    );
  });

  test("最初は、できる形とできない形の判定を出し、できる形の入れた数字に手がかりを付けること", () => {
    const verdicts = readVerdicts();
    const hinted = findHinted();
    const resetDisabled = getResetButton().disabled;

    expect(verdicts).toEqual(["できる", "できない"]);
    expect(hinted).toEqual([
      within(getBoard(0)).getByRole("button", { name: /^1行5列、2/ }),
    ]);
    expect(resetDisabled).toBe(true);
  });

  test("手がかりのマスを押すと、マスを選んだ姿にし、手がかりを数字のボタンへ移し、元に戻すボタンを出すこと", () => {
    fireEvent.click(
      within(getBoard(0)).getByRole("button", { name: /^1行5列/ }),
    );
    const pressed = within(getBoard(0))
      .getByRole("button", { name: /^1行5列/ })
      .getAttribute("aria-pressed");
    const hinted = findHinted();
    const resetDisabled = getResetButton().disabled;

    expect(pressed).toBe("true");
    expect(hinted).toEqual([getDigit(6)]);
    expect(resetDisabled).toBe(false);
  });

  describe("手がかりのマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(
        within(getBoard(0)).getByRole("button", { name: /^1行5列/ }),
      );
    });

    test("手がかりの数字を押すと、重なった数字に本番と同じ印を付け、できない判定にし、手がかりを消すこと", () => {
      fireEvent.click(getDigit(6));
      const conflicted = within(getBoard(0))
        .getAllByRole("button")
        .filter((cell) => cell.getAttribute("aria-invalid") === "true")
        .map((cell) => cell.getAttribute("aria-label"));
      const verdicts = readVerdicts();
      const hinted = findHinted();

      expect(conflicted).toEqual([
        "1行1列、6、初期ヒント、競合",
        "1行5列、6、誤り、競合",
      ]);
      expect(verdicts).toEqual(["できない", "できない"]);
      expect(hinted).toEqual([]);
    });

    test("手がかりの数字を押すと、答えと違う数字を入れた本番のミスの音を鳴らすこと", () => {
      fireEvent.click(getDigit(6));
      const played = listPlayedSoundUrls();

      expect(played).toHaveLength(1);
      expect(played[0]).toContain("mistake-entered");
    });
  });

  describe("できない形の重なった数字のマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(
        within(getBoard(1)).getByRole("button", { name: /^1行9列/ }),
      );
    });

    test("答えの数字に入れ替えると、できる判定に替わること", () => {
      fireEvent.click(getDigit(4));
      const verdicts = readVerdicts();

      expect(verdicts).toEqual(["できる", "できる"]);
    });
  });
});

describe("最初からある数字のルールの例を描いた場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={givenRuleExample} caption="given" />
      </HowToPlayExamplePanel>,
    );
  });

  test("最初は、手がかりの最初からある数字の答えとして変えられない判定を出すこと", () => {
    const verdicts = readVerdicts();

    expect(verdicts).toEqual(["変えられない"]);
  });

  test("最初は、別のルールで重なったことを添えないこと", () => {
    const caption = screen.getByRole("figure").querySelector("figcaption");

    expect(caption?.textContent).not.toContain("重なる");
  });

  test("最初からある数字を選ぶと、数字のボタンを押せなくし、手がかりを消すこと", () => {
    fireEvent.click(screen.getByRole("button", { name: /^1行1列/ }));
    const digitDisabled = getDigit(1).disabled;
    const verdicts = readVerdicts();
    const hinted = findHinted();

    expect(digitDisabled).toBe(true);
    expect(verdicts).toEqual(["変えられない"]);
    expect(hinted).toEqual([]);
  });

  test("入れた数字を選ぶと、数字のボタンを押せるようにし、変えられる判定にすること", () => {
    fireEvent.click(screen.getByRole("button", { name: /^1行2列/ }));
    const digitDisabled = getDigit(1).disabled;
    const verdicts = readVerdicts();

    expect(digitDisabled).toBe(false);
    expect(verdicts).toEqual(["変えられる"]);
  });

  describe("入れた数字を選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(screen.getByRole("button", { name: /^1行2列/ }));
    });

    test("ブロックの最初からある数字と同じ数字に変えると、変えられる判定のまま、ブロックで重なることを判定の下に添えること", () => {
      fireEvent.click(getDigit(7));
      const verdicts = readVerdicts();
      const caption = screen
        .getByRole("figure")
        .querySelector("figcaption")?.textContent;

      expect(verdicts).toEqual(["変えられる"]);
      expect(caption).toContain("ブロックで重なる");
    });
  });
});

describe("メモの操作の例を描いた場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={notesOperationExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("手がかりのマスを選ぶと、手がかりをメモのボタンへ移すこと", () => {
    fireEvent.click(screen.getByRole("button", { name: /^1行2列/ }));
    const hinted = findHinted();

    expect(hinted).toEqual([screen.getByRole("button", { name: "メモ" })]);
  });

  test("メモを押すと、本番と同じにメモをオンにすること", () => {
    fireEvent.click(screen.getByRole("button", { name: "メモ" }));
    const pressed = screen
      .getByRole("button", { name: "メモ" })
      .getAttribute("aria-pressed");

    expect(pressed).toBe("true");
  });
});

describe("消し方の例を描いた場合", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={eraseOperationExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("手がかりのマスを選ぶと、手がかりを消すボタンへ移すこと", () => {
    fireEvent.click(screen.getByRole("button", { name: /^2行2列/ }));
    const hinted = findHinted();

    expect(hinted).toEqual([screen.getByRole("button", { name: "消す" })]);
  });

  describe("手がかりのマスを選んだ場合", () => {
    beforeEach(() => {
      fireEvent.click(screen.getByRole("button", { name: /^2行2列/ }));
    });

    test("消すを押すと、入れた数字を消し、手がかりを消すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "消す" }));
      const cellLabel = screen
        .getByRole("button", { name: /^2行2列/ })
        .getAttribute("aria-label");
      const hinted = findHinted();

      expect(cellLabel).toMatch(/^2行2列、空き/);
      expect(hinted).toEqual([]);
    });
  });
});
