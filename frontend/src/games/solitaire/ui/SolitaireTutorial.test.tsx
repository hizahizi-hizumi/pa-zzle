import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";
import { solitaireSuitSymbols } from "@/games/solitaire/puzzle/card-text";
import { solitaireTutorial } from "@/games/solitaire/tutorial/tutorial";
import { SOLITAIRE_CLEAR_HOLD_MS } from "@/games/solitaire/ui/board/board-motion-timing";
import { SolitaireTutorial } from "@/games/solitaire/ui/SolitaireTutorial";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { intro, steps, freePlay, completion } = solitaireTutorial;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function toShownText(text: string): string {
  return text.replaceAll("\n", " ");
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ソリティア" });
}

function readText(element: Element): string {
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** 文を画面に出している要素。札のマークは描いた形と読み上げの字に分けて描くので、要素の中の文字を合わせて読む。 */
function queryShownText(text: string): Element | null {
  const shown = toShownText(text);
  return (
    within(getScreen()).queryAllByText(
      (_, element) =>
        element !== null &&
        readText(element) === shown &&
        ![...element.children].some((child) => readText(child) === shown),
    )[0] ?? null
  );
}

function getPile(name: RegExp): HTMLElement {
  return within(getScreen()).getByRole("button", { name });
}

function getColumn(columnNumber: number): HTMLElement {
  return getPile(new RegExp(`^列${columnNumber}、`));
}

function pressStart(): void {
  fireEvent.click(
    within(getScreen()).getByRole("button", { name: "はじめる" }),
  );
}

/** 印を付けた山。列は `列<番号>`、上の段は山の種類で言う。 */
function readMark(): string | null {
  const mark = getScreen().querySelector("[data-tutorial-mark]");
  if (mark === null) {
    return null;
  }
  const column = mark.getAttribute("data-tutorial-mark-column");
  return column === null
    ? mark.getAttribute("data-tutorial-mark")
    : `列${column}`;
}

/** 印の山を押す。 */
function tapMark(): void {
  const mark = readMark();
  if (mark === null) {
    throw new Error("印がありません");
  }
  if (mark.startsWith("列")) {
    fireEvent.click(getColumn(Number(mark.slice(1))));
    return;
  }
  if (mark === "foundation") {
    const suit = getScreen()
      .querySelector("[data-tutorial-mark]")!
      .getAttribute("data-tutorial-mark-suit") as SolitaireSuit;
    fireEvent.click(
      getPile(new RegExp(`^${solitaireSuitSymbols[suit]}の組札、`)),
    );
    return;
  }
  const names = { stock: /^山札、/, waste: /^捨て札、/ } as const;
  fireEvent.click(getPile(names[mark as keyof typeof names]));
}

/** 印のある手順を、印の山を押してすべて終える。 */
function finishMarkedSteps(): void {
  for (let press = 0; press < 20 && readMark() !== null; press += 1) {
    tapMark();
  }
}

/** 手を離した後、ヒントの印を押して解き終える。 */
function solveWithHints(): void {
  for (let press = 0; press < 40; press += 1) {
    const hint = within(getScreen()).queryByRole("button", { name: "ヒント" });
    if (hint === null) {
      return;
    }
    fireEvent.click(hint);
    tapMark();
    if (readMark() !== null) {
      tapMark();
    }
  }
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

describe("SolitaireTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  beforeEach(() => {
    vi.useFakeTimers();
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      render(
        <SolitaireTutorial
          open={true}
          playStart={playStart}
          onClose={onClose}
        />,
      );
    });

    test("入口で、何をするパズルかとゴールの一言を、4つの組札にKまで積み上げた盤面と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const caption = queryShownText(intro.goalCaption);
      const spades = getPile(/^♠の組札、/).getAttribute("aria-label");

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(spades).toBe("♠の組札、♠K");
    });

    test("はじめるを押すと、始めの盤面に替え、最初の手順の一言と、運ぶ札の印を出すこと", () => {
      pressStart();

      const headline = queryShownText(steps[0]!.message.headline);
      const firstColumn = getColumn(1).getAttribute("aria-label");

      expect(headline).not.toBeNull();
      expect(firstColumn).toBe("列1、♥K ♥Q ♠Q");
      expect(readMark()).toBe("列1");
    });
  });

  describe("始めた場合", () => {
    beforeEach(() => {
      render(
        <SolitaireTutorial
          open={true}
          playStart={playStart}
          onClose={onClose}
        />,
      );
      pressStart();
    });

    test("印の無い列を押すと、選ばずに、今の手順で何をするかを言い、印の線を濃くし直すこと", () => {
      fireEvent.click(getColumn(2));

      const offStep = queryShownText(steps[0]!.offStepMessage.headline);
      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getColumn(2).getAttribute("aria-pressed")).toBe("false");
      expect(offStep).not.toBeNull();
      expect(recall).not.toBeNull();
    });

    test("印の札を選ぶと、組札に印を移し、置き先を押す一言に替えること", () => {
      fireEvent.click(getColumn(1));

      const headline = queryShownText(steps[0]!.destinationMessage!.headline);

      expect(readMark()).toBe("foundation");
      expect(headline).not.toBeNull();
    });

    test("一言の中の札のマークを本番の札と同じ形で描き、読み上げには字のマークを残すこと", () => {
      fireEvent.click(getColumn(1));

      const message = queryShownText(steps[0]!.destinationMessage!.headline)!;
      const visible = message.cloneNode(true) as Element;
      for (const hidden of visible.querySelectorAll(".sr-only")) {
        hidden.remove();
      }

      expect(message.querySelector('[data-suit-mark="spades"]')).not.toBeNull();
      expect(visible.textContent).not.toContain("♠");
      expect(message.textContent).toContain("Q♠");
    });

    test("印の札を選んだ後に印の無い列を押すと、選んだまま、組札を押す一言で返すこと", () => {
      fireEvent.click(getColumn(1));
      fireEvent.click(getColumn(2));

      const offStep = queryShownText(
        steps[0]!.destinationOffStepMessage!.headline,
      );

      expect(getColumn(1).getAttribute("aria-pressed")).toBe("true");
      expect(offStep).not.toBeNull();
    });

    test("印のとおりに運ぶと、組札へ運び、次の手順の一言と印を出して、進み具合を進めること", () => {
      fireEvent.click(getColumn(1));
      fireEvent.click(getPile(/^♠の組札、/));

      const spades = getPile(/^♠の組札、/).getAttribute("aria-label");
      const headline = queryShownText(steps[1]!.message.headline);

      expect(spades).toBe("♠の組札、♠Q");
      expect(headline).not.toBeNull();
      expect(readMark()).toBe("列1");
      expect(getProgressValue()).not.toBe("0");
    });
  });

  describe("列に重ねるルールを伝えた後に、選んだ並びを重ねられない列へ置こうとした場合", () => {
    beforeEach(() => {
      render(
        <SolitaireTutorial
          open={true}
          playStart={playStart}
          onClose={onClose}
        />,
      );
      pressStart();
      // 操作の手順と、列に重ねる手順を終え、並びを動かす手順で列2 の並びを選ぶ。
      for (let press = 0; press < 4; press += 1) {
        tapMark();
      }
      fireEvent.click(getColumn(2));
    });

    test("選んだまま、並びの始まりの Q♣ を Q♥ に重ねようとして数に当たったことを言うこと", () => {
      fireEvent.click(getColumn(3));

      const violation = queryShownText(
        "Q♣はQ♥の上に置けません\n数が1つ小さい札だけ置けます",
      );

      expect(getColumn(2).getAttribute("aria-pressed")).toBe("true");
      expect(violation).not.toBeNull();
    });
  });

  describe("印のある手順をすべて終えた場合", () => {
    beforeEach(() => {
      render(
        <SolitaireTutorial
          open={true}
          playStart={playStart}
          onClose={onClose}
        />,
      );
      pressStart();
      finishMarkedSteps();
    });

    test("印を付けずに、動かせる札を探す一言にし、ヒントを出さないこと", () => {
      const headline = queryShownText(steps.at(-1)!.message.headline);
      const hint = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });

      expect(readMark()).toBeNull();
      expect(headline).not.toBeNull();
      expect(hint).toBeNull();
    });

    test("動かせる札があるうちに山札を押すと、めくらずに、山札をめくる前に動かせる札を探すよう勧めること", () => {
      const stockBefore = getPile(/^山札、/).getAttribute("aria-label");
      fireEvent.click(getPile(/^山札、/));

      const message = queryShownText(
        "山札をめくる前に\n動かせる札を探してみましょう",
      );

      expect(getPile(/^山札、/).getAttribute("aria-label")).toBe(stockBefore);
      expect(message).not.toBeNull();
    });

    describe("動かせる札を組札へ運んだ場合", () => {
      beforeEach(() => {
        fireEvent.click(getColumn(3));
        fireEvent.click(getPile(/^♦の組札、/));
      });

      test("手を離して残りを運ぶ一言と、並びを選んで組札をタップすると手前の札だけを運べることを言い、印を出さずにヒントを出しておくこと", () => {
        const headline = queryShownText(freePlay.headline);
        const detail = queryShownText(freePlay.detail!);
        const hint = within(getScreen()).queryByRole("button", {
          name: "ヒント",
        });

        expect(headline).not.toBeNull();
        expect(detail).not.toBeNull();
        expect(readMark()).toBeNull();
        expect(hint).not.toBeNull();
      });

      test("並びを選んだまま空の捨て札を押すと、選んだまま、捨て札に置けないことと直し方を言うこと", () => {
        fireEvent.click(getColumn(1));
        fireEvent.click(getPile(/^捨て札、/));

        const headline = queryShownText(
          "K♥からJ♥までの並びは捨て札に置けません\n捨て札には山札の札だけ出ます",
        );
        const detail = queryShownText("Q♣とJ♥だけをK♦の上に置きます");

        expect(getColumn(1).getAttribute("aria-pressed")).toBe("true");
        expect(headline).not.toBeNull();
        expect(detail).not.toBeNull();
      });

      test("何も選ばずに空いた列を押すと、選択できる札が無いことと、動かす札を選択することを言うこと", () => {
        fireEvent.click(getColumn(6));

        const headline = queryShownText("空いた列には選択できる札がありません");
        const detail = queryShownText("動かす札をタップして選択します");

        expect(headline).not.toBeNull();
        expect(detail).not.toBeNull();
      });

      test("ヒントを押すと、次に動かす札に印を付けること", () => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "ヒント" }),
        );

        const mark = readMark();

        expect(mark).not.toBeNull();
      });

      describe("ヒントを押した場合", () => {
        let sourceMark: string | null;

        beforeEach(() => {
          fireEvent.click(
            within(getScreen()).getByRole("button", { name: "ヒント" }),
          );
          sourceMark = readMark();
        });

        test("印の札を選ぶと、置き先に印を移し、ヒントを出さないこと", () => {
          tapMark();

          const hint = within(getScreen()).queryByRole("button", {
            name: "ヒント",
          });

          expect(readMark()).not.toBeNull();
          expect(readMark()).not.toBe(sourceMark);
          expect(hint).toBeNull();
        });

        test("印の置き先へ置くと、印を消してヒントを出し直すこと", () => {
          tapMark();
          tapMark();

          const hint = within(getScreen()).queryByRole("button", {
            name: "ヒント",
          });

          expect(readMark()).toBeNull();
          expect(hint).not.toBeNull();
        });

        test("印の無い札を選ぶと、印を消してヒントを出し直すこと", () => {
          const other = [1, 2, 3, 4].find(
            (columnNumber) =>
              `列${columnNumber}` !== sourceMark &&
              !getColumn(columnNumber)
                .getAttribute("aria-label")!
                .endsWith("、空"),
          )!;
          fireEvent.click(getColumn(other));

          const hint = within(getScreen()).queryByRole("button", {
            name: "ヒント",
          });

          expect(getColumn(other).getAttribute("aria-pressed")).toBe("true");
          expect(readMark()).toBeNull();
          expect(hint).not.toBeNull();
        });
      });

      describe("残りを運び終えた場合", () => {
        beforeEach(() => {
          solveWithHints();
          act(() => {
            vi.advanceTimersByTime(SOLITAIRE_CLEAR_HOLD_MS);
          });
        });

        test("完成と、全てのレベルが同じルールで、残りのルールは遊び方で見られると伝え、覚えたルールを並べること", () => {
          const headline = queryShownText(completion.home.headline);
          const detail = queryShownText(completion.home.detail!);
          const recap = within(getScreen())
            .getByRole("list", { name: "覚えたルール" })
            .querySelectorAll("li").length;

          expect(headline).not.toBeNull();
          expect(detail).not.toBeNull();
          expect(recap).toBe(solitaireTutorial.rules.length);
        });

        test("遊ぶボタンを押すと、ゲームのホームで開いているレベルを始めること", () => {
          fireEvent.click(
            within(getScreen()).getByRole("button", {
              name: "レベル 2を遊ぶ",
            }),
          );

          expect(playStart.onStart).toHaveBeenCalledOnce();
        });

        test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
          fireEvent.click(
            within(getScreen()).getByRole("button", { name: "もう一度" }),
          );

          const headline = queryShownText(steps[0]!.message.headline);

          expect(headline).not.toBeNull();
          expect(getColumn(1).getAttribute("aria-label")).toBe("列1、♥K ♥Q ♠Q");
        });
      });
    });
  });

  describe("札を動かして見せる環境の場合", () => {
    // 動きは、押すたびに `finishCardMotions` で終えるまで終わらない。
    let unfinished: (() => void)[];

    async function finishCardMotions(): Promise<void> {
      await act(async () => {
        for (const finish of unfinished.splice(0)) {
          finish();
        }
        for (let turn = 0; turn < 5; turn += 1) {
          await Promise.resolve();
        }
      });
    }

    function getHeadline(): string {
      return getScreen().querySelector("[aria-live]")?.textContent ?? "";
    }

    beforeEach(async () => {
      unfinished = [];
      window.ResizeObserver = vi.fn(function ResizeObserver(
        callback: ResizeObserverCallback,
      ) {
        return {
          observe() {
            callback(
              [
                {
                  contentRect: { width: 390, height: 560 },
                } as ResizeObserverEntry,
              ],
              this as unknown as ResizeObserver,
            );
          },
          unobserve() {},
          disconnect() {},
        };
      }) as unknown as typeof ResizeObserver;
      Object.defineProperty(HTMLElement.prototype, "animate", {
        configurable: true,
        value() {
          let finish = () => {};
          const finished = new Promise<void>((resolve) => {
            finish = resolve;
          });
          unfinished.push(finish);
          return { finished, finish, cancel() {} } as unknown as Animation;
        },
      });
      render(
        <SolitaireTutorial
          open={true}
          playStart={playStart}
          onClose={onClose}
        />,
      );
      pressStart();
      await finishCardMotions();
    });

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
      Reflect.deleteProperty(window, "ResizeObserver");
    });

    describe("山札を戻す手順で、山札を押した場合", () => {
      let progressBefore: string | null;

      beforeEach(async () => {
        // 札を動かす4つの手順を2回ずつ押して終え、めくる手順で山札を1回押し、捨て札の札を動かす手順を2回押して終える。
        for (let press = 0; press < 11; press += 1) {
          tapMark();
          await finishCardMotions();
        }
        progressBefore = getProgressValue();
        fireEvent.click(getPile(/^山札、/));
      });

      test("札が動いている間は、山札を戻す手順の一言と進み具合を留めること", () => {
        const headline = getHeadline();

        expect(headline).toContain(steps[6]!.message.headline);
        expect(getProgressValue()).toBe(progressBefore);
      });

      test("札が動き終えたら、次の手順の一言にすること", async () => {
        await finishCardMotions();

        expect(getHeadline()).toContain(steps[7]!.message.headline);
      });
    });

    describe("読みの手順を、札を組札へ運ぶ手で終えた場合", () => {
      beforeEach(async () => {
        for (let press = 0; press < 30 && readMark() !== null; press += 1) {
          tapMark();
          await finishCardMotions();
        }
        fireEvent.click(getColumn(3));
        fireEvent.click(getPile(/^♦の組札、/));
      });

      test("札が動いている間は、読みの手順の一言を留め、ヒントを出さないこと", () => {
        const hint = within(getScreen()).queryByRole("button", {
          name: "ヒント",
        });

        expect(getHeadline()).toContain(steps.at(-1)!.message.headline);
        expect(hint).toBeNull();
      });

      test("札が動き終えたら、残りを運ぶ一言にし、ヒントを出すこと", async () => {
        await finishCardMotions();

        const hint = within(getScreen()).queryByRole("button", {
          name: "ヒント",
        });

        expect(getHeadline()).toContain(freePlay.headline);
        expect(hint).not.toBeNull();
      });
    });

    describe("列に重ねる手順で、重ねられない列を押してから印の列を押した場合", () => {
      beforeEach(async () => {
        tapMark();
        await finishCardMotions();
        tapMark();
        await finishCardMotions();
        // Q♥ を選び、列2 の J♥ に当ててから、印の K♣ を押す。
        tapMark();
        fireEvent.click(getColumn(2));
        await finishCardMotions();
        tapMark();
      });

      test("札が動いている間は、列に重ねる手順の一言を留めること", () => {
        const headline = getHeadline();

        expect(headline).toContain(steps[1]!.message.headline);
      });
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      render(<SolitaireTutorial open={true} onClose={onClose} />);
      pressStart();
      finishMarkedSteps();
      fireEvent.click(getColumn(3));
      fireEvent.click(getPile(/^♦の組札、/));
      solveWithHints();
      act(() => {
        vi.advanceTimersByTime(SOLITAIRE_CLEAR_HOLD_MS);
      });
    });

    test("プレイ中の盤面と同じルールで、残りのルールは遊び方で見られると伝えること", () => {
      const detail = queryShownText(completion.play.detail!);

      expect(detail).not.toBeNull();
    });

    test("プレイに戻るを押すと、チュートリアルを閉じること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
