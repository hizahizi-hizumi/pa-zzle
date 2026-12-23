import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { HowToPlayTransition } from "@/components/HowToPlayTransition";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import {
  LOOP_PUZZLE_SCORE_MAXIMUMS,
  LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO_RANGE,
} from "@/games/loop-puzzle/score";
import {
  clueFigures,
  cycleFigures,
  type LoopPuzzleFigureState,
  type LoopPuzzleRuleFigure,
  loopFigures,
  pathFigures,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type LoopPuzzleHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: LOOP_PUZZLE_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

function renderRule(
  text: string,
  figures: readonly LoopPuzzleRuleFigure[],
  note?: string,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      resettable={false}
      examples={figures.map((figure) => (
        <HowToPlayExample
          key={figure.id}
          figure={
            <HowToPlayFigure
              figure={figure}
              size="example"
              label={figure.label}
            />
          }
          caption={
            <HowToPlayVerdict
              verdict={figure.verdict}
              labels={{ allowed: figure.label, disallowed: figure.label }}
            />
          }
        />
      ))}
    />
  );
}

const edgeStateLabels = ["空白", "線", "×"] as const;

function renderCycle(figures: readonly LoopPuzzleFigureState[]) {
  return (
    <HowToPlayTransition>
      {figures.map((figure, order) => (
        <HowToPlayFigure
          key={edgeStateLabels[order]}
          figure={figure}
          size="example"
          label={edgeStateLabels[order] ?? ""}
        />
      ))}
    </HowToPlayTransition>
  );
}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "線と×を/全部消して/何も無い盤面に/戻します。/時間は/戻りません。",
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

export function LoopPuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: LoopPuzzleHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="点を/つないで/1つの輪を/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            "数字は/そのマスのまわりに/引く線の/本数です。",
            clueFigures,
            "数字どおりに/引くと/薄くなります。/0は/まわりが全部×に/なると/薄くなります。",
          )}
          {renderRule("線は/枝分かれも/行き止まりも/しません。", pathFigures)}
          {renderRule("全部の線で/輪を1つだけ/作ります。", loopFigures)}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="引き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="点と点の間を/押すたびに/線・×・空白の順に/変わります。"
                note="×は/線を/引かないと/決めた所に/付ける印です。"
                arrangement="stacked"
                resettable={false}
                examples={renderCycle(cycleFigures)}
              />
            </li>
            <li className="text-body">
              点から点へなぞると、続けて線を引けます。来た道を戻ると、最後の1本から消えます。
            </li>
            <li
              className={`text-body ${howToPlayAvailabilityClassNames["fine-pointer"]}`}
            >
              右クリックすると、×・線・空白の順に変わります。
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
              note="続けて/なぞった線は/1回で/戻ります。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
        </>
      }
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${LOOP_PUZZLE_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text="輪が/長い問題や/先を/読む所が/多い問題ほど/長くなります。"
          />
          <HowToPlayScoreRow
            measure="0点になる時間"
            text={`基準時間の/${LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO_RANGE.min}〜${LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO_RANGE.max}倍です。/考える所が/多い問題ほど/余裕が/あります。`}
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="使った回数や/線の/引き直しでは/点は下がりません。"
          />
        </HowToPlaySection>
      }
    />
  );
}
