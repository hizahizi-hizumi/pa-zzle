import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useOverlappingTouchTap } from "@/components/touch-tap";
import { TSUME_REVERSI_DISPLAY_NAME } from "@/games/tsume-reversi/display-name";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  getTsumeReversiStone,
  TSUME_REVERSI_BOARD_SIZE,
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard as TsumeReversiBoardStones,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { listTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";
import {
  findNextTsumeReversiCell,
  tsumeReversiArrowKeys,
} from "@/games/tsume-reversi/ui/board/keyboard-input";
import {
  animatePassedStone,
  animateStoneFlip,
  animateStonePlacement,
  animateStoneRejection,
  listTsumeReversiStoneFlips,
  stoneSelector,
} from "@/games/tsume-reversi/ui/board/stone-flip";
import { TsumeReversiCell } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard/TsumeReversiCell";
import { cn } from "@/lib/utils";

type TsumeReversiBoardProps = {
  board: TsumeReversiBoardStones;
  lastPlacedCellIndex?: number | null;
  interactionDisabled: boolean;
  /** 白の番の間、盤に触れても石を置かないか。フォーカスは残す。 */
  inputPaused?: boolean;
  /** どちらも打てなくなって残った白を、囲んで揺らすか。この間は、どこを押しても、残った白を揺らす。 */
  remainingWhitesShown?: boolean;
  operation?: TsumeReversiOperation | null;
  /** `operation` の手で休みになった側。 */
  passedSide?: TsumeReversiSide | null;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを盤に掛けるか。覆いから抜くマスは `cellOverlays` で渡す。 */
  spotlighting?: boolean;
  onPressCell: (cellIndex: number) => void;
};

const cellIndices = Array.from(
  { length: TSUME_REVERSI_CELL_COUNT },
  (_, cellIndex) => cellIndex,
);

// 物を置くだけの盤だが、点で示すと碁盤に見えるので、リバーシの盤だと分かるよう線で区切る。
/** 外枠を除いた区切りの線。マスの一辺を1とする。 */
const gridPath = Array.from(
  { length: TSUME_REVERSI_BOARD_SIZE - 1 },
  (_, index) => index + 1,
)
  .map(
    (line) =>
      `M${line} 0v${TSUME_REVERSI_BOARD_SIZE}M0 ${line}h${TSUME_REVERSI_BOARD_SIZE}`,
  )
  .join("");

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function TsumeReversiBoard({
  board,
  lastPlacedCellIndex = null,
  interactionDisabled,
  inputPaused = false,
  remainingWhitesShown = false,
  operation = null,
  passedSide = null,
  cellOverlays,
  spotlighting = false,
  onPressCell,
}: TsumeReversiBoardProps) {
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useOverlappingTouchTap();
  // 動きを流し終えた操作。読み込み直した直後に復元した操作と、操作の無い描き直しでは流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const remainingWhitesWereShownRef = useRef(remainingWhitesShown);
  const animationsRef = useRef(new Map<number, Animation[]>());

  useLayoutEffect(() => {
    function replaceAnimations(
      cellIndex: number,
      animate: (cell: Element) => Animation[],
    ): void {
      // 続けて打ったときに前の裏返りが残ると、前の色が後から見える。
      for (const animation of animationsRef.current.get(cellIndex) ?? []) {
        animation.cancel();
      }
      const cell = cellElementRefs.current.get(cellIndex);
      animationsRef.current.set(cellIndex, cell ? animate(cell) : []);
    }

    const remainingWhitesWereShown = remainingWhitesWereShownRef.current;
    remainingWhitesWereShownRef.current = remainingWhitesShown;
    if (operation === null) {
      // 待ったで戻した盤に、戻す前の裏返りを残さない。
      for (const cellIndex of animationsRef.current.keys()) {
        replaceAnimations(cellIndex, () => []);
      }
      return;
    }
    const startsShowingRemaining =
      remainingWhitesShown && !remainingWhitesWereShown;
    if (startsShowingRemaining) {
      for (const cellIndex of listTsumeReversiCells(board.white)) {
        replaceAnimations(cellIndex, animateStoneRejection);
      }
    }
    if (animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (operation.type === "rejected") {
      // 終わった盤の空きマスで、ふだんの置けないマスと同じ反応を返すと、ほかに置ける所があるように見える。
      const rejectingCells = remainingWhitesShown
        ? listTsumeReversiCells(board.white)
        : [operation.cellIndex];
      for (const cellIndex of rejectingCells) {
        replaceAnimations(cellIndex, animateStoneRejection);
      }
      return;
    }
    const { placement } = operation;
    replaceAnimations(placement.cellIndex, (cell) => {
      const stone = cell.querySelector(stoneSelector);
      return stone ? animateStonePlacement(stone) : [];
    });
    for (const flip of listTsumeReversiStoneFlips(placement)) {
      replaceAnimations(flip.cellIndex, (cell) => {
        const stone = cell.querySelector(stoneSelector);
        return stone ? animateStoneFlip(stone, flip) : [];
      });
    }
    if (passedSide !== null) {
      for (const cellIndex of listTsumeReversiCells(board[passedSide])) {
        replaceAnimations(cellIndex, animatePassedStone);
      }
    }
  }, [board, operation, passedSide, remainingWhitesShown]);

  const handleCellElementChange = useCallback(
    (cellIndex: number, element: HTMLButtonElement | null) => {
      if (element) {
        cellElementRefs.current.set(cellIndex, element);
      } else {
        cellElementRefs.current.delete(cellIndex);
      }
    },
    [],
  );

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }
    // 押し続けた Enter は click を繰り返し起こし、置いたばかりのマスを置けないマスとして知らせ続ける。
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    const move = tsumeReversiArrowKeys.find(({ key }) => key === event.key);
    if (move === undefined) {
      return;
    }
    event.preventDefault();
    const nextCellIndex = findNextTsumeReversiCell(focusableCellIndex, move);
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  return (
    <div
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      role="group"
      aria-label={`${TSUME_REVERSI_DISPLAY_NAME}盤面`}
      className="relative grid aspect-square w-full"
      style={{
        gridTemplate: `repeat(${TSUME_REVERSI_BOARD_SIZE}, minmax(0, 1fr)) / repeat(${TSUME_REVERSI_BOARD_SIZE}, minmax(0, 1fr))`,
      }}
      onKeyDown={handleKeyDown}
    >
      {cellIndices.map(function renderCell(cellIndex) {
        const stone = getTsumeReversiStone(board, cellIndex);
        return (
          <TsumeReversiCell
            key={cellIndex}
            cellIndex={cellIndex}
            stone={stone}
            // 黒の石は遊ぶ人が自分で置いた所なので、印は、見逃すとどこに打たれたかが分からなくなる白にだけ付ける。
            marked={stone === "white" && cellIndex === lastPlacedCellIndex}
            remaining={remainingWhitesShown && stone === "white"}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            overlay={cellOverlays?.get(cellIndex)}
            tapHandlers={getTapHandlers(() => {
              // 指で触れたときの関数が離したときに呼ばれるので、白の番に触れた指は、白が打った後に離しても置かない。
              if (!inputPaused) onPressCell(cellIndex);
            })}
            onElementChange={handleCellElementChange}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
      <svg
        viewBox={`0 0 ${TSUME_REVERSI_BOARD_SIZE} ${TSUME_REVERSI_BOARD_SIZE}`}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 size-full",
          playPartStyles.boardEdge,
        )}
      >
        <path d={gridPath} className={playPartStyles.rule} />
      </svg>
    </div>
  );
}
