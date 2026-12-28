import type { ReactNode } from "react";

import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import {
  LIGHTS_OFF_EXTRA_MARK_PENALTY,
  LIGHTS_OFF_REMOVED_MARK_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
  LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
} from "@/games/lights-off/score";
import {
  type LightsOffArrowKeyMove,
  lightsOffArrowKeys,
} from "@/games/lights-off/ui/board/keyboard-input";
import {
  renderChangedCells,
  renderCornerChanges,
  renderHeaderCounts,
  renderReturnedLights,
  renderSolvedVerdict,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/example-captions";
import {
  cornerReadingExample,
  headerCountExample,
  holeRuleExamples,
  type LightsOffCountedExample,
  type LightsOffHowToPlayExample,
  misleadingCrossExample,
  overlapReadingExample,
  pressOperationExample,
  solvedRuleExample,
  toggleRuleExamples,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/GoalPlayback";
import { RemovalCountFlows } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/RemovalCountFlows";
import { TouchableExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";
import { lightsOffGameIdentity } from "@/games/lights-off/ui/lights-off-game-identity";
import {
  describeLightsOffMinimumPressCount,
  LIGHTS_OFF_EXTRA_MARK_LABEL,
  LIGHTS_OFF_MARKED_CELL_LABEL,
  LIGHTS_OFF_REMOVED_MARK_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type LightsOffHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "印を/全部/消して/最初の盤面に/戻します。/時間は/戻りません。",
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

const arrowKeyLabels = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
} as const satisfies Record<LightsOffArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: lightsOffArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  { keys: ["Enter", "Space"], description: "選んだマスを/押します。" },
];

function renderChangeExamples(examples: readonly LightsOffHowToPlayExample[]) {
  return examples.map((example, index) => (
    <TouchableExample
      // biome-ignore lint/suspicious/noArrayIndexKey: 見比べる例は、並び順そのものが識別になる
      key={index}
      example={example}
      renderCaption={(state) => renderChangedCells(example, state)}
    />
  ));
}

function renderCountedExample(example: LightsOffCountedExample) {
  return (
    <TouchableExample
      example={example}
      renderCaption={(state) => renderHeaderCounts(example, state)}
    />
  );
}

const headerCount = describeLightsOffMinimumPressCount(
  headerCountExample.minimumPressCount,
);

const reading = (
  <HowToPlaySection title="解き方のコツ">
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="押して/変わる十字が/2つ/重なると/重なった所は/2回/変わって/元に/戻ります。"
        note="隣り合う2マスを/押すと/その2マスが/消えた/輪の形に/なります。/斜めの2マスや/間を1マス空けた2マスでも/重なります。"
        arrangement="stacked"
        examples={
          <TouchableExample
            example={overlapReadingExample}
            renderCaption={(state) =>
              renderReturnedLights(overlapReadingExample, state)
            }
          />
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="明かりが/十字に/見えても/その真ん中を/押すとは/限りません。"
        note="真ん中を/押す前に/角や端の明かりから/確かめます。"
        arrangement="stacked"
        examples={
          <TouchableExample
            example={misleadingCrossExample}
            renderCaption={renderSolvedVerdict}
          />
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="押すマスは/角から/考えると/決めやすく/なります。"
        note="角の明かりは/角のマスか/隣の2マスを/押したときだけ/変わります。/最初の盤面で/角が/消えていれば/3マスのどれも/押さないか/2マスだけ/押します。/点いていれば/1マスだけか/3マス全部を/押します。"
        arrangement="stacked"
        examples={
          <TouchableExample
            example={cornerReadingExample}
            renderCaption={(state) =>
              renderCornerChanges(cornerReadingExample.cornerCellIndex, state)
            }
          />
        }
      />
    </li>
  </HowToPlaySection>
);

const scoreItems = Object.entries(LIGHTS_OFF_SCORE_MAXIMUMS) as [
  keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${LIGHTS_OFF_REMOVED_MARK_LABEL}や/${LIGHTS_OFF_EXTRA_MARK_LABEL}が/あると/${LIGHTS_OFF_SCORE_MAXIMUMS.accuracy}点から/下がります。/0点より/低くは/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <>
      <HowToPlayScoreRow
        measure={LIGHTS_OFF_REMOVED_MARK_LABEL}
        deduction={`1個 −${LIGHTS_OFF_REMOVED_MARK_PENALTY}点`}
        text="印を/付けて/ほかのマスを/押してから/その印を/消すと/1個と/数えます。/ほかのマスを/押す前に/消した印と/消して/すぐ/付け直した印は/数えません。"
        figure={<RemovalCountFlows />}
      />
      <HowToPlayScoreRow
        measure={LIGHTS_OFF_EXTRA_MARK_LABEL}
        deduction={`1個 −${LIGHTS_OFF_EXTRA_MARK_PENALTY}点`}
        text="全部/消えたときの/印が/「〇マスで消える」の数より/多ければ/多い分だけ/数えます。"
      />
      <HowToPlayScoreRow
        measure={`「${restart}」`}
        text={`最後に/付けた印も/含めて/付いていた印を/全部/${LIGHTS_OFF_REMOVED_MARK_LABEL}に/数えます。/それ以外に/点は/下がりません。`}
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="押すマスが/多い問題ほど/長くなります。/押すマスを/決めるまでに/頭の中で/確かめるマスが/多い問題も/長くなります。"
    />
  ),
} as const satisfies Record<keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS, ReactNode>;

export function LightsOffHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: LightsOffHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={lightsOffGameIdentity}
      description="マスを/押して/明かりを/全部/消す/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="マスを/押すと/そのマスと/上下左右の明かりが/変わります。"
            note="点いている明かりは/消えます。/消えている明かりは/点きます。"
            examples={renderChangeExamples(toggleRuleExamples)}
          />
          <HowToPlayRule
            text="明かりが/全部/消えたら/完成です。"
            note="押す順番も/押す数も/決まっていません。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={solvedRuleExample}
                renderCaption={renderSolvedVerdict}
              />
            }
          />
          <HowToPlayRule
            text="上下左右に/マスの無い所が/あっても/押したマスと/残りのマスの明かりは/変わります。"
            note="マスの無い所は/押しても/何も/起きません。/難しいレベルの盤面に/出てきます。"
            examples={renderChangeExamples(holeRuleExamples)}
          />
          {reading}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="押し方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/押すと/明かりが/変わって/印が/付きます。/もう一度/押すと/明かりが/元に/戻って/印も/消えます。"
                arrangement="stacked"
                examples={<TouchableExample example={pressOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="画面の上の数"
            lead={`「${LIGHTS_OFF_MARKED_CELL_LABEL}」には/今/印が付いているマスの数が/出ます。`}
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`「${headerCount}」と/出ている問題は/うまく/押せば/${headerCountExample.minimumPressCount}マスだけで/全部/消せます。`}
                note={`「${headerCount}」の数は/最初の盤面で/決まるので/押しても/減りません。/この数より/多く/押しても/完成できます。`}
                arrangement="stacked"
                examples={renderCountedExample(headerCountExample)}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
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
          {scoreRows[item]}
        </HowToPlaySection>
      ))}
    />
  );
}
