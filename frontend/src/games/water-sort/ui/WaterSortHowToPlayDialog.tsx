import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import { WATER_SORT_DISPLAY_NAME } from "@/games/water-sort/display-name";
import {
  WATER_SORT_SCORE_MAXIMUMS,
  WATER_SORT_SPEED_ZERO_SCORE_RATIO,
} from "@/games/water-sort/score";
import { DEADLOCK_NOTICE_LABEL } from "@/games/water-sort/ui/DeadlockNotice";
import { BacktrackExamples } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/BacktrackExamples";
import { DeadlockFigure } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/DeadlockFigure";
import {
  amountRuleExamples,
  backtrackFigures,
  completeRuleExamples,
  destinationRuleExamples,
  pourDestinationExample,
  pourOperationExample,
  type WaterSortHowToPlayExample,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/GoalPlayback";
import {
  TouchableExample,
  type TouchableExampleCaption,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/TouchableExample";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";
import { waterSortPictogram } from "@/games/water-sort/ui/water-sort-pictogram";

type WaterSortHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: WATER_SORT_DISPLAY_NAME, pictogram: waterSortPictogram };

const { undo, restart } = PLAY_OPERATION_LABELS;

function renderRule(
  text: string,
  [left, right]: readonly [
    WaterSortHowToPlayExample,
    WaterSortHowToPlayExample,
  ],
  caption: TouchableExampleCaption,
) {
  return (
    <HowToPlayRule
      text={text}
      examples={
        <>
          <TouchableExample example={left} caption={caption} />
          <TouchableExample example={right} caption={caption} />
        </>
      }
    />
  );
}

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "時間と手数は/そのままで/最初の盤面に/戻します。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間と手数も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const scoreItems = Object.entries(WATER_SORT_SCORE_MAXIMUMS) as [
  keyof typeof WATER_SORT_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  efficiency:
    "クリア手数が/最短の手数より/多いほど/下がります。/最短の手数の/2倍で/0点です。",
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${WATER_SORT_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy:
    "手戻りが/多いほど/下がります。/最短の手数と/同じ数に/なると/0点です。",
} as const satisfies Record<keyof typeof WATER_SORT_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof WATER_SORT_SCORE_MAXIMUMS) {
  switch (item) {
    case "efficiency":
      return (
        <HowToPlayScoreRow
          measure="クリア手数"
          text="そろうまでに/注いだ手を/数えます。/取り消した手は/数えません。"
        />
      );
    case "speed":
      return (
        <HowToPlayScoreRow
          measure="基準時間"
          text="印の種類と/最短の手数が/多い問題ほど/長くなります。"
        />
      );
    case "accuracy":
      return (
        <>
          <HowToPlayScoreRow
            measure="総手数"
            text="取り消した手も/含めて/注いだ手を/すべて数えます。/プレイ画面の/「手数」と/同じです。"
          />
          <HowToPlayScoreRow
            measure="手戻り"
            text="総手数のうち/取り消した手を/数えます。"
            figure={
              <BacktrackExamples
                examples={[
                  {
                    figure: backtrackFigures.undo,
                    flow: "1手ずつ/取り消す",
                  },
                  {
                    figure: backtrackFigures.restart,
                    flow: "まとめて/取り消す",
                  },
                ]}
              />
            }
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="押した回数では/下がりません。"
          />
        </>
      );
  }
}

export function WaterSortHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: WaterSortHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={waterSortGroundDesign}
      description="試験管の液を/注ぎ分けて/印ごとに/1本の試験管に/そろえる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="いちばん上の印が/同じで/まだ入る試験管に/注げます。/空の試験管にも/注げます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={pourDestinationExample}
                caption={{ kind: "destinations" }}
              />
            }
          />
          {renderRule(
            "上から/同じ印が/重なっていれば/入るだけ/まとめて/注ぎます。",
            amountRuleExamples,
            { kind: "amount" },
          )}
          {renderRule(
            "1種類で/いっぱいになった/試験管は/栓が閉まり/もう選べません。",
            completeRuleExamples,
            { kind: "selection", rule: "complete" },
          )}
          {renderRule(
            "どこにも/注げない/試験管は/選べません。",
            destinationRuleExamples,
            { kind: "selection", rule: "no-destination" },
          )}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="注ぎ方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="注ぐ元の/試験管を/押して持ってから/注ぐ先の/試験管を/押します。/持っている/試験管を/もう一度押すと/元に戻します。/注げない/試験管を/押すと/かたかた揺れ、/持っている/試験管は/傾きかけて/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={pourOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/最後に注いだ1手を/取り消します。`}
              note="時間と手数は/そのままで/押した回数が/増えます。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          {}
          <HowToPlaySection title={DEADLOCK_NOTICE_LABEL}>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="どう注いでも/先へ進めなくなると/盤面の下に/出ます。/注いだ手を/取り消せば/続けられます。"
                arrangement="stacked"
                examples={<DeadlockFigure />}
              />
            </li>
          </HowToPlaySection>
        </>
      }
      scoring={scoreItems.map(([item, maximum]) => (
        <HowToPlaySection
          key={item}
          title={SCORE_ITEM_LABELS[item]}
          value={`${maximum}点`}
          lead={scoreLeads[item]}
        >
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}
