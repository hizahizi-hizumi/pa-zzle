import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayUnitAnswer,
  type HowToPlayUnitVerdictLabels,
  HowToPlayUnitVerdicts,
} from "@/components/HowToPlayUnitVerdicts";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import type { SolitaireCard } from "@/games/solitaire/puzzle/card";
import { formatSolitaireCardFace } from "@/games/solitaire/puzzle/card-text";
import type { SolitaireColumnRejection } from "@/games/solitaire/puzzle/rules";
import {
  findSolitaireRunStart,
  getSolitaireFoundationTop,
} from "@/games/solitaire/puzzle/state";
import { SolitaireStockPreview } from "@/games/solitaire/ui/board/SolitaireStockPreview";
import { getSolitaireStockPreviewLayout } from "@/games/solitaire/ui/board/stock-preview-layout";
import { SolitaireCardText } from "@/games/solitaire/ui/SolitaireCardText";
import { FigureCardSizeScope } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardSizeScope";
import { FigureCardWidth } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardWidth";
import type { SolitaireHowToPlayExample } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  HowToPlayBoard,
  type SolitaireLandingPreview,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/HowToPlayBoard";
import {
  findExamplePlacedColumn,
  findExampleTrialRejection,
  findExampleTrialTransfer,
  getSolitaireExampleHintPile,
  hasExampleBoardStayed,
  hasPlayedExampleTrial,
  isSelectingExampleTrialSource,
  judgeSolitaireExampleColumns,
  type SolitaireExampleBoard,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/example-board";
import { useTouchableExample } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/use-touchable-example";

export type TouchableExampleCaption =
  | { kind: "columns" }
  | {
      kind: "verdict";
      labels: HowToPlayVerdictLabels;
      movedLabels: HowToPlayVerdictLabels;
      teaches: readonly SolitaireColumnRejection[];
    }
  | { kind: "amount" }
  | { kind: "events" };

/** 393px 幅のプレイ画面に出る一覧と、同じ大きさにする幅。 */
const howToPlayStockPreviewLayout = getSolitaireStockPreviewLayout(368);

type TouchableExampleProps = {
  example: SolitaireHowToPlayExample;
  caption?: TouchableExampleCaption;
  stockPreview?: boolean;
};

const columnRejectionNames = {
  "not-king": "K以外",
  "bottom-king": "奥のK",
  "same-color": "同じ色",
  rank: "数違い",
} as const satisfies Record<SolitaireColumnRejection, string>;

const columnLabels = {
  allowed: "置ける",
  disallowed: "置けない",
  done: "置けた",
} as const satisfies HowToPlayUnitVerdictLabels;

function toUnitAnswer(
  verdict:
    | { allowed: true }
    | { allowed: false; rejection: SolitaireColumnRejection | null }
    | null,
): HowToPlayUnitAnswer | null {
  if (verdict === null) {
    return null;
  }
  return verdict.allowed
    ? { result: "allowed" }
    : {
        result: "disallowed",
        reason:
          verdict.rejection === null
            ? null
            : columnRejectionNames[verdict.rejection],
      };
}

function listColumnAnswers(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): (HowToPlayUnitAnswer | null)[] {
  const columnIndexes = example.layout.columns;
  const placedColumn = findExamplePlacedColumn(board, example);
  if (placedColumn !== null) {
    return columnIndexes.map((columnIndex) =>
      columnIndex === placedColumn ? { result: "done" } : null,
    );
  }
  const verdicts = judgeSolitaireExampleColumns(board, columnIndexes);
  return columnIndexes.map((_, index) =>
    toUnitAnswer(verdicts?.[index] ?? null),
  );
}

function describeCards(card: SolitaireCard, cardCount: number): string {
  const face = formatSolitaireCardFace(card);
  return cardCount === 1 ? face : `${face}から${cardCount}枚`;
}

function describeRun(card: SolitaireCard, cardCount: number): string {
  return `${formatSolitaireCardFace(card)}から${cardCount}枚`;
}

function findMovingRun(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): SolitaireLandingPreview | null {
  if (
    hasPlayedExampleTrial(board, example) ||
    !isSelectingExampleTrialSource(board, example)
  ) {
    return null;
  }
  const transfer = findExampleTrialTransfer(board, example);
  return transfer === null ||
    transfer.source.pile !== "column" ||
    transfer.destination.pile !== "column"
    ? null
    : {
        sourceColumnIndex: transfer.source.columnIndex,
        destinationColumnIndex: transfer.destination.columnIndex,
        cardCount: transfer.cardCount,
      };
}

function describeAmount(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): string {
  const { lastMove, state } = board;
  if (
    lastMove?.kind === "transfer" &&
    lastMove.destination.pile === "column" &&
    hasPlayedExampleTrial(board, example)
  ) {
    const column = state.columns[lastMove.destination.columnIndex] ?? [];
    const card = column[column.length - lastMove.cardCount];
    return card === undefined
      ? ""
      : `${describeRun(card, lastMove.cardCount)}が動いた`;
  }
  if (!isSelectingExampleTrialSource(board, example)) {
    return "";
  }
  const movingRun = findMovingRun(board, example);
  const column =
    movingRun === null
      ? []
      : (state.columns[movingRun.sourceColumnIndex] ?? []);
  const card =
    movingRun === null
      ? undefined
      : column[column.length - movingRun.cardCount];
  return movingRun === null || card === undefined
    ? "動かせない"
    : `${describeRun(card, movingRun.cardCount)}が動く`;
}

function listAmountTexts(example: SolitaireHowToPlayExample): string[] {
  return [
    "動かせない",
    ...example.state.columns.flatMap((column) =>
      column.flatMap((card, index) => {
        const run = describeRun(card, column.length - index);
        return [`${run}が動く`, `${run}が動いた`];
      }),
    ),
  ];
}

function findSelectedCards(
  board: SolitaireExampleBoard,
): { card: SolitaireCard; cardCount: number } | null {
  const { selectedSource, state } = board;
  switch (selectedSource?.pile) {
    case "column": {
      const column = state.columns[selectedSource.columnIndex] ?? [];
      const start = findSolitaireRunStart(column);
      const card = column[start];
      return card === undefined
        ? null
        : { card, cardCount: column.length - start };
    }
    case "waste": {
      const card = state.waste.at(-1);
      return card === undefined ? null : { card, cardCount: 1 };
    }
    case "foundation": {
      const card = getSolitaireFoundationTop(
        state.foundations,
        selectedSource.suit,
      );
      return card === null ? null : { card, cardCount: 1 };
    }
    case undefined:
      return null;
  }
}

function describeEvent(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): string {
  const { selectedSource, lastMove, lastAccepted, state } = board;
  if (selectedSource !== null) {
    const selected = findSelectedCards(board);
    return selected === null
      ? ""
      : `${describeCards(selected.card, selected.cardCount)}を選んだ`;
  }
  if (hasExampleBoardStayed(board, example) || lastAccepted !== "moved") {
    return "";
  }
  switch (lastMove?.kind) {
    case "draw": {
      const card = state.waste.at(-1);
      return card === undefined
        ? ""
        : `${formatSolitaireCardFace(card)}がめくれた`;
    }
    case "recycle":
      return "山札に戻った";
    case "transfer": {
      const revealed =
        lastMove.source.pile === "waste" ? state.waste.at(-1) : undefined;
      if (revealed !== undefined) {
        return `${formatSolitaireCardFace(revealed)}が出た`;
      }
      const column =
        lastMove.destination.pile === "column"
          ? state.columns[lastMove.destination.columnIndex]
          : undefined;
      const card = column?.[column.length - lastMove.cardCount];
      return card === undefined
        ? ""
        : `${describeCards(card, lastMove.cardCount)}を置けた`;
    }
    default:
      return "";
  }
}

function listEventTexts(example: SolitaireHowToPlayExample): string[] {
  const { columns, stock, waste } = example.state;
  const cards = [...columns.flat(), ...stock, ...waste];
  const cardCounts = cards.map((_, index) => index + 1);
  return [
    "山札に戻った",
    ...cards.flatMap((card) => [
      `${formatSolitaireCardFace(card)}がめくれた`,
      `${formatSolitaireCardFace(card)}が出た`,
      ...cardCounts.flatMap((cardCount) => [
        `${describeCards(card, cardCount)}を選んだ`,
        `${describeCards(card, cardCount)}を置けた`,
      ]),
    ]),
  ];
}

function renderTextLayers(texts: readonly string[], shown: string) {
  return (
    <HowToPlayCaptionLayers
      layers={texts.map((text) => ({
        id: text,
        shown: text === shown,
        content: (
          <span className="whitespace-nowrap">
            <SolitaireCardText text={text} />
          </span>
        ),
      }))}
    />
  );
}

export function TouchableExample({
  example,
  caption,
  stockPreview = false,
}: TouchableExampleProps) {
  const { board, operation, press, stockPreviewVisible, toggleStockPreview } =
    useTouchableExample(example);

  function renderCaption() {
    if (caption === undefined) {
      return undefined;
    }
    switch (caption.kind) {
      case "columns":
        return (
          <HowToPlayUnitVerdicts
            answers={listColumnAnswers(board, example)}
            labels={columnLabels}
            reasons={Object.values(columnRejectionNames)}
            getUnitName={(position) => `列${position}`}
            emphasis="marks"
          />
        );
      case "verdict": {
        const played = hasPlayedExampleTrial(board, example);
        const allowed =
          played || findExampleTrialTransfer(board, example) !== null;
        const rejection = allowed
          ? null
          : findExampleTrialRejection(board, example);
        const reason =
          rejection === null ? undefined : columnRejectionNames[rejection];
        const taught =
          rejection !== null && caption.teaches.includes(rejection);
        return (
          <HowToPlayVerdict
            verdict={allowed ? "allowed" : "disallowed"}
            labels={played ? caption.movedLabels : caption.labels}
            ruleReason={taught ? reason : undefined}
            reason={taught ? undefined : reason}
          />
        );
      }
      case "amount":
        return renderTextLayers(
          listAmountTexts(example),
          describeAmount(board, example),
        );
      case "events":
        return renderTextLayers(
          listEventTexts(example),
          describeEvent(board, example),
        );
    }
  }

  return (
    <FigureCardSizeScope size="example">
      <FigureCardWidth>
        {(cardWidth) => (
          <HowToPlayExample
            figure={
              <div className="flex flex-col items-center gap-2">
                <HowToPlayBoard
                  state={board.state}
                  layout={example.layout}
                  cardWidth={cardWidth}
                  columnCardCapacity={example.columnCardCapacity}
                  selectedSource={board.selectedSource}
                  operation={operation}
                  onSelectPile={press}
                  stockPreview={
                    stockPreview
                      ? {
                          visible: stockPreviewVisible,
                          onToggle: toggleStockPreview,
                        }
                      : undefined
                  }
                  hintedPile={getSolitaireExampleHintPile(board, example)}
                  landingPreview={
                    caption?.kind === "amount"
                      ? findMovingRun(board, example)
                      : null
                  }
                />
                {stockPreview && (
                  // 開いても、下に続く説明が動かないようにする。
                  <div
                    style={{ height: howToPlayStockPreviewLayout.cardHeight }}
                  >
                    {stockPreviewVisible && (
                      <SolitaireStockPreview
                        stock={board.state.stock}
                        waste={board.state.waste}
                        layout={howToPlayStockPreviewLayout}
                      />
                    )}
                  </div>
                )}
              </div>
            }
            caption={renderCaption()}
          />
        )}
      </FigureCardWidth>
    </FigureCardSizeScope>
  );
}

export const _private = {
  describeAmount,
  describeEvent,
  listAmountTexts,
  listEventTexts,
};
