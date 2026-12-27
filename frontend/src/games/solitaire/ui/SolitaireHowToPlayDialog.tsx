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
  stockPreviewExample,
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
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";
import { solitairePictogram } from "@/games/solitaire/ui/solitaire-pictogram";
import { SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/solitaire/ui/stuck-notice";

type SolitaireHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  /** 遊び方を閉じてチュートリアルを開く。開いた画面が渡す。 */
  onOpenTutorial?: () => void;
};

const game = { name: SOLITAIRE_DISPLAY_NAME, pictogram: solitairePictogram };

const { undo, restart } = PLAY_OPERATION_LABELS;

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

/** 空いた列へ置けるかの判定の言葉。置けないわけのうち、例が教えるのは言い足しの奥の K。 */
const emptyColumnCaption = {
  kind: "verdict",
  labels: { allowed: "置ける", disallowed: "置けない" },
  movedLabels: { allowed: "置けた", disallowed: "置けない" },
  teaches: ["bottom-king"],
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

/** 1つの盤面の例を、一文の下に置くルール。 */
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

/**
 * やり直しの操作ごとに、何をするかと、時間と取り消した手の数がどうなるかを言う。盤面を戻すは同じプレイの続きなのでどちらも0に戻らず、
 * リセットは新しいプレイなのでどちらも0になる。別の問題も新しいプレイだが、同じ注記を繰り返さないよう、リセットの文だけで言う。
 */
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

/** 結果画面と同じ順に、評価の項目を満点と並べる。 */
const scoreItems = Object.entries(SOLITAIRE_SCORE_MAXIMUMS) as [
  keyof typeof SOLITAIRE_SCORE_MAXIMUMS,
  number,
][];

/** 安定性が0点になる、取り消した手の数。安定性は0点より下がらない（score.ts）。 */
const stabilityZeroScoreMoveCount = Math.ceil(
  SOLITAIRE_SCORE_MAXIMUMS.stability / SOLITAIRE_RETRACTED_MOVE_PENALTY,
);

/** 点ごとの決まり方。安定性は満点から取り消した手1手ごとに引き、速さは基準時間を超えた分だけ下がる（score.ts）。 */
const scoreLeads = {
  stability: `満点から/引いていきます。/${stabilityZeroScoreMoveCount}手/取り消すと/0点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/少しずつ/下がります。/基準時間の${SOLITAIRE_SPEED_ZERO_SCORE_RATIO}倍に/なると/0点です。`,
} as const satisfies Record<keyof typeof SOLITAIRE_SCORE_MAXIMUMS, string>;

/** 点ごとに数えるものを、結果画面の採点基準と同じ呼び名で並べる。操作の名前は括ったまま1つのかたまりで折り返す。 */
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
        // score.ts の基準時間は、どの配り方も同じ操作（52枚を組札へ運ぶ・山札の24枚を取り出す）の時間に、解き筋で組札へ運ぶほかに打つ手の数に応じた時間を足す。
        <HowToPlayScoreRow
          measure="基準時間"
          text="札を/組札へ/運ぶほかに/動かす手が/多い問題ほど/長くなります。"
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
  onOpenTutorial,
}: SolitaireHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={solitaireGroundDesign}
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
          {/* 奥の K は、K から置ける決まりの例外なので、同じ項目の対の ✕ で見せる。 */}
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
                  note: "めくると/選んだ札が/元に/戻るので/動かす札を/もう一度/選びます。",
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
          <HowToPlaySection title="山札を見る">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="山札の左の虫眼鏡を/押すと/山札の札が/めくる順に/並びます。"
                note="いま/めくれている札に/色が/付きます。/もう一度/押すと/閉じます。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={stockPreviewExample}
                    stockPreview
                  />
                }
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
              text={`「${undo}」で/最後の1手を/取り消します。/札を動かした手だけでなく/山札を押した手も/取り消せます。`}
              note={`時間は/戻りません。/札を/動かした手を/取り消すと/${SOLITAIRE_RETRACTED_MOVE_LABEL}の数が/1つ/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          {/* 見出しは、プレイ画面の知らせの言葉にそろえる。 */}
          <HowToPlaySection
            title={SOLITAIRE_STUCK_NOTICE_LABEL}
            lead={`どう動かしても/もう/組札へ/運べないと/分かったら/盤面の下に/「${SOLITAIRE_STUCK_NOTICE_LABEL}」と/出ます。/「${undo}」で/何手か/取り消すか/「${restart}」を/押すと/続けられます。`}
          >
            {/* 知らせの図は押せないので、触れる例の面に置かず、待ったのボタンの図と同じく地の上に置いて見分けられるようにする。 */}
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
