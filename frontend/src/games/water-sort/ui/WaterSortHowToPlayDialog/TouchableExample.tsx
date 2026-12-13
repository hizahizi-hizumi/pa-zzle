import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayUnitAnswer,
  HowToPlayUnitVerdicts,
} from "@/components/HowToPlayUnitVerdicts";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import type { WaterSortRejection } from "@/games/water-sort/puzzle/bottle-selection";
import {
  countWaterSortTopColorUnits,
  getWaterSortPourAmount,
} from "@/games/water-sort/puzzle/rules";
import { BottleSizeScope } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/BottleSizeScope";
import {
  exampleMove,
  type WaterSortHowToPlayExample,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/HowToPlayBoard";
import {
  getWaterSortExampleHintBottleIndex,
  judgeWaterSortExampleDestinations,
  judgeWaterSortExampleSelection,
  listWaterSortExampleDestinationRejections,
  type WaterSortExampleBoard,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/TouchableExample/example-board";
import { useTouchableExample } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/TouchableExample/use-touchable-example";

export type TouchableExampleCaption =
  | { kind: "destinations" }
  | { kind: "selection"; rule: WaterSortRejection }
  | { kind: "amount" };

type TouchableExampleProps = {
  example: WaterSortHowToPlayExample;
  caption?: TouchableExampleCaption;
};

function describeAmount(board: WaterSortExampleBoard): string {
  const { bottles, lastPour } = board;
  const topColorUnits =
    lastPour?.topColorUnits ??
    countWaterSortTopColorUnits(bottles[exampleMove.sourceBottleIndex] ?? []);
  const amount =
    lastPour?.amount ?? getWaterSortPourAmount(bottles, exampleMove);
  if (amount < topColorUnits) {
    return `${amount}つだけ入る`;
  }
  return amount === 1 ? "1つ入る" : `${amount}つとも入る`;
}

const selectionLabels: HowToPlayVerdictLabels = {
  allowed: "選べる",
  disallowed: "選べない",
};

/**
 * 注いだ後の判定の言葉。注いだ後の盤面では同じボトルを選べるとは限らないので、試した手の結果として「選べた」と言う。
 * 「選べる」と同じ字数にし、言葉が替わっても周りを動かさない。
 */
const pouredSelectionLabels: HowToPlayVerdictLabels = {
  allowed: "選べた",
  disallowed: "選べない",
};

function hasPouredSinceTry(board: WaterSortExampleBoard): boolean {
  return (
    board.sourceBottleIndex === null &&
    board.rejection === null &&
    board.lastPour !== null
  );
}

const rejectionNames = {
  empty: "空っぽ",
  complete: "1色でいっぱい",
  "no-destination": "どこにも注げない",
  full: "満杯",
  "different-color": "色違い",
} as const satisfies Record<WaterSortRejection, string>;

const destinationLabels = {
  allowed: "注げる",
  disallowed: "注げない",
  done: "注げた",
};

const pourRejectionNames = [
  rejectionNames.empty,
  rejectionNames.full,
  rejectionNames["different-color"],
];

/**
 * 注げないわけの言葉。ボトルの下に収まるよう1つだけにし、満杯なら色を比べるまでもないので「満杯」を先にする。
 */
function describePourRejection(
  rejections: readonly WaterSortRejection[],
): string | null {
  const rejection = rejections.includes("full") ? "full" : rejections[0];
  return rejection === undefined ? null : rejectionNames[rejection];
}

/**
 * 各ボトルの真下に付ける答え。選んでいる間は、今の盤面で選んでいるボトルから注げるか。
 * 注いだ後は、注いだ後の盤面で同じ手が通るとは限らないので、試した手の結果として注いだボトルにだけ付ける。
 */
function listDestinationAnswers(
  board: WaterSortExampleBoard,
): (HowToPlayUnitAnswer | null)[] {
  const { bottles, lastPour } = board;
  if (lastPour !== null && hasPouredSinceTry(board)) {
    return bottles.map((_, bottleIndex) =>
      bottleIndex === lastPour.move.destinationBottleIndex
        ? { result: "done" }
        : null,
    );
  }
  const verdicts = judgeWaterSortExampleDestinations(board);
  const rejections = listWaterSortExampleDestinationRejections(board);
  return bottles.map((_, bottleIndex) => {
    const allowed = verdicts?.[bottleIndex] ?? null;
    if (allowed === null) {
      return null;
    }
    return allowed
      ? { result: "allowed" }
      : {
          result: "disallowed",
          reason: describePourRejection(rejections?.[bottleIndex] ?? []),
        };
  });
}

function findOtherRejection(
  rejections: readonly WaterSortRejection[],
  rule: WaterSortRejection,
): WaterSortRejection | undefined {
  return rejections.includes(rule) ? undefined : rejections[0];
}

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const { board, operation, boardRef, tap } = useTouchableExample(example);

  function renderCaptionContent() {
    if (caption === undefined) {
      return undefined;
    }
    switch (caption.kind) {
      case "destinations":
        return (
          <HowToPlayUnitVerdicts
            answers={listDestinationAnswers(board)}
            labels={destinationLabels}
            reasons={pourRejectionNames}
            getUnitName={(position) => `試験管 ${position}`}
          />
        );
      case "selection": {
        const { allowed, rejections } = judgeWaterSortExampleSelection(board);
        const reason = findOtherRejection(rejections, caption.rule);
        return (
          <HowToPlayVerdict
            verdict={allowed ? "allowed" : "disallowed"}
            labels={
              hasPouredSinceTry(board) ? pouredSelectionLabels : selectionLabels
            }
            reason={reason === undefined ? undefined : rejectionNames[reason]}
          />
        );
      }
      case "amount":
        return describeAmount(board);
    }
  }

  return (
    <BottleSizeScope size="example" rowBottleCount={board.bottles.length}>
      <HowToPlayExample
        figure={
          <div>
            <HowToPlayBoard
              ref={boardRef}
              bottles={board.bottles}
              size="example"
              sourceBottleIndex={board.sourceBottleIndex}
              operation={operation}
              onSelectBottle={tap}
              hintedBottleIndex={getWaterSortExampleHintBottleIndex(
                board,
                example,
              )}
            />
          </div>
        }
        caption={renderCaptionContent()}
      />
    </BottleSizeScope>
  );
}
