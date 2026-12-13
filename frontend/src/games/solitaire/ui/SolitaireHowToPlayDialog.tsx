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
import pictogramSvg from "@/games/solitaire/assets/pictogram.svg?raw";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import {
  SOLITAIRE_RETRACTED_MOVE_PENALTY,
  SOLITAIRE_SCORE_MAXIMUMS,
  SOLITAIRE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/solitaire/score";
import {
  emptyColumnExamples,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  foundationRunExample,
  moveOperationExample,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
  stockWhileSelectedExample,
  wasteTopExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/GoalPlayback";
import { RetractionFlows } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/RetractionFlows";
import { StuckNoticeFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/StuckNoticeFigure";
import {
  TouchableExample,
  type TouchableExampleCaption,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample";
import { SOLITAIRE_RETRACTED_MOVE_LABEL } from "@/games/solitaire/ui/score-vocabulary";
import { SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/solitaire/ui/stuck-notice";

type SolitaireHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: SOLITAIRE_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const returnCaption = {
  kind: "verdict",
  labels: { allowed: "置ける", disallowed: "置けない" },
  movedLabels: { allowed: "置けた", disallowed: "置けない" },
  teaches: [],
} as const satisfies TouchableExampleCaption;

const carryCaption = {
  kind: "verdict",
  labels: { allowed: "運べる", disallowed: "運べない" },
  movedLabels: { allowed: "運べた", disallowed: "運べない" },
  teaches: ["rank"],
} as const satisfies TouchableExampleCaption;

const emptyColumnCaption = {
  kind: "verdict",
  labels: { allowed: "置ける", disallowed: "置けない" },
  movedLabels: { allowed: "置けた", disallowed: "置けない" },
  teaches: ["bottom-king"],
} as const satisfies TouchableExampleCaption;

function renderPairRule(
  { text, note }: { text: string; note?: string },
  [left, right]: readonly [
    SolitaireHowToPlayExample,
    SolitaireHowToPlayExample,
  ],
  caption: TouchableExampleCaption,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      examples={
        <>
          <TouchableExample example={left} caption={caption} />
          <TouchableExample example={right} caption={caption} />
        </>
      }
    />
  );
}

function renderSingleRule(
  { text, note }: { text: string; note?: string },
  example: SolitaireHowToPlayExample,
  caption?: TouchableExampleCaption,
  headingLevel?: 4,
) {
  return (
    <HowToPlayRule
      headingLevel={headingLevel}
      text={text}
      note={note}
      arrangement="stacked"
      examples={<TouchableExample example={example} caption={caption} />}
    />
  );
}

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `配ったときの盤面に/戻します。/時間と/${SOLITAIRE_RETRACTED_MOVE_LABEL}の数は/0に/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間と/${SOLITAIRE_RETRACTED_MOVE_LABEL}の数は/0に/なります。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルのほかの問題に/変えます。",
  },
];

const scoreItems = Object.entries(SOLITAIRE_SCORE_MAXIMUMS) as [
  keyof typeof SOLITAIRE_SCORE_MAXIMUMS,
  number,
][];

const stabilityZeroScoreMoveCount = Math.ceil(
  SOLITAIRE_SCORE_MAXIMUMS.stability / SOLITAIRE_RETRACTED_MOVE_PENALTY,
);

const scoreLeads = {
  stability: `満点から/引いていきます。/${stabilityZeroScoreMoveCount}手/取り消すと/0点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/少しずつ/下がります。/基準時間の${SOLITAIRE_SPEED_ZERO_SCORE_RATIO}倍に/なると/0点です。`,
} as const satisfies Record<keyof typeof SOLITAIRE_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof SOLITAIRE_SCORE_MAXIMUMS) {
  switch (item) {
    case "stability":
      return (
        <HowToPlayScoreRow
          measure={SOLITAIRE_RETRACTED_MOVE_LABEL}
          deduction={`1手 −${SOLITAIRE_RETRACTED_MOVE_PENALTY}点`}
          text={`「${undo}」で/取り消した手と/「${restart}」で/なくなった手を/数えます。/山札を/押した手は/取り消しても/数えません。`}
          figure={<RetractionFlows />}
        />
      );
    case "speed":
      return (
        <HowToPlayScoreRow
          measure="基準時間"
          text="札を/組札へ/運ぶほかに/動かす手が/多い問題ほど/長くなります。"
        />
      );
  }
}

export function SolitaireHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: SolitaireHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="札を/マークごとに/AからKまで/右上の組札に/積み上げる/パズルです。/札は/下に並ぶ/7つの列と/左上の山札に/配ってあります。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderSingleRule(
            {
              text: "列のいちばん手前の札には/数が/1つ小さくて/色が違う札を/置けます。",
            },
            stackDestinationExample,
            { kind: "columns" },
          )}
          {renderPairRule(
            {
              text: "数が/1つずつ/小さくなって/色が/交互に/変わる並びは/まとめて/動かせます。",
              note: "選んだ並びのうち/押した列に/置ける札から/いちばん手前までが/動きます。",
            },
            runAmountExamples,
            { kind: "amount" },
          )}
          { }
          {renderPairRule(
            {
              text: "空いた列には/Kか/Kから/始まる並びを/置けます。",
              note: "列のいちばん奥にある/Kは/空いた列に/置けません。",
            },
            emptyColumnExamples,
            emptyColumnCaption,
          )}
          {renderPairRule(
            { text: "マークごとに/Aから/順に/組札へ/運べます。" },
            foundationOrderExamples,
            carryCaption,
          )}
          {renderPairRule(
            {
              text: "列と/捨て札からだけでなく/組札のいちばん上からも/札を/列に/置けます。",
            },
            foundationReturnExamples,
            returnCaption,
          )}
          {renderSingleRule(
            {
              text: "山札を/押すと/1枚めくれて/右隣の捨て札に/重なります。",
            },
            stockDrawExample,
            { kind: "events" },
          )}
          {renderSingleRule(
            { text: "捨て札は/いちばん上の札だけ/動かせます。" },
            wasteTopExample,
            { kind: "events" },
          )}
          {renderSingleRule(
            {
              text: "空の山札を/押すと/捨て札が/山札に/戻ります。",
              note: "何度/山札に/戻っても/札は/同じ順に/めくれます。",
            },
            stockRecycleExample,
            { kind: "events" },
          )}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="動かし方">
            <li>
              {renderSingleRule(
                {
                  text: "動かす札を/押して選んでから/置く列か/運ぶ組札を/押します。",
                  note: "選ぶのを/やめるときは/選んだ札を/もう一度/押します。",
                },
                moveOperationExample,
                undefined,
                4,
              )}
            </li>
            <li>
              {renderSingleRule(
                {
                  text: "札を/選んでいても/山札を/押すと/1枚めくれます。",
                  note: "めくると/選んだ札の枠が/消えるので/動かす札を/もう一度/選びます。",
                },
                stockWhileSelectedExample,
                undefined,
                4,
              )}
            </li>
            <li>
              {renderSingleRule(
                {
                  text: "選んだ札と/マークが/違う組札を/押しても/同じマークの組札へ/運べます。",
                },
                foundationPressExample,
                undefined,
                4,
              )}
            </li>
            <li>
              {renderSingleRule(
                {
                  text: "並びを/選んで/組札を/押すと/いちばん手前の札だけを/運べます。",
                },
                foundationRunExample,
                undefined,
                4,
              )}
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/最後の1手を/取り消します。/札を動かした手だけでなく/山札を押した手も/取り消せます。`}
              note={`時間は/戻りません。/札を/動かした手を/取り消すと/${SOLITAIRE_RETRACTED_MOVE_LABEL}の数が/1つ/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          { }
          <HowToPlaySection
            title={SOLITAIRE_STUCK_NOTICE_LABEL}
            lead={`どう動かしても/もう/組札へ/運べないと/分かったら/盤面の下に/「${SOLITAIRE_STUCK_NOTICE_LABEL}」と/出ます。/「${undo}」で/何手か/取り消すか/「${restart}」を/押すと/続けられます。`}
          >
            { }
            <li>
              <StuckNoticeFigure />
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
