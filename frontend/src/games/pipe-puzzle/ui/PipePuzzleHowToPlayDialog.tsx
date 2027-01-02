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
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import {
  PIPE_PUZZLE_SCORE_MAXIMUMS,
  PIPE_PUZZLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/pipe-puzzle/score";
import {
  PIPE_PUZZLE_LOCK_KEY,
  type PipePuzzleArrowKeyMove,
  pipePuzzleArrowKeys,
} from "@/games/pipe-puzzle/ui/board/keyboard-input";
import { PIPE_PUZZLE_INPUT_MODE_LABELS } from "@/games/pipe-puzzle/ui/input-labels";
import {
  edgeFirstExample,
  facingEndsExample,
  flowRuleExample,
  lockOperationExample,
  loopExample,
  secondaryLockExample,
  settledNeighborExample,
  solvedRuleExample,
  turnOperationExample,
  wateredEdgeExample,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/TouchableExample";
import { pipePuzzleGameIdentity } from "@/games/pipe-puzzle/ui/pipe-puzzle-game-identity";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type PipePuzzleHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { lock: lockLabel, turn: turnLabel } = PIPE_PUZZLE_INPUT_MODE_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `全部のパイプを/最初の向きに/戻して/固定を/外し/「${turnLabel}」に/切り替えます。/時間は/戻りません。`,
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
} as const satisfies Record<PipePuzzleArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面や/ボタンへ/進みます。" },
  {
    keys: pipePuzzleArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: `選んだマスのパイプを/回します。/「${lockLabel}」に/切り替えているときは/固定します。`,
  },
  {
    keys: [PIPE_PUZZLE_LOCK_KEY],
    description:
      "選んだマスのパイプを/固定します。/もう一度/押すと/固定が/外れます。",
  },
];

export function PipePuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PipePuzzleHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={pipePuzzleGameIdentity}
      description="パイプを/回して/全部のパイプに/水を/届ける/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="隣どうしのパイプの口が/向き合うと/水が/流れます。"
            arrangement="stacked"
            examples={<TouchableExample example={flowRuleExample} />}
          />
          <HowToPlayRule
            text="しずくのマスから/流れる水が/全部のパイプに/届いたら/完成です。"
            arrangement="stacked"
            examples={<TouchableExample example={solvedRuleExample} judged />}
          />
          <HowToPlaySection title="解き方のコツ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="まず/盤面の端のパイプから/向きを/決めます。"
                note="盤面の四隅に/ある/曲がったパイプと/端に/ある/まっすぐなパイプや/口が/3つのパイプは/口が/盤面の外を/向かないように/回すと/向きが/1つに/決まります。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={edgeFirstExample}
                    judged
                    shownFlaw="outside"
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="次に/向きが/決まったパイプを/見て/隣のパイプの向きを/決めます。"
                note="決まったパイプの口が/隣を/向いていたら/隣のパイプも/口を/向けます。/向いていなければ/隣のパイプは/口の無い側を/向けます。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={settledNeighborExample}
                    judged
                    shownFlaw="settled-neighbor"
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="口が/盤面の外を/向いている/パイプは/水が/届いていても/まだ/回します。"
                note="完成した/盤面では/どの口も/隣のパイプの口と/向き合います。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={wateredEdgeExample}
                    judged
                    shownFlaw="outside"
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="口が/1つだけの/行き止まりのパイプどうしを/向き合わせると/その2本は/ほかのパイプと/つながらなくなります。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={facingEndsExample}
                    judged
                    shownFlaw="facing-ends"
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="パイプを/輪に/つなげると/ほかのパイプへ/つなぐ口が/足りなくなり/水の届かないパイプが/残ります。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={loopExample}
                    judged
                    shownFlaw="loop"
                  />
                }
              />
            </li>
          </HowToPlaySection>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="回し方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="パイプを/押すと/右に/90度/回ります。/回しすぎたときは/合わせたい向きに/戻るまで/続けて/押します。"
                arrangement="stacked"
                examples={<TouchableExample example={turnOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="固定">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`盤面の下の「${lockLabel}」に/切り替えて/パイプを/押すと/固定されて/回らなくなります。/もう一度/押すと/固定が/外れます。`}
                note={`「${lockLabel}」に/切り替えなくても/パイプを/長押しすると/固定したり/固定を/外したり/できます。/向きが/決まったパイプを/固定しておくと/うっかり/回さずに/済みます。`}
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={lockOperationExample}
                    showsInputModeToggle
                  />
                }
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text={`「${lockLabel}」に/切り替えなくても/パイプを/右クリックすると/固定できます。/もう一度/右クリックすると/固定が/外れます。`}
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={secondaryLockExample}
                    hintGesture="secondary-press"
                  />
                }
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
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${PIPE_PUZZLE_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${PIPE_PUZZLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          {/* 回す回数と先を確かめるパイプの呼び名は、結果画面の採点基準の式に合わせる。 */}
          <HowToPlayScoreRow
            measure="基準時間"
            text="正しい向きまで/回す回数が/多い問題ほど/長くなります。/仮に/向けて/先を/確かめるパイプが/多い問題も/長くなります。"
          />
          <HowToPlayScoreRow
            measure="余分に/回した分"
            text={`何回/多く/回しても/点は/下がりません。/パイプを/固定しても/「${PLAY_OPERATION_LABELS.restart}」を/使っても/下がりません。`}
          />
        </HowToPlaySection>
      }
    />
  );
}
