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
import type { SolitaireColumnRejection } from "@/games/solitaire/puzzle/rules";
import {
  getSolitaireFixedBoardGeometry,
  getSolitaireSlotLeft,
} from "@/games/solitaire/ui/board/board-geometry";
import { formatSolitaireCardName } from "@/games/solitaire/ui/card-text";
import {
  FigureCardSizeScope,
  FigureCardWidth,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardWidth";
import type { SolitaireHowToPlayExample } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/HowToPlayBoard";
import {
  findExamplePlacedColumn,
  findExampleTrialRejection,
  findExampleTrialTransfer,
  getSolitaireExampleHintPile,
  hasExampleBoardStayed,
  hasPlayedExampleTrial,
  judgeSolitaireExampleColumns,
  type SolitaireExampleBoard,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/example-board";
import { useTouchableExample } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/use-touchable-example";

/**
 * 図の下に添える言葉。
 * - `columns`: 各列の真下に、今選んでいる札をその列へ置けるかの答え（✓ / ✕）と、✕ には置けないわけ。置いた後は置いた列に「置けた」。
 * - `verdict`: 例が見せる手を打てるかの判定。打った後は、試した手の結果として `movedLabels` の言葉にする。
 *   置き先が列で打てないときは、置けないわけを添える。`teaches` は例が教えるルールそのもののわけで、ほかのわけは別のルールで
 *   弾かれたわけとして添える。
 * - `amount`: 例が見せる手で、どの札から何枚が動くか。動かした後は、動いた札と枚数にする。
 * - `events`: 最後に起きたこと（めくれた・山札に戻った・選んだ・置けた）。
 */
export type TouchableExampleCaption =
  | { kind: "columns" }
  | {
      kind: "verdict";
      labels: HowToPlayVerdictLabels;
      /** 打った後の言葉。今の盤面の答えと食い違わないよう、試した手の結果だと分かる言い方にし、`labels` と同じ字数にする。 */
      movedLabels: HowToPlayVerdictLabels;
      teaches: readonly SolitaireColumnRejection[];
    }
  | { kind: "amount" }
  | { kind: "events" };

type TouchableExampleProps = {
  example: SolitaireHowToPlayExample;
  /** 渡さない例（操作の例）は、言葉を添えない。 */
  caption?: TouchableExampleCaption;
};

/** 列へ置けないわけの言葉。どれも札1枚の幅に収まる短い言葉にする。 */
const columnRejectionNames = {
  "not-king": "Kでない",
  "bottom-king": "奥のK",
  "same-color": "同じ色",
  rank: "数違い",
} as const satisfies Record<SolitaireColumnRejection, string>;

const columnLabels = {
  allowed: "置ける",
  disallowed: "置けない",
  done: "置けた",
} as const satisfies HowToPlayUnitVerdictLabels;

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
  return columnIndexes.map((_, index) => {
    const verdict = verdicts?.[index] ?? null;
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
  });
}

/** 動く札と枚数。2つの例を狭い面でも横に並べられるよう、札と枚数で行を分ける。 */
function describeRun(card: SolitaireCard, cardCount: number): string {
  return `${formatSolitaireCardName(card)}から\n${cardCount}枚`;
}

/** 動く札と枚数の言葉。動かした後は、動いた札と枚数にする。 */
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
  const transfer = findExampleTrialTransfer(board, example);
  if (transfer === null || transfer.source.pile !== "column") {
    return "動かせない";
  }
  const column = state.columns[transfer.source.columnIndex] ?? [];
  const card = column[column.length - transfer.cardCount];
  return card === undefined
    ? "動かせない"
    : `${describeRun(card, transfer.cardCount)}が動く`;
}

/** 動く札と枚数の言葉として出しうるもの。例の盤面の列の札から動く並びの、動く前と動いた後の両方。 */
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

/** 最後に起きたことの言葉。最初の形と、受け付けなかった押し方の後は空にする。 */
function describeEvent(
  board: SolitaireExampleBoard,
  example: SolitaireHowToPlayExample,
): string {
  const { selectedSource, lastMove, state, rejectedPile } = board;
  if (rejectedPile !== null || hasExampleBoardStayed(board, example)) {
    return "";
  }
  if (selectedSource !== null) {
    const card =
      selectedSource.pile === "waste"
        ? state.waste.at(-1)
        : selectedSource.pile === "column"
          ? state.columns[selectedSource.columnIndex]?.at(-1)
          : undefined;
    return card === undefined ? "" : `${formatSolitaireCardName(card)}を選んだ`;
  }
  switch (lastMove?.kind) {
    case "draw":
      return "1枚めくれた";
    case "recycle":
      return "山札に戻った";
    case "transfer": {
      const column =
        lastMove.destination.pile === "column"
          ? state.columns[lastMove.destination.columnIndex]
          : undefined;
      const card = column?.[column.length - lastMove.cardCount];
      return card === undefined
        ? ""
        : `${formatSolitaireCardName(card)}を置けた`;
    }
    default:
      return "";
  }
}

/** 起きたことの言葉として出しうるもの。例の盤面の札ごとの選んだ・置けたと、めくれた・山札に戻った。 */
function listEventTexts(example: SolitaireHowToPlayExample): string[] {
  const { columns, stock, waste } = example.state;
  const cards = [...columns.flat(), ...stock, ...waste];
  return [
    "1枚めくれた",
    "山札に戻った",
    ...cards.flatMap((card) => [
      `${formatSolitaireCardName(card)}を選んだ`,
      `${formatSolitaireCardName(card)}を置けた`,
    ]),
  ];
}

/** 入れ替える言葉の層。どれも見せない間も、いちばん長い言葉の場所を取る。言葉の中の改行で行を分ける。 */
function renderTextLayers(texts: readonly string[], shown: string) {
  return (
    <HowToPlayCaptionLayers
      layers={texts.map((text) => ({
        id: text,
        shown: text === shown,
        content: (
          <span className="whitespace-pre-line text-center">{text}</span>
        ),
      }))}
    />
  );
}

/**
 * 触れる例。押すと本番と同じに選び・札を移し・当てて戻し、図の下の言葉は、本番の判定で今の姿から求め直す。
 * 押す所の手がかりは、例が見せる手を押していく途中だけ次に押す山に付け、受け付けない山を押したら、
 * 盤面が変わるか選び直すまで消す。
 */
export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const { board, operation, press } = useTouchableExample(example);

  function renderCaption(cardWidth: number) {
    if (caption === undefined) {
      return undefined;
    }
    switch (caption.kind) {
      case "columns": {
        const geometry = getSolitaireFixedBoardGeometry({
          layout: example.layout,
          cardWidth,
          columnCardCapacity: example.columnCardCapacity,
        });
        const columnCount = example.layout.columns.length;
        const columnGap = getSolitaireSlotLeft(geometry, 1) - cardWidth;
        return (
          <HowToPlayUnitVerdicts
            answers={listColumnAnswers(board, example)}
            labels={columnLabels}
            reasons={Object.values(columnRejectionNames)}
            getUnitName={(position) => `列${position}`}
            width={`${cardWidth * columnCount + columnGap * (columnCount - 1)}px`}
            columnGap={`${columnGap}px`}
          />
        );
      }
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
              <HowToPlayBoard
                state={board.state}
                layout={example.layout}
                cardWidth={cardWidth}
                columnCardCapacity={example.columnCardCapacity}
                selectedSource={board.selectedSource}
                operation={operation}
                onSelectPile={press}
                hintedPile={getSolitaireExampleHintPile(board, example)}
              />
            }
            caption={renderCaption(cardWidth)}
          />
        )}
      </FigureCardWidth>
    </FigureCardSizeScope>
  );
}
