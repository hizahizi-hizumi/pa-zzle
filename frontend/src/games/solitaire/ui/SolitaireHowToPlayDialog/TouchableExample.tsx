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
import type {
  SolitaireCard,
  SolitaireSuit,
} from "@/games/solitaire/puzzle/card";
import type { SolitaireColumnRejection } from "@/games/solitaire/puzzle/rules";
import {
  findSolitaireRunStart,
  getSolitaireFoundationTop,
} from "@/games/solitaire/puzzle/state";
import {
  getSolitaireFixedBoardGeometry,
  getSolitaireSlotLeft,
} from "@/games/solitaire/ui/board/board-geometry";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";
import {
  formatSolitaireCardFace,
  solitaireSuitSymbols,
} from "@/games/solitaire/ui/card-text";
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

/**
 * 図の下に添える言葉。
 * - `columns`: 各列の真下に、今選んでいる札をその列へ置けるかの答え（✓ / ✕）と、✕ には置けないわけ。置いた後は置いた列に「置けた」。
 * - `verdict`: 例が見せる手を打てるかの判定。打った後は、試した手の結果として `movedLabels` の言葉にする。
 *   打てないときは、打てないわけ（列へ置けないわけ・組札への数違い）を添える。`teaches` は例が教えるルールそのもののわけで、
 *   ほかのわけは別のルールで弾かれたわけとして添える。
 * - `amount`: 例が見せる手で、どの札から何枚が動くか。例が見せる手の置き元を選んでいる間だけ言い、動く札が置き先に動いた後の
 *   姿を盤面に薄く重ねる。動かした後は、動いた札と枚数にする。
 * - `events`: 最後に起きたこと（めくれた札・山札に戻った・選んだ札・置けた札・捨て札から動かして出た下の札）。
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

/** 列へ置けないわけと、組札へ運べないわけ（`rank`）の言葉。どれも札1枚の幅に収まる短い言葉にする。 */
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

/** 札と、そこから手前までの枚数。1枚なら札だけを言う。 */
function describeCards(card: SolitaireCard, cardCount: number): string {
  const face = formatSolitaireCardFace(card);
  return cardCount === 1 ? face : `${face}から${cardCount}枚`;
}

/** 動く札と枚数。2つの例を狭い面でも横に並べられるよう、札と枚数で行を分ける。 */
function describeRun(card: SolitaireCard, cardCount: number): string {
  return `${formatSolitaireCardFace(card)}から\n${cardCount}枚`;
}

/** 例が見せる手でこれから動く札。例が見せる手の置き元を選んでいないとき・打てないとき・打った後は `null`。 */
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

/** 動く札と枚数の言葉。動かした後は、動いた札と枚数にする。例が見せる手の置き元を選んでいない間は言わない。 */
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

/** 選んでいる置き元の札。列は動かせる並びのいちばん奥の札と、そこから手前までの枚数。札が無ければ `null`。 */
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

/**
 * 最後に起きたことの言葉。選んでいる間は、最初から選んでおく例の最初の形も含めて、選んだ札を言う。選ぶのをやめた後と、選んでいない
 * 最初の形は空にする。受け付けない押し方は盤面も選びも変えないので、言葉もそのままにする。捨て札から札を動かした後は、
 * 捨て札のいちばん上に出た下の札を言う。
 */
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

/**
 * 起きたことの言葉として出しうるもの。例の盤面の札ごとのめくれた・出た・選んだ・置けたと、山札に戻った。
 * 選んだ・置けたは、札を重ねてできる並びも含めて、例の札の数までの枚数で作る。
 */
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

const suitsBySymbol = new Map<string, SolitaireSuit>(
  Object.entries(solitaireSuitSymbols).map(([suit, symbol]) => [
    symbol,
    suit as SolitaireSuit,
  ]),
);

/**
 * 札の名前を含む言葉。マークは本番の札と同じ描いた形で、字の高さに合わせて描き、読み上げには字のマークを渡す。
 */
function renderCardText(text: string) {
  return [...text].map((character, index) => {
    const suit = suitsBySymbol.get(character);
    return suit === undefined ? (
      character
    ) : (
      // 言葉は描き直しても並びが変わらないので、字の位置で見分ける。
      // biome-ignore lint/suspicious/noArrayIndexKey: 言葉の中の字の位置は変わらない。
      <span key={index} className="inline-flex align-[-0.05em]">
        <SolitaireSuitMark suit={suit} size="0.8em" />
        <span className="sr-only">{character}</span>
      </span>
    );
  });
}

/** 入れ替える言葉の層。どれも見せない間も、いちばん長い言葉の場所を取る。言葉の中の改行で行を分ける。 */
function renderTextLayers(texts: readonly string[], shown: string) {
  return (
    <HowToPlayCaptionLayers
      layers={texts.map((text) => ({
        id: text,
        shown: text === shown,
        content: (
          <span className="whitespace-pre-line text-center">
            {renderCardText(text)}
          </span>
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
            emphasis="marks"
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
                landingPreview={
                  caption?.kind === "amount"
                    ? findMovingRun(board, example)
                    : null
                }
              />
            }
            caption={renderCaption(cardWidth)}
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
