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
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import { NANPURE_DISPLAY_NAME } from "@/games/nanpure/display-name";
import {
  calculateNanpureSpeedScoreRule,
  NANPURE_MISTAKE_PENALTY,
  NANPURE_RESTART_PENALTY,
  NANPURE_SCORE_MAXIMUMS,
  NANPURE_UNDO_PENALTY,
} from "@/games/nanpure/score";
import {
  blockRuleExample,
  columnRuleExample,
  completedDigitAssistExample,
  enterOperationExample,
  eraseOperationExample,
  givenRuleExample,
  mistakeAssistExample,
  mistakeCountFlows,
  notesClearedAssistExample,
  notesOperationExample,
  replaceOperationExample,
  rowRuleExample,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/nanpure/ui/NanpureHowToPlayDialog/GoalPlayback";
import { MistakeCountExamples } from "@/games/nanpure/ui/NanpureHowToPlayDialog/MistakeCountExamples";
import { TouchableExample } from "@/games/nanpure/ui/NanpureHowToPlayDialog/TouchableExample";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";
import { nanpurePictogram } from "@/games/nanpure/ui/nanpure-pictogram";
import { NANPURE_INPUT_LABELS } from "@/games/nanpure/ui/play/input-labels";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import { calculateSpeedScore } from "@/games/score";

type NanpureHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: NANPURE_DISPLAY_NAME, pictogram: nanpurePictogram };

const { undo, restart, replay, startNewProblem } = PLAY_OPERATION_LABELS;
const { erase, notes } = NANPURE_INPUT_LABELS;

const MINUTE_MS = 60 * 1_000;

const speedRule = calculateNanpureSpeedScoreRule();

const speedFullScoreMinutes = speedRule.fullScoreMs / MINUTE_MS;
const speedOvertimeStepMs = speedRule.overtimeStepMs ?? MINUTE_MS;
const speedPenaltyIntervalMinutes = speedOvertimeStepMs / MINUTE_MS;
const speedZeroScoreMinutes = speedRule.zeroScoreMs / MINUTE_MS;
const speedPointsPerInterval =
  NANPURE_SCORE_MAXIMUMS.speed -
  calculateSpeedScore(
    NANPURE_SCORE_MAXIMUMS.speed,
    speedRule.fullScoreMs + speedOvertimeStepMs,
    speedRule,
  );

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間・ミス・/「${undo}」の回数は/そのままで/メモも/消して/最初の盤面に/戻します。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間・ミス・/「${undo}」の回数も/0に戻して/同じ問題を/最初から/やり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const scoreItems = Object.entries(NANPURE_SCORE_MAXIMUMS) as [
  keyof typeof NANPURE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  // 何を数えて何点引くかは直後の行が言うので、引いていく元と下限だけを言う。
  accuracy: `${NANPURE_SCORE_MAXIMUMS.accuracy}点から/引いていきます。/0点より/下には/なりません。`,
  speed: `基準時間以内なら/満点です。/超えると/${speedPenaltyIntervalMinutes}分ごとに/${speedPointsPerInterval}点/下がって/${speedZeroScoreMinutes}分で/0点です。`,
  stability: `${NANPURE_SCORE_MAXIMUMS.stability}点から/引いていきます。/0点より/下には/なりません。`,
} as const satisfies Record<keyof typeof NANPURE_SCORE_MAXIMUMS, string>;

function formatDeduction(penalty: number): string {
  return `1回 −${penalty}点`;
}

function renderScoreRows(item: keyof typeof NANPURE_SCORE_MAXIMUMS) {
  switch (item) {
    case "accuracy":
      return (
        <HowToPlayScoreRow
          measure="ミス"
          deduction={formatDeduction(NANPURE_MISTAKE_PENALTY)}
          text={`答えと/違う/数字を/入れるたびに/数えます。/メモと/「${erase}」は/数えません。`}
          figure={
            <MistakeCountExamples
              examples={[
                {
                  figure: mistakeCountFlows.undo,
                  flow: `入れてから/「${undo}」で/取り消す`,
                },
                {
                  figure: mistakeCountFlows.replace,
                  flow: "入れてから/正しい数字に/入れ替える",
                },
              ]}
            />
          }
        />
      );
    case "speed":
      return (
        <>
          <HowToPlayScoreRow
            measure="基準時間"
            text={`レベルによらず/どの問題も/${speedFullScoreMinutes}分です。`}
          />
          <HowToPlayScoreRow
            measure="超えた時間"
            text={`${speedPenaltyIntervalMinutes}分に/満たなくても/${speedPenaltyIntervalMinutes}分と/数えます。`}
          />
        </>
      );
    case "stability":
      return (
        <>
          <HowToPlayScoreRow
            measure={undo}
            deduction={formatDeduction(NANPURE_UNDO_PENALTY)}
          />
          <HowToPlayScoreRow
            measure={restart}
            deduction={formatDeduction(NANPURE_RESTART_PENALTY)}
          />
          <HowToPlayScoreRow
            measure={`${replay}・/${startNewProblem}`}
            text="新しいプレイとして/時間も/回数も/0から/数え直します。"
          />
        </>
      );
  }
}

export function NanpureHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NanpureHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={nanpureGroundDesign}
      description="空いたマスに/1〜9の数字を/入れて/盤面を/完成させる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="どの行にも/1〜9が/1つずつ/入ります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={rowRuleExample} caption="unit" />
            }
          />
          <HowToPlayRule
            text="どの列にも/1〜9が/1つずつ/入ります。"
            arrangement={columnRuleExample.arrangement}
            examples={
              <TouchableExample example={columnRuleExample} caption="unit" />
            }
          />
          <HowToPlayRule
            text="太線で/区切った/ブロックにも/1〜9が/1つずつ/入ります。"
            arrangement={blockRuleExample.arrangement}
            examples={
              <TouchableExample example={blockRuleExample} caption="unit" />
            }
          />
          <HowToPlayRule
            text="最初からある数字は/変えられません。"
            arrangement="stacked"
            examples={
              <TouchableExample example={givenRuleExample} caption="given" />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="入れ方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/選んで/下の数字を/押します。"
                arrangement="stacked"
                examples={<TouchableExample example={enterOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="入れた数字は/別の数字を/押すと/変わります。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={replaceOperationExample} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="答えと/違う/数字は/入れると/すぐ/赤くなります。"
                arrangement="stacked"
                examples={<TouchableExample example={mistakeAssistExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="正しい所に/9つ/そろった数字は/下の数字を/押せなくなります。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={completedDigitAssistExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title={notes}>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`「${notes}」を/オンにして/数字を/押すと/小さく/書けます。/同じ数字を/もう一度/押すと/消えます。`}
                arrangement="stacked"
                examples={<TouchableExample example={notesOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="正しい数字を/入れると/同じ行・列・ブロックの/メモから/その数字が/消えます。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={notesClearedAssistExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="消し方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`「${erase}」で/選んだマスの/数字も/メモも/消します。`}
                arrangement="stacked"
                examples={<TouchableExample example={eraseOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span
                  aria-hidden="true"
                  inert
                  className="flex"
                  {...getPlaySceneAttributes(nanpureGroundDesign)}
                >
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/数字も/メモも/1つ前に/戻します。`}
              note={`時間・ミスは/そのままで/「${undo}」の回数が/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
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
