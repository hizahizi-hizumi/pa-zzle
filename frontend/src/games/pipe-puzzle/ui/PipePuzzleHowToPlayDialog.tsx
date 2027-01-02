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
  edgeReadingExample,
  facingEndsExample,
  flowRuleExample,
  lockOperationExample,
  loopExample,
  solvedRuleExample,
  turnOperationExample,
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

const { lock: lockLabel } = PIPE_PUZZLE_INPUT_MODE_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "全部の/パイプを/最初の向きに/戻して/固定も/外します。/時間は/戻りません。",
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
  { keys: ["Enter", "Space"], description: "選んだマスを/押します。" },
  {
    keys: [PIPE_PUZZLE_LOCK_KEY],
    description: "選んだマスの/パイプを/固定したり/外したり/します。",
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
      description="パイプを/回して/全部の/パイプに/水を/届ける/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="隣の/パイプと/口が/向き合うと/水が/流れます。"
            arrangement="stacked"
            examples={<TouchableExample example={flowRuleExample} />}
          />
          <HowToPlayRule
            text="しずくの/マスから/全部の/パイプに/水が/届いたら/完成です。"
            arrangement="stacked"
            examples={<TouchableExample example={solvedRuleExample} judged />}
          />
          <HowToPlaySection title="解き方のコツ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="水が/届いていても/口が/盤面の外を/向いていたら/まだ/回します。"
                note="完成した/盤面では/どの口も/隣の/パイプと/つながります。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={edgeReadingExample} judged />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="行き止まりの/パイプどうしを/向き合わせると/その2本には/水が/届きません。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={facingEndsExample} judged />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="パイプを/輪に/つなげると/水の/届かない/パイプが/残ります。"
                arrangement="stacked"
                examples={<TouchableExample example={loopExample} judged />}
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
                text="パイプを/押すと/右に/90度/回ります。/行き過ぎたら/続けて/押して/1周させます。"
                arrangement="stacked"
                examples={<TouchableExample example={turnOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="固定">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`盤面の下の/「${lockLabel}」に/切り替えて/押すか/パイプを/長押しすると/その/パイプは/押しても/回らなく/なります。/もう一度/同じように/押すと/外れます。`}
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
                text="パイプを/右クリックしても/固定したり/外したり/できます。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={lockOperationExample}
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
          lead={`問題ごとの基準時間/以内なら/満点です。/基準時間の${PIPE_PUZZLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          {/* 回す回数と先を確かめるパイプの呼び名は、結果画面の採点基準の式に合わせる。 */}
          <HowToPlayScoreRow
            measure="基準時間"
            text="最初の向きから/正しい向きまで/回す回数と/仮に/向けて/先を/確かめる/パイプが/多い問題ほど/長くなります。"
          />
          <HowToPlayScoreRow
            measure="余分に/回した分"
            text={`何回/回しても/点は/下がりません。/固定や/「${PLAY_OPERATION_LABELS.restart}」を/使っても/同じです。`}
          />
        </HowToPlaySection>
      }
    />
  );
}
