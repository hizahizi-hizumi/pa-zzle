import { Search } from "lucide-react";
import {
  Fragment,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { PlayToolButton } from "@/components/PlayToolButton";
import { useTouchTap } from "@/components/touch-tap";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import {
  formatSolitaireCardName,
  solitaireSuitSymbols,
} from "@/games/solitaire/puzzle/card-text";
import {
  isSameSolitairePile,
  type SolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import {
  getSolitaireFoundationTop,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import { SOLITAIRE_UNDERLAY_ATTRIBUTE } from "@/games/solitaire/ui/board/board-attributes";
import {
  getSolitaireBoardContentHeight,
  getSolitaireBoardGeometry,
  getSolitaireFixedBoardGeometry,
  getSolitairePileSlotIndex,
  getSolitaireSlotLeft,
  SOLITAIRE_GROUP_GAP_PX,
  type SolitaireBoardGeometry,
  type SolitaireBoardLayout,
  type SolitaireTopRowPile,
} from "@/games/solitaire/ui/board/board-geometry";
import { getSolitaireCardLayout } from "@/games/solitaire/ui/board/card-layout";
import {
  getSolitaireCardMotionKey,
  type SolitaireCardMotionKey,
} from "@/games/solitaire/ui/board/card-motion";
import {
  getSolitaireHeldCardLift,
  getSolitaireHeldCardsUnderlayStyle,
  getSolitaireHeldRunBox,
  solitaireHeldCardsUnderlayClassName,
} from "@/games/solitaire/ui/board/held-cards";
import { SolitaireCardBack } from "@/games/solitaire/ui/board/SolitaireBoard/SolitaireCardBack";
import { SolitaireEmptySlot } from "@/games/solitaire/ui/board/SolitaireBoard/SolitaireEmptySlot";
import { SolitaireFoundationSlotMark } from "@/games/solitaire/ui/board/SolitaireBoard/SolitaireFoundationSlotMark";
import { SolitaireStockRecycleMark } from "@/games/solitaire/ui/board/SolitaireBoard/SolitaireStockRecycleMark";
import { SolitaireCardFace } from "@/games/solitaire/ui/board/SolitaireCardFace";
import { SolitaireStockPreview } from "@/games/solitaire/ui/board/SolitaireStockPreview";
import { getSolitaireStockPreviewLayout } from "@/games/solitaire/ui/board/stock-preview-layout";
import { useSolitaireBoardMotion } from "@/games/solitaire/ui/board/use-solitaire-board-motion";
import { cn } from "@/lib/utils";

export type SolitaireFixedBoardSize = {
  layout: SolitaireBoardLayout;
  cardWidth: number;
  columnCardCapacity: number;
  cardOffsetRatio?: number;
};

export type SolitaireStockPreviewControl = {
  visible: boolean;
  onToggle: () => void;
};

type SolitaireBoardProps = {
  state: SolitaireState;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
  interactionDisabled: boolean;
  onSelectPile: (pile: SolitairePile) => void;
  stockPreview?: SolitaireStockPreviewControl;
  onCardMotionActivityChange?: (active: boolean) => void;
  onClearAnimationComplete?: () => void;
  fixedSize?: SolitaireFixedBoardSize;
  renderOverlay?: (geometry: SolitaireBoardGeometry) => ReactNode;
  edgelessPile?: SolitairePile | null;
};

function getPileKey(pile: SolitairePile): string {
  switch (pile.pile) {
    case "stock":
    case "waste":
      return pile.pile;
    case "column":
      return `column-${pile.columnIndex}`;
    case "foundation":
      return `foundation-${pile.suit}`;
  }
}

function describeStock(state: SolitaireState): string {
  return `山札、残り${state.stock.length}枚`;
}

function describeWaste(state: SolitaireState): string {
  const top = state.waste.at(-1);
  return `捨て札、${top === undefined ? "なし" : formatSolitaireCardName(top)}`;
}

function describeFoundation(
  state: SolitaireState,
  pile: Extract<SolitairePile, { pile: "foundation" }>,
): string {
  const top = getSolitaireFoundationTop(state.foundations, pile.suit);
  return `${solitaireSuitSymbols[pile.suit]}の組札、${top === null ? "なし" : formatSolitaireCardName(top)}`;
}

function describeColumn(state: SolitaireState, columnIndex: number): string {
  const column = state.columns[columnIndex] ?? [];
  return `列${columnIndex + 1}、${column.length === 0 ? "空" : column.map(formatSolitaireCardName).join(" ")}`;
}

function useBoardSize(measured: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!measured || !element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [measured]);
  return { ref, size };
}

function hasStockCards({ stock, waste }: SolitaireState): boolean {
  return stock.length + waste.length > 0;
}

export function SolitaireBoard({
  state,
  selectedSource,
  operation,
  interactionDisabled,
  onSelectPile,
  stockPreview,
  onCardMotionActivityChange,
  onClearAnimationComplete,
  fixedSize,
  renderOverlay,
  edgelessPile = null,
}: SolitaireBoardProps) {
  const { ref: boardRef, size } = useBoardSize(fixedSize === undefined);
  const pileRefs = useRef(new Map<string, HTMLButtonElement>());
  function isEdgeless(pile: SolitairePile): boolean {
    return edgelessPile !== null && isSameSolitairePile(edgelessPile, pile);
  }
  const cardElements = useRef(new Map<SolitaireCardMotionKey, HTMLElement>());
  const heldCardsUnderlayRef = useRef<HTMLSpanElement>(null);
  const { getTapHandlers } = useTouchTap();

  function isStockPreviewShown(target: SolitaireState): boolean {
    return stockPreview?.visible === true && hasStockCards(target);
  }
  const stockPreviewShown = isStockPreviewShown(state);
  const stockPreviewLayout = getSolitaireStockPreviewLayout(
    getSolitaireBoardGeometry({ ...size, columnLengths: [] }).contentWidth,
  );

  function getGeometry(target: SolitaireState) {
    return fixedSize === undefined
      ? getSolitaireBoardGeometry({
          ...size,
          columnLengths: target.columns.map((column) => column.length),
          reservedBottomHeight:
            SOLITAIRE_GROUP_GAP_PX +
            (isStockPreviewShown(target)
              ? stockPreviewLayout.height + SOLITAIRE_GROUP_GAP_PX
              : 0),
        })
      : getSolitaireFixedBoardGeometry(fixedSize);
  }
  const geometry = getGeometry(state);
  const { cardWidth, cardHeight } = geometry;
  const contentLeft =
    fixedSize === undefined
      ? Math.max(0, (size.width - geometry.contentWidth) / 2)
      : 0;

  useSolitaireBoardMotion({
    state,
    selectedSource,
    operation,
    geometry,
    getGeometry,
    getCardElement: (key) => cardElements.current.get(key),
    getPileElement: (pile) => pileRefs.current.get(getPileKey(pile)),
    getHeldCardsUnderlayElement: () =>
      heldCardsUnderlayRef.current ?? undefined,
    onCardMotionActivityChange,
    onClearAnimationComplete,
  });

  function registerCard(key: SolitaireCardMotionKey) {
    return (element: HTMLElement | null) => {
      if (element) {
        cardElements.current.set(key, element);
      } else {
        cardElements.current.delete(key);
      }
    };
  }

  function registerPile(pile: SolitairePile) {
    return (element: HTMLButtonElement | null) => {
      const key = getPileKey(pile);
      if (element) {
        pileRefs.current.set(key, element);
      } else {
        pileRefs.current.delete(key);
      }
    };
  }

  function getPileProps(pile: SolitairePile, label: string) {
    const selected =
      selectedSource !== null && isSameSolitairePile(selectedSource, pile);
    return {
      ref: registerPile(pile),
      type: "button" as const,
      "aria-label": label,
      "aria-pressed": pile.pile === "stock" ? undefined : selected,
      disabled: interactionDisabled,
      className:
        "absolute cursor-pointer touch-manipulation select-none outline-none disabled:cursor-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      ...getTapHandlers(() => onSelectPile(pile)),
    };
  }

  const heldCardsUnderlayStyle = getSolitaireHeldCardsUnderlayStyle(cardWidth);

  function renderUnderlay(under: ReactNode) {
    return (
      <span
        aria-hidden="true"
        {...{ [SOLITAIRE_UNDERLAY_ATTRIBUTE]: "" }}
        className="invisible absolute top-0 left-0"
      >
        {under}
      </span>
    );
  }

  function renderStockSlot(recessed: boolean) {
    return (
      <SolitaireEmptySlot width={cardWidth} recessed={recessed}>
        <SolitaireStockRecycleMark
          size={getSolitaireCardLayout(cardWidth, null).cornerMarkSize}
        />
      </SolitaireEmptySlot>
    );
  }

  function renderPileSlot(
    pile: Exclude<SolitairePile, { pile: "stock" }>,
    recessed: boolean,
  ) {
    return (
      <SolitaireEmptySlot width={cardWidth} recessed={recessed}>
        {pile.pile === "foundation" ? (
          <SolitaireFoundationSlotMark suit={pile.suit} cardWidth={cardWidth} />
        ) : null}
      </SolitaireEmptySlot>
    );
  }

  function renderTopRowPile(pile: SolitaireTopRowPile) {
    const style = {
      left: getSolitaireSlotLeft(
        geometry,
        getSolitairePileSlotIndex(geometry, pile),
      ),
      top: 0,
      width: cardWidth,
      height: cardHeight,
    };
    const held =
      selectedSource !== null && isSameSolitairePile(selectedSource, pile);
    const lift = held ? getSolitaireHeldCardLift(cardWidth, null) : 0;
    switch (pile.pile) {
      case "stock":
        return (
          <button
            key={getPileKey(pile)}
            {...getPileProps(pile, describeStock(state))}
            style={style}
          >
            {state.stock.length > 0 ? (
              <>
                {renderUnderlay(renderStockSlot(true))}
                <span ref={registerCard("stock")} className="relative block">
                  <SolitaireCardBack width={cardWidth} />
                </span>
              </>
            ) : state.waste.length > 0 ? (
              renderStockSlot(!isEdgeless(pile))
            ) : (
              <SolitaireEmptySlot
                width={cardWidth}
                recessed={!isEdgeless(pile)}
              />
            )}
          </button>
        );
      case "waste":
      case "foundation": {
        const top =
          pile.pile === "waste"
            ? (state.waste.at(-1) ?? null)
            : getSolitaireFoundationTop(state.foundations, pile.suit);
        const cardUnderTop =
          pile.pile === "waste"
            ? (state.waste.at(-2) ?? null)
            : getSolitaireFoundationTop(
                {
                  ...state.foundations,
                  [pile.suit]: Math.max(0, state.foundations[pile.suit] - 1),
                },
                pile.suit,
              );
        return (
          <button
            key={getPileKey(pile)}
            {...getPileProps(
              pile,
              pile.pile === "waste"
                ? describeWaste(state)
                : describeFoundation(state, pile),
            )}
            style={style}
          >
            {held ? (
              <span
                ref={heldCardsUnderlayRef}
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute left-0",
                  solitaireHeldCardsUnderlayClassName,
                )}
                style={{
                  ...heldCardsUnderlayStyle,
                  top: -lift,
                  height: cardHeight,
                }}
              />
            ) : null}
            {top === null ? (
              renderPileSlot(pile, !isEdgeless(pile))
            ) : (
              <>
                {renderUnderlay(
                  cardUnderTop === null ? (
                    renderPileSlot(pile, true)
                  ) : (
                    <SolitaireCardFace card={cardUnderTop} width={cardWidth} />
                  ),
                )}
                <span
                  key={top}
                  ref={registerCard(getSolitaireCardMotionKey(top))}
                  className="relative block"
                  style={{ top: -lift }}
                >
                  <SolitaireCardFace card={top} width={cardWidth} />
                </span>
              </>
            )}
          </button>
        );
      }
    }
  }

  function renderColumn(columnIndex: number) {
    const pile: SolitairePile = { pile: "column", columnIndex };
    const column = state.columns[columnIndex] ?? [];
    const offset = geometry.columnOffsets[columnIndex] ?? 0;
    const selected =
      selectedSource?.pile === "column" &&
      selectedSource.columnIndex === columnIndex;
    const heldRun =
      selected && column.length > 0
        ? getSolitaireHeldRunBox({ column, offset, cardHeight })
        : null;
    const lift = getSolitaireHeldCardLift(cardWidth, offset);
    return (
      <button
        key={getPileKey(pile)}
        {...getPileProps(pile, describeColumn(state, columnIndex))}
        style={{
          left: getSolitaireSlotLeft(
            geometry,
            getSolitairePileSlotIndex(geometry, pile),
          ),
          top: geometry.columnTop,
          width: cardWidth,
          height: geometry.columnHeight,
        }}
      >
        {column.length === 0 ? (
          <span className="absolute top-0 left-0">
            {renderPileSlot(pile, !isEdgeless(pile))}
          </span>
        ) : (
          <>
            {renderUnderlay(renderPileSlot(pile, true))}
            {column.map((card, cardIndex) => {
              const held = heldRun !== null && cardIndex >= heldRun.runStart;
              return (
                <Fragment key={card}>
                  {heldRun !== null && cardIndex === heldRun.runStart ? (
                    <span
                      ref={heldCardsUnderlayRef}
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute left-0",
                        solitaireHeldCardsUnderlayClassName,
                      )}
                      style={{
                        ...heldCardsUnderlayStyle,
                        top: heldRun.top - lift,
                        height: heldRun.height,
                      }}
                    />
                  ) : null}
                  <span
                    ref={registerCard(getSolitaireCardMotionKey(card))}
                    className="absolute left-0"
                    style={{ top: cardIndex * offset - (held ? lift : 0) }}
                  >
                    <SolitaireCardFace
                      card={card}
                      width={cardWidth}
                      stripHeight={
                        cardIndex < column.length - 1 ? offset : null
                      }
                    />
                  </span>
                </Fragment>
              );
            })}
          </>
        )}
      </button>
    );
  }

  return (
    <div
      ref={boardRef}
      className={fixedSize === undefined ? "relative size-full" : "relative"}
      style={
        fixedSize === undefined
          ? undefined
          : {
              width: geometry.contentWidth,
              height: getSolitaireBoardContentHeight(geometry),
            }
      }
    >
      <div
        className="absolute inset-y-0"
        style={{ left: contentLeft, width: geometry.contentWidth }}
      >
        {stockPreview && (
          <div
            className="absolute top-0 flex items-center px-1"
            style={{
              left: getSolitaireSlotLeft(
                geometry,
                geometry.layout.topRow.indexOf(null),
              ),
              width: cardWidth,
              height: cardHeight,
            }}
          >
            <PlayToolButton
              accessibleName="山札の中身を見る"
              active={stockPreviewShown}
              disabled={!hasStockCards(state)}
              onClick={stockPreview.onToggle}
            >
              <Search className="size-5" aria-hidden="true" />
            </PlayToolButton>
          </div>
        )}
        {geometry.layout.topRow.map((pile) =>
          pile === null ? null : renderTopRowPile(pile),
        )}
        {geometry.layout.columns.map(renderColumn)}
        {renderOverlay?.(geometry)}
        {fixedSize === undefined && stockPreviewShown && (
          <div
            className="absolute left-0"
            // 1段に減っても、残った札が下へ動かないようにする。
            style={{
              bottom: SOLITAIRE_GROUP_GAP_PX,
              height: stockPreviewLayout.height,
            }}
          >
            <SolitaireStockPreview
              stock={state.stock}
              waste={state.waste}
              layout={stockPreviewLayout}
            />
          </div>
        )}
      </div>
    </div>
  );
}
