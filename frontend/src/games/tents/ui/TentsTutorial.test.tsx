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
const idleMarkDelayMs = 6000;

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

    expect(listCues()).toContain("5行6列 pointer");
  });

  test("張ったテントを見せてから、次の一言と印へ替えること", () => {
    renderAtStep(0);

    pressCell("5行6列");
    const shownAtOnce = hasText("どの木にも、上下左右のどこかに");
    wait(nextStepDelayMs);

    expect(shownAtOnce).toBe(false);
    expect(hasText("どの木にも、上下左右のどこかに")).toBe(true);
    expect(listCues()).toEqual(["1行2列 mark", "3行2列 mark"]);
  });

  test("外れのマスを選ぶと、赤くなるのを待って、直し方の一言と指に替えること", () => {
    renderAtStep(2);

    pressCell("2行2列");
    const shownAtOnce = hasText("テントがくっついています");
    wait(STATE_MARK_DELAY_MS);

    expect(shownAtOnce).toBe(false);
    expect(hasText("テントがくっついています")).toBe(true);
    expect(listCues()).toContain("2行2列 pointer");
  });

  describe("押すマスを探させる手順の場合", () => {
    beforeEach(() => {
      renderAtStep(4);
    });

    test("手が止まるまで印を付けないこと", () => {
      const cuesAtFirst = listCues();
      wait(idleMarkDelayMs);

      expect(cuesAtFirst).toEqual([]);
      expect(listCues()).toEqual(["1行4列 mark", "2行3列 mark"]);
    });

    test("ほかのマスを押すと、盤面を変えずに、どの木に張るかを言うこと", () => {
      pressCell("3行4列");

      expect(hasText("左上のテントの右にある木に")).toBe(true);
      expect(
        screen.getByRole("button", { name: "3行4列 空き地" }),
      ).toBeTruthy();
    });
  });

  test("手を離した後は、ヒントを押したときだけ手がかりを出し、次の手で消すこと", () => {
    renderAtStep(5);
    const cuesAtFirst = listCues();

    fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
    const hintedCues = listCues();
    pressCell("3行4列");

    expect(cuesAtFirst).toEqual([]);
    expect(hintedCues).toContain("3行4列 pointer");
    expect(listCues()).toEqual([]);
  });
});
