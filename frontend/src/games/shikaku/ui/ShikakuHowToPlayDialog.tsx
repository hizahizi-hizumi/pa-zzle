import { Eraser, Layers, Pointer } from "lucide-react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import pictogramSvg from "@/games/shikaku/assets/pictogram.svg?raw";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import {
  SHIKAKU_MISPLACED_RECTANGLE_PENALTY,
  SHIKAKU_SCORE_MAXIMUMS,
  SHIKAKU_SPEED_ZERO_SCORE_RATIO,
} from "@/games/shikaku/score";
import {
  areaExamples,
  coverExamples,
  goalFigure,
  type ShikakuRuleExample,
  singleClueExamples,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/HowToPlayFigure";
import {
  SHIKAKU_MISPLACED_RECTANGLE_DEFINITION,
  SHIKAKU_MISPLACED_RECTANGLE_LABEL,
} from "@/games/shikaku/ui/score-vocabulary";

type ShikakuHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: SHIKAKU_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "四角を/全部/消します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

function ignoreFigurePress() {}

function renderExamples(
  examples: readonly ShikakuRuleExample[],
  labels: HowToPlayVerdictLabels,
) {
  return examples.map(({ figure, verdict }) => (
    <HowToPlayExample
      key={verdict}
      figure={
        <HowToPlayFigure figure={figure} size="example" label="例の盤面" />
      }
      caption={<HowToPlayVerdict verdict={verdict} labels={labels} />}
    />
  ));
}

export function ShikakuHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: ShikakuHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="線を/引いて/盤面を/四角に/切り分ける/パズルです。"
      goal={
        <HowToPlayFigure figure={goalFigure} size="goal" label="ゴールの盤面" />
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="数字は/四角の/マスの数です。"
            resettable={false}
            examples={renderExamples(areaExamples, {
              allowed: "6マス",
              disallowed: "4マス",
            })}
          />
          <HowToPlayRule
            text="どの四角にも/数字を/1つだけ/入れます。"
            resettable={false}
            examples={renderExamples(singleClueExamples, {
              allowed: "数字が1つ",
              disallowed: "数字が2つ",
            })}
          />
          <HowToPlayRule
            text="盤面を/余りなく/切り分けます。"
            resettable={false}
            examples={renderExamples(coverExamples, {
              allowed: "余りなし",
              disallowed: "余りあり",
            })}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="切り方">
            <HowToPlayOperationRow
              visual={<Pointer aria-hidden="true" className="size-6" />}
              text="端のマスから/端のマスへ/なぞると/四角が/できます。"
              note="なぞる間は/囲んだ/マスの数が/出ます。"
            />
            <HowToPlayOperationRow
              visual={<Eraser aria-hidden="true" className="size-6" />}
              text="四角を/押すと/消えます。"
            />
            <HowToPlayOperationRow
              visual={<Layers aria-hidden="true" className="size-6" />}
              text="重ねて/引くと/前の四角は/消えます。"
            />
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
              note="時間は/戻りません。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
        </>
      }
      scoring={
        <>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${SHIKAKU_SCORE_MAXIMUMS.speed}点`}
            lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${SHIKAKU_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="盤面が/広く/数字が/多い問題ほど/長くなります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.accuracy}
            value={`${SHIKAKU_SCORE_MAXIMUMS.accuracy}点`}
          >
            <HowToPlayScoreRow
              measure={SHIKAKU_MISPLACED_RECTANGLE_LABEL}
              deduction={`1回 −${SHIKAKU_MISPLACED_RECTANGLE_PENALTY}点`}
              text={SHIKAKU_MISPLACED_RECTANGLE_DEFINITION}
            />
            <HowToPlayScoreRow
              measure={`「${undo}」・/「${restart}」`}
              text="使った回数では/点は下がりません。"
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}
