import { FlipVertical2 } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useMemo,
  useRef,
  useState,
} from "react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
import { type BoardArea, useBoardArea } from "@/components/play-board-area";
import { TANGRAM_DISPLAY_NAME } from "@/games/tangram/display-name";
import type { TangramOperation } from "@/games/tangram/play/operation";
import {
  type TangramBoard as Board,
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import type {
  DecimalPoint,
  TangramPoint,
} from "@/games/tangram/puzzle/geometry";
import { findTangramLanding } from "@/games/tangram/puzzle/landing";
import {
  type BoardLayout,
  createBoardLayout,
  flippablePieceIndex,
  getPieceCenter,
} from "@/games/tangram/ui/board/board-geometry";
import { getClearLightOrders } from "@/games/tangram/ui/board/clear/light-order";
import type { TangramSolvedView } from "@/games/tangram/ui/board/clear/solved-view";
import { TangramLandingPreview } from "@/games/tangram/ui/board/TangramBoard/TangramLandingPreview";
import { TangramPieceButton } from "@/games/tangram/ui/board/TangramBoard/TangramPieceButton";
import { TangramRejectionCue } from "@/games/tangram/ui/board/TangramBoard/TangramRejectionCue";
import { TangramSeams } from "@/games/tangram/ui/board/TangramBoard/TangramSeams";
import { TangramSilhouette } from "@/games/tangram/ui/board/TangramBoard/TangramSilhouette";
import { TangramTrace } from "@/games/tangram/ui/board/TangramBoard/TangramTrace";
import { useTangramInput } from "@/games/tangram/ui/board/use-tangram-input";
import { useTangramKeyboard } from "@/games/tangram/ui/board/use-tangram-keyboard";
import { cn } from "@/lib/utils";
import "@/games/tangram/ui/board/tangram-board.css";

type TangramBoardProps = {
  board: Board;
  puzzleState: TangramState;
  /** 直前の操作。盤面はこれに合わせて、回る・揺れるなどの反応を返す。 */
  operation?: TangramOperation | null;
  interactionDisabled: boolean;
  /** 解き終えていなければ `null`。 */
  solvedView?: TangramSolvedView | null;
  /** 手元に置き場所を作るピース。渡さなければ7枚とも作る。影の上にも手元にも無いピースは見せない。 */
  handPieces?: readonly number[];
  /** 解き終えて手元が要らなくなった後に、手元を外し、影を大きさを変えずに場所の真ん中へ寄せる。 */
  handHidden?: boolean;
  /** ピースの上に重ねて描く物。 */
  renderOverlay?: (layout: BoardLayout) => ReactNode;
  /** 送る画面の中に並べて使う。指の送りはピースの上でだけ止め、キーは盤面にフォーカスがあるときだけ受ける。 */
  embedded?: boolean;
  /** ピースをつかんでいる間、離すのをやめて元へ戻す操作を知らせる。離したら `null` を知らせる。 */
  onHoldingChange?: (cancelHolding: (() => void) | null) => void;
  onTapPiece: (pieceIndex: number) => void;
  onFlipPiece: (pieceIndex: number) => void;
  /** `center` は、離したピースの中心の、影の座標での位置。 */
  onDropPiece: (pieceIndex: number, center: DecimalPoint) => void;
};

function removeHand(layout: BoardLayout): BoardLayout {
  return { ...layout, traySlots: {}, flipButton: null };
}

/** 影を `area` の真ん中へ寄せる。場所が影より狭いときだけ縮める。 */
function getCenteringStyle(
  { silhouette: { x, y, width, height } }: BoardLayout,
  area: BoardArea,
): CSSProperties {
  const center = { x: x + width / 2, y: y + height / 2 };
  const scale = Math.min(1, area.width / width, area.height / height);
  return {
    transformOrigin: `${center.x}px ${center.y}px`,
    transform: `translate(${area.width / 2 - center.x}px, ${area.height / 2 - center.y}px) scale(${scale})`,
  };
}

function getPositionKey(position: TangramPoint | null): string {
  return position === null ? "" : JSON.stringify(position);
}

export function TangramBoard({
  board,
  puzzleState,
  operation = null,
  interactionDisabled,
  solvedView = null,
  handPieces,
  handHidden = false,
  renderOverlay,
  embedded = false,
  onHoldingChange,
  onTapPiece,
  onFlipPiece,
  onDropPiece,
}: TangramBoardProps) {
  const { outline } = board;
  const areaRef = useRef<HTMLDivElement>(null);
  // 開き直したプレイが読み戻した知らせには、もう一度反応を返さない。
  const [restoredOperationId] = useState(operation?.id ?? null);
  const area = useBoardArea(areaRef);
  const fittedLayout = useMemo(
    () => createBoardLayout(outline, area, handPieces),
    [outline, area, handPieces],
  );
  const [playedLayout, setPlayedLayout] = useState(fittedLayout);
  if (!handHidden && playedLayout !== fittedLayout) {
    setPlayedLayout(fittedLayout);
  }
  const layout = handHidden ? removeHand(playedLayout) : fittedLayout;

  function findLanding(pieceIndex: number, center: DecimalPoint) {
    return findTangramLanding(board, puzzleState, pieceIndex, center);
  }

  function changeHolding(holding: boolean) {
    onHoldingChange?.(
      holding
        ? () => {
            cancelCarry();
            releaseHeldPiece();
          }
        : null,
    );
  }

  const {
    carried: draggedPiece,
    pressedPieceIndex,
    cancelCarry,
    pointerHandlers,
  } = useTangramInput({
    areaRef,
    layout,
    puzzleState,
    interactionDisabled,
    findLanding,
    onTapPiece,
    onDropPiece,
    onHoldingChange: changeHolding,
  });
  const { heldPiece, releaseHeldPiece } = useTangramKeyboard({
    areaRef,
    puzzleState,
    layout,
    interactionDisabled,
    acceptsPageKeys: !embedded,
    findLanding,
    onTapPiece,
    onFlipPiece,
    onDropPiece,
    onCancelPointer: cancelCarry,
    onHoldingChange: changeHolding,
  });
  const carried = draggedPiece ?? heldPiece;
  const newOperation = operation?.id === restoredOperationId ? null : operation;
  const lightOrders =
    solvedView === "lighting"
      ? getClearLightOrders(
          puzzleState.map(
            (_, pieceIndex) => getPieceCenter(layout, puzzleState, pieceIndex)!,
          ),
          operation?.pieceIndex ?? 0,
        )
      : null;

  return (
    <div
      ref={areaRef}
      role="group"
      aria-label={`${TANGRAM_DISPLAY_NAME}盤面`}
      className={cn(
        "relative size-full select-none [-webkit-touch-callout:none]",
        embedded ? "[&_[data-piece-index]]:touch-none" : "touch-none",
      )}
      {...pointerHandlers}
    >
      <div
        className={cn(
          "absolute inset-0",
          handHidden &&
            "transition-transform duration-(--duration-slow) ease-standard motion-reduce:transition-none",
        )}
        style={handHidden ? getCenteringStyle(layout, area) : undefined}
      >
        <TangramSilhouette outline={outline} layout={layout} />
        {puzzleState.map(({ position }, pieceIndex) => (
          <TangramTrace
            // biome-ignore lint/suspicious/noArrayIndexKey: 7枚の並びは変わらず、番号がピースそのものを指す。
            key={pieceIndex}
            layout={layout}
            pieceIndex={pieceIndex}
            shape={getTangramPieceShape(puzzleState, pieceIndex)}
            shown={position !== null || carried?.pieceIndex === pieceIndex}
            rejected={
              newOperation?.type === "rejected" &&
              newOperation.pieceIndex === pieceIndex
            }
          />
        ))}
        {carried !== null && carried.landing !== null && (
          <TangramLandingPreview
            layout={layout}
            shape={getTangramPieceShape(puzzleState, carried.pieceIndex)}
            landing={carried.landing}
          />
        )}
        {layout.flipButton !== null && (
          <span
            className="absolute -translate-1/2"
            style={{ left: layout.flipButton.x, top: layout.flipButton.y }}
          >
            <PlayRoundButton
              icon={FlipVertical2}
              accessibleName="平行四辺形を裏返す"
              // 影の上のピースは横のボタンから離れていて、何が裏返るか分からないので、手元にある間だけ押せるようにする。
              disabled={
                interactionDisabled ||
                puzzleState[flippablePieceIndex]!.position !== null
              }
              onClick={() => onFlipPiece(flippablePieceIndex)}
            />
          </span>
        )}
        {puzzleState.map(({ position }, pieceIndex) => {
          const isCarried = carried?.pieceIndex === pieceIndex;
          const center = isCarried
            ? carried.center
            : getPieceCenter(layout, puzzleState, pieceIndex);
          return (
            center !== null && (
              <TangramPieceButton
                // biome-ignore lint/suspicious/noArrayIndexKey: 7枚の並びは変わらず、番号がピースそのものを指す。
                key={pieceIndex}
                pieceIndex={pieceIndex}
                layout={layout}
                shape={getTangramPieceShape(puzzleState, pieceIndex)}
                center={center}
                positionKey={getPositionKey(position)}
                slot={
                  position === null && !isCarried
                    ? (layout.traySlots[pieceIndex] ?? null)
                    : null
                }
                carried={isCarried}
                pressed={pressedPieceIndex === pieceIndex}
                lightOrder={lightOrders?.[pieceIndex] ?? null}
                operation={newOperation}
                disabled={interactionDisabled}
                onPress={onTapPiece}
              />
            )
          );
        })}
        <TangramSeams
          outline={outline}
          puzzleState={puzzleState}
          layout={layout}
          carriedPieceIndex={carried?.pieceIndex ?? null}
          solvedView={solvedView}
        />
        {newOperation?.type === "rejected" && (
          <TangramRejectionCue
            key={newOperation.id}
            board={board}
            puzzleState={puzzleState}
            layout={layout}
            rejection={newOperation}
          />
        )}
        {renderOverlay?.(layout)}
      </div>
    </div>
  );
}
