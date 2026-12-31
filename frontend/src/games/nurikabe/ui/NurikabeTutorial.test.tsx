import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import {
  _private,
  type NurikabeTutorialAction,
  type NurikabeTutorialBoardState,
  type NurikabeTutorialRuleId,
  nurikabeTutorial,
} from "@/games/nurikabe/tutorial/tutorial";
import { NurikabeTutorial } from "@/games/nurikabe/ui/NurikabeTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";
import { STATE_MARK_DELAY_MS } from "@/games/violation-mark-timing";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

type Progress = TutorialProgress<
  NurikabeTutorialRuleId,
  NurikabeTutorialBoardState
>;

const { intro, rules, steps, freePlay, completion } = nurikabeTutorial;

const nextStepCueDelayMs = 900;

const idleHintDelayMs = 4000;

const longIdleMs = 60_000;

const boardWidth = 6;

const boardRect = new DOMRect(0, 0, 600, 600);

const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

function tapActions(cellIndex: number): NurikabeTutorialAction[] {
  return [
    { type: "start", cellIndex, direction: "forward", operatedAt: 0 },
    { type: "end", operatedAt: 0 },
  ];
}

function tapAll(progress: Progress, cellIndices: readonly number[]): Progress {
  return cellIndices
    .flatMap(tapActions)
    .reduce(
      (current, action) =>
        performTutorialAction(nurikabeTutorial, current, action),
      progress,
    );
}

const firstStepProgress = finishTutorialIntro(startTutorial(nurikabeTutorial));

function progressAfterSteps(count: number): Progress {
  return tapAll(
    firstStepProgress,
    steps
      .slice(0, count)
      .flatMap(({ targets, targetCell }) =>
        targetCell === "sea"
          ? targets
          : targets.flatMap((cell) => [cell, cell]),
      ),
  );
}

const freePlayProgress = progressAfterSteps(steps.length);

const remainingCells = _private.solution.cells.flatMap((cell, cellIndex) =>
  cell === "sea" &&
  freePlayProgress.boardState.session.puzzleState.cells[cellIndex] === "blank"
    ? [cellIndex]
    : [],
);

const beforeLastMoveProgress = tapAll(
  freePlayProgress,
  remainingCells.slice(0, -1),
);

const completedProgress = completeTutorial(
  tapAll(freePlayProgress, remainingCells),
);

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: NURIKABE_DISPLAY_NAME });
}

/** 画面の折り返しは DOM の文字照合では空白として扱われる。 */
function queryShownText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function queryMessage(message: TutorialMessage | null | undefined) {
  return queryShownText(message?.headline ?? "");
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function pressButton(name: string): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name }));
}

function getBoard(): HTMLElement {
  return within(getScreen()).getByRole("group", {
    name: `${NURIKABE_DISPLAY_NAME}盤面 6行6列`,
  });
}

function getCell(row: number, column: number): HTMLElement {
  return within(getBoard()).getByRole("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

function getCellState(row: number, column: number): string {
  return (getCell(row, column).getAttribute("aria-label") ?? "").replace(
    /^\S+ /,
    "",
  );
}

function pressCell(row: number, column: number): void {
  fireEvent.click(getCell(row, column));
}

function trace(cells: readonly (readonly [number, number])[]): void {
  const board = getBoard();
  vi.spyOn(board, "getBoundingClientRect").mockReturnValue(boardRect);
  const points = cells.map(([row, column]) => ({
    ...touch,
    clientX: (column - 0.5) * 100,
    clientY: (row - 0.5) * 100,
  }));
  fireEvent.pointerDown(board, points[0]);
  for (const point of points.slice(1)) {
    fireEvent.pointerMove(board, point);
  }
  fireEvent.pointerUp(board, points.at(-1));
}

function getCellPositions(selector: string): string[] {
  return within(getBoard())
    .getAllByRole("button")
    .filter((cell) => cell.querySelector(selector))
    .map((cell) => cell.getAttribute("aria-label")?.split(" ")[0] ?? "");
}

function getMarkedCells(): string[] {
  return getCellPositions('[data-cell-cue="pointed"]');
}

function getPointedCells(): string[] {
  return getCellPositions('[data-tutorial-cue="pointer"]');
}

function getFittedCells(): string[] {
  return getCellPositions('[data-cell-cue="fitted"]');
}

function getSpotlitCells(): string[] {
  return getCellPositions("[data-tutorial-spotlight]");
}

function listCellPositions(cellIndices: readonly number[]): string[] {
  return cellIndices.map(
    (cellIndex) =>
      `${Math.floor(cellIndex / boardWidth) + 1}行${(cellIndex % boardWidth) + 1}列`,
  );
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

function getPlayedSounds(): string[] {
  return vi.mocked(playSound).mock.calls.map(([sound]) => sound.url);
}

describe("NurikabeTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ) {
    return render(
      <NurikabeTutorial
        open={true}
        playStart={fromHome ? playStart : undefined}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "3", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかとゴールの一言を、印の無い解き終えた盤面と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const caption = queryShownText(intro.goalCaption);
      const states = [getCellState(1, 3), getCellState(1, 1)];

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(states).toEqual(["空白 囲んだ庭", "壁"]);
      expect(getMarkedCells()).toEqual([]);
      expect(getSpotlitCells()).toEqual([]);
      expect(getProgressValue()).toBe("0");
    });

    test("はじめるを押すと、始めの盤面に替え、最初の手順の一言と、指で指すマスを見せること", () => {
      pressButton("はじめる");
      advanceTime(0);

      const headline = queryMessage(steps[0]?.message);

      expect(headline).not.toBeNull();
      expect(getCellState(1, 1)).toBe("空白");
      expect(getMarkedCells()).toEqual(["5行2列"]);
      expect(getPointedCells()).toEqual(["5行2列"]);
      expect(getSpotlitCells()).toEqual([]);
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("指すマスを押すと、塗る音を鳴らして壁にし、そのマスに応えて、待たずに次の一言に替えること", () => {
      pressCell(5, 2);

      const headline = queryMessage(steps[1]?.message);

      expect(getCellState(5, 2)).toBe("壁");
      expect(getFittedCells()).toEqual(["5行2列"]);
      expect(headline).not.toBeNull();
      expect(getProgressValue()).toBe("5");
      expect(getPlayedSounds()).toEqual([
        expect.stringContaining("sea-painted"),
      ]);
    });

    test.each([
      ["ほかの空白のマス", 1, 1, "空白", []],
      ["数字のマス", 1, 4, "数字3", ["clue-rejected"]],
    ] as const)(
      "%sを押すと、盤面を変えずに、指すマスの線を濃くすること",
      (_, row, column, state, sounds) => {
        pressCell(row, column);

        const recalled = getCellPositions('[data-tutorial-cue="recall"]');

        expect(getCellState(row, column)).toBe(state);
        expect(recalled).toEqual(["5行2列"]);
        expect(getPlayedSounds()).toEqual(
          sounds.map((sound) => expect.stringContaining(sound)),
        );
      },
    );

    test("指すマスから先へなぞっても、次の手順のマスを塗らないこと", () => {
      trace([
        [5, 2],
        [4, 2],
        [4, 1],
      ]);

      expect(getCellState(5, 2)).toBe("壁");
      expect(getCellState(4, 1)).toBe("空白");
    });
  });

  describe("塗るマスを探させる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(1));
    });

    test("ルールを示し、印を付けずに、数字とまわりのマスを覆いから抜くこと", () => {
      const headline = queryMessage(steps[1]?.message);

      expect(headline).not.toBeNull();
      expect(getMarkedCells()).toEqual([]);
      expect(getSpotlitCells()).toEqual(
        listCellPositions(steps[1]?.spotlitCells ?? []),
      );
    });

    test("手が止まると、まだ塗っていないマスを指で指すこと", () => {
      advanceTime(idleHintDelayMs - 1);
      const markedBeforeIdle = getMarkedCells();
      advanceTime(1);

      expect(markedBeforeIdle).toEqual([]);
      expect(getPointedCells()).toEqual(["4行1列"]);
    });

    test("塗ったばかりのマスをもう一度押しても、今の手順の一言を残すこと", () => {
      pressCell(5, 2);

      const headline = queryMessage(steps[1]?.message);
      const missHeadline = queryMessage(steps[1]?.missMessage);

      expect(headline).not.toBeNull();
      expect(missHeadline).toBeNull();
    });

    test("外したマスを押すと、手が止まるまでを測り直して、今の手順で塗る所を言うこと", () => {
      advanceTime(idleHintDelayMs - 1);
      pressCell(1, 1);
      advanceTime(idleHintDelayMs - 1);

      const missHeadline = queryMessage(steps[1]?.missMessage);

      expect(missHeadline).not.toBeNull();
      expect(getMarkedCells()).toEqual([]);
    });

    test("塗るマスを1つ押すと、そのマスに応えて、同じ一言のまま続けること", () => {
      pressCell(6, 1);

      const headline = queryMessage(steps[1]?.message);

      expect(getFittedCells()).toEqual(["6行1列"]);
      expect(headline).not.toBeNull();
    });
  });

  describe("庭を広げる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(4));
    });

    test("庭の印を付けると、結果と一言を残して見せてから、次の一言と指すマスに替えること", () => {
      pressCell(3, 3);
      pressCell(3, 3);
      const headlineRightAfter = queryMessage(steps[4]?.message);
      const markedRightAfter = getMarkedCells();
      advanceTime(nextStepCueDelayMs);

      const headline = queryMessage(steps[5]?.message);

      expect(headlineRightAfter).not.toBeNull();
      expect(markedRightAfter).toEqual([]);
      expect(headline).not.toBeNull();
      expect(getPointedCells()).toEqual(["6行3列"]);
    });

    test("結果を見せている間に同じマスをもう一度押しても、次の手順の一言を隠さないこと", () => {
      pressCell(3, 3);
      pressCell(3, 3);
      pressCell(3, 3);
      advanceTime(nextStepCueDelayMs);

      const headline = queryMessage(steps[5]?.message);

      expect(headline).not.toBeNull();
    });
  });

  describe("塗ると四角になるマスに庭の印を付ける手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(5));
    });

    test("1回だけ押して止まると、本番と同じ違反を見せ、続けて押す間を待ってから、直し方の一言に替えること", () => {
      pressCell(6, 3);
      advanceTime(STATE_MARK_DELAY_MS - 1);
      const messageBeforeSettled = queryShownText(
        "壁が2×2の四角になっています",
      );
      const stateBeforeSettled = getCellState(6, 3);
      advanceTime(1);

      const message = queryShownText("壁が2×2の四角になっています");
      const detail = queryShownText(
        "もう1回押すと庭の印が付きます\n次からは続けて2回押します",
      );

      expect(messageBeforeSettled).toBeNull();
      expect(stateBeforeSettled).toBe("壁");
      expect(message).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getCellState(6, 3)).toBe("壁 ルールに合わない");
      expect(getPointedCells()).toEqual(["6行3列"]);
    });
  });

  describe("最後の手順で、届くマスを押して外した場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(6));
      pressCell(2, 1);
    });

    test("押したマスに届く庭の数字を返すこと", () => {
      const headline = queryMessage(steps[6]?.missMessage);
      const detail = queryShownText(
        "今押したマスには\n2の庭を広げると届きます",
      );

      expect(getCellState(2, 1)).toBe("空白");
      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
    });

    test("手が止まると、外したマスの一言を消して、指すマスを決める読みの一言に替えること", () => {
      advanceTime(idleHintDelayMs);

      const headline = queryMessage(steps[6]?.idleMessage);
      const missDetail = queryShownText(
        "今押したマスには\n2の庭を広げると届きます",
      );

      expect(getPointedCells()).toEqual(["2行2列"]);
      expect(headline).not.toBeNull();
      expect(missDetail).toBeNull();
    });
  });

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("手が止まっても、残りを塗ることを伝えたまま、印も覆いも出さずに、ヒントを出しておくこと", () => {
      advanceTime(longIdleMs);

      const headline = queryMessage(freePlay);
      const hintButton = queryHintButton();

      expect(headline).not.toBeNull();
      expect(hintButton).not.toBeNull();
      expect(getMarkedCells()).toEqual([]);
      expect(getSpotlitCells()).toEqual([]);
    });

    test("ヒントを押すと、塗れるマスを指で指し、決め手のルールの一言に替え、ヒントを下げること", () => {
      pressButton("ヒント");

      const headline = queryShownText(
        "マスの数がそろった庭の隣なので\nこのマスに壁を塗ります",
      );
      const hintButton = queryHintButton();

      expect(headline).not.toBeNull();
      expect(getPointedCells()).toEqual(["5行6列"]);
      expect(hintButton).toBeNull();
    });

    test("なぞると、通った空白のマスをまとめて壁にすること", () => {
      trace([
        [2, 5],
        [2, 6],
      ]);

      const states = [getCellState(2, 5), getCellState(2, 6)];

      expect(states).toEqual(["壁", "壁"]);
    });

    describe("ヒントを出している場合", () => {
      beforeEach(() => {
        pressButton("ヒント");
      });

      test("次の手を打つと、印を消して残りを塗る一言に戻し、またヒントを出すこと", () => {
        pressCell(5, 6);

        const headline = queryMessage(freePlay);
        const hintButton = queryHintButton();

        expect(headline).not.toBeNull();
        expect(getMarkedCells()).toEqual([]);
        expect(hintButton).not.toBeNull();
      });
    });
  });

  describe("最後の1マスを残した場合", () => {
    beforeEach(() => {
      renderTutorial(beforeLastMoveProgress);
    });

    test("最後の1マスを塗ると、本番と同じクリア音を鳴らし、完成を伝え、終えたときの操作を出すこと", () => {
      pressCell(6, 5);
      advanceTime(0);

      const headline = queryMessage(completion.home);
      const finish = within(getScreen()).queryByRole("button", {
        name: "レベル 3を遊ぶ",
      });

      expect(getPlayedSounds()).toContainEqual(
        expect.stringContaining("cleared-finish"),
      );
      expect(headline).not.toBeNull();
      expect(finish).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("覚えたルールを並べ、進み具合を満たすこと", () => {
      const recap = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(recap).toEqual(rules.map(({ label }) => label));
      expect(getProgressValue()).toBe("100");
    });

    test("遊ぶ操作で、本番を始めること", () => {
      pressButton("レベル 3を遊ぶ");

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      pressButton("もう一度");

      const headline = queryMessage(steps[0]?.message);

      expect(headline).not.toBeNull();
      expect(getCellState(1, 1)).toBe("空白");
      expect(getMarkedCells()).toEqual(["5行2列"]);
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("プレイ中の盤面と同じルールだと伝え、プレイに戻る操作で閉じること", () => {
      const detail = queryShownText(completion.play.detail ?? "");
      pressButton("プレイに戻る");

      expect(detail).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
