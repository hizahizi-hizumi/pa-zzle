import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type RefObject,
  type UIEvent,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ZukanProblemSquare } from "@/app/game-home/GameHomeScreen/ZukanProblemSheet/ZukanProblemSquare";
import { ZukanSheetBoard } from "@/app/game-home/GameHomeScreen/ZukanProblemSheet/ZukanSheetBoard";
import type { ZukanChangeStage } from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import { findZukanPieceShape } from "@/features/zukan/ui/zukan-piece-shape";
import {
  getNarrowZukanSquareSizePx,
  getWideZukanSquareSizePx,
} from "@/features/zukan/ui/zukan-sheet-layout";
import type {
  ZukanProblem,
  ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import type { ZukanProblemChange } from "@/features/zukan/zukan-last-viewed";
import {
  clearOpeningZukanSheetRow,
  peekOpeningZukanSheetRow,
} from "@/features/zukan/zukan-sheet-opening";
import { type DifficultyLevel, getDifficultyLabel } from "@/games/difficulty";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  prefersReducedMotion,
} from "@/lib/motion";
import { isScreenTransitionRunning } from "@/lib/screen-transition";

type ZukanProblemSheetProps = {
  difficulty: DifficultyLevel;
  problemsInNumberOrder: readonly ZukanProblem[];

  arrangedProblems: readonly ZukanProblem[];

  shownStatusesInNumberOrder: readonly ZukanProblemStatus[];
  matchedCount: number | null;
  numberDigitCount: number;
  selectedProblemId: ProblemId | null;
  enteringProblemId: ProblemId | null;

  changes: ReadonlyMap<ProblemId, ZukanProblemChange> | undefined;

  changeStages: ReadonlyMap<ProblemId, ZukanChangeStage> | undefined;

  scrollerRef: RefObject<HTMLDivElement | null>;
  returnedScrollTop: number | null;
  coveredBottomHeight: number;

  onSelect: (problem: ZukanProblem) => void;

  onDeselect: () => void;
};

type SquareRow = { start: number; length: number };

function listSquareRows(
  squareCount: number,
  columnCount: number,
  matchedCount: number,
): SquareRow[] {
  return [
    { start: 0, end: matchedCount },
    { start: matchedCount, end: squareCount },
  ].flatMap(({ start, end }) =>
    Array.from({ length: Math.ceil((end - start) / columnCount) }, (_, row) => {
      const rowStart = start + row * columnCount;
      return { start: rowStart, length: Math.min(columnCount, end - rowStart) };
    }),
  );
}

function findNextSquareIndex(
  key: string,
  index: number,
  squareCount: number,
  columnCount: number,
  matchedCount: number,
): number | null {
  switch (key) {
    case "Home":
      return 0;
    case "End":
      return squareCount - 1;
    case "ArrowRight":
      return Math.min(index + 1, squareCount - 1);
    case "ArrowLeft":
      return Math.max(index - 1, 0);
    case "ArrowDown":
    case "ArrowUp": {
      const rows = listSquareRows(squareCount, columnCount, matchedCount);
      const rowIndex = rows.findIndex(
        ({ start, length }) => start <= index && index < start + length,
      );
      const row = rows[rowIndex];
      const nextRow = rows[rowIndex + (key === "ArrowDown" ? 1 : -1)];
      if (row === undefined || nextRow === undefined) {
        return index;
      }
      return nextRow.start + Math.min(index - row.start, nextRow.length - 1);
    }
    default:
      return null;
  }
}

/** 列の数は画面幅に合わせて決まるので、描かれた台紙の列から数える。 */
function countGridColumns(grid: HTMLElement | null): number {
  if (grid === null) {
    return 1;
  }
  const columns = getComputedStyle(grid)
    .gridTemplateColumns.split(" ")
    .filter((column) => column !== "");
  return Math.max(columns.length, 1);
}

function findSquareIndex(target: EventTarget): number | null {
  const square =
    target instanceof Element
      ? target.closest<HTMLElement>("[data-index]")
      : null;
  return square ? Number(square.dataset.index) : null;
}

function findSquare(
  grid: HTMLElement | null,
  index: number,
): HTMLElement | null {
  return grid?.querySelector<HTMLElement>(`[data-index="${index}"]`) ?? null;
}

const NO_PROBLEMS: readonly ZukanProblem[] = [];

function listPositions(
  problems: readonly ZukanProblem[],
): ReadonlyMap<ProblemId, number> {
  return new Map(problems.map(({ problemId }, index) => [problemId, index]));
}

function ZukanProblemSheetContent({
  difficulty,
  problemsInNumberOrder,
  arrangedProblems,
  shownStatusesInNumberOrder,
  matchedCount,
  numberDigitCount,
  selectedProblemId,
  enteringProblemId,
  changes,
  changeStages,
  scrollerRef,
  returnedScrollTop,
  coveredBottomHeight,
  onSelect,
  onDeselect,
}: ZukanProblemSheetProps) {
  const [lastSelectedProblemId, setLastSelectedProblemId] =
    useState<ProblemId | null>(null);
  const [columnCount, setColumnCount] = useState(1);
  // 画面の行き来の動きの中で開いたときは、マスの描画が動き出しを止めないよう、マスを描かずに開き、後から描く。
  const drawsSquares = useDeferredValue(true, !isScreenTransitionRunning());
  const gridRef = useRef<HTMLDivElement>(null);
  const openingRowRef = useRef(peekOpeningZukanSheetRow());
  useEffect(() => clearOpeningZukanSheetRow(), []);
  const shownScrollTopRef = useRef(0);
  const previousCoveredBottomHeightRef = useRef(coveredBottomHeight);
  const indices = useMemo(
    () => listPositions(problemsInNumberOrder),
    [problemsInNumberOrder],
  );
  const positions = useMemo(
    () => listPositions(arrangedProblems),
    [arrangedProblems],
  );
  const selectedIndex =
    selectedProblemId === null
      ? null
      : (indices.get(selectedProblemId) ?? null);
  const tabStopProblemId =
    selectedIndex !== null
      ? selectedProblemId
      : lastSelectedProblemId !== null && indices.has(lastSelectedProblemId)
        ? lastSelectedProblemId
        : (arrangedProblems[0]?.problemId ?? null);

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const problemCount = arrangedProblems.length;
  const frontCount = matchedCount ?? problemCount;
  const pieceShapes = useMemo(
    () =>
      arrangedProblems.map((_, position) =>
        findZukanPieceShape(position, frontCount, problemCount, columnCount),
      ),
    [arrangedProblems, frontCount, problemCount, columnCount],
  );
  const arrangedStatuses = useMemo(
    () =>
      arrangedProblems.map(
        ({ problemId }): ZukanProblemStatus =>
          shownStatusesInNumberOrder[indices.get(problemId) ?? 0] ??
          "untouched",
      ),
    [arrangedProblems, shownStatusesInNumberOrder, indices],
  );
  // 条件に当たった問題と当たらなかった問題は、行を改めて並べるので、別々の絵にする。
  const boards = useMemo(
    () =>
      [
        { offset: 0, end: frontCount },
        { offset: frontCount, end: problemCount },
      ]
        .filter(({ offset, end }) => end > offset)
        .map(({ offset, end }) => ({
          statuses: arrangedStatuses.slice(offset, end),
          offset,
        })),
    [arrangedStatuses, frontCount, problemCount],
  );
  const placements = useMemo(
    () => ({
      front: { offset: 0, matchedCount: frontCount, problemCount },
      back: { offset: frontCount, matchedCount: frontCount, problemCount },
    }),
    [frontCount, problemCount],
  );

  // ピースの形が列数によって変わるため、台紙の実測幅を追う。
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (grid === null) {
      return;
    }
    function updateColumnCount() {
      setColumnCount(countGridColumns(grid));
    }
    updateColumnCount();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(updateColumnCount);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  // マスを描くまで台紙に高さが無いので、描いてから送る。問題を選んで開いたときは、選んだマスへ寄せるので送らない。
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const grid = gridRef.current;
    const openingRow = openingRowRef.current;
    if (
      !drawsSquares ||
      openingRow <= 0 ||
      scroller === null ||
      grid === null
    ) {
      return;
    }
    openingRowRef.current = 0;
    // 行の高さから求めると端数がずれるので、その行の最初のマスの位置から送る。
    const row = Math.floor(openingRow);
    const firstSquare = findSquare(grid, row * countGridColumns(grid));
    if (selectedIndex === null && firstSquare !== null) {
      const square = firstSquare.getBoundingClientRect();
      scroller.scrollTop +=
        square.top -
        grid.getBoundingClientRect().top +
        (openingRow - row) * square.height;
    }
  }, [drawsSquares, selectedIndex, scrollerRef]);

  // 選んだマスへ寄せる前に送り、離れたときに見えていたマスを動かさない。
  useLayoutEffect(() => {
    if (drawsSquares && returnedScrollTop !== null && scrollerRef.current) {
      scrollerRef.current.scrollTop = returnedScrollTop;
    }
  }, [drawsSquares, returnedScrollTop, scrollerRef]);

  // 覆うものが退いて末尾の余白が減ると、末尾まで送っていた台紙はスクロール位置が詰められて跳ぶので、元の位置から滑らせて下ろす。
  useLayoutEffect(() => {
    const isUncovered =
      coveredBottomHeight < previousCoveredBottomHeightRef.current;
    previousCoveredBottomHeightRef.current = coveredBottomHeight;
    const scroller = scrollerRef.current;
    const grid = gridRef.current;
    if (!isUncovered || scroller === null || grid === null) {
      return;
    }
    const clampedBy = shownScrollTopRef.current - scroller.scrollTop;
    if (clampedBy > 0 && !prefersReducedMotion()) {
      grid.animate(
        [{ transform: `translateY(${-clampedBy}px)` }, { transform: "none" }],
        {
          duration: MOTION_DURATION_MS.normal,
          easing: MOTION_EASING.standard,
        },
      );
    }
  }, [coveredBottomHeight, scrollerRef]);

  // 下端を覆う高さは描いたあとに分かり、マスは後から描くことがあるので、選んだマスだけでなく、覆う高さが変わったときとマスを描いたときも寄せ直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 覆う高さはスクロールの余白として描かれ、寄せる先を変える。マスを描くまでは寄せる先が無い。
  useLayoutEffect(() => {
    if (selectedIndex === null) {
      return;
    }
    findSquare(gridRef.current, selectedIndex)?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [selectedIndex, coveredBottomHeight, drawsSquares]);

  function selectSquare(problem: ZukanProblem) {
    setLastSelectedProblemId(problem.problemId);
    onSelect(problem);
  }

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    shownScrollTopRef.current = event.currentTarget.scrollTop;
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const index = findSquareIndex(event.target);
    const problem = index === null ? undefined : problemsInNumberOrder[index];
    if (problem === undefined) {
      return;
    }
    if (problem.problemId === selectedProblemId) {
      onDeselect();
    } else {
      selectSquare(problem);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = findSquareIndex(event.target);
    const problem = index === null ? undefined : problemsInNumberOrder[index];
    const position =
      problem === undefined ? undefined : positions.get(problem.problemId);
    if (position === undefined) {
      return;
    }
    const nextPosition = findNextSquareIndex(
      event.key,
      position,
      arrangedProblems.length,
      countGridColumns(gridRef.current),
      matchedCount ?? arrangedProblems.length,
    );
    const nextProblem =
      nextPosition === null ? undefined : arrangedProblems[nextPosition];
    const nextIndex =
      nextProblem === undefined
        ? undefined
        : indices.get(nextProblem.problemId);
    if (nextProblem === undefined || nextIndex === undefined) {
      return;
    }
    event.preventDefault();
    selectSquare(nextProblem);
    findSquare(gridRef.current, nextIndex)?.focus({ preventScroll: true });
  }

  const hasFilteredOut =
    matchedCount !== null && matchedCount < arrangedProblems.length;

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      style={
        { "--covered-bottom": `${coveredBottomHeight}px` } as CSSProperties
      }
      // 押すときに大きく浮くマスが、台紙の端のマスでもスクロール領域で切れないよう、領域を盤の余白とページの余白へ広げ、内側に浮いたマスが収まる余白を取る。
      className="-mx-6 min-h-0 flex-1 scroll-pb-(--covered-bottom) overflow-y-auto overscroll-contain px-6 pt-4 pb-2 sm:-mx-7 sm:px-7 sm:pb-3 lg:pt-3 [scrollbar-width:none] lg:[scrollbar-width:thin]"
    >
      {/* ピースの輪郭をぼかさないよう、台紙へのマスクではなく背景を重ねる。 */}
      <div
        aria-hidden="true"
        className="pointer-events-none sticky -top-4 z-10 -mt-4 mb-1 h-3 bg-linear-to-b from-background"
      />
      <div
        ref={gridRef}
        data-screen-shared="sheet"
        role="group"
        aria-label={`${getDifficultyLabel(difficulty)}の問題`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onPointerOver={(event) => {
          if (
            event.pointerType === "mouse" &&
            window.matchMedia?.("(hover: hover)").matches
          ) {
            setHoveredIndex(findSquareIndex(event.target));
          }
        }}
        onPointerLeave={() => setHoveredIndex(null)}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) {
            setFocusedIndex(findSquareIndex(event.target));
          }
        }}
        onBlur={() => setFocusedIndex(null)}
        style={
          {
            "--wide-square-size": `${getWideZukanSquareSizePx(problemsInNumberOrder.length)}px`,
            "--narrow-square-size": `${getNarrowZukanSquareSizePx(problemsInNumberOrder.length)}px`,
            backgroundColor: ZUKAN_SHEET_MATERIAL.boardColor,
          } as CSSProperties
        }
        // 条件を変えるたびに多くのマスを置き直さないよう、マスは番号の順に置いたまま、当たらなかったマスを CSS の `order` で区切りの後ろへ並べて見せる。
        className="relative isolate grid will-change-transform grid-cols-[repeat(auto-fill,minmax(var(--narrow-square-size),1fr))] lg:grid-cols-[repeat(auto-fill,minmax(var(--wide-square-size),1fr))] [&>[data-filtered-out]]:order-2"
      >
        {drawsSquares &&
          columnCount > 1 &&
          boards.map(({ statuses, offset }) => {
            const isFilteredOut =
              matchedCount !== null && offset === frontCount;
            return (
              <ZukanSheetBoard
                key={isFilteredOut ? "back" : "front"}
                difficulty={difficulty}
                statuses={statuses}
                columnCount={columnCount}
                placement={isFilteredOut ? placements.back : placements.front}
                isFilteredOut={isFilteredOut}
              />
            );
          })}
        {matchedCount === 0 && (
          <p className="col-span-full text-supporting text-muted-foreground">
            条件に当たる問題はありません
          </p>
        )}
        {(drawsSquares ? problemsInNumberOrder : NO_PROBLEMS).map(
          (problem, index) => (
            <ZukanProblemSquare
              key={problem.problemId}
              problem={problem}
              index={index}
              pieceShape={
                pieceShapes[positions.get(problem.problemId) ?? index] ?? ""
              }
              numberDigitCount={numberDigitCount}
              isTabStop={problem.problemId === tabStopProblemId}
              isSelected={index === selectedIndex}
              isPointed={index === hoveredIndex || index === focusedIndex}
              isEnteringPlay={problem.problemId === enteringProblemId}
              isFilteredOut={
                matchedCount !== null &&
                (positions.get(problem.problemId) ?? 0) >= matchedCount
              }
              change={changes?.get(problem.problemId) ?? null}
              changeStage={changeStages?.get(problem.problemId) ?? null}
            />
          ),
        )}
        {hasFilteredOut && (
          <div
            aria-hidden="true"
            data-filter-boundary=""
            className="order-1 col-span-full my-1.5 border-t-(length:--border-width-normal) border-border"
          />
        )}
      </div>
      {/* 覆われたところの余白は、領域の余白ではなく末尾の要素で取る。画面が低く、覆う高さが領域より高いときも、領域が縮めずにページをはみ出さないようにする。 */}
      {/* 覆われたマスも詳細の上までスクロールして見られるようにする。 */}
      <div aria-hidden="true" className="h-(--covered-bottom)" />
      <div
        aria-hidden="true"
        className="pointer-events-none sticky -bottom-2 z-10 -mt-3 h-3 bg-linear-to-t from-background sm:-bottom-3"
      />
    </div>
  );
}

export const ZukanProblemSheet = memo(ZukanProblemSheetContent);

export const _private = {
  findNextSquareIndex,
};
