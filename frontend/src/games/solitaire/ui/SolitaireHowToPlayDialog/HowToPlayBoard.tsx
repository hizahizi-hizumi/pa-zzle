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
  /**
   * 列の手前から `cardCount` 枚の、動く札。本番の選んだ枠は動かせる並び全体を囲むので、そのうち置く所で決まる動く札だけを、
   * 列の左の卓の地に引いた帯で示す。
   */
  movingRun?: { columnIndex: number; cardCount: number } | null;
  /** 卓の地の、盤面の周りの幅。採点の流れの図のコマは、狭い面に3つ並べるので詰める。 */
  groundPadding?: "regular" | "compact";
  onClearAnimationComplete?: () => void;
};

/** 卓の地の、盤面の周りの幅（px）。図の札の幅を置き場所から決めるときに、この幅を除く。 */
const HOW_TO_PLAY_GROUND_PADDING_PX = {
  regular: 8,
  compact: 4,
} as const;

function ignorePileSelection() {}

/** 動く札の帯の、列の左端からの間と太さ（px）。列の左の卓の地（8px）の中に、札の外に描く選んだ枠から離して引く。 */
const MOVING_RUN_BAND = { gap: 5, width: 2 } as const;

/** 列の手前から動く札の、いちばん奥の動く札の上端からいちばん手前の札の下端までに、列の左に沿わせて引く帯。 */
function renderMovingRunBand(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  { columnIndex, cardCount }: { columnIndex: number; cardCount: number },
) {
  const length = state.columns[columnIndex]?.length ?? 0;
  if (cardCount === 0 || cardCount > length) {
    return null;
  }
  const first = getSolitaireColumnCardPosition(
    geometry,
    columnIndex,
    length - cardCount,
  );
  const last = getSolitaireColumnCardPosition(
    geometry,
    columnIndex,
    length - 1,
  );
  return (
    <span
      data-moving-run={cardCount}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute rounded-full",
        solitaireToneClassNames.movingRun,
      )}
      style={{
        left: first.left - MOVING_RUN_BAND.gap - MOVING_RUN_BAND.width,
        top: first.top,
        width: MOVING_RUN_BAND.width,
        height: last.top - first.top + geometry.cardHeight,
      }}
    />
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
  movingRun = null,
  groundPadding = "regular",
  onClearAnimationComplete,
}: HowToPlayBoardProps) {
  return (
    <div
      className={cn("isolate w-fit rounded-md", solitaireToneClassNames.ground)}
      style={{ padding: HOW_TO_PLAY_GROUND_PADDING_PX[groundPadding] }}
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
            {movingRun === null
              ? null
              : renderMovingRunBand(geometry, state, movingRun)}
            {renderPileMark(geometry, state, hintedPile, pressedPile)}
          </>
        )}
      />
    </div>
  );
}
