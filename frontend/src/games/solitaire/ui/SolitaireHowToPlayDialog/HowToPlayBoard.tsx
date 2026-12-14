import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import {
  isSameSolitairePile,
  type SolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import {
  getSolitaireColumnCardPosition,
  getSolitairePileTopPosition,
  type SolitaireBoardGeometry,
  type SolitaireBoardLayout,
} from "@/games/solitaire/ui/board/board-geometry";
import { getSolitaireCardRadius } from "@/games/solitaire/ui/board/card-layout";
import { getSolitaireHeldCardLift } from "@/games/solitaire/ui/board/held-cards";
import {
  SolitaireBoard,
  type SolitaireStockPreviewControl,
} from "@/games/solitaire/ui/board/SolitaireBoard";
import { SolitaireCardFace } from "@/games/solitaire/ui/board/SolitaireCardFace";
import { SOLITAIRE_GROUND_EDGE_GAP_PX } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/ground-edge-gap";
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  state: SolitaireState;
  layout: SolitaireBoardLayout;
  cardWidth: number;
  columnCardCapacity: number;
  cardOffsetRatio?: number;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
  onSelectPile?: (pile: SolitairePile) => void;
  stockPreview?: SolitaireStockPreviewControl;
  hintedPile?: SolitairePile | null;
  pressedPile?: SolitairePile;
  landingPreview?: SolitaireLandingPreview | null;
  groundPadding?: "regular" | "compact";
  groundWidth?: number | null;
  onClearAnimationComplete?: () => void;
};

export type SolitaireLandingPreview = {
  sourceColumnIndex: number;
  destinationColumnIndex: number;
  cardCount: number;
};

const GROUND_SIDE_PADDING_PX = {
  regular: 8,
  compact: 5,
} as const;

/** 押す山を囲む線が札の縁の線に紛れないよう、札の内側へ離す長さ。 */
const PILE_MARK_INSET_PX = 2;

const playSceneAttributes = getPlaySceneAttributes(solitaireGroundDesign);

function ignorePileSelection() {}

function renderLandingPreview(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  {
    sourceColumnIndex,
    destinationColumnIndex,
    cardCount,
  }: SolitaireLandingPreview,
) {
  const source = state.columns[sourceColumnIndex] ?? [];
  const destination = state.columns[destinationColumnIndex] ?? [];
  const destinationLength = destination.length;
  const coveredCard = destination.at(-1);
  const stripHeight = geometry.columnOffsets[destinationColumnIndex] ?? null;
  if (cardCount === 0 || cardCount > source.length) {
    return null;
  }
  return (
    <span data-landing-preview={cardCount} aria-hidden="true">
      {coveredCard === undefined ? null : (
        // 置いた後と同じく帯だけが見えるので、札の全部が見えるときの大きな印が、薄い札の上にはみ出さないようにする。
        <span
          className="pointer-events-none absolute"
          style={getSolitaireColumnCardPosition(
            geometry,
            destinationColumnIndex,
            destinationLength - 1,
          )}
        >
          <SolitaireCardFace
            card={coveredCard}
            width={geometry.cardWidth}
            stripHeight={stripHeight}
          />
        </span>
      )}
      {source.slice(source.length - cardCount).map((card, index) => {
        const { left, top } = getSolitaireColumnCardPosition(
          geometry,
          destinationColumnIndex,
          destinationLength + index,
        );
        return (
          <span
            key={card}
            // 薄い札の下に卓の地を敷き、置き先の札が透けて二重に見えないようにする。
            className="pointer-events-none absolute bg-play-ground"
            style={{
              left,
              top,
              borderRadius: getSolitaireCardRadius(geometry.cardWidth),
            }}
          >
            <span className="block opacity-50">
              <SolitaireCardFace
                card={card}
                width={geometry.cardWidth}
                stripHeight={index < cardCount - 1 ? stripHeight : null}
              />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** 置き先の一番手前の札より下へ、薄い札が伸びる高さ。 */
function getLandingPreviewExtent(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  landingPreview: SolitaireLandingPreview | null,
): number {
  if (landingPreview === null) {
    return 0;
  }
  const { destinationColumnIndex, cardCount } = landingPreview;
  const length = state.columns[destinationColumnIndex]?.length ?? 0;
  const front = getSolitaireColumnCardPosition(
    geometry,
    destinationColumnIndex,
    length + cardCount - 1,
  );
  const covered = getSolitaireColumnCardPosition(
    geometry,
    destinationColumnIndex,
    Math.max(0, length - 1),
  );
  return front.top - covered.top;
}

function renderPileMark(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  hintedPile: SolitairePile | null,
  pressedPile: SolitairePile | undefined,
  selectedSource: SolitaireSource | null,
  landingPreview: SolitaireLandingPreview | null,
) {
  const markedPile = hintedPile ?? pressedPile;
  if (markedPile === undefined) {
    return null;
  }
  const { left, top } = getSolitairePileTopPosition(
    geometry,
    state,
    markedPile,
  );
  const lift =
    selectedSource !== null && isSameSolitairePile(selectedSource, markedPile)
      ? getSolitaireHeldCardLift(
          geometry.cardWidth,
          markedPile.pile === "column"
            ? (geometry.columnOffsets[markedPile.columnIndex] ?? null)
            : null,
        )
      : 0;
  const box = {
    left: left + PILE_MARK_INSET_PX,
    top: top - lift + PILE_MARK_INSET_PX,
    width: geometry.cardWidth - PILE_MARK_INSET_PX * 2,
    height: geometry.cardHeight - PILE_MARK_INSET_PX * 2,
  };
  if (hintedPile === null) {
    return (
      <span
        data-pressed-pile={markedPile.pile}
        className="pointer-events-none absolute border-2 border-muted-foreground"
        style={{
          ...box,
          borderRadius: getSolitaireCardRadius(geometry.cardWidth),
        }}
      />
    );
  }
  return (
    <span
      data-hinted-pile={hintedPile.pile}
      data-hinted-column={
        hintedPile.pile === "column" ? hintedPile.columnIndex + 1 : undefined
      }
      className="pointer-events-none absolute"
      // 薄い札の数に指が重ならないよう、薄い札の一番手前までを囲む。
      style={{
        ...box,
        height:
          box.height + getLandingPreviewExtent(geometry, state, landingPreview),
      }}
    >
      <HowToPlayPressHint
        frame="edge"
        outline="square"
        pointer="inside-corner"
        // 札の数と印を覆わない位置は左下になる。
        corner="bottom-left"
      />
    </span>
  );
}

export function HowToPlayBoard({
  state,
  layout,
  cardWidth,
  columnCardCapacity,
  cardOffsetRatio,
  selectedSource,
  operation,
  onSelectPile,
  stockPreview,
  hintedPile = null,
  pressedPile,
  landingPreview = null,
  groundPadding = "regular",
  groundWidth = null,
  onClearAnimationComplete,
}: HowToPlayBoardProps) {
  return (
    <div
      className={cn(
        // 盤面内の重なりを閉じ、外から重ねる飛ばす面より上に出さない。
        "isolate flex min-w-fit justify-center",
        groundWidth === null && "w-fit",
        // 札の無い山の跡は卓の地を透かすため、本番と同じ地を使う。
        "bg-play-ground",
      )}
      {...playSceneAttributes}
      style={{
        ...playSceneAttributes.style,
        width: groundWidth ?? undefined,
        paddingInline: GROUND_SIDE_PADDING_PX[groundPadding],
        // 持ち上げた札が地からはみ出ないようにする。
        paddingBlock:
          getSolitaireHeldCardLift(cardWidth, null) +
          SOLITAIRE_GROUND_EDGE_GAP_PX,
      }}
    >
      <SolitaireBoard
        state={state}
        selectedSource={selectedSource}
        operation={operation}
        interactionDisabled={onSelectPile === undefined}
        onSelectPile={onSelectPile ?? ignorePileSelection}
        stockPreview={stockPreview}
        onClearAnimationComplete={onClearAnimationComplete}
        fixedSize={{
          layout,
          cardWidth,
          columnCardCapacity,
          cardOffsetRatio,
        }}
        // 空の山の跡と手がかりの破線が二重にならないようにする。
        edgelessPile={hintedPile}
        renderOverlay={(geometry) => (
          <>
            {landingPreview === null
              ? null
              : renderLandingPreview(geometry, state, landingPreview)}
            {renderPileMark(
              geometry,
              state,
              hintedPile,
              pressedPile,
              selectedSource,
              landingPreview,
            )}
          </>
        )}
      />
    </div>
  );
}
