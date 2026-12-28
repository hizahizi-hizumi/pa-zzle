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
  renderHeaderCounts,
  renderReturnedLights,
  renderSolvedVerdict,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/example-captions";
import {
  countReadingExample,
  headerCountExample,
  holeRuleExamples,
  type LightsOffCountedExample,
  type LightsOffHowToPlayExample,
  overlapReadingExample,
  pressOperationExample,
  solvedRuleExamples,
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
    text: "同じレベルの/別の問題に/変えます。",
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
const readingCount = describeLightsOffMinimumPressCount(
  countReadingExample.minimumPressCount,
);

const reading = (
  <HowToPlaySection title="解き方のコツ">
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="押した形が/重なると/2回変わった明かりは/元に/戻ります。"
        note="消えているマスも/押すマスを/探す/手がかりに/なります。"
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
        text={`明かりの/まとまりが/1つでも/「${readingCount}」なら/2マスを/押した形が/くっついています。`}
        note="画面の上の数より/まとまりが/少ないときは/どこかで/押した形が/重なっているか/くっついています。"
        arrangement="stacked"
        examples={renderCountedExample(countReadingExample)}
      />
    </li>
  </HowToPlaySection>
);

const scoreItems = Object.entries(LIGHTS_OFF_SCORE_MAXIMUMS) as [
  keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${LIGHTS_OFF_SCORE_MAXIMUMS.accuracy}点から/${LIGHTS_OFF_REMOVED_MARK_LABEL}と/${LIGHTS_OFF_EXTRA_MARK_LABEL}の分を/引きます。/0点より/低くは/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <>
      <HowToPlayScoreRow
        measure={LIGHTS_OFF_REMOVED_MARK_LABEL}
        deduction={`1個 −${LIGHTS_OFF_REMOVED_MARK_PENALTY}点`}
        text={`印を/付けて/ほかのマスを/押した後に/その印を/消すと/1個と/数えます。/付けてすぐに/消した印は/数えません。/「${restart}」では/付いていた印を/全部/数えます。`}
        figure={<RemovalCountFlows />}
      />
      <HowToPlayScoreRow
        measure={LIGHTS_OFF_EXTRA_MARK_LABEL}
        deduction={`1個 −${LIGHTS_OFF_EXTRA_MARK_PENALTY}点`}
        text="全部/消えたときの/印の数が/いちばん少ない数より/多い分を/数えます。"
      />
      <HowToPlayScoreRow
        measure={`「${restart}」`}
        text="戻した回数では/点は/下がりません。"
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="押すマスが/多い問題ほど/長くなります。/頭の中で/確かめるマスが/多い問題も/長くなります。"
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
            text="マスを/押すと/そのマスと/上下左右の/明かりが/入れ替わります。"
            note="点いている明かりは/消えます。/消えている明かりは/点きます。/盤面の端では/変わるマスが/少なくなります。"
            examples={renderChangeExamples(toggleRuleExamples)}
          />
          <HowToPlayRule
            text="明かりが/全部/消えたら/完成です。"
            note="押す順番と/印の数は/問いません。"
            examples={solvedRuleExamples.map((example) => (
              <TouchableExample
                key={example.hintCellIndices.join()}
                example={example}
                renderCaption={renderSolvedVerdict}
              />
            ))}
          />
          <HowToPlayRule
            text="隣に/マスの無い所が/あるときは/残りのマスだけが/入れ替わります。"
            note="マスの無い所は/押しても/変わりません。/難しいレベルの/盤面に/あります。"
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
                text="マスを/押すと/印が/付きます。/もう一度/押すと/印が/消えて/明かりも/押す前に/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={pressOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="画面の上の数"
            lead={`「${LIGHTS_OFF_MARKED_CELL_LABEL}」は/印の付いているマスの/数です。`}
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`「${headerCount}」は/全部/消すのに/押すマスの/いちばん少ない数です。`}
                note="いちばん少ない数は/問題ごとに/変わります。/それより/多く/押しても/完成できます。"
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
