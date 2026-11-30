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
import type { SolitaireColumnRejection } from "@/games/solitaire/puzzle/rules";
import {
  SOLITAIRE_RETRACTED_MOVE_PENALTY,
  SOLITAIRE_SCORE_MAXIMUMS,
  SOLITAIRE_SPEED_FULL_SCORE_MS,
  SOLITAIRE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/solitaire/score";
import {
  emptyColumnExamples,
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

/** 列へ置けるかの判定の言葉。置いた後は、試した手の結果として「置けた」と言う。わけは置けないわけのうち、例が教えるものを `teaches` に渡す。 */
function createPlaceCaption(
  teaches: readonly SolitaireColumnRejection[],
): TouchableExampleCaption {
  return {
    kind: "verdict",
    labels: { allowed: "置ける", disallowed: "置けない" },
    movedLabels: { allowed: "置けた", disallowed: "置けない" },
    teaches,
  };
}

/** 組札へ運べるかの判定の言葉。運んだ後は、試した手の結果として「運べた」と言う。 */
const carryCaption = {
  kind: "verdict",
  labels: { allowed: "運べる", disallowed: "運べない" },
  movedLabels: { allowed: "運べた", disallowed: "運べない" },
  teaches: [],
} as const satisfies TouchableExampleCaption;

/** 対の2つの例を、左と右の別の盤面として並べるルール。 */
function renderPairRule(
  text: string,
  [left, right]: readonly [
    SolitaireHowToPlayExample,
    SolitaireHowToPlayExample,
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

/** 2つの違い（時間と回数を残して配り直すか、問題を変えるか）を言う。プレイ中のメニューにリセットは置かない。 */
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `配った直後の盤面に/戻します。/時間と/「${undo}」の回数は/戻りません。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

/** 結果画面と同じ順に、評価の項目を満点と並べる。 */
const scoreItems = Object.entries(SOLITAIRE_SCORE_MAXIMUMS) as [
  keyof typeof SOLITAIRE_SCORE_MAXIMUMS,
  number,
][];

const speedFullScoreMinutes = SOLITAIRE_SPEED_FULL_SCORE_MS / 60_000;

/** 点ごとの決まり方。安定性は満点から取り消した手1手ごとに引き、速さは基準時間を超えた分だけ下がる（score.ts）。 */
const scoreLeads = {
  stability: "取り消した手/1手ごとに/満点から/下がります。",
  speed: `基準時間/以内なら/満点です。/超えると/少しずつ/下がります。/基準時間の${SOLITAIRE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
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
      description="札を/マークごとに/AからKまで/組札に/積み上げる/パズルです。/列の札は/はじめから/すべて/表を/向いています。"
      goal={<GoalPlayback />}
      onClose={onClose}
      rules={
        <>
          <HowToPlayRule
            text="列の/いちばん手前の札には/数が/1つ小さく/色の違う札を/置けます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={stackDestinationExample}
                caption={{ kind: "columns" }}
              />
            }
          />
          {renderPairRule(
            "数が/1つずつ/小さく/色が/交互に/続く並びは/途中の札から/手前まで/まとめて/動かせます。/動く枚数は/置く所で/変わります。",
            runAmountExamples,
            { kind: "amount" },
          )}
          {renderPairRule(
            "空いた列には/Kか/Kから始まる/並びだけを/置けます。/いちばん奥の/Kは/空いた列へ/動かせません。",
            emptyColumnExamples,
            createPlaceCaption(["not-king", "bottom-king"]),
          )}
          {renderPairRule(
            "組札へは/マークごとに/Aから/数の順に/運びます。",
            foundationOrderExamples,
            carryCaption,
          )}
          {renderPairRule(
            "組札の/いちばん上の札は/列へも/置けます。",
            foundationReturnExamples,
            createPlaceCaption([]),
          )}
          <HowToPlayRule
            text="山札を/押すと/1枚めくれて/捨て札に/重なります。/捨て札は/いちばん上の札だけ/動かせます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={stockDrawExample}
                caption={{ kind: "events" }}
              />
            }
          />
          <HowToPlayRule
            text="空になった/山札を/押すと/捨て札が/山札に/戻ります。/何周でも/同じ順で/めくれます。"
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
                text="動かす札を/押して選んでから/置く所を/押します。/選んだ札を/もう一度押すと/選ぶのを/やめられます。"
                arrangement="stacked"
                examples={<TouchableExample example={moveOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="札を/選んでいる間に/山札を押すと/選ぶのを/やめて/1枚めくります。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={stockWhileSelectedExample} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="組札へは/どれを押しても/同じマークの/組札に/運べます。"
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
                text={`どう動かしても/これ以上/組札へ/運べなくなると/出ます。/「${undo}」で/手を/取り消せば/続けられます。`}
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
