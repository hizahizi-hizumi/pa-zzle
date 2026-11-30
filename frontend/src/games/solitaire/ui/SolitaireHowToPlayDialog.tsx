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
  PLAY_OPERATION_PHRASES,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import pictogramSvg from "@/games/solitaire/assets/pictogram.svg?raw";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import { SOLITAIRE_CARD_COUNT } from "@/games/solitaire/puzzle/card";
import { SOLITAIRE_COLUMN_COUNT } from "@/games/solitaire/puzzle/state";
import {
  SOLITAIRE_RETRACTED_MOVE_PENALTY,
  SOLITAIRE_SCORE_MAXIMUMS,
  SOLITAIRE_SPEED_FULL_SCORE_MS,
  SOLITAIRE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/solitaire/score";
import {
  emptyColumnExample,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  moveOperationExample,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
  stockWhileSelectedExample,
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
};

const game = { name: SOLITAIRE_DISPLAY_NAME, pictogramSvg };

const { undo } = PLAY_OPERATION_LABELS;

/**
 * 組札から列へ置けるかの判定の言葉。置いた後は、試した手の結果として「置けた」と言う。置けないわけ（同じ色）は列に重ねるルールの
 * わけなので、例が教えるわけには入れず、別のルールで弾かれたわけとして添える。
 */
const returnCaption = {
  kind: "verdict",
  labels: { allowed: "置ける", disallowed: "置けない" },
  movedLabels: { allowed: "置けた", disallowed: "置けない" },
  teaches: [],
} as const satisfies TouchableExampleCaption;

/** 組札へ運べるかの判定の言葉。運んだ後は、試した手の結果として「運べた」と言う。運べないわけ（数違い）は、例が教える数の順のわけ。 */
const carryCaption = {
  kind: "verdict",
  labels: { allowed: "運べる", disallowed: "運べない" },
  movedLabels: { allowed: "運べた", disallowed: "運べない" },
  teaches: ["rank"],
} as const satisfies TouchableExampleCaption;

/** 対の2つの例を、左と右の別の盤面として並べるルール。 */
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

function ignoreFigurePress() {}

/**
 * 2つの違い（時間と回数を残して配り直すか、問題を変えて数え直すか）を言う。プレイ中のメニューにリセットは置かないので、
 * 時間と回数を数え直すのは別の問題だけになる。
 */
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `配ったときの盤面に/戻します。/時間と/「${undo}」の回数は/そのままです。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: `同じレベルのほかの問題に/変えます。/時間と/「${undo}」の回数は/0から/数え直します。`,
  },
];

/** 配ったときに列に並べる札（左から1枚〜7枚）と、残りの山札の枚数。 */
const dealtColumnCardCount =
  (SOLITAIRE_COLUMN_COUNT * (SOLITAIRE_COLUMN_COUNT + 1)) / 2;
const dealtStockCardCount = SOLITAIRE_CARD_COUNT - dealtColumnCardCount;

/** 結果画面と同じ順に、評価の項目を満点と並べる。 */
const scoreItems = Object.entries(SOLITAIRE_SCORE_MAXIMUMS) as [
  keyof typeof SOLITAIRE_SCORE_MAXIMUMS,
  number,
][];

const speedFullScoreMinutes = SOLITAIRE_SPEED_FULL_SCORE_MS / 60_000;

/** 安定性が0点になる、取り消した手の数。安定性は0点より下がらない（score.ts）。 */
const stabilityZeroScoreMoveCount = Math.ceil(
  SOLITAIRE_SCORE_MAXIMUMS.stability / SOLITAIRE_RETRACTED_MOVE_PENALTY,
);

/** 点ごとの決まり方。安定性は満点から取り消した手1手ごとに引き、速さは基準時間を超えた分だけ下がる（score.ts）。 */
const scoreLeads = {
  stability: `1手/取り消すごとに/満点から/下がります。/${stabilityZeroScoreMoveCount}手/取り消すと/0点です。`,
  speed: `基準時間/以内なら/満点です。/超えると/少しずつ/下がります。/基準時間の${SOLITAIRE_SPEED_ZERO_SCORE_RATIO}倍に/なると/0点です。`,
} as const satisfies Record<keyof typeof SOLITAIRE_SCORE_MAXIMUMS, string>;

/** 点ごとに数えるものを、結果画面の採点基準と同じ呼び名で並べる。 */
function renderScoreRows(item: keyof typeof SOLITAIRE_SCORE_MAXIMUMS) {
  switch (item) {
    case "stability":
      return (
        <HowToPlayScoreRow
          measure={SOLITAIRE_RETRACTED_MOVE_LABEL}
          deduction={`1手 −${SOLITAIRE_RETRACTED_MOVE_PENALTY}点`}
          text={`「${PLAY_OPERATION_PHRASES.undo}」で/取り消した手と/「${PLAY_OPERATION_PHRASES.restart}」で/なくなった手を/数えます。/山札を/押した手は/数えません。`}
          figure={<RetractionFlows />}
        />
      );
    case "speed":
      return (
        <HowToPlayScoreRow
          measure="基準時間"
          deduction={`${speedFullScoreMinutes}分`}
          text="どの問題も/同じです。"
        />
      );
  }
}

/**
 * 遊び方。ルール・操作・採点のタブで、本番と同じ札の触れる例と話し言葉の一文を並べる。
 * ルールの例は、本番の盤面と同じく選び・札を移し・当てて戻し、置けるかの判定や動く枚数を、本番の判定から求めて添える。
 */
export function SolitaireHowToPlayDialog({
  open,
  onClose,
}: SolitaireHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description={`札を/マークごとに/AからKまで/組札に/積み上げる/パズルです。/${SOLITAIRE_COLUMN_COUNT}つの列には/左から/1枚〜${SOLITAIRE_COLUMN_COUNT}枚の札が/すべて/表を向いて/並んでいます。/残りの${dealtStockCardCount}枚は/山札に/重ねてあります。`}
      goal={<GoalPlayback />}
      onClose={onClose}
      rules={
        <>
          <HowToPlayRule
            text="列のいちばん手前の札には/数が/1つ小さくて/色の違う札を/置けます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={stackDestinationExample}
                caption={{ kind: "columns" }}
              />
            }
          />
          {renderPairRule(
            {
              text: "数が/1つずつ/小さくなって/色が/交互に/続く並びは/まとめて/動かせます。",
              note: "置ける札から/手前までが/動きます。",
            },
            runAmountExamples,
            { kind: "amount" },
          )}
          <HowToPlayRule
            text="空いた列には/Kから/置けます。"
            note="列のいちばん奥にある/Kは/空いた列へ/動かせません。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={emptyColumnExample}
                caption={{ kind: "sources" }}
              />
            }
          />
          {renderPairRule(
            { text: "札は/マークごとに/Aから/順に/組札へ/運べます。" },
            foundationOrderExamples,
            carryCaption,
          )}
          {renderPairRule(
            { text: "組札のいちばん上の札も/列に/置けます。" },
            foundationReturnExamples,
            returnCaption,
          )}
          <HowToPlayRule
            text="山札を/押すと/1枚めくれて/捨て札に/重なります。"
            note="捨て札は/いちばん上の札だけ/動かせます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={stockDrawExample}
                caption={{ kind: "events" }}
              />
            }
          />
          <HowToPlayRule
            text="空になった/山札を/押すと/捨て札が/山札に/戻ります。"
            note="何周でも/同じ順で/めくれます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={stockRecycleExample}
                caption={{ kind: "events" }}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="動かし方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="動かす札を/押して選んでから/置く所を/押します。"
                note="選び直すときは/選んだ札を/もう一度/押します。"
                arrangement="stacked"
                examples={<TouchableExample example={moveOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="札を/選んでいても/山札を/押せます。"
                note="そのあと/動かす札を/選び直します。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={stockWhileSelectedExample} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="4つの組札のどれを押しても/同じマークの組札へ/運べます。"
                note="並びを/選んでいても/組札へは/いちばん手前の1枚だけを/運びます。"
                arrangement="stacked"
                examples={<TouchableExample example={foundationPressExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                // 本番の待ったのボタンそのままの、押しても何も起きない静止の図。
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/最後の1手を/取り消します。/山札を/押した手も/取り消せます。`}
              note={`「${undo}」の回数が/1つ/増えます。/時間は/戻りません。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          {/* 見出しは、プレイ画面の知らせの言葉にそろえる。 */}
          <HowToPlaySection title={SOLITAIRE_STUCK_NOTICE_LABEL}>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="どう動かしても/組札へ/運べなくなると/この知らせが/出ます。"
                note={`「${undo}」で/取り消せば/続けられます。`}
                arrangement="stacked"
                examples={<StuckNoticeFigure />}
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
