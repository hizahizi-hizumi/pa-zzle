import { HowToPlayExample } from "@/components/HowToPlayExample";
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
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import {
  LOOP_PUZZLE_SCORE_MAXIMUMS,
  LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO_RANGE,
} from "@/games/loop-puzzle/score";
import type { LoopPuzzleExampleRule } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import {
  backwardCycleFigure,
  clueExamples,
  cycleFigure,
  type LoopPuzzleHowToPlayExamplePair,
  loopExamples,
  pathExamples,
  splitFigure,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import { TouchableCycleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableCycleExample";
import { TouchableRuleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableRuleExample";
import { TouchableTraceExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableTraceExample";
import { LoopPuzzleLoopNotice } from "@/games/loop-puzzle/ui/LoopPuzzlePlay/LoopPuzzleLoopNotice";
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
  rule: LoopPuzzleExampleRule,
  examples: LoopPuzzleHowToPlayExamplePair,
  note: string,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      examples={examples.map((example) => (
        <TouchableRuleExample
          key={example.edgeStates.join()}
          example={example}
          rule={rule}
        />
      ))}
    />
  );
}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `線と×を/全部消して/始めの盤面に/戻します。/時間と/「${undo}」の回数は/戻りません。`,
    note: `「${undo}」を/押しても/消した線と×は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・/「${undo}」の回数・/「${restart}」の回数は/0に/戻ります。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面の点に/丸い枠を/出します。" },
  { keys: ["↑", "↓", "←", "→"], description: "枠を/隣の点へ/動かします。" },
  {
    keys: ["Shift", "↑", "↓", "←", "→"],
    description:
      "枠の付いた点と/その向きの隣の点の間を/線・×・空白の順に/変えます。",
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
      description="点を/線で/つないで/1つの輪を/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            "数字の/まわりに/数字と/同じ本数の線を/引きます。",
            "clue",
            clueExamples,
            "数字の無いマスの/まわりには/何本でも/引けます。",
          )}
          {renderRule(
            "枝分かれも/行き止まりも/無い線に/します。",
            "path",
            pathExamples,
            "線の/通らない点が/あっても/かまいません。",
          )}
          {renderRule(
            "全部の線で/輪を/1つだけ/作ります。",
            "loop",
            loopExamples,
            "全部の数字に/合う輪が/1つ/できたら/完成です。",
          )}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="引き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="点と点の間を/押すたびに/線・×・空白の順に/変わります。"
                note="×は/線を/引かないと/決めた所に/付けておく/印です。/0の/まわりに/全部付けると/0が/薄くなります。"
                arrangement="stacked"
                examples={<TouchableCycleExample cycle={cycleFigure} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="点から/点へ/なぞると/続けて/線を/引けます。/離さずに/来た道を/戻ると/戻った分の線が/消えます。"
                arrangement="stacked"
                examples={<TouchableTraceExample />}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="点と点の間を/右クリックすると/×・線・空白の順に/変わります。"
                arrangement="stacked"
                examples={<TouchableCycleExample cycle={backwardCycleFigure} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。/時間は/戻りません。`}
              note="×を/付けた/直後に/押すと/線に/戻ります。/続けて/なぞった線は/1回で/全部/戻ります。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="盤面の下の知らせ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="数字が/全部/合っても/輪が/2つ以上あると/盤面の下で/知らせます。"
                arrangement="stacked"
                resettable={false}
                examples={
                  <HowToPlayExample
                    figure={
                      <div className="flex flex-col items-center gap-3">
                        <HowToPlayFigure
                          figure={splitFigure}
                          size="example"
                          label="数字が全部合っていて、輪が2つある盤面"
                        />
                        <div inert>
                          <LoopPuzzleLoopNotice splitIntoLoops />
                        </div>
                      </div>
                    }
                  />
                }
              />
            </li>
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
