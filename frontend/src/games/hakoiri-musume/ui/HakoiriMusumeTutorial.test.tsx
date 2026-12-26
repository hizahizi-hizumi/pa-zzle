import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import { hakoiriMusumeClassicLayout } from "@/games/hakoiri-musume/puzzle/classic-board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import {
  type HakoiriMusumeTutorialBoardState,
  type HakoiriMusumeTutorialRuleId,
  hakoiriMusumeTutorial,
} from "@/games/hakoiri-musume/tutorial/tutorial";
import {
  getBoxCellOrigin,
  getBoxExtent,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import { HakoiriMusumeTutorial } from "@/games/hakoiri-musume/ui/HakoiriMusumeTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  HakoiriMusumeTutorialRuleId,
  HakoiriMusumeTutorialBoardState
>;

type Hand = readonly [
  pieceIndex: number,
  directions: readonly HakoiriMusumeDirection[],
];

function performAll(progress: Progress, hands: readonly Hand[]): Progress {
  return hands.reduce(
    (current, [pieceIndex, directions]) =>
      directions.reduce(
        (moving, direction) =>
          performTutorialAction(hakoiriMusumeTutorial, moving, {
            type: "move",
            pieceIndex,
            direction,
          }),
        current,
      ),
    progress,
  );
}

const swipeStep = finishTutorialIntro(startTutorial(hakoiriMusumeTutorial));
const pathStep = performAll(swipeStep, [[1, ["up"]]]);
const widthStep = performAll(pathStep, [[2, ["right", "right", "up"]]]);
const clearStep = performAll(widthStep, [[0, ["down"]]]);
const released = performAll(clearStep, [
  [3, ["up"]],
  [4, ["left"]],
  [0, ["down"]],
]);
const completed = completeTutorial(
  performAll(released, [
    [5, ["up"]],
    [6, ["right"]],
    [0, ["down"]],
  ]),
);

const stepHoldMs = 900;
const searchIdleMs = 8000;
const longIdleMs = 20000;

const swipeHeadline = "駒を押さえたまま 動かしたい方へなぞって動かします";
const dragHeadline = swipeHeadline;
const pathHeadline = "空いたマスを通して この駒を枠のマスまで動かしましょう";
const widthHeadline = "大きな駒は動かす先のマスが すべて空いていれば動かせます";
const strayHeadline = "枠の付いた駒を押さえたまま 上へなぞって動かします";
const freePlayHeadline =
  "残りのじゃまな駒をどかして 娘を出口の前まで運びましょう";

function ofBlocked(directionName: string): string {
  return `${directionName}はほかの駒がふさいでいます`;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: HAKOIRI_MUSUME_DISPLAY_NAME });
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", {
    name: `${HAKOIRI_MUSUME_DISPLAY_NAME}盤面`,
  });
}

function queryPiece(name: string): HTMLElement | null {
  return within(getBoard()).queryByRole("button", { name });
}

function pressKey(name: string, key: string): void {
  fireEvent.keyDown(within(getBoard()).getByRole("button", { name }), { key });
}

/** 盤面を押した所から、マス幅を1として `rows`・`columns` だけなぞって離す。 */
function strokeFrom(
  row: number,
  column: number,
  rows: number,
  columns: number,
): void {
  act(() => sendFinger("pointerDown", row, column));
  act(() => sendFinger("pointerMove", row + rows, column + columns));
  act(() => sendFinger("pointerUp", row + rows, column + columns));
}

const boxExtent = getBoxExtent(hakoiriMusumeClassicLayout);
const boxCellOrigin = getBoxCellOrigin(hakoiriMusumeClassicLayout);

/** 1マス 100 px の箱を (0, 0) に置く。 */
const boxRect = new DOMRect(
  0,
  0,
  boxExtent.width * 100,
  boxExtent.height * 100,
);

/** 行・列（1から数える）のマスの中心へ、指の知らせを1つ送る。 */
function sendFinger(
  type: "pointerDown" | "pointerMove" | "pointerUp",
  row: number,
  column: number,
): void {
  fireEvent[type](getBoard(), {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    clientX: (boxCellOrigin.x + column - 0.5) * 100,
    clientY: (boxCellOrigin.y + row - 0.5) * 100,
  });
}

function getLiftedPieces(): string[] {
  return Array.from(
    getBoard().querySelectorAll("[data-lifted]"),
    (piece) => piece.getAttribute("aria-label") ?? "",
  );
}

function listPiecesWith(selector: string): string[] {
  return Array.from(getBoard().querySelectorAll(selector), (element) =>
    element.closest("button")?.getAttribute("aria-label"),
  ).filter((label): label is string => typeof label === "string");
}

function getPointedPieces(): string[] {
  return listPiecesWith('[data-tutorial-cue="pointer"]');
}

function getSpotlitPieces(): string[] {
  return listPiecesWith("[data-tutorial-spotlight]");
}

function getPointerSwipe(): string | null | undefined {
  return getBoard()
    .querySelector('[data-tutorial-cue="pointer"]')
    ?.getAttribute("data-swipe");
}

function queryRecall(): Element | null {
  return getBoard().querySelector('[data-tutorial-cue="recall"]');
}

function queryTarget(): Element | null {
  return getBoard().querySelector("[data-target-cue]");
}

function queryButton(name: string): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name });
}

function pressButton(name: string): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name }));
}

describe("HakoiriMusumeTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <HakoiriMusumeTutorial
        open={true}
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("導入を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかと、娘が出口の前に着いた盤面を見せること", () => {
      const purpose = screen.queryByText(
        "ほかの駒をどかして 娘を出口の前まで運ぶパズルです",
      );
      const daughter = queryPiece("娘 4行2列");

      expect(purpose).not.toBeNull();
      expect(daughter).not.toBeNull();
    });

    test("はじめるを押すと、最初の手順の一言と印を出すこと", () => {
      pressButton("はじめる");

      const headline = screen.queryByText(swipeHeadline);
      const pointed = getPointedPieces();

      expect(headline).not.toBeNull();
      expect(pointed).toEqual(["小駒 3行1列"]);
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(swipeStep);
    });

    test("動かす先のマスと見間違えないよう、箱の外へ延びる出口の床まで薄めること", () => {
      const dimmedBottoms = Array.from(
        getBoard().querySelectorAll<HTMLElement>(
          "[data-tutorial-spotlight-area]",
        ),
        ({ style }) =>
          Number.parseFloat(style.top) + Number.parseFloat(style.height),
      );

      expect(Math.max(...dimmedBottoms)).toBeGreaterThanOrEqual(100);
    });

    test("動かす駒を、上へ滑る指で示し、手を引いているのでヒントを出さないこと", () => {
      const pointed = getPointedPieces();
      const swipe = getPointerSwipe();
      const hint = queryButton("ヒント");

      expect(pointed).toEqual(["小駒 3行1列"]);
      expect(swipe).toBe("up");
      expect(hint).toBeNull();
    });

    test.each([
      { name: "印の無い駒を押す", press: "娘 1行2列" },
      { name: "印の無い小駒を押す", press: "小駒 3行2列" },
    ])(
      "$name と、盤面を変えずに印を濃くし直し、何をするかを言うこと",
      ({ press }) => {
        fireEvent.pointerDown(
          within(getBoard()).getByRole("button", { name: press }),
        );

        const recall = queryRecall();
        const piece = queryPiece(press);
        const headline = screen.queryByText(strayHeadline);

        expect(headline).not.toBeNull();
        expect(recall).not.toBeNull();
        expect(piece).not.toBeNull();
      },
    );

    test("印の無い駒を矢印キーで動かそうとしても、印を濃くし直すこと", () => {
      pressKey("小駒 3行2列", "ArrowRight");

      const recall = queryRecall();
      const piece = queryPiece("小駒 3行2列");

      expect(recall).not.toBeNull();
      expect(piece).not.toBeNull();
    });

    describe("印の駒を上へ動かした場合", () => {
      beforeEach(() => {
        pressKey("小駒 3行1列", "ArrowUp");
      });

      test("一言を替えずに、動かした駒へ応えること", () => {
        const headline = screen.queryByText(swipeHeadline);
        const acknowledged = listPiecesWith(
          '[data-tutorial-cue="acknowledgement"]',
        );

        expect(headline).not.toBeNull();
        expect(acknowledged).toEqual(["小駒 2行1列"]);
      });

      test("待つと、次の手順の一言と印へ替えること", () => {
        advanceTime(stepHoldMs);

        const headline = screen.queryByText(pathHeadline);
        const pointed = getPointedPieces();

        expect(headline).not.toBeNull();
        expect(pointed).toEqual(["小駒 3行2列"]);
      });

      test("待つ間に盤面を押すと、すぐ次の手順へ替えること", () => {
        fireEvent.pointerDown(getBoard());

        const headline = screen.queryByText(pathHeadline);

        expect(headline).not.toBeNull();
      });
    });
  });

  describe("空いたマスを通す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(pathStep);
    });

    test("着く所に印を付け、向きは示さずに、動かす駒だけを薄めずに見せること", () => {
      const target = queryTarget();
      const swipe = getPointerSwipe();
      const spotlit = getSpotlitPieces();

      expect(target).not.toBeNull();
      expect(swipe).toBeNull();
      expect(spotlit).toEqual(["小駒 3行2列"]);
    });

    test("描画を待たずに続いた指の動きでも、道をたどって枠のマスに着くこと", () => {
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
      act(() => sendFinger("pointerDown", 3, 2));
      act(() => {
        sendFinger("pointerMove", 3, 3);
        sendFinger("pointerMove", 3, 4);
        sendFinger("pointerMove", 2, 4);
      });

      const arrived = queryPiece("小駒 2行4列");
      const violation = screen.queryByText("上は娘がふさいでいます");

      expect(arrived).not.toBeNull();
      expect(violation).toBeNull();
    });

    test("枠のマスを通り過ぎてなぞっても、着いた所で駒を下ろすこと", () => {
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
      act(() => sendFinger("pointerDown", 3, 2));
      act(() => sendFinger("pointerMove", 3, 4));
      const lifted = getLiftedPieces();
      act(() => sendFinger("pointerMove", 1, 4));

      const arrived = queryPiece("小駒 2行4列");
      const liftedAfter = getLiftedPieces();

      expect(lifted).toEqual(["小駒 3行4列"]);
      expect(arrived).not.toBeNull();
      expect(liftedAfter).toEqual([]);
    });

    test("娘にふさがれた上へ動かそうとすると、何にふさがれたかを返すこと", () => {
      pressKey("小駒 3行2列", "ArrowUp");

      const headline = screen.queryByText("上は娘がふさいでいます");

      expect(headline).not.toBeNull();
    });
  });

  describe("大きな駒の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(widthStep);
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
    });

    test("娘の縁の隙間から下へ行き過ぎてなぞっても、ふさがれたとは返さず、動かした駒へ応えること", () => {
      act(() => sendFinger("pointerDown", 1, 1.52));
      act(() => sendFinger("pointerMove", 2, 1.52));
      act(() => sendFinger("pointerMove", 3, 1.52));

      const arrived = queryPiece("娘 2行2列");
      const violation = screen.queryByText("下はほかの駒がふさいでいます");
      const acknowledged = listPiecesWith(
        '[data-tutorial-cue="acknowledgement"]',
      );

      expect(arrived).not.toBeNull();
      expect(violation).toBeNull();
      expect(acknowledged).toEqual(["娘 2行2列"]);
    });

    test("娘を押しただけで離すと、何をするかを言うこと", () => {
      strokeFrom(1, 2, 0, 0);

      const headline = screen.queryByText(
        "娘を押さえたまま マスが空いている方へなぞって動かします",
      );

      expect(headline).not.toBeNull();
    });
  });

  describe("枠のマスの手前まで動かした場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(pathStep, [[2, ["right", "right"]]]));
    });

    test("結果を見せる間に次の手順もキーで終えると、その結果を見せる間を初めから取ること", () => {
      pressKey("小駒 3行4列", "ArrowUp");
      advanceTime(stepHoldMs - 100);
      pressKey("娘 1行2列", "ArrowDown");
      advanceTime(stepHoldMs - 100);

      const headline = screen.queryByText(widthHeadline);

      expect(headline).not.toBeNull();
    });
  });

  describe("駒を選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(clearStep);
    });

    test("始めは印を出さず、手が止まると、どかす先の駒を示すこと", () => {
      const before = getPointedPieces();
      advanceTime(searchIdleMs);
      const after = getPointedPieces();

      expect(before).toEqual([]);
      expect(after).toEqual(["小駒 4行1列"]);
    });

    test.each([
      { name: "左の小駒へ", columns: -0.3, headline: ofBlocked("左") },
      { name: "右の空いたマスへ", columns: 0.1, headline: dragHeadline },
      { name: "押しただけの", columns: 0, headline: dragHeadline },
    ])(
      "娘の下の縦長を $name 短いなぞりにも、一言で応えること",
      ({ columns, headline }) => {
        vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
        strokeFrom(4, 2, 0, columns);

        const answer = screen.queryByText(headline);
        const piece = queryPiece("縦長 4行2列");

        expect(answer).not.toBeNull();
        expect(piece).not.toBeNull();
      },
    );

    test("箱のふちへ短くなぞると、ふちがふさいでいると返すこと", () => {
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
      strokeFrom(4, 1, 0, -0.4);

      const headline = screen.queryByText("左は箱のふちがふさいでいます");

      expect(headline).not.toBeNull();
    });

    test("寄り道で一言が駒を指す盤面になると、待たずにその駒へ印を付け、娘とその駒だけを薄めないこと", () => {
      pressKey("小駒 2行1列", "ArrowDown");

      const headline = screen.queryByText(
        "この駒を先に動かして ほかの駒を動かすマスを空けます",
      );
      const pointed = getPointedPieces();
      const spotlit = getSpotlitPieces();

      expect(headline).not.toBeNull();
      expect(pointed).toEqual(["小駒 3行1列"]);
      expect(spotlit.toSorted()).toEqual(
        ["娘 2行2列", "小駒 3行1列"].toSorted(),
      );
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(released);
    });

    test("手が止まっても、薄めも印も出さずに、残りを解く一言のままにすること", () => {
      advanceTime(longIdleMs);

      const headline = screen.queryByText(freePlayHeadline);
      const pointed = getPointedPieces();
      const spotlit = getSpotlitPieces();

      expect(headline).not.toBeNull();
      expect(pointed).toEqual([]);
      expect(spotlit).toEqual([]);
    });

    test("娘を下へ短くなぞると、ふさがれていると返すこと", () => {
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
      strokeFrom(4, 2, 0.5, 0);

      const headline = screen.queryByText(ofBlocked("下"));

      expect(headline).not.toBeNull();
    });

    test("駒を押しただけで離すと、動かし方を言い直し、ヒントを押せばヒントへ替えること", () => {
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(boxRect);
      strokeFrom(4, 2, 0, 0);
      const answer = screen.queryByText(dragHeadline);
      pressButton("ヒント");

      const hint = screen.queryByText(
        "この駒を先に動かして ほかの駒を動かすマスを空けます",
      );

      expect(answer).not.toBeNull();
      expect(hint).not.toBeNull();
    });

    describe("ヒントを押した場合", () => {
      beforeEach(() => {
        pressButton("ヒント");
      });

      test("次に動かす駒とその向きを、動かすわけと一緒に示すこと", () => {
        const headline = screen.queryByText(
          "この駒を先に動かして ほかの駒を動かすマスを空けます",
        );
        const pointed = getPointedPieces();
        const swipe = getPointerSwipe();

        expect(headline).not.toBeNull();
        expect(pointed).toEqual(["縦長 4行4列"]);
        expect(swipe).toBe("up");
      });

      test("駒を動かすと、手がかりを消してヒントを出し直すこと", () => {
        pressKey("縦長 4行4列", "ArrowUp");

        const pointed = getPointedPieces();
        const hint = queryButton("ヒント");

        expect(pointed).toEqual([]);
        expect(hint).not.toBeNull();
      });
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completed);
    });

    test("本番へのつながりと、覚えたルールの振り返りを見せること", () => {
      const detail = screen.queryByText(
        "全てのレベルで動かし方は同じです 壁などの説明は上の「遊び方」から見られます",
      );
      const recap = within(
        screen.getByRole("list", { name: "覚えたルール" }),
      ).getAllByRole("listitem");

      expect(detail).not.toBeNull();
      expect(recap).toHaveLength(hakoiriMusumeTutorial.rules.length);
    });

    test("ホームで開いていたレベルを始められること", () => {
      pressButton("レベル 2を遊ぶ");

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、導入を見せずに、最初の手順から始めること", () => {
      pressButton("もう一度");

      const headline = screen.queryByText(swipeHeadline);
      const pointed = getPointedPieces();

      expect(headline).not.toBeNull();
      expect(pointed).toEqual(["小駒 3行1列"]);
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      render(
        <HakoiriMusumeTutorial
          open={true}
          initialProgress={completed}
          onClose={onClose}
        />,
      );
    });

    test("プレイ中の盤面へのつながりを伝えること", () => {
      const detail = screen.queryByText(
        "プレイ中の盤面も動かし方は同じです 壁などの説明は上の「遊び方」から見られます",
      );

      expect(detail).not.toBeNull();
    });

    test("プレイに戻る操作で閉じること", () => {
      pressButton("プレイに戻る");

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
