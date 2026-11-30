import type { CSSProperties } from "react";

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
  /** 渡すと、山を本番の盤面と同じく押せる。渡さない盤面は、本番の盤面と同じく押せない山にする。 */
  onSelectPile?: (pile: SolitairePile) => void;
  /** 押す所の手がかりを付ける山。山のいちばん上（列はいちばん手前）の札に付ける。 */
  hintedPile?: SolitairePile | null;
  /** 押せない図で、次の操作で押した山。押す所の手がかりと見分けられるよう、山のいちばん上の札を無彩の枠で囲む。 */
  pressedPile?: SolitairePile;
  /** 渡すと、置き元の列の手前から `cardCount` 枚が、置き先の列に動いた後の姿を、薄く重ねて先に見せる。 */
  landingPreview?: SolitaireLandingPreview | null;
  /** 卓の地の、盤面の周りの幅。採点の流れの図のコマは、狭い面に3つ並べるので詰める。 */
  groundPadding?: "regular" | "compact";
  /** 渡すと、卓の地をこの幅（px）に広げ、盤面を真ん中に置く。盤面より狭い幅は無視する。 */
  groundWidth?: number | null;
  onClearAnimationComplete?: () => void;
};

export type SolitaireLandingPreview = {
  sourceColumnIndex: number;
  destinationColumnIndex: number;
  cardCount: number;
};

/** 卓の地の、盤面の周りの幅（px）。図の札の幅を置き場所から決めるときに、この幅を除く。 */
const HOW_TO_PLAY_GROUND_PADDING_PX = {
  regular: 8,
  compact: 4,
} as const;

function ignorePileSelection() {}

/**
 * 置き元の列の手前から動く札を、置き先の列に動いた後の位置へ薄く描く。本番の選んだ枠は動かせる並び全体を囲むので、
 * そのうち置く所で決まる動く札を、選んだ枠とは別の物（動いた後の姿の予告）として見せる。
 * 薄い札の下に卓の地を敷き、置き先の札が透けて二重に見えないようにする。
 */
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

/**
 * 山に付ける印。押す所の手がかりがあれば手がかりを、無ければ押せない図で押した山の無彩の枠を、山のいちばん上の札に重ねる。
 */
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
      style={
        {
          ...box,
          "--how-to-play-unit": `${geometry.cardWidth}px`,
        } as CSSProperties
      }
    >
      <HowToPlayPressHint
        frame="edge"
        outline="slightly-rounded"
        pointer="inside-corner"
        corner="bottom-left"
      />
    </span>
  );
}

/**
 * 本番の盤面部品で描く、遊び方の盤面。例が使う山だけを、決まった大きさの札で並べ、本番と同じく選び・移し・当てて戻す。
 * 札の無い山の跡は卓の地を透かして描くので、プレイ画面と同じ卓の地を盤面の下に敷く。
 * 手がかりの破線の枠は札の縁と角の丸みに沿わせ、指は札の左下の内側に置く。札の左上には数とマーク、右下には大きなマークがあり、
 * 左下だけが空いているため。札の無い山に手がかりを付ける間は、跡の縁を描かず、破線と線を二重にしない。
 * 動く札を上に描く重なりは盤面の中に閉じ、ゴールの盤面に重ねる飛ばす面など、盤面の外に重ねた物より上に出さない。
 */
export function HowToPlayBoard({
  state,
  layout,
  cardWidth,
  columnCardCapacity,
  selectedSource,
  operation,
  onSelectPile,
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
        "isolate flex min-w-fit justify-center rounded-md",
        groundWidth === null && "w-fit",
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
        onClearAnimationComplete={onClearAnimationComplete}
        fixedSize={{ layout, cardWidth, columnCardCapacity }}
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
