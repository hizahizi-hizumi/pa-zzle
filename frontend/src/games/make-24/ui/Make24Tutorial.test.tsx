import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  editMake24Formula,
  type Make24Formula,
} from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import {
  findMake24TutorialEdit,
  make24Tutorial,
  make24TutorialNumbers,
} from "@/games/make-24/tutorial/tutorial";
import { Make24Tutorial } from "@/games/make-24/ui/Make24Tutorial";
import { REDUCED_MOTION_CLEAR_HOLD_MS } from "@/games/play-motion";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(make24Tutorial));
type Progress = typeof started;

function writeFormula(progress: Progress, formula: Make24Formula): Progress {
  return performTutorialAction(make24Tutorial, progress, {
    type: "write",
    formula,
  });
}

function write(progress: Progress, text: string): Progress {
  const tokens = parseMake24FormulaText(text, make24TutorialNumbers);
  return writeFormula(progress, { tokens, caret: tokens.length });
}

/** 押す所を示す手順を、示したとおりに終えた所。 */
function finishGuidedStep(start: Progress): Progress {
  let progress = start;
  while (progress.stepIndex === start.stepIndex) {
    const edit = findMake24TutorialEdit(
      getTutorialSituation(make24Tutorial, progress),
      progress.boardState,
    )!;
    progress = writeFormula(
      progress,
      editMake24Formula(progress.boardState.formula, edit),
    );
  }
  return progress;
}

const written = finishGuidedStep(started);
const opened = finishGuidedStep(written);
const enclosed = write(opened, "(10+2)×4+1");
const freed = write(enclosed, "(10−2)×4+1");
const completed = completeTutorial(write(freed, "(10−2)×(4−1)"));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function press(...names: readonly string[]): void {
  for (const name of names) {
    fireEvent.click(screen.getByRole("button", { name }));
  }
}

function pressKeys(...keys: readonly string[]): void {
  for (const key of keys) {
    fireEvent.keyDown(document.body, { key });
  }
}

function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** 指の付いた所。入力位置の印は、右隣の字で表す。 */
function readPointed(): string | null {
  const pointer = document.querySelector('[data-tutorial-cue="pointer"]');
  return (
    pointer?.closest("button")?.getAttribute("aria-label") ??
    pointer?.closest("[data-written-token]")?.textContent ??
    null
  );
}

function readFormula(): string {
  return Array.from(
    document.querySelectorAll("[data-written-token]"),
    (token) => token.textContent,
  ).join("");
}

function queryCue(kind: string): Element | null {
  return document.querySelector(`[data-tutorial-cue="${kind}"]`);
}

describe("Make24Tutorial", () => {
  const onClose = vi.fn();
  const onStart = vi.fn();

  function renderTutorial(initialProgress: Progress) {
    render(
      <Make24Tutorial
        open
        playStart={{ difficulty: "2", onStart }}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("解き終えた盤面から始めの盤面へ替えている間の場合", () => {
    beforeEach(() => {
      Element.prototype.animate = vi.fn(
        () =>
          ({
            finished: new Promise(() => {}),
            cancel() {},
          }) as unknown as Animation,
      );
      renderTutorial(startTutorial(make24Tutorial));
      press("はじめる");
    });

    test("キーを押しても、式に入れないこと", () => {
      pressKeys("1", "0", "+");

      const written = Array.from(
        document.querySelectorAll('[data-formula-row][aria-label^="まだ"]'),
      );

      expect(written).toHaveLength(1);
    });
  });

  describe("式を書く手順の場合", () => {
    beforeEach(() => {
      renderTutorial(started);
    });

    test("式の順に、押す所へ印を移すこと", () => {
      const pointed = ["10", "足す", "2", "掛ける", "4", "足す", "1"].map(
        (name) => {
          const shown = readPointed();
          press(name);
          return shown;
        },
      );

      expect(pointed).toEqual(["10", "足す", "2", "掛ける", "4", "足す", "1"]);
      expect(readFormula()).toBe("10+2×4+1");
    });

    test("印のほかを押すと、式を変えず、印を濃くし直すこと", () => {
      press("4");

      const recall = document.querySelector('[data-tutorial-cue="recall"]');

      expect(readFormula()).toBe("");
      expect(recall).not.toBeNull();
    });

    test("示した数を、数字のキーで続けて打てること", () => {
      pressKeys("1", "0", "+");

      const formula = readFormula();

      expect(formula).toBe("10+");
    });

    test("示したとおりに入れた字に、正しい手の合図を重ねること", () => {
      press("10");

      const acknowledged = queryCue("acknowledgement");

      expect(acknowledged).not.toBeNull();
    });

    test("書き終えると、答えを読む間を置いてから、次の一言と印へ替えること", () => {
      press("10", "足す", "2", "掛ける", "4", "足す", "1");
      const heldMessage = screen.queryByText(/順に押して/);
      const heldPointed = readPointed();
      wait(1200);

      const message = screen.queryByText(/19になりました/);
      const pointed = readPointed();

      expect(heldMessage).not.toBeNull();
      expect(heldPointed).toBeNull();
      expect(message).not.toBeNull();
      expect(pointed).toBe("10");
    });
  });

  describe("先頭に「(」を入れる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(written);
    });

    test("矢印キーで先頭まで動かすと、「(」のボタンへ印を移すこと", () => {
      const before = readPointed();
      pressKeys(...Array(7).fill("ArrowLeft"));

      const recall = queryCue("recall");
      const pointed = readPointed();

      expect(before).toBe("10");
      expect(recall).toBeNull();
      expect(pointed).toBe("かっこを開く");
    });

    test("読み上げで1つずつ動かしても、「(」のボタンへ印を移すこと", () => {
      for (let count = 0; count < 7; count += 1) {
        press("入力位置を左へ");
      }

      const pointed = readPointed();

      expect(pointed).toBe("かっこを開く");
    });

    test("縦の線を示した所から離すと、印を濃くし直すこと", () => {
      pressKeys("ArrowLeft", "ArrowRight");

      const recall = queryCue("recall");

      expect(recall).not.toBeNull();
    });
  });

  describe("閉じかっこを入れる所を選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(opened);
    });

    test("手が止まったときだけ押す所を示し、縦の線を動かした後は続けて押す字を示すこと", () => {
      const before = readPointed();
      wait(8000);
      const idle = readPointed();
      pressKeys("ArrowRight", "ArrowRight", "ArrowRight");

      const afterMove = readPointed();

      expect(before).toBeNull();
      expect(idle).toBe("×");
      expect(afterMove).toBe("かっこを閉じる");
    });

    test("10+2を囲むと、囲んだ所に合図を重ね、間を置いて次の一言へ替えること", () => {
      pressKeys("ArrowRight", "ArrowRight", "ArrowRight", ")");
      const achieved = queryCue("achievement");
      wait(1200);

      const message = screen.queryByText(/49になりました/);

      expect(achieved).not.toBeNull();
      expect(message).not.toBeNull();
      expect(queryCue("achievement")).toBeNull();
    });
  });

  describe("記号を選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(enclosed);
    });

    test("縦の線を動かす所を示し、動かした後は手が止まるまで記号を示さないこと", () => {
      const caretPointed = readPointed();
      pressKeys(...Array(6).fill("ArrowLeft"));
      const whileChoosing = readPointed();
      wait(8000);

      const idle = readPointed();

      expect(caretPointed).toBe("2");
      expect(whileChoosing).toBeNull();
      expect(idle).toBe("引く");
    });

    test("8にならない式には、できた数を言い、続けて直せるようにすること", () => {
      pressKeys(...Array(6).fill("ArrowLeft"), "*");
      const message = screen.queryByText(/10×2は20になりました/);
      pressKeys("-");

      const formula = readFormula();
      const achieved = queryCue("achievement");

      expect(message).not.toBeNull();
      expect(formula).toBe("(10−2)×4+1");
      expect(achieved).not.toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(freed);
    });

    test("手が止まっても印を付けず、ヒントを求めたときだけ付けること", () => {
      wait(20_000);
      const before = readPointed();
      press("ヒント");

      const after = readPointed();
      const message = screen.queryByText(/4と1をかっこで囲んで/);

      expect(before).toBeNull();
      expect(after).toBe("4");
      expect(message).not.toBeNull();
    });

    test("ヒントは、縦の線を動かす間は残し、式が変わったら消して、もう一度求められるようにすること", () => {
      press("ヒント");
      pressKeys("ArrowLeft", "ArrowLeft", "ArrowLeft");
      const afterMove = readPointed();
      const heldMessage = screen.queryByText(/かっこで囲んで/);
      pressKeys("(");

      const afterWrite = readPointed();
      const message = screen.queryByText(/かっこで囲んで/);
      const hintButton = screen.queryByRole("button", { name: "ヒント" });

      expect(afterMove).toBe("かっこを開く");
      expect(heldMessage).not.toBeNull();
      expect(afterWrite).toBeNull();
      expect(message).toBeNull();
      expect(hintButton).not.toBeNull();
    });

    test("式を全部消すと、式を作ることから言い直すこと", () => {
      pressKeys(...Array(9).fill("Backspace"));

      const message = screen.queryByText(/24になる式を作りましょう/);

      expect(message).not.toBeNull();
    });

    test("ヒントの後に違う手を打つと、出た答えを言うこと", () => {
      pressKeys("ArrowLeft");
      press("ヒント");
      pressKeys("-");

      const message = screen.queryByText(/答えが31になりました/);

      expect(message).not.toBeNull();
    });
  });

  describe("動きを減らす設定で、24になる式を書いた場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderTutorial(write(freed, "(10−2)×(4−"));
      press("1");
    });

    test("完成の一言を出し、式を読む間を置いてから、覚えたルールを見せること", () => {
      const message = screen.queryByText("24ができました");
      const heldRecap = screen.queryByRole("list", { name: "覚えたルール" });
      wait(REDUCED_MOTION_CLEAR_HOLD_MS);

      const recap = screen.queryByRole("list", { name: "覚えたルール" });

      expect(message).not.toBeNull();
      expect(heldRecap).toBeNull();
      expect(recap).not.toBeNull();
    });
  });

  describe("完成を見せ終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completed);
    });

    test("本番へ進む操作で、本番を始めること", () => {
      press("レベル 2を遊ぶ");

      expect(onStart).toHaveBeenCalledOnce();
      expect(onClose).not.toHaveBeenCalled();
    });

    test("もう一度を押すと、導入を見せずに最初の手順から始めること", () => {
      press("もう一度");

      expect(readPointed()).toBe("10");
      expect(readFormula()).toBe("");
    });
  });

  describe("プレイ中のメニューから開いて完成を見せ終えた場合", () => {
    beforeEach(() => {
      render(
        <Make24Tutorial open initialProgress={completed} onClose={onClose} />,
      );
    });

    test("プレイ中の問題へのつながりを言い、プレイへ戻れること", () => {
      const message = screen.queryByText("プレイ中の問題と同じルールです");
      press("プレイに戻る");

      expect(message).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
