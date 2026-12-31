import { cleanup, render, screen } from "@testing-library/react";
import type { Mock } from "vitest";

import type {
  IceFloorMazeBlockedInput,
  IceFloorMazeLastSlide,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import {
  type IceFloorMazeBoard as IceFloorMazeBoardState,
  parseIceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import {
  createIceFloorMazeInitialState,
  type IceFloorMazeStateCell,
} from "@/games/ice-floor-maze/puzzle/state";
import { IceFloorMazeBoard } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard";
import { getIceFloorMazeSlideDurationMs } from "@/games/ice-floor-maze/ui/board/slide-timing";

function listInitialCells(
  board: IceFloorMazeBoardState,
): readonly IceFloorMazeStateCell[] {
  return createIceFloorMazeInitialState(board, 0).cells;
}

afterEach(() => {
  cleanup();
  delete (Element.prototype as { animate?: Element["animate"] }).animate;
});

describe("IceFloorMazeBoard", () => {
  const board = parseIceFloorMazeBoard(["....", "....", "....", "...."]);
  const lastSlide: IceFloorMazeLastSlide = {
    id: 1,
    direction: "right",
    from: 0,
    to: 3,
    path: [1, 2, 3],
    crumbledRock: null,
    crackedIce: [],
    pushedSnow: null,
    movedBlock: null,
    stoppedOnFloor: false,
    passedGoal: false,
    isClearingMove: false,
    entersTrap: false,
  };
  const blockedInput: IceFloorMazeBlockedInput = {
    id: 2,
    direction: "right",
    from: 3,
    stopper: null,
  };

  describe("滑っている間に成立しない向きを選んだ場合", () => {
    let cancelAnimation: Mock<() => void>;
    let onSlideAnimationActivityChange: Mock<(active: boolean) => void>;
    let renderBoard: (blocked: IceFloorMazeBlockedInput | null) => void;

    beforeEach(() => {
      cancelAnimation = vi.fn();
      onSlideAnimationActivityChange = vi.fn();
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: vi.fn(
          () =>
            ({
              finished: new Promise<void>(() => {}),
              cancel: cancelAnimation,
            }) as unknown as Animation,
        ),
      });
      const element = (blocked: IceFloorMazeBlockedInput | null) => (
        <IceFloorMazeBoard
          board={board}
          cells={listInitialCells(board)}
          blocks={[]}
          goal={15}
          position={3}
          lastSlide={lastSlide}
          blockedInput={blocked}
          clearing={false}
          onSlideAnimationActivityChange={onSlideAnimationActivityChange}
          onClearAnimationComplete={vi.fn()}
        />
      );
      const { rerender } = render(element(null));
      renderBoard = (blocked) => rerender(element(blocked));
    });

    test("直前の滑りの跡を残し、滑りを止めないこと", () => {
      renderBoard(blockedInput);

      const trails = screen
        .getByRole("img", { name: "盤面" })
        .querySelectorAll("[data-trail]");

      expect(trails).toHaveLength(1);
      expect(cancelAnimation).not.toHaveBeenCalled();
      expect(onSlideAnimationActivityChange).toHaveBeenLastCalledWith(true);
    });
  });

  describe("直前の滑りがある場合", () => {
    const rockBoard = parseIceFloorMazeBoard(["...#", "....", "....", "...."]);
    const rockSlide: IceFloorMazeLastSlide = {
      ...lastSlide,
      to: 2,
      path: [1, 2],
    };

    let onSlideAnimationActivityChange: Mock<(active: boolean) => void>;
    let onClearAnimationComplete: Mock<() => void>;

    beforeEach(() => {
      onSlideAnimationActivityChange = vi.fn();
      onClearAnimationComplete = vi.fn();
    });

    function createRockBoard(slide: IceFloorMazeLastSlide, clearing = false) {
      return (
        <IceFloorMazeBoard
          board={rockBoard}
          cells={listInitialCells(rockBoard)}
          blocks={[]}
          goal={15}
          position={slide.to}
          lastSlide={slide}
          blockedInput={null}
          clearing={clearing}
          onSlideAnimationActivityChange={onSlideAnimationActivityChange}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      );
    }

    describe("ゴールで止まって完成した場合", () => {
      const animations: { currentTime: number | null }[] = [];

      beforeEach(() => {
        animations.length = 0;
        Object.defineProperty(Element.prototype, "animate", {
          configurable: true,
          value: vi.fn(function animate(this: Element) {
            const animation = {
              currentTime: null,
              finished: new Promise<void>(() => {}),
              cancel: vi.fn(),
            };
            if (this.matches("[data-cleared-away]")) {
              animations.push(animation);
            }
            return animation;
          }),
        });
        render(
          <div data-clear-scope="">
            {createRockBoard({ ...rockSlide, isClearingMove: true }, true)}
          </div>,
        );
      });

      test("駒が止まった時刻から、途中の物を同時に消すこと", () => {
        const slideMs = getIceFloorMazeSlideDurationMs(rockSlide.path.length);

        expect(animations.length).toBeGreaterThan(1);
        expect(
          new Set(animations.map(({ currentTime }) => currentTime)),
        ).toEqual(new Set([-slideMs]));
      });
    });
  });

  describe("要素が変わった盤面の場合", () => {
    const elementBoard = parseIceFloorMazeBoard(["bcx", "...", "..."]);
    const cells: readonly IceFloorMazeStateCell[] = [
      "ice",
      "water",
      ...listInitialCells(elementBoard).slice(2),
    ];

    beforeEach(() => {
      render(
        <IceFloorMazeBoard
          board={elementBoard}
          cells={cells}
          blocks={[]}
          goal={8}
          position={3}
          lastSlide={null}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("初期盤面ではなく今の盤面のマスを描くこと", () => {
      const boardImage = screen.getByRole("img", { name: "盤面" });

      const drawn = {
        brittleRock: boardImage.querySelectorAll("[data-brittle-rock-cell]"),
        thinIce: boardImage.querySelectorAll("[data-thin-ice-cell]"),
        water: boardImage.querySelectorAll("[data-water-cell]"),
      };

      expect(drawn.brittleRock).toHaveLength(0);
      expect(drawn.thinIce).toHaveLength(0);
      expect(drawn.water).toHaveLength(1);
    });
  });

  describe("床のある盤面で、床に入って止まった直後の場合", () => {
    const floorBoard = parseIceFloorMazeBoard(["..o", "..."]);

    beforeEach(() => {
      render(
        <IceFloorMazeBoard
          board={floorBoard}
          cells={listInitialCells(floorBoard)}
          blocks={[]}
          goal={5}
          position={2}
          lastSlide={{
            ...lastSlide,
            to: 2,
            path: [1, 2],
            stoppedOnFloor: true,
          }}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("床を描き、直前の滑りの跡を床の上に重ねること", () => {
      const boardImage = screen.getByRole("img", { name: "盤面" });
      const floor = boardImage.querySelector('[data-floor-cell="2"]');
      const trail = boardImage.querySelector("[data-trail]");

      expect(floor).not.toBeNull();
      expect(trail).not.toBeNull();
      expect(
        floor!.compareDocumentPosition(trail!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe("薄い氷のある盤面で、薄い氷を割って滑った直後の場合", () => {
    const thinIceBoard = parseIceFloorMazeBoard([".c.", "..c"]);

    beforeEach(() => {
      render(
        <IceFloorMazeBoard
          board={thinIceBoard}
          cells={listInitialCells(thinIceBoard).with(1, "water")}
          blocks={[]}
          goal={3}
          position={2}
          lastSlide={{
            ...lastSlide,
            from: 0,
            to: 2,
            path: [1, 2],
            crackedIce: [1],
          }}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test.each([
      ["水", '[data-water-cell="1"]'],
      ["薄い氷", '[data-thin-ice-cell="5"]'],
    ])("直前の滑りの跡の上に%sを重ねること", (_, selector) => {
      const boardImage = screen.getByRole("img", { name: "盤面" });
      const cell = boardImage.querySelector(selector);
      const trail = boardImage.querySelector("[data-trail]");

      expect(cell).not.toBeNull();
      expect(trail).not.toBeNull();
      expect(
        trail!.compareDocumentPosition(cell!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe("滑る氷の塊がゴールに載った盤面の場合", () => {
    const blockBoard = parseIceFloorMazeBoard(["...", "..."]);

    beforeEach(() => {
      render(
        <IceFloorMazeBoard
          board={blockBoard}
          cells={listInitialCells(blockBoard)}
          blocks={[5]}
          goal={5}
          position={0}
          lastSlide={null}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("塊の上に、下のゴールの印を透かして重ねること", () => {
      const boardImage = screen.getByRole("img", { name: "盤面" });
      const block = boardImage.querySelector('[data-sliding-block-cell="5"]');
      const coveredGoal = boardImage.querySelector("[data-covered-goal]");

      expect(block).not.toBeNull();
      expect(coveredGoal?.querySelector("[data-goal]")).not.toBeNull();
      expect(
        block!.compareDocumentPosition(coveredGoal!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe("盤面の外がある盤面の場合", () => {
    const outsideBoard = parseIceFloorMazeBoard(["x..", ".x.", "..."]);

    beforeEach(() => {
      render(
        <IceFloorMazeBoard
          board={outsideBoard}
          cells={listInitialCells(outsideBoard)}
          blocks={[]}
          goal={8}
          position={3}
          lastSlide={null}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("囲まれた盤面の外だけを岩で埋めること", () => {
      const rocks = screen
        .getByRole("img", { name: "盤面" })
        .querySelector("[data-rock-mass]");

      const rockCells = rocks?.getAttribute("d")?.match(/M\d+ \d+h1v1h-1Z/g);

      expect(rockCells).toEqual(["M1 1h1v1h-1Z"]);
    });
  });

  describe("要素を変えた滑りの直後の場合", () => {
    const changedBoard = parseIceFloorMazeBoard([
      "....",
      "cc..",
      "....",
      "...b",
    ]);
    const crackingSlide: IceFloorMazeLastSlide = {
      id: 3,
      direction: "right",
      from: 4,
      to: 7,
      path: [5, 6, 7],
      crumbledRock: null,
      crackedIce: [4, 5],
      pushedSnow: null,
      movedBlock: null,
      stoppedOnFloor: false,
      passedGoal: false,
      isClearingMove: false,
      entersTrap: false,
    };
    const crumblingSlide: IceFloorMazeLastSlide = {
      id: 4,
      direction: "down",
      from: 3,
      to: 11,
      path: [7, 11],
      crumbledRock: 15,
      crackedIce: [],
      pushedSnow: null,
      movedBlock: null,
      stoppedOnFloor: false,
      passedGoal: false,
      isClearingMove: false,
      entersTrap: false,
    };
    let animate: Mock;

    function renderSlide(slide: IceFloorMazeLastSlide, reduced: boolean) {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: reduced }) as MediaQueryList),
      );
      render(
        <IceFloorMazeBoard
          board={changedBoard}
          blocks={[]}
          cells={listInitialCells(changedBoard).map((cell, cellIndex) =>
            slide.crackedIce.includes(cellIndex)
              ? "water"
              : cellIndex === slide.crumbledRock
                ? "ice"
                : cell,
          )}
          goal={0}
          position={slide.to}
          lastSlide={slide}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    }

    /** 変わる前の姿を見せておく時間。 */
    function listShownMs(selector: string) {
      return animate.mock.contexts.flatMap((element, call) => {
        const [, durationMs] = animate.mock.calls[call]!;
        return (element as Element).matches(selector)
          ? [Number(durationMs)]
          : [];
      });
    }

    beforeEach(() => {
      animate = vi.fn(
        () =>
          ({
            finished: new Promise<void>(() => {}),
            cancel: vi.fn(),
          }) as unknown as Animation,
      );
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: animate,
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    describe("薄い氷を割った場合", () => {
      beforeEach(() => {
        renderSlide(crackingSlide, false);
      });

      test("割れる前の薄い氷を、駒が止まった時刻に一度に消すこと", () => {
        const shownMs = listShownMs("[data-cracking-ice]");

        expect(shownMs.map(Math.round)).toEqual([300, 300]);
      });
    });

    describe("もろい岩を崩した場合", () => {
      beforeEach(() => {
        renderSlide(crumblingSlide, false);
      });

      test("崩れる前のもろい岩を、駒が止まった時刻に消すこと", () => {
        const [shownMs] = listShownMs("[data-crumbling-rock]");

        expect(shownMs).toBeCloseTo(260);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        renderSlide(crackingSlide, true);
      });

      test("変わる前の姿を見せないこと", () => {
        const changes = listShownMs("[data-cracking-ice]");

        expect(changes).toHaveLength(0);
      });
    });
  });

  describe("隣のもろい岩へ押した場合", () => {
    const pushedBoard = parseIceFloorMazeBoard([".b.", "...", "..."]);
    const pushedInput: IceFloorMazeBlockedInput = {
      id: 5,
      direction: "right",
      from: 0,
      stopper: 1,
    };
    let animate: Mock;
    let renderBoard: (blocked: IceFloorMazeBlockedInput | null) => void;

    beforeEach(() => {
      animate = vi.fn();
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: animate,
      });
      const element = (blocked: IceFloorMazeBlockedInput | null) => (
        <IceFloorMazeBoard
          board={pushedBoard}
          cells={listInitialCells(pushedBoard)}
          blocks={[]}
          goal={8}
          position={0}
          lastSlide={null}
          blockedInput={blocked}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />
      );
      const { rerender } = render(element(null));
      renderBoard = (blocked) => rerender(element(blocked));
    });

    test("駒だけを押した向きへ寄せて戻し、もろい岩を崩さないこと", () => {
      renderBoard(pushedInput);

      const nudgedInPiece = animate.mock.contexts.map(
        (element) => (element as Element).closest("[data-piece-cell]") !== null,
      );
      const brittleRocks = screen
        .getByRole("img", { name: "盤面" })
        .querySelectorAll("[data-brittle-rock-cell]");

      expect(nudgedInPiece).toEqual([true]);
      expect(brittleRocks).toHaveLength(1);
    });
  });
  describe.each([
    [
      "押し出した雪山",
      ["snow", "ice", "ice", "ice", "snow-mound", "ice", "ice", "ice", "ice"],
      [8],
      '[data-snow-mound-cell="4"]',
      false,
    ],
    [
      "押した滑る氷の塊",
      ["snow", "ice", "ice", "ice", "ice", "ice", "ice", "ice", "ice"],
      [4],
      '[data-sliding-block-cell="4"]',
      true,
    ],
  ] as const)(
    "%sがゴールをふさいだ盤面の場合",
    (_, cells, blocks, coveringSelector, drawsGoalMark) => {
      const coveredBoard = parseIceFloorMazeBoard(["s..", "...", "..."]);

      beforeEach(() => {
        render(
          <IceFloorMazeBoard
            board={coveredBoard}
            cells={cells}
            blocks={blocks}
            goal={4}
            position={2}
            lastSlide={null}
            blockedInput={null}
            clearing={false}
            onSlideAnimationActivityChange={vi.fn()}
            onClearAnimationComplete={vi.fn()}
          />,
        );
      });

      test("ゴールをふさぐ要素を描き、動かせる塊の下にだけゴールの印を残すこと", () => {
        const boardImage = screen.getByRole("img", { name: "盤面" });
        const goalMark = boardImage.querySelector("[data-goal]");
        const covering = boardImage.querySelector(coveringSelector);

        expect(covering).not.toBeNull();
        expect(goalMark !== null).toBe(drawsGoalMark);
        if (goalMark !== null) {
          expect(
            goalMark.compareDocumentPosition(covering!) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ).toBeTruthy();
        }
      });

      test("雪と、状態の塊のマスにある塊を描くこと", () => {
        const boardImage = screen.getByRole("img", { name: "盤面" });

        const drawnBlocks = Array.from(
          boardImage.querySelectorAll("[data-sliding-block-cell]"),
          (block) => Number(block.getAttribute("data-sliding-block-cell")),
        );
        const snow = boardImage.querySelectorAll("[data-snow-cell]");

        expect(drawnBlocks).toEqual(blocks);
        expect(snow).toHaveLength(1);
      });
    },
  );

  describe("雪を押し出し、滑る氷の塊を押した滑りの直後の場合", () => {
    const movedBoard = parseIceFloorMazeBoard(["..m.", "..s."]);
    const blockSlide: IceFloorMazeLastSlide = {
      ...lastSlide,
      from: 0,
      to: 2,
      path: [1, 2],
      movedBlock: { from: 2, to: 3 },
    };
    const snowSlide: IceFloorMazeLastSlide = {
      ...lastSlide,
      from: 4,
      to: 6,
      path: [5, 6],
      pushedSnow: { from: 6, to: 7 },
    };
    const movedCells: readonly IceFloorMazeStateCell[] = [
      "ice",
      "ice",
      "ice",
      "ice",
      "ice",
      "ice",
      "ice",
      "snow-mound",
    ];
    let animate: Mock;

    function renderSlide(slide: IceFloorMazeLastSlide, reduced: boolean) {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: reduced }) as MediaQueryList),
      );
      render(
        <IceFloorMazeBoard
          board={movedBoard}
          cells={movedCells}
          blocks={[3]}
          goal={0}
          position={slide.to}
          lastSlide={slide}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    }

    /** 動かす前の姿を保つ割合と、動き全体の長さ。 */
    function listMoves(selector: string) {
      return animate.mock.contexts.flatMap((element, call) => {
        const [keyframes, { duration }] = animate.mock.calls[call] as [
          Keyframe[],
          KeyframeAnimationOptions,
        ];
        return (element as Element).matches(selector)
          ? [{ heldRatio: keyframes[1]?.offset, duration }]
          : [];
      });
    }

    beforeEach(() => {
      animate = vi.fn(
        () =>
          ({
            finished: new Promise<void>(() => {}),
            cancel: vi.fn(),
          }) as unknown as Animation,
      );
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: animate,
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    describe("雪を押し出した場合", () => {
      beforeEach(() => {
        renderSlide(snowSlide, false);
      });

      test("駒が雪のマスに入り始めてから駒と一緒に雪を押し、止まった時刻に先のマスの雪山を見せること", () => {
        const pushedSnow = listMoves("[data-snow-body]");
        const hiddenMound = listMoves('[data-snow-mound-cell="7"]');

        expect(pushedSnow).toEqual([{ heldRatio: 0.5, duration: 260 }]);
        expect(hiddenMound).toEqual([{ heldRatio: undefined, duration: 260 }]);
      });
    });

    describe("滑る氷の塊を押した場合", () => {
      beforeEach(() => {
        renderSlide(blockSlide, false);
      });

      test("駒が触れてから駒と一緒に塊を滑らせること", () => {
        const sliding = listMoves(
          '[data-sliding-block-cell="3"] [data-block-shift]',
        );

        expect(sliding).toEqual([{ heldRatio: 0.5, duration: 260 }]);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        renderSlide(blockSlide, true);
      });

      test("塊を動かさないこと", () => {
        const sliding = listMoves("[data-block-shift]");

        expect(sliding).toHaveLength(0);
      });
    });
  });

  describe("隣の滑る氷の塊へ押した場合", () => {
    const pushedBoard = parseIceFloorMazeBoard([".m.", "..."]);
    const pushedInput: IceFloorMazeBlockedInput = {
      id: 6,
      direction: "right",
      from: 0,
      stopper: 1,
    };
    let animate: Mock;
    let renderBoard: (blocked: IceFloorMazeBlockedInput | null) => void;

    beforeEach(() => {
      animate = vi.fn();
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: animate,
      });
      const element = (blocked: IceFloorMazeBlockedInput | null) => (
        <IceFloorMazeBoard
          board={pushedBoard}
          cells={listInitialCells(pushedBoard)}
          blocks={[1]}
          goal={5}
          position={0}
          lastSlide={null}
          blockedInput={blocked}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />
      );
      const { rerender } = render(element(null));
      renderBoard = (blocked) => rerender(element(blocked));
    });

    test("駒だけを押した向きへ寄せて戻し、塊を動かさないこと", () => {
      renderBoard(pushedInput);

      const nudgedInPiece = animate.mock.contexts.map(
        (element) => (element as Element).closest("[data-piece-cell]") !== null,
      );
      const blocks = Array.from(
        screen
          .getByRole("img", { name: "盤面" })
          .querySelectorAll("[data-sliding-block-cell]"),
        (block) => block.getAttribute("data-sliding-block-cell"),
      );

      expect(nudgedInPiece).toEqual([true]);
      expect(blocks).toEqual(["1"]);
    });
  });

  describe("ゴールの無い盤面の場合", () => {
    beforeEach(() => {
      render(
        <IceFloorMazeBoard
          board={board}
          cells={listInitialCells(board)}
          blocks={[]}
          goal={null}
          position={3}
          lastSlide={lastSlide}
          blockedInput={null}
          clearing={false}
          onSlideAnimationActivityChange={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("ゴールの印を描かずに、駒と直前の滑りの跡を描くこと", () => {
      const boardImage = screen.getByRole("img", { name: "盤面" });

      const parts = ["[data-goal]", "[data-piece-cell]", "[data-trail]"].map(
        (selector) => boardImage.querySelector(selector) !== null,
      );

      expect(parts).toEqual([false, true, true]);
    });
  });
});
