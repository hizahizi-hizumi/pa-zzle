import type { ReactNode } from "react";
import type { HowToPlayExampleArrangement } from "@/components/HowToPlayExamplePanel";
import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import type { HowToPlayDialogControl } from "@/components/how-to-play-dialog-control";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import {
  calculateHakoiriMusumePlayScore,
  HAKOIRI_MUSUME_SCORE_MAXIMUMS,
  HAKOIRI_MUSUME_SPEED_ZERO_SCORE_RATIO,
} from "@/games/hakoiri-musume/score";
import { HakoiriMusumeGround } from "@/games/hakoiri-musume/ui/HakoiriMusumeGround";
import {
  bendRuleExample,
  exitRuleExamples,
  goalRuleExamples,
  type HakoiriMusumeHowToPlayExample,
  slideRuleExample,
  traceOperationExample,
  turnOperationExample,
  twoTargetsRuleExample,
  wallRuleExample,
  widthRuleExamples,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/GoalPlayback";
import { MoveCountExamples } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/MoveCountExamples";
import { TouchableExample } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/TouchableExample";
import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";
import { hakoiriMusumePictogram } from "@/games/hakoiri-musume/ui/hakoiri-musume-pictogram";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

const game = {
  name: HAKOIRI_MUSUME_DISPLAY_NAME,
  pictogram: hakoiriMusumePictogram,
};

const { undo, restart } = PLAY_OPERATION_LABELS;

const downLabels = {
  allowed: "下へ動かせる",
  done: "下へ動かせた",
  disallowed: "下へ動かせない",
};

const exitLabels = {
  allowed: "出られる",
  done: "完成",
  disallowed: "出られない",
};

function renderRule(
  text: string,
  examples: ReactNode,
  layout: {
    arrangement?: HowToPlayExampleArrangement;
    headingLevel?: 3 | 4;
  } = {},
) {
  return (
    <HowToPlayRule
      text={text}
      headingLevel={layout.headingLevel}
      arrangement={layout.arrangement}
      ground={<HakoiriMusumeGround />}
      examples={examples}
    />
  );
}

function renderOperation(
  text: string,
  example: HakoiriMusumeHowToPlayExample,
  note?: string,
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        ground={<HakoiriMusumeGround />}
        examples={<TouchableExample example={example} />}
      />
    </li>
  );
}

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "盤面だけを/最初の並びに/戻します。/時間と手数は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間と手数も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "次の駒を/選びます。" },
  {
    keys: ["↑", "↓", "←", "→"],
    description: "選んだ駒を/矢印の向きへ/1マス/動かします。",
  },
];

const scoreItems = Object.entries(HAKOIRI_MUSUME_SCORE_MAXIMUMS) as [
  keyof typeof HAKOIRI_MUSUME_SCORE_MAXIMUMS,
  number,
][];

/** 最短の手数は、レベル1の問題でよくある数。 */
const efficiencyExample = { optimalMoveCount: 10, moveCount: 20 } as const;

const efficiencyExampleScore = calculateHakoiriMusumePlayScore({
  ...efficiencyExample,
  elapsedMs: 0,
  preparationLength: 0,
}).breakdown.efficiency;

/** 問題集のレベル1の、いちばん短い基準時間と長い基準時間。 */
const easiestLevelSpeedSeconds = { shortest: 35, longest: 75 } as const;

const scoreLeads = {
  efficiency: `手数が/最短なら/満点です。/増えるほど/点が/下がります。/最短${efficiencyExample.optimalMoveCount}手で/解ける問題を/${efficiencyExample.moveCount}手で/解くと/${efficiencyExampleScore}点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/だんだん/点が/下がります。/基準時間の${HAKOIRI_MUSUME_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof HAKOIRI_MUSUME_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof HAKOIRI_MUSUME_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text={`解くまでの手数が/多い問題ほど/長く/なります。/レベル1の問題では/${easiestLevelSpeedSeconds.shortest}秒から/${easiestLevelSpeedSeconds.longest}秒です。`}
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure="手数"
        text="駒を/1つ動かすと/何マスでも/1手です。/同じ駒を/続けて/動かすなら/途中で/指を離しても/1手です。"
        figure={<MoveCountExamples />}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="押すこと自体では/点は/下がりません。/取り消した手も/盤面を/戻す前の手も/手数に/残るので/その分は/点が/下がります。"
      />
    </>
  );
}

export function HakoiriMusumeHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: HowToPlayDialogControl) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={hakoiriMusumeGroundDesign}
      description="ほかの駒を/どかして/娘を/出口の前まで/運ぶ/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            "駒を/縦にも/横にも/空いたマスへ/動かせます。/ほかの駒が/あるマスへは/動かせません。",
            <TouchableExample caption="marks" example={slideRuleExample} />,
            { arrangement: "stacked" },
          )}
          {renderRule(
            "大きな駒は/動かす先のマスが/すべて/空いていれば/動かせます。",
            widthRuleExamples.map((example) => (
              <TouchableExample
                key={example.pieces.length}
                caption="verdict"
                example={example}
                labels={downLabels}
              />
            )),
          )}
          {renderRule(
            "娘を/出口の前まで/運ぶと/娘が/外へ出て/完成です。/ほかの駒は/外へ/出られません。",
            goalRuleExamples.map((example) => (
              <TouchableExample
                key={example.pieces.length}
                caption="verdict"
                example={example}
                labels={exitLabels}
              />
            )),
          )}
          <HowToPlaySection title="一部の問題に出るもの">
            <li>
              {renderRule(
                "箱の中に/ふちと同じ色の壁が/ある問題も/あります。/壁のマスへは/駒を/動かせません。",
                <TouchableExample caption="marks" example={wallRuleExample} />,
                { arrangement: "stacked", headingLevel: 4 },
              )}
            </li>
            <li>
              {renderRule(
                "L字の駒のへこんだ所が/空いていれば/そこへ/ほかの駒を/動かせます。",
                <TouchableExample caption="marks" example={bendRuleExample} />,
                { arrangement: "stacked", headingLevel: 4 },
              )}
            </li>
            <li>
              {renderRule(
                "出口の場所と/娘の形は/問題によって/変わります。",
                <>
                  <TouchableExample
                    caption="event"
                    example={exitRuleExamples[0]}
                    labels={{ allowed: "右へ出る", done: "右へ出た" }}
                  />
                  <TouchableExample
                    caption="event"
                    example={exitRuleExamples[1]}
                    labels={{ allowed: "下へ出る", done: "下へ出た" }}
                  />
                </>,
                { headingLevel: 4 },
              )}
            </li>
            <li>
              {renderRule(
                "娘が/2人いるときは/姉も妹も/自分と同じ色の出口の前まで/運びます。/2人とも/出口の前に/着くと/完成です。",
                <TouchableExample
                  caption="arrivals"
                  example={twoTargetsRuleExample}
                />,
                { arrangement: "stacked", headingLevel: 4 },
              )}
            </li>
          </HowToPlaySection>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="動かし方">
            {renderOperation(
              "駒を/押さえたまま/動かしたい方へ/なぞって/動かします。",
              traceOperationExample,
              "駒を/動かしたい方へ/軽く/はじくと/1マスだけ/動きます。",
            )}
            {renderOperation(
              "なぞる途中で/向きを/変えると/駒も/曲がって/進みます。",
              turnOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span
                  aria-hidden="true"
                  inert
                  className="flex"
                  {...getPlaySceneAttributes(hakoiriMusumeGroundDesign)}
                >
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/最後の1手を/取り消せます。`}
              note="時間と手数は/戻りません。"
            />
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
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}
