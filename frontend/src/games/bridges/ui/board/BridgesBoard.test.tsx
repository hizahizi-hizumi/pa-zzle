import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import {
  type BridgesBoard as BridgesBoardState,
  getBridgesNetwork,
  parseBridgesBoard,
} from "@/games/bridges/puzzle/board";
import {
  BridgesBoard,
  type BridgesEdgeGesture,
} from "@/games/bridges/ui/board/BridgesBoard";
import { createBoardView } from "@/games/bridges/ui/board/board-geometry";

afterEach(cleanup);

function renderBoard(
  board: BridgesBoardState,
  onCycleEdge: (edge: number, gesture: BridgesEdgeGesture) => void = vi.fn(),
) {
  return (
    <BridgesBoard
      board={board}
      bridges={getBridgesNetwork(board).edges.map(() => 0)}
      islandStatuses={board.islands.map(() => "short")}
      edgeNotice={null}
      clearing={false}
      interactionDisabled={false}
      onCycleEdge={onCycleEdge}
      onClearAnimationComplete={vi.fn()}
    />
  );
}

function listTabbableIslands(): HTMLElement[] {
  return screen
    .getAllByRole("button")
    .filter((button) => button.getAttribute("tabindex") === "0");
}

function readBoardSurface(): HTMLElement {
  return screen.getByRole("group");
}

let boardMargin = 0;

function placeBoard(board: BridgesBoardState): void {
  boardMargin = createBoardView(board).margin;
  const size = (board.width + 2 * boardMargin) * 100;
  vi.spyOn(readBoardSurface(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, size, size),
  );
}

function toPointer([x, y]: readonly [number, number]) {
  return {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    clientX: (x + boardMargin) * 100,
    clientY: (y + boardMargin) * 100,
  };
}

function press(at: readonly [number, number]): void {
  fireEvent.pointerDown(readBoardSurface(), toPointer(at));
  fireEvent.pointerUp(readBoardSurface(), toPointer(at));
}

function drag(
  from: readonly [number, number],
  to: readonly [number, number],
): void {
  fireEvent.pointerDown(readBoardSurface(), toPointer(from));
  fireEvent.pointerMove(readBoardSurface(), toPointer(to));
  fireEvent.pointerUp(readBoardSurface(), toPointer(to));
}

describe("BridgesBoard", () => {
  describe("スクロールを止める範囲を渡さない場合", () => {
    const board = parseBridgesBoard(["1.1", "...", "..."]);

    beforeEach(() => {
      render(renderBoard(board));
    });

    test("指で触れたときに、盤面の全体でスクロールを止めること", () => {
      const surface = readBoardSurface();
      const islandLocks = surface.querySelectorAll("[data-touch-scroll-lock]");

      expect(surface.classList.contains("touch-none")).toBe(true);
      expect(islandLocks).toHaveLength(0);
    });
  });

  describe("スクロールを止める範囲を島の上だけにした場合", () => {
    const board = parseBridgesBoard(["1.1", "...", "..."]);

    beforeEach(() => {
      render(
        <BridgesBoard
          board={board}
          bridges={getBridgesNetwork(board).edges.map(() => 0)}
          islandStatuses={board.islands.map(() => "short")}
          edgeNotice={null}
          clearing={false}
          interactionDisabled={false}
          touchScrollLock="islands"
          onCycleEdge={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("盤面の全体ではスクロールを止めず、島ごとの 44px 以上の所でだけ止めること", () => {
      const surface = readBoardSurface();
      const islandLocks = Array.from(
        surface.querySelectorAll<HTMLElement>("[data-touch-scroll-lock]"),
      );

      expect(surface.classList.contains("touch-none")).toBe(false);
      expect(islandLocks).toHaveLength(board.islands.length);
      expect(
        islandLocks.every(
          (lock) =>
            lock.classList.contains("touch-none") &&
            Number.parseFloat(lock.style.width) >= 44 &&
            lock.style.height === lock.style.width,
        ),
      ).toBe(true);
    });
  });

  describe("マウスで橋の上を指している場合", () => {
    const board = parseBridgesBoard(["1.1", "...", "..."]);
    const onEdge = [1.5, 0.5] as const;

    function moveMouse(at: readonly [number, number]): void {
      fireEvent.pointerMove(readBoardSurface(), {
        ...toPointer(at),
        pointerType: "mouse",
      });
    }

    function listGhosts(): Element[] {
      return [...readBoardSurface().querySelectorAll("[data-bridges-ghost]")];
    }

    beforeEach(() => {
      render(renderBoard(board));
      placeBoard(board);
      moveMouse(onEdge);
    });

    test("次に押すとどうなるかの予告を重ねること", () => {
      const ghosts = listGhosts();

      expect(ghosts).toHaveLength(1);
    });

    test("押して架けた直後は、別の所を指すまで予告を重ねないこと", () => {
      const mouse = { ...toPointer(onEdge), pointerType: "mouse", button: 0 };
      fireEvent.pointerDown(readBoardSurface(), mouse);
      fireEvent.pointerUp(readBoardSurface(), mouse);
      moveMouse([1.55, 0.5]);
      const justCycled = listGhosts();
      moveMouse([2.5, 2.5]);
      moveMouse(onEdge);
      const pointedAgain = listGhosts();

      expect(justCycled).toHaveLength(0);
      expect(pointedAgain).toHaveLength(1);
    });
  });

  describe("島の多い盤面の最後の島を選んでから、島の少ない盤面へ移った場合", () => {
    const manyIslands = parseBridgesBoard([
      "2.2.2.",
      "......",
      "2.2.2.",
      "......",
      "......",
      "......",
    ]);
    const fewIslands = parseBridgesBoard([
      "1.1...",
      "......",
      "......",
      "......",
      "......",
      "......",
    ]);
    let rerender: (ui: ReactNode) => void;

    beforeEach(() => {
      rerender = render(renderBoard(manyIslands)).rerender;
      screen.getAllByRole("button").at(-1)?.focus();
    });

    test("今の盤面の島のボタンが1つだけ Tab で選べること", () => {
      rerender(renderBoard(fewIslands));
      const tabbable = listTabbableIslands();

      expect(tabbable).toHaveLength(1);
      expect(tabbable[0]?.textContent).toMatch(/^1行3列の島/);
    });
  });

  describe("島を押す操作の場合", () => {
    const islandsBoard = parseBridgesBoard([
      "1.1..",
      ".....",
      "1...1",
      ".....",
      "..1..",
    ]);
    let onCycleEdge: ReturnType<
      typeof vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>
    >;
    let onIneffectivePress: ReturnType<
      typeof vi.fn<(kind: "candidates" | "missed") => void>
    >;
    let onSelectIsland: ReturnType<
      typeof vi.fn<(island: number | null) => void>
    >;

    beforeEach(() => {
      onCycleEdge =
        vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>();
      onIneffectivePress = vi.fn<(kind: "candidates" | "missed") => void>();
      onSelectIsland = vi.fn<(island: number | null) => void>();
      render(
        <BridgesBoard
          onSelectIsland={onSelectIsland}
          board={islandsBoard}
          bridges={getBridgesNetwork(islandsBoard).edges.map(() => 0)}
          islandStatuses={islandsBoard.islands.map(() => "short")}
          edgeNotice={null}
          clearing={false}
          interactionDisabled={false}
          onCycleEdge={onCycleEdge}
          onIneffectivePress={onIneffectivePress}
          onClearAnimationComplete={vi.fn()}
        />,
      );
      placeBoard(islandsBoard);
    });

    describe("島を押して離してから、相手の島を押した場合", () => {
      beforeEach(() => {
        press([0.5, 0.5]);
      });

      test("押した島を選んだことを知らせること", () => {
        const calls = onSelectIsland.mock.calls;

        expect(calls).toEqual([[0]]);
      });

      test("相手の島を押すと、選びを解いたことを知らせること", () => {
        press([2.5, 0.5]);

        expect(onSelectIsland).toHaveBeenLastCalledWith(null);
      });

      test("2島の間の橋を回すこと", () => {
        press([2.5, 0.5]);

        expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(0, "islands");
      });

      test("回した後は選びを解き、続けて別の島を押しても橋を回さないこと", () => {
        press([2.5, 0.5]);
        press([2.5, 4.5]);

        expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(0, "islands");
      });
    });

    describe("島を押して離し、もう一度同じ島を押して離した場合", () => {
      beforeEach(() => {
        press([0.5, 0.5]);
        press([0.5, 0.5]);
      });

      test("選びを解き、次に相手の島を押しても橋を回さないこと", () => {
        press([2.5, 0.5]);

        expect(onCycleEdge).not.toHaveBeenCalled();
      });
    });

    describe("島を押して離してから、辺の無い島を押して離した場合", () => {
      beforeEach(() => {
        press([0.5, 0.5]);
        press([2.5, 4.5]);
      });

      test("押した島を選び直し、その相手の島を押すとその間の橋を回すこと", () => {
        press([2.5, 0.5]);

        expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(2, "islands");
      });
    });

    describe("島を押して離してから、線から離れた余白を押した場合", () => {
      beforeEach(() => {
        press([0.5, 0.5]);
        press([1.5, 1.5]);
      });

      test("近くの辺の橋を回さず、回さなかったことを知らせること", () => {
        expect(onCycleEdge).not.toHaveBeenCalled();
        expect(onIneffectivePress).toHaveBeenCalledExactlyOnceWith("missed");
      });

      test("選びを解き、次に相手の島を押しても橋を回さないこと", () => {
        press([2.5, 0.5]);

        expect(onCycleEdge).not.toHaveBeenCalled();
      });
    });

    test("線の当たり範囲の外の余白から縦になぞっても、近くの辺の橋を回さないこと", () => {
      drag([1.9, 1.5], [1.9, 3.5]);

      expect(onCycleEdge).not.toHaveBeenCalled();
    });

    test("島からなぞって相手の島の近くで離すと、その間の橋を回すこと", () => {
      drag([0.5, 0.5], [2.1, 0.6]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(0, "drag");
    });

    test("島からなぞって相手の島に届く前に島の間で離すと、橋を回さず回さなかったことを知らせること", () => {
      drag([0.5, 0.5], [1.4, 0.6]);

      expect(onCycleEdge).not.toHaveBeenCalled();
      expect(onIneffectivePress).toHaveBeenCalledExactlyOnceWith("missed");
    });

    test("島からなぞって辺の無い向きへ離すと、橋を回さず回さなかったことを知らせること", () => {
      drag([0.5, 0.5], [-0.4, 0.5]);

      expect(onCycleEdge).not.toHaveBeenCalled();
      expect(onIneffectivePress).toHaveBeenCalledExactlyOnceWith("missed");
    });
  });

  describe("交わる2本の線のどちらからもほとんど同じだけ離れた所を押した場合", () => {
    // 横の2島の中央が交点になる境界ケース。
    const crossBoard = parseBridgesBoard([
      "3.3....2",
      ".1..1...",
      ".....4.5",
      "2.2.3...",
      ".....2..",
      ".4..4..4",
      "........",
      ".4..3.1.",
    ]);
    const network = getBridgesNetwork(crossBoard);
    const vertical = network.edges.findIndex(
      ({ from, to }) =>
        crossBoard.islands[from]!.column === 1 &&
        crossBoard.islands[from]!.row === 1 &&
        crossBoard.islands[to]!.row === 5,
    );
    const horizontal = network.edges.findIndex(
      ({ from, to }) =>
        crossBoard.islands[from]!.row === 3 &&
        crossBoard.islands[from]!.column === 0 &&
        crossBoard.islands[to]!.column === 2,
    );
    let onCycleEdge: ReturnType<
      typeof vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>
    >;
    let onIneffectivePress: ReturnType<
      typeof vi.fn<(kind: "candidates" | "missed") => void>
    >;

    function renderWithBridges(counts: Readonly<Record<number, 0 | 1 | 2>>) {
      onCycleEdge =
        vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>();
      onIneffectivePress = vi.fn<(kind: "candidates" | "missed") => void>();
      render(
        <BridgesBoard
          board={crossBoard}
          bridges={network.edges.map((_, edge) => counts[edge] ?? 0)}
          islandStatuses={crossBoard.islands.map(() => "short")}
          edgeNotice={null}
          clearing={false}
          interactionDisabled={false}
          onCycleEdge={onCycleEdge}
          onIneffectivePress={onIneffectivePress}
          onClearAnimationComplete={vi.fn()}
        />,
      );
      placeBoard(crossBoard);
    }

    function listHintEdges(): number[] {
      return [
        ...document.querySelectorAll(
          "[data-bridges-candidate-hint] [data-bridges-guide-line]",
        ),
      ].map((line) => Number(line.getAttribute("data-bridges-guide-line")));
    }

    test.each([
      ["橋の無い交点", {}, [1.5, 3.5]],
      ["縦に橋が2本ある交点", { [vertical]: 2 }, [1.5, 3.5]],
    ] as const)(
      "%sを押すと、どちらの橋も回さず、2辺に点線を引いて候補を示すこと",
      (_, counts, point) => {
        renderWithBridges(counts);
        press(point);

        expect(onCycleEdge).not.toHaveBeenCalled();
        expect(onIneffectivePress).toHaveBeenCalledExactlyOnceWith(
          "candidates",
        );
        expect(listHintEdges().sort()).toEqual([vertical, horizontal].sort());
      },
    );

    test("縦の橋の上でも、横の線から離れた所を押せば縦の橋を回すこと", () => {
      renderWithBridges({ [vertical]: 1 });
      press([1.5, 2.4]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(vertical, "edge");
    });

    test("候補を示した後で島を押して相手の島を押すと、その間の橋を回すこと", () => {
      renderWithBridges({});
      press([1.5, 3.5]);
      press([0.5, 3.5]);
      press([2.5, 3.5]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        horizontal,
        "islands",
      );
    });
  });

  describe("線で示す相手", () => {
    const crossingBoard = parseBridgesBoard([
      "1.1..",
      ".....",
      "1...1",
      ".....",
      "..1..",
    ]);

    function listGuideLineEdges(): number[] {
      return [...document.querySelectorAll("[data-bridges-guide-line]")].map(
        (line) => Number(line.getAttribute("data-bridges-guide-line")),
      );
    }

    beforeEach(() => {
      render(
        <BridgesBoard
          board={crossingBoard}
          bridges={[0, 0, 0, 1]}
          islandStatuses={crossingBoard.islands.map(() => "short")}
          edgeNotice={null}
          clearing={false}
          interactionDisabled={false}
          onCycleEdge={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
      placeBoard(crossingBoard);
    });

    test("島を選ぶと、交わる橋に阻まれて今は架けられない相手には点線を引かないこと", () => {
      press([2.5, 0.5]);

      expect(listGuideLineEdges()).toEqual([0]);
    });

    test("マウスを島に乗せると、その島から架けられる相手へ点線を引くこと", () => {
      fireEvent.pointerMove(readBoardSurface(), {
        ...toPointer([0.5, 0.5]),
        pointerType: "mouse",
      });

      expect(listGuideLineEdges()).toEqual([0, 1]);
    });

    describe("マウスを島に乗せて点線を引いている場合", () => {
      beforeEach(() => {
        fireEvent.pointerMove(readBoardSurface(), {
          ...toPointer([0.5, 0.5]),
          pointerType: "mouse",
        });
      });

      test("相手の島へドラッグして離すと、ポインタを動かさなくても点線を消すこと", () => {
        drag([0.5, 0.5], [2.5, 0.5]);

        expect(listGuideLineEdges()).toEqual([]);
      });
    });
  });

  describe("交わる2本の線の交点を押した場合", () => {
    const crossingBoard = parseBridgesBoard([
      "1.1..",
      ".....",
      "1...1",
      ".....",
      "..1..",
    ]);

    function renderWith(props: {
      guidedEdges?: readonly number[];
      onCycleEdge: (edge: number, gesture: BridgesEdgeGesture) => void;
    }) {
      render(
        <BridgesBoard
          board={crossingBoard}
          bridges={getBridgesNetwork(crossingBoard).edges.map(() => 0)}
          islandStatuses={crossingBoard.islands.map(() => "short")}
          edgeNotice={null}
          clearing={false}
          interactionDisabled={false}
          cues={[{ kind: "mark", edge: 2, pointed: false, recallId: null }]}
          guidedEdges={props.guidedEdges}
          onCycleEdge={props.onCycleEdge}
          onClearAnimationComplete={vi.fn()}
        />,
      );
      placeBoard(crossingBoard);
    }

    test("手を引いて押させる辺があれば、その帯の中の押しとして、その辺の橋を回すこと", () => {
      const onCycleEdge =
        vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>();
      renderWith({ guidedEdges: [3], onCycleEdge });
      press([2.5, 2.5]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(3, "edge");
    });

    test("印があっても押させる辺が無ければ、本番と同じくどちらの辺の橋も回さないこと", () => {
      const onCycleEdge =
        vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>();
      renderWith({ onCycleEdge });
      press([2.5, 2.5]);

      expect(onCycleEdge).not.toHaveBeenCalled();
    });
  });
  describe("評価で取り違えが報告された局面", () => {
    // 交差と斜め隣の島がある局面で、入力対象の取り違えを確かめる。
    const wideBoard = parseBridgesBoard([
      "1.2....5.4",
      ".3..5.2...",
      "2.........",
      "..3.8..6.4",
      "..........",
      ".2...1.3..",
      "....4.3..4",
      "3.1....2..",
      "......1...",
      "2...3..4.2",
    ]);
    const smallBoard = parseBridgesBoard([
      ".2..6.3",
      ".......",
      ".3..6..",
      ".......",
      ".1.....",
      "2.4.4..",
      ".1....2",
    ]);
    let onCycleEdge: ReturnType<
      typeof vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>
    >;

    function renderScene(board: BridgesBoardState) {
      onCycleEdge =
        vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>();
      render(
        <BridgesBoard
          board={board}
          bridges={getBridgesNetwork(board).edges.map(() => 0)}
          islandStatuses={board.islands.map(() => "short")}
          edgeNotice={null}
          clearing={false}
          interactionDisabled={false}
          onCycleEdge={onCycleEdge}
          onClearAnimationComplete={vi.fn()}
        />,
      );
      placeBoard(board);
    }

    function edgeBetween(
      board: BridgesBoardState,
      [fromRow, fromColumn]: readonly [number, number],
      [toRow, toColumn]: readonly [number, number],
    ): number {
      const { edges } = getBridgesNetwork(board);
      const at = (row: number, column: number) =>
        board.islands.findIndex(
          (island) => island.row === row && island.column === column,
        );
      const [from, to] = [at(fromRow, fromColumn), at(toRow, toColumn)];
      return edges.findIndex(
        (edge) =>
          (edge.from === from && edge.to === to) ||
          (edge.from === to && edge.to === from),
      );
    }

    test.each([
      ["横の線の 0.1 マス下", [6.0, 3.6]],
      ["横の線の 0.35 マス下（縦の線から 0.7 マス）", [5.8, 3.85]],
    ] as const)(
      "交点の左の、%sを押すと、横の 8–6 の橋を回すこと",
      (_, point) => {
        renderScene(wideBoard);
        press(point);

        expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(
          edgeBetween(wideBoard, [3, 4], [3, 7]),
          "edge",
        );
      },
    );

    test("横の 1–2 の線の 0.48 マス下を押すと、斜め下の島を選ばず 1–2 の橋を回すこと", () => {
      renderScene(wideBoard);
      press([1.78, 0.98]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        edgeBetween(wideBoard, [0, 0], [0, 2]),
        "edge",
      );
    });

    test("間隔2の短い線の、島を押せる範囲のすぐ外を押すと、その線の橋を回すこと", () => {
      renderScene(wideBoard);
      press([1.05, 0.7]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        edgeBetween(wideBoard, [0, 0], [0, 2]),
        "edge",
      );
    });

    test("島を選んだまま別の島から下へなぞると、選んだ島ではなくなぞった向きの橋を回すこと", () => {
      renderScene(smallBoard);
      press([6.5, 0.5]);
      drag([4.5, 0.5], [4.5, 2.5]);

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        edgeBetween(smallBoard, [0, 4], [2, 4]),
        "drag",
      );
    });
  });
  describe("押して離す操作の場合", () => {
    const islandsBoard = parseBridgesBoard([
      "1.1..",
      ".....",
      "1...1",
      ".....",
      "..1..",
    ]);
    let onCycleEdge: ReturnType<
      typeof vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>
    >;
    let onCycleEdgeBackward: ReturnType<typeof vi.fn<(edge: number) => void>>;

    function readPressedEdge(): string | null {
      return (
        document
          .querySelector("[data-bridges-pressed-edge]")
          ?.getAttribute("data-bridges-pressed-edge") ?? null
      );
    }

    function readRingCount(): number {
      return document.querySelectorAll("svg > circle").length;
    }

    beforeEach(() => {
      onCycleEdge =
        vi.fn<(edge: number, gesture: BridgesEdgeGesture) => void>();
      onCycleEdgeBackward = vi.fn<(edge: number) => void>();
      render(
        <>
          <BridgesBoard
            board={islandsBoard}
            bridges={getBridgesNetwork(islandsBoard).edges.map(() => 0)}
            islandStatuses={islandsBoard.islands.map(() => "short")}
            edgeNotice={null}
            clearing={false}
            interactionDisabled={false}
            onCycleEdge={onCycleEdge}
            onCycleEdgeBackward={onCycleEdgeBackward}
            onClearAnimationComplete={vi.fn()}
          />
          <button type="button">盤面の外</button>
        </>,
      );
      placeBoard(islandsBoard);
    });

    test("線を押した瞬間にその辺を光らせ、離すまで橋を回さないこと", () => {
      fireEvent.pointerDown(readBoardSurface(), toPointer([1.5, 0.7]));

      expect(readPressedEdge()).toBe("0");
      expect(onCycleEdge).not.toHaveBeenCalled();

      fireEvent.pointerUp(readBoardSurface(), toPointer([1.5, 0.7]));

      expect(onCycleEdge).toHaveBeenCalledExactlyOnceWith(0, "edge");
      expect(readPressedEdge()).toBeNull();
    });

    test("線を押したまま当たり範囲の外へずらすと光を消し、離しても橋を回さないこと", () => {
      fireEvent.pointerDown(readBoardSurface(), toPointer([1.5, 0.7]));
      fireEvent.pointerMove(readBoardSurface(), toPointer([1.5, 1.5]));

      expect(readPressedEdge()).toBeNull();

      fireEvent.pointerUp(readBoardSurface(), toPointer([1.5, 1.5]));

      expect(onCycleEdge).not.toHaveBeenCalled();
    });

    test("島を選んでから相手の島を押すと、押している間その間の辺を光らせること", () => {
      press([0.5, 0.5]);
      fireEvent.pointerDown(readBoardSurface(), toPointer([2.5, 0.5]));

      expect(readPressedEdge()).toBe("0");
    });

    test("島を選んでから盤面の外を押すと、選びを解くこと", () => {
      press([0.5, 0.5]);
      const ringsWhileSelected = readRingCount();
      fireEvent.pointerDown(screen.getByRole("button", { name: "盤面の外" }));

      expect(readRingCount()).toBeLessThan(ringsWhileSelected);
      press([2.5, 0.5]);
      expect(onCycleEdge).not.toHaveBeenCalled();
    });

    test("島を選んでから Esc キーを押すと、選びを解くこと", () => {
      press([0.5, 0.5]);
      fireEvent.keyDown(document.body, { key: "Escape" });
      press([2.5, 0.5]);

      expect(onCycleEdge).not.toHaveBeenCalled();
    });

    test("マウスで線を右クリックすると、その辺の橋を逆に回すこと", () => {
      const pointer = {
        ...toPointer([1.5, 0.5]),
        pointerType: "mouse",
        button: 2,
      };
      fireEvent.pointerDown(readBoardSurface(), pointer);
      fireEvent.contextMenu(readBoardSurface(), pointer);

      expect(onCycleEdgeBackward).toHaveBeenCalledExactlyOnceWith(0);
      expect(onCycleEdge).not.toHaveBeenCalled();
    });

    test("タッチの長押しで届くメニューの合図では、橋を回さないこと", () => {
      fireEvent.pointerDown(readBoardSurface(), toPointer([1.5, 0.5]));
      fireEvent.contextMenu(readBoardSurface(), toPointer([1.5, 0.5]));

      expect(onCycleEdgeBackward).not.toHaveBeenCalled();
    });
  });
});
