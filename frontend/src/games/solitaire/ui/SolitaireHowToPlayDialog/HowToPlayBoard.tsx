import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import {
  getSolitaireColumnCardPosition,
  getSolitairePileTopPosition,
  type SolitaireBoardGeometry,
  type SolitaireBoardLayout,
} from "@/games/solitaire/ui/board/board-geometry";
import { SolitaireBoard } from "@/games/solitaire/ui/board/SolitaireBoard";
import { SolitaireCardFace } from "@/games/solitaire/ui/board/SolitaireCardFace";
import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  state: SolitaireState;
  layout: SolitaireBoardLayout;
  cardWidth: number;
  columnCardCapacity: number;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
  onSelectPile?: (pile: SolitairePile) => void;
  stockPreview?: { visible: boolean; onToggle: () => void };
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

const HOW_TO_PLAY_GROUND_PADDING_PX = {
  regular: 8,
  compact: 4,
} as const;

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
  const destinationLength = state.columns[destinationColumnIndex]?.length ?? 0;
  if (cardCount === 0 || cardCount > source.length) {
    return null;
  }
  return (
    <span data-landing-preview={cardCount} aria-hidden="true">
      {source.slice(source.length - cardCount).map((card, index) => {
        const { left, top } = getSolitaireColumnCardPosition(
          geometry,
          destinationColumnIndex,
          destinationLength + index,
        );
        return (
          <span
            key={card}
            className={cn(
              "pointer-events-none absolute",
              // 薄い札の下に卓の地を敷き、置き先の札が透けて二重に見えないようにする。
              solitaireToneClassNames.ground,
            )}
            style={{ left, top, borderRadius: geometry.cardWidth * 0.1 }}
          >
            <span className="block opacity-50">
              <SolitaireCardFace card={card} width={geometry.cardWidth} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function renderPileMark(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  hintedPile: SolitairePile | null,
  pressedPile: SolitairePile | undefined,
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
  const box = {
    left,
    top,
    width: geometry.cardWidth,
    height: geometry.cardHeight,
  };
  if (hintedPile === null) {
    return (
      <span
        data-pressed-pile={markedPile.pile}
        className="pointer-events-none absolute border-2 border-muted-foreground"
        style={{ ...box, borderRadius: geometry.cardWidth * 0.1 }}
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
      style={box}
    >
      <HowToPlayPressHint
        frame="edge"
        outline="slightly-rounded"
        pointer="inside-corner"
        // 札の数とマークを覆わない位置は左下になる。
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
        "isolate flex min-w-fit justify-center rounded-md",
        groundWidth === null && "w-fit",
        // 札の無い山の跡は卓の地を透かすため、本番と同じ地を使う。
        solitaireToneClassNames.ground,
      )}
      style={{
        width: groundWidth ?? undefined,
        padding: HOW_TO_PLAY_GROUND_PADDING_PX[groundPadding],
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
        fixedSize={{ layout, cardWidth, columnCardCapacity }}
        // 空の山の跡と手がかりの破線が二重にならないようにする。
        edgelessPile={hintedPile}
        renderOverlay={(geometry) => (
          <>
            {landingPreview === null
              ? null
              : renderLandingPreview(geometry, state, landingPreview)}
            {renderPileMark(geometry, state, hintedPile, pressedPile)}
          </>
        )}
      />
    </div>
  );
}
