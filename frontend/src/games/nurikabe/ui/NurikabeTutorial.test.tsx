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
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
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

const violationMessageDelayMs = 500;

const nextStepCueDelayMs = 900;

const idleHintDelayMs = 4000;

const longIdleMs = 60_000;

const boardWidth = 6;

const boardRect = new DOMRect(0, 0, 600, 600);

const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

function tapActions(cellIndex: number): NurikabeTutorialAction[] {
  return [
    { type: "start", cellIndex, button: "primary", operatedAt: 0 },
    { type: "end", operatedAt: 0 },
  ];
}

function performAll(
  progress: Progress,
  actions: readonly NurikabeTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(nurikabeTutorial, current, action),
    progress,
  );
}

function tapAll(progress: Progress, cellIndices: readonly number[]): Progress {
  return performAll(progress, cellIndices.flatMap(tapActions));
}

const toggle: NurikabeTutorialAction = { type: "toggle-island-input" };

const firstStepProgress = finishTutorialIntro(startTutorial(nurikabeTutorial));

function progressAfterSteps(count: number): Progress {
  return steps
    .slice(0, count)
    .reduce(
      (progress, { targets, targetCell }) =>
        tapAll(
          progress.boardState.inputMode === targetCell
            ? progress
            : performAll(progress, [toggle]),
          targets,
        ),
      firstStepProgress,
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

function getToggle(): HTMLButtonElement {
  return within(getScreen()).getByRole<HTMLButtonElement>("button", {
    name: "庭の印を付ける",
  });
}

function isToggleCued(): boolean {
  return getToggle().querySelector("[data-island-input-cue]") !== null;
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

function getOutlinedCells(): string[] {
  return getCellPositions('[data-cell-cue="marked"]');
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

  describe("庭の印を付ける前の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(3));
    });

    test("切り替えを見せずに、場所だけを取っておくこと", () => {
      const place = getToggle().parentElement;

      expect(place?.className).toContain("invisible");
    });
  });

  describe("庭の印の付け方を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(4));
    });

    test("切り替えを見せて指で指し、印を付けるマスは輪郭だけで示すこと", () => {
      const placeClassName = getToggle().parentElement?.className;

      expect(placeClassName).not.toContain("invisible");
      expect(isToggleCued()).toBe(true);
      expect(getOutlinedCells()).toEqual(["3行3列"]);
      expect(getPointedCells()).toEqual([]);
    });

    test("オフのままマスを押すと、盤面を変えずに、一言を残して切り替えの印を濃くすること", () => {
      pressCell(3, 3);

      const recalled = getToggle().querySelector(
        '[data-tutorial-cue="recall"]',
      );

      expect(getCellState(3, 3)).toBe("空白");
      expect(queryMessage(steps[4]?.message)).not.toBeNull();
      expect(recalled).not.toBeNull();
    });

    describe("切り替えをオンにした場合", () => {
      beforeEach(() => {
        fireEvent.click(getToggle());
      });

      test("切り替えの指を、印を付けるマスへ移すこと", () => {
        const pressed = getToggle().getAttribute("aria-pressed");

        expect(pressed).toBe("true");
        expect(isToggleCued()).toBe(false);
        expect(getPointedCells()).toEqual(["3行3列"]);
      });

      test("マスを押すと、庭の印と一言を残して見せてから、オフに戻す一言と切り替えの指に替えること", () => {
        pressCell(3, 3);
        const headlineRightAfter = queryMessage(steps[4]?.message);
        const cuedRightAfter = isToggleCued();
        advanceTime(nextStepCueDelayMs);

        const headline = queryMessage(steps[5]?.message);

        expect(getCellState(3, 3)).toBe("庭の印");
        expect(headlineRightAfter).not.toBeNull();
        expect(cuedRightAfter).toBe(false);
        expect(headline).not.toBeNull();
        expect(isToggleCued()).toBe(true);
        expect(getOutlinedCells()).toEqual(["3行2列"]);
      });
    });
  });

  describe("壁を塗る切り替えに戻す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(5));
    });

    test("オフに戻すと、壁を塗るマスを指すこと", () => {
      fireEvent.click(getToggle());

      expect(isToggleCued()).toBe(false);
      expect(getPointedCells()).toEqual(["3行2列"]);
    });
  });

  describe("壁か庭の印かを選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(6));
    });

    test("マスを輪郭だけで示し、切り替えにもマスにも指を出さないこと", () => {
      const headline = queryMessage(steps[6]?.message);

      expect(headline).not.toBeNull();
      expect(getOutlinedCells()).toEqual(["6行3列"]);
      expect(getPointedCells()).toEqual([]);
      expect(isToggleCued()).toBe(false);
    });

    test("手が止まると、庭として残すわけの一言に替えて、切り替えを指すこと", () => {
      advanceTime(idleHintDelayMs);

      const headline = queryMessage(steps[6]?.idleMessage);

      expect(headline).not.toBeNull();
      expect(isToggleCued()).toBe(true);
    });

    test("壁を塗って止まると、本番と同じ違反を見せ、すぐ消す間を待ってから、直し方の一言に替えること", () => {
      pressCell(6, 3);
      advanceTime(violationMessageDelayMs - 1);
      const headlineBeforeSettled = queryMessage(steps[6]?.message);
      const stateBeforeSettled = getCellState(6, 3);
      advanceTime(1);

      const message = queryShownText("壁が2×2の四角になっています");
      const detail = queryShownText("このマスを押すと\n壁が消えます");

      expect(headlineBeforeSettled).not.toBeNull();
      expect(stateBeforeSettled).toBe("壁");
      expect(message).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getCellState(6, 3)).toBe("壁 ルールに合わない");
      expect(getPointedCells()).toEqual(["6行3列"]);
    });
  });

  describe("壁か印かを自分で決める手順で、塗った壁を消した場合", () => {
    beforeEach(() => {
      renderTutorial(tapAll(progressAfterSteps(6), [32, 32]));
    });

    test("手が止まるのを待たずに、庭として残すわけの一言と切り替えの指を出すこと", () => {
      const headline = queryMessage(steps[6]?.idleMessage);

      expect(getCellState(6, 3)).toBe("空白");
      expect(headline).not.toBeNull();
      expect(isToggleCued()).toBe(true);
      expect(getOutlinedCells()).toEqual(["6行3列"]);
    });
  });

  describe("最後の手順を、庭の印を付ける切り替えのまま始めた場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(7));
    });

    test("切り替えだけを指し、塗るマスは示さないこと", () => {
      const cued = isToggleCued();

      expect(cued).toBe(true);
      expect(getOutlinedCells()).toEqual([]);
      expect(getPointedCells()).toEqual([]);
    });

    test("オフに戻してから手が止まるまでを測り、塗るマスを指すこと", () => {
      advanceTime(idleHintDelayMs);
      fireEvent.click(getToggle());
      advanceTime(idleHintDelayMs - 1);
      const pointedBeforeIdle = getPointedCells();
      advanceTime(1);

      expect(pointedBeforeIdle).toEqual([]);
      expect(getPointedCells()).toEqual(["2行2列"]);
    });

    describe("マスを押して、オフに戻すよう促された場合", () => {
      beforeEach(() => pressCell(2, 2));

      test("オフに戻すと、手順の一言に戻すこと", () => {
        const prompted = queryMessage(steps[7]?.message);
        fireEvent.click(getToggle());
        const returned = queryMessage(steps[7]?.message);

        expect(prompted).toBeNull();
        expect(returned).not.toBeNull();
      });
    });
  });

  describe("最後の手順で、届くマスを押して外した場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(progressAfterSteps(7), [toggle]));
      pressCell(2, 1);
    });

    test("押したマスに届く庭の数字を返すこと", () => {
      const headline = queryMessage(steps[7]?.missMessage);
      const detail = queryShownText(
        "今押したマスには\n2の庭を広げると届きます",
      );

      expect(getCellState(2, 1)).toBe("空白");
      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
    });

    test("手が止まると、外したマスの一言を消して、指すマスを決める読みの一言に替えること", () => {
      advanceTime(idleHintDelayMs);

      const headline = queryMessage(steps[7]?.idleMessage);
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

    describe("庭の印を付ける切り替えにしている場合", () => {
      beforeEach(() => {
        fireEvent.click(getToggle());
      });

      test("ヒントを押すと、壁を塗るマスを輪郭で示し、切り替えを指すこと", () => {
        pressButton("ヒント");

        expect(isToggleCued()).toBe(true);
        expect(getOutlinedCells()).toEqual(["5行6列"]);
      });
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

  describe("庭の印を付ける切り替えをオンにしたまま解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial({
        ...completedProgress,
        boardState: { ...completedProgress.boardState, inputMode: "island" },
      });
    });

    test("もう一度を押すと、切り替えをオフに戻して始めること", () => {
      pressButton("もう一度");

      const pressed = getToggle().getAttribute("aria-pressed");

      expect(pressed).toBe("false");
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
