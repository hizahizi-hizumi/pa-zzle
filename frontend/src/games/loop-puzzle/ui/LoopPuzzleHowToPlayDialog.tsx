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
  LOOP_PUZZLE_SPEED_BASE_ZERO_SCORE_RATIO,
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
import { TouchableCrossExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableCrossExample";
import { TouchableCycleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableCycleExample";
import { TouchableRuleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableRuleExample";
import { TouchableTraceExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableTraceExample";
import { LoopPuzzleLoopNotice } from "@/games/loop-puzzle/ui/LoopPuzzleLoopNotice";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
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
    text: `柵と×を/全部消して/最初の盤面に/戻します。/時間と/「${undo}」の回数は/そのままです。`,
    note: `「${undo}」を/押しても/消した柵と×は/戻りません。`,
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
  { keys: ["Tab"], description: "盤面の杭に/丸い枠を/出します。" },
  { keys: ["↑", "↓", "←", "→"], description: "枠を/隣の杭へ/動かします。" },
  {
    keys: ["Shift", "↑", "↓", "←", "→"],
    description:
      "枠の付いた杭から/矢印の向きに/柵を/立てられます。/押すたびに/柵・×・空白の順に/変わります。",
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
      groundDesign={loopPuzzleGroundDesign}
      description="杭を/柵で/つないで/1つの輪を/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            "数字のまわりに/数字と/同じ数の柵を/立てます。",
            "clue",
            clueExamples,
            "柵の数が/合うと/数字が/薄くなります。/数字の無いマスのまわりには/いくつでも/立てられます。",
          )}
          {renderRule(
            "枝分かれや/行き止まりが/無いように/柵を/つなげます。",
            "path",
            pathExamples,
            "柵の/付かない杭が/あっても/かまいません。",
          )}
          {renderRule(
            "全部の柵で/1つの輪を/作ります。",
            "loop",
            loopExamples,
            "全部の数字が/まわりの柵の数と/合って/輪が/1つ/できたら/完成です。",
          )}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="立て方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="杭と杭の間を/押すと/柵を/立てられます。/押すたびに/柵・×・空白の順に/変わります。"
                arrangement="stacked"
                examples={<TouchableCycleExample cycle={cycleFigure} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="柵を/立てない所には/×を/付けておけます。"
                note="0のまわり全部に/×を/付けると/0が/薄くなります。/×を/付けなくても/完成できます。"
                arrangement="stacked"
                examples={<TouchableCrossExample />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="杭から/杭へ/なぞると/続けて/柵を/立てられます。/離さずに/来た道を/戻ると/今立てた柵が/消えます。"
                note="×の所も/なぞると/柵に/変わります。"
                arrangement="stacked"
                examples={<TouchableTraceExample />}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="杭と杭の間を/右クリックするたびに/×・柵・空白の順に/変わります。"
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
              text={`「${undo}」で/1つ前の盤面に/戻します。/時間は/そのままで/「${undo}」の/回数が/増えます。`}
              note="なぞって/立てた柵は/1回で/全部/取り消せます。/押して/変えた所は/1回ずつ/取り消せます。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="盤面の下の知らせ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="数字が/全部/合っていても/輪が/2つ以上/あると/盤面の下に/「柵が/1つの輪に/なっていません」と/出ます。"
                note="枝分かれや/行き止まりが/ある間は/出ません。"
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
          {/* 角や輪の形から決める所と先を読む所の呼び名は、結果画面の採点基準の式に合わせる。 */}
          <HowToPlayScoreRow
            measure="基準時間"
            text="輪が/長い問題ほど/長くなります。/角や輪の形から/決める所・/先を/読む所が/あると/その分/長くなります。"
          />
          <HowToPlayScoreRow
            measure="0点になる時間"
            text={`短くても/基準時間の${LOOP_PUZZLE_SPEED_BASE_ZERO_SCORE_RATIO}倍です。/角や輪の形から/決める所・/先を/読む所が/多い問題ほど/長くなります。`}
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="何回/使っても/点は/下がりません。/柵の立て直しや/×の付け外しでも/同じです。"
          />
        </HowToPlaySection>
      }
    />
  );
}
