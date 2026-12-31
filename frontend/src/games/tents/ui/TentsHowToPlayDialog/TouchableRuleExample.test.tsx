import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  blockedTreeExample,
  countExamples,
  pairExamples,
  sharedTentExamples,
  spacingExamples,
  type TentsRuleExample,
  unpairedTreeExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { TouchableRuleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableRuleExample";
import { STATE_MARK_DELAY_MS } from "@/games/violation-mark-timing";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.mocked(playSound).mockClear();
});

function renderExample(example: TentsRuleExample): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableRuleExample example={example} />
    </HowToPlayExamplePanel>,
  );
}

// 見えない判定は読み上げから外れるので、図のアクセシブル名で読む。
function readCaption(): string {
  let caption = "";
  screen.getByRole("figure", {
    name: (name) => {
      caption = name;
      return true;
    },
  });
  return caption;
}

function press(name: RegExp): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

/** 例に出ている手がかりのマスを押す。 */
function pressHint(): void {
  const cellIndex = Number(readHintedCells());
  const cell = screen
    .getAllByRole("button")
    .find(
      (button) => button.getAttribute("data-cell-index") === String(cellIndex),
    );
  if (cell === undefined) {
    throw new Error("手がかりのマスが無い");
  }
  fireEvent.click(cell);
}

/** 見せていない判定の言葉。 */
function listHiddenVerdicts(): (string | null)[] {
  return Array.from(
    document.querySelectorAll(
      "[data-how-to-play-caption-layer][aria-hidden='true']",
    ),
    (layer) => layer.textContent,
  );
}

function areMarksSettled(): boolean {
  return document.querySelector("[data-marks-settled]") !== null;
}

function waitForMarks(): void {
  act(() => {
    vi.advanceTimersByTime(STATE_MARK_DELAY_MS);
  });
}

function readHintedCells(): string | null {
  return (
    document
      .querySelector("[data-hint-cells]")
      ?.getAttribute("data-hint-cells") ?? null
  );
}

function listPairs(): (string | null)[] {
  return Array.from(document.querySelectorAll("[data-pair]"), (outline) =>
    outline.getAttribute("data-pair"),
  );
}

function listViolatedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button")
    .filter((cell) => cell.hasAttribute("data-violated"))
    .map((cell) => cell.getAttribute("aria-label")?.split(" ")[0]);
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

describe("TouchableRuleExample", () => {
  describe("まだ張っていない木の例の場合", () => {
    beforeEach(() => {
      renderExample(pairExamples[0]);
    });

    test("触る前は途中と言い、手がかりを出し、元に戻せず、外の数字を出さないこと", () => {
      const caption = readCaption();

      expect(caption).toBe("途中");
      expect(readHintedCells()).toBe("3");
      expect(getResetButton().disabled).toBe(true);
      expect(screen.queryAllByRole("img")).toEqual([]);
    });

    test("手がかりを押すと、本番と同じ音でテントを張り、組になると言うこと", () => {
      pressHint();

      const caption = readCaption();

      expect(caption).toBe("組になる");
      expect(listPlayedSounds()).toEqual(["tent-pitched"]);
      expect(readHintedCells()).toBeNull();
    });

    test("触った後に元に戻すと、最初の姿・判定・手がかりに戻ること", () => {
      pressHint();
      fireEvent.click(getResetButton());

      const caption = readCaption();

      expect(caption).toBe("途中");
      expect(
        screen.getByRole("button", { name: "2行1列 空き地" }),
      ).toBeDefined();
      expect(readHintedCells()).toBe("3");
      expect(getResetButton().disabled).toBe(true);
    });

    test("押し続けて最初の姿に戻すと、手がかりも戻り、元に戻すボタンを押せなくなること", () => {
      press(/^2行1列/);
      press(/^2行1列/);
      press(/^2行1列/);

      const hinted = readHintedCells();

      expect(hinted).toBe("3");
      expect(getResetButton().disabled).toBe(true);
    });

    test("木を押すと、盤面を変えずに枝葉の音で返すこと", () => {
      press(/^2行2列/);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["tree-rustled"]);
      expect(getResetButton().disabled).toBe(true);
    });
  });

  describe("木の隣に1つ張った後の場合", () => {
    beforeEach(() => {
      renderExample(pairExamples[0]);
      pressHint();
    });

    test("同じ木の反対側にも張ると、赤くなるのを待ってから、組にならないわけを言うこと", () => {
      press(/^2行3列/);
      const beforeDelay = readCaption();
      waitForMarks();

      const afterDelay = readCaption();

      expect([beforeDelay, afterDelay]).toEqual([
        "組になる",
        "組にならない・木1本に2つ以上",
      ]);
      expect(listViolatedCells()).toEqual(["2行1列", "2行3列"]);
    });
  });

  describe("斜めにも張った例の場合", () => {
    beforeEach(() => {
      renderExample(pairExamples[1]);
    });

    test("別の決まりも破ったときも、教える決まりを破ったわけだけを言うこと", () => {
      press(/^3行3列/);
      waitForMarks();

      const caption = readCaption();

      expect(caption).toBe("組にならない・隣に木が無い");
      expect(screen.queryByText("くっついたテント")).toBeNull();
    });

    test("触る前と元に戻した後は、赤を待たずに出すこと", () => {
      const before = [areMarksSettled(), listViolatedCells()];
      pressHint();
      const touched = areMarksSettled();
      fireEvent.click(getResetButton());

      const after = [areMarksSettled(), listViolatedCells()];

      expect(before).toEqual([true, ["1行1列"]]);
      expect(touched).toBe(false);
      expect(after).toEqual([true, ["1行1列"]]);
    });
  });

  describe("2本の木の隣にテントがある例の場合", () => {
    test("木とテントの組を囲み、右上のテントがどちらの木と組かを言うこと", () => {
      renderExample(sharedTentExamples[0]);

      const caption = readCaption();

      expect(caption).toBe("組になる・右上は左の木と組");
      expect(listPairs()).toEqual(["1-2", "5-8"]);
    });

    test.each([
      [
        "下の木のテントを左の木の隣へ移す例",
        sharedTentExamples[0],
        "組になる・右上は下の木と組",
        ["1-0", "5-2"],
      ],
      [
        "左の木のテントを下の木の隣へ移す例",
        sharedTentExamples[1],
        "組になる・右上は左の木と組",
        ["1-2", "5-8"],
      ],
    ] as const)(
      "%s は、手がかりどおりに押すと、右上のテントの組になる木が替わること",
      (_, example, expectedCaption, expectedPairs) => {
        renderExample(example);
        pressHint();
        const between = [readCaption(), listPairs()];
        pressHint();

        const after = [readCaption(), listPairs(), readHintedCells()];

        expect(between).toEqual(["途中", []]);
        expect(after).toEqual([expectedCaption, expectedPairs, null]);
      },
    );
  });

  test("1つだけ張った例は、手がかりを押すと、離れていると言うこと", () => {
    renderExample(spacingExamples[0]);
    const before = readCaption();
    pressHint();

    const after = [readCaption(), listHiddenVerdicts(), listViolatedCells()];

    expect(before).toBe("途中");
    expect(after).toEqual(["離れている", ["くっついている", "途中"], []]);
  });

  test("くっつけて張った例は、テントが1つになると途中、離して張り直すと離れていると言うこと", () => {
    renderExample(spacingExamples[1]);

    const captions = [1, 2].map(() => {
      pressHint();
      return readCaption();
    });

    expect(captions).toEqual(["途中", "離れている"]);
  });

  test("テントの足りない木の例は、手がかりどおりに押すと、赤い木が無くなって組になること", () => {
    renderExample(unpairedTreeExample);
    const before = [readCaption(), listViolatedCells()];
    pressHint();
    const between = readCaption();
    pressHint();

    const after = [readCaption(), listViolatedCells(), readHintedCells()];

    expect(before).toEqual(["組にならない・テントの足りない木", ["4行4列"]]);
    expect(between).toBe("途中");
    expect(after).toEqual(["組になる", [], null]);
  });

  test("テントの足りない木の隣へ先に張ると、どのテントも赤くならないので、途中と言ってテントが余ることを添えること", () => {
    renderExample(unpairedTreeExample);
    press(/^3行4列/);

    const caption = readCaption();

    expect(caption).toBe("途中・テントが余る");
    expect(listViolatedCells()).toEqual([]);
  });

  test("ふさがった木の例は、張らない印を空き地に戻すと、赤い木が無くなること", () => {
    renderExample(blockedTreeExample);
    const before = [readCaption(), listViolatedCells()];
    pressHint();

    const after = [readCaption(), listViolatedCells(), listPlayedSounds()];

    expect(before).toEqual(["ふさがっている", ["1行1列"]]);
    expect(after).toEqual(["ふさがっていない", [], ["emptied"]]);
  });

  describe("外の数字のある例の場合", () => {
    test("外の数字を行と列の数だけ出し、数字より多く張ると、赤くなるのを待ってから言葉を替えること", () => {
      renderExample(countExamples[0]);
      const numberCount = screen.getAllByRole("img").length;
      press(/^1行3列/);
      const beforeDelay = readCaption();
      waitForMarks();

      const afterDelay = readCaption();

      expect(numberCount).toBe(6);
      expect([beforeDelay, afterDelay]).toEqual(["途中", "数字より多い"]);
    });

    test("最後のテントを張ると、待たずに数字どおりと言い、盤面だけを完成させてクリアの音は鳴らさず、もう押せなくなること", async () => {
      renderExample(countExamples[0]);
      pressHint();
      const caption = readCaption();
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      const cells = screen.getAllByRole<HTMLButtonElement>("button", {
        name: /^\d行\d列/,
      });

      expect(caption).toBe("数字どおり");
      expect(document.querySelector("[data-completed]")).not.toBeNull();
      expect(cells.every((cell) => cell.disabled)).toBe(true);
      expect(listPlayedSounds()).toEqual(["tent-pitched"]);
    });

    test("動きを減らす設定でも、完成の姿に替えてクリアの音を鳴らさないこと", () => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
          matches: true,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );
      renderExample(countExamples[0]);
      pressHint();

      const completed = document.querySelector("[data-completed]");

      expect(completed).not.toBeNull();
      expect(listPlayedSounds()).toEqual(["tent-pitched"]);
    });

    test("多すぎる行と列の数字に赤の印を、数がそろった数字に薄くする印を付けること", () => {
      renderExample(countExamples[1]);

      const marks = screen
        .getAllByRole("img")
        .map((number) => [
          number.getAttribute("aria-label"),
          number.hasAttribute("data-violated"),
          number.hasAttribute("data-exact"),
        ]);

      expect(marks).toEqual([
        ["1列目 テント2 足りない", false, false],
        ["2列目 テント0 数字どおり", false, false],
        ["3列目 テント0 数字より多い", true, false],
        ["1行目 テント1 数字より多い", true, false],
        ["2行目 テント0 数字どおり", false, false],
        ["3行目 テント1 足りない", false, false],
      ]);
    });

    test("完成した後に元に戻すと、昼の最初の姿からもう一度張れること", async () => {
      renderExample(countExamples[0]);
      pressHint();
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      fireEvent.click(getResetButton());
      const restored = document.querySelector("[data-completed]");
      pressHint();

      const caption = readCaption();

      expect(restored).toBeNull();
      expect(caption).toBe("数字どおり");
    });
  });
});
