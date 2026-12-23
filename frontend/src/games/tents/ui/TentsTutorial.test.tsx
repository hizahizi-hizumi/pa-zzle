import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  type TentsTutorialBoardState,
  type TentsTutorialRuleId,
  tentsTutorial,
} from "@/games/tents/tutorial/tutorial";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import { TentsTutorial } from "@/games/tents/ui/TentsTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<TentsTutorialRuleId, TentsTutorialBoardState>;

const nextStepDelayMs = 900;

function progressAtStep(stepIndex: number): Progress {
  return tentsTutorial.steps.slice(0, stepIndex).reduce<Progress>(
    (progress, { targetCellIndex }) =>
      performTutorialAction(tentsTutorial, progress, {
        type: "place",
        cellIndex: targetCellIndex,
        placement: "tent",
      }),
    finishTutorialIntro(startTutorial(tentsTutorial)),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  vi.useRealTimers();
});

function renderAtStep(stepIndex: number) {
  render(
    <TentsTutorial
      open
      initialProgress={progressAtStep(stepIndex)}
      onClose={vi.fn()}
    />,
  );
}

function pressCell(name: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
}

function wait(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

function hasText(text: string): boolean {
  return document.body.textContent?.includes(text) ?? false;
}

function listCues(): string[] {
  return Array.from(document.querySelectorAll("[data-tutorial-cue]"), (cue) =>
    [
      cue.closest("button")?.getAttribute("aria-label")?.split(" ")[0],
      cue.getAttribute("data-tutorial-cue"),
    ].join(" "),
  );
}

describe("TentsTutorial", () => {
  test("最初の手順では、押すマスを指で示すこと", () => {
    renderAtStep(0);

    expect(listCues()).toContain("4行6列 pointer");
  });

  test("「はじめる」で盤面を替える間は、まだ印を出さないこと", () => {
    HTMLElement.prototype.animate = vi.fn(
      () =>
        ({
          finished: new Promise(() => {}),
          cancel: vi.fn(),
        }) as unknown as Animation,
    );
    render(<TentsTutorial open onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "はじめる" }));

    expect(hasText("このマスを押してテントを張ります")).toBe(true);
    expect(listCues()).toEqual([]);
  });

  test("張ったテントを見せてから、次の一言と印へ替えること", () => {
    renderAtStep(0);

    pressCell("4行6列");
    const shownAtOnce = hasText("どの木にも上下左右のどこかに");
    wait(nextStepDelayMs);

    expect(shownAtOnce).toBe(false);
    expect(hasText("どの木にも上下左右のどこかに")).toBe(true);
    expect(listCues()).toEqual(["4行2列 mark", "4行3列 mark"]);
  });

  test("続けて手順を終えても、2つ目の手の結果を同じ時間だけ見せること", () => {
    renderAtStep(0);

    pressCell("4行6列");
    wait(nextStepDelayMs - 100);
    pressCell("4行2列");
    wait(nextStepDelayMs - 100);
    const shownEarly = hasText("テントどうしは縦・横・斜めとも");
    wait(100);

    expect(shownEarly).toBe(false);
    expect(hasText("テントどうしは縦・横・斜めとも")).toBe(true);
  });

  test("手の結果を見せている間に次の手順の外れを押すと、張らずに、正しい手の合図をもう一度見せること", () => {
    renderAtStep(3);

    pressCell("2行1列");
    const cueAtFirst = document.querySelector("[data-tutorial-cue]");
    pressCell("2行3列");
    const cueAfterPress = document.querySelector("[data-tutorial-cue]");
    const cuesAfterPress = listCues();
    wait(nextStepDelayMs);

    expect(screen.getByRole("button", { name: "2行3列 空き地" })).toBeTruthy();
    expect(cuesAfterPress).toEqual(["2行1列 acknowledgement"]);
    expect(cueAfterPress).not.toBe(cueAtFirst);
    expect(hasText("テントの隣に木が2本あっても")).toBe(true);
    expect(listCues()).toEqual(["2行3列 mark", "6行3列 mark"]);
  });

  test("手の結果を見せている間に同じマスを押しても、次の印を目立たせないこと", () => {
    renderAtStep(3);

    pressCell("2行1列");
    pressCell("2行1列");
    wait(nextStepDelayMs);

    expect(hasText("テントの隣に木が2本あっても")).toBe(true);
    expect(listCues()).toEqual(["2行3列 mark", "6行3列 mark"]);
  });

  test("手順の間に木を押すと、印を目立たせ直すこと", () => {
    renderAtStep(4);

    pressCell("5行1列");

    expect(listCues()).toEqual([
      "2行3列 mark",
      "2行3列 recall",
      "6行3列 mark",
      "6行3列 recall",
    ]);
  });

  test("外れのマスを選ぶと、赤くなるのを待って、直し方の一言と指に替えること", () => {
    renderAtStep(2);

    pressCell("4行1列");
    const shownAtOnce = hasText("テントがくっついています");
    wait(STATE_MARK_DELAY_MS);

    expect(shownAtOnce).toBe(false);
    expect(hasText("テントがくっついています")).toBe(true);
    expect(listCues()).toContain("4行1列 pointer");
  });

  test("外れのテントを後から外しても、合図は正しいテントに付けること", () => {
    renderAtStep(2);

    pressCell("4行1列");
    pressCell("6行1列");
    pressCell("4行1列");

    expect(listCues()).toEqual(["6行1列 acknowledgement"]);
  });

  test("多すぎる列の数字を、覆いから抜いて見せること", () => {
    renderAtStep(3);

    pressCell("1行2列");
    wait(STATE_MARK_DELAY_MS);

    const spotlitNumbers = Array.from(
      document.querySelectorAll("[data-tutorial-spotlight]"),
      (element) => element.parentElement?.getAttribute("aria-label"),
    );
    expect(spotlitNumbers).toContainEqual(expect.stringMatching(/^2列目/));
  });

  test("手を離した後は、ヒントを押したときだけ手がかりを出し、次の手で消すこと", () => {
    renderAtStep(5);
    const cuesAtFirst = listCues();

    fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
    const hintedCues = listCues();
    pressCell("4行4列");

    expect(cuesAtFirst).toEqual([]);
    expect(hintedCues).toContain("4行4列 pointer");
    expect(listCues()).toEqual([]);
  });

  test("手を離した後は、張るテントの残りの数を言うこと", () => {
    renderAtStep(5);
    const shownAtFirst = hasText("テントをあと3つ張ります");

    pressCell("4行4列");

    expect(shownAtFirst).toBe(true);
    expect(hasText("テントをあと2つ張ります")).toBe(true);
  });

  test("手を離した後に赤くなるテントを張っても、赤くなるまでは一言を替えないこと", () => {
    renderAtStep(5);

    pressCell("1行3列");
    const shownAtOnce = hasText("テントをあと3つ張ります");
    wait(STATE_MARK_DELAY_MS);

    expect(shownAtOnce).toBe(true);
    expect(hasText("隣に木が無いテントがあります")).toBe(true);
  });
});
