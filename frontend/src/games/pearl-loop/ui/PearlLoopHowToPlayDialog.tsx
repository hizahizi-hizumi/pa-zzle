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
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/pearl-loop/assets/pictogram-showcase.svg?raw";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import {
  PEARL_LOOP_SCORE_MAXIMUMS,
  PEARL_LOOP_SPEED_ZERO_SCORE_RATIO,
} from "@/games/pearl-loop/score";
import type { PearlLoopExampleRule } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/example-board";
import {
  blackRuleExamples,
  branchRuleExamples,
  crossOperationExample,
  drawOperationExample,
  eraseOperationExample,
  extendOperationExample,
  leftoverRuleExample,
  loopRuleExamples,
  type PearlLoopHowToPlayExample,
  removeOperationExample,
  whiteRuleExamples,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/TouchableExample";
import {
  PEARL_LOOP_LINK_STALL_PHRASES,
  PEARL_LOOP_LOOKAHEAD_LABEL,
  PEARL_LOOP_ROUND_PHRASES,
} from "@/games/pearl-loop/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type PearlLoopHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: PEARL_LOOP_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

function renderRule(
  text: string,
  note: string,
  examples: readonly PearlLoopHowToPlayExample[],
  rule: PearlLoopExampleRule,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      examples={examples.map((example) => (
        <TouchableExample key={example.id} example={example} rule={rule} />
      ))}
    />
  );
}

function renderOperation(
  text: string,
  example: PearlLoopHowToPlayExample,
  note?: string,
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        examples={<TouchableExample example={example} />}
      />
    </li>
  );
}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間と/「${undo}」の回数は/そのままで/糸も×も無い/最初の盤面に/戻します。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/「${undo}」の回数も/0に戻して/同じ問題を/最初から/やり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面のマスに/移ります。" },
  { keys: ["↑", "↓", "←", "→"], description: "隣のマスに/移ります。" },
  {
    keys: ["Shift", "↑", "↓", "←", "→"],
    description:
      "今いるマスから/矢印の向きにある境目が/糸・×・なしの順に/変わります。",
  },
  {
    keys: ["右クリック"],
    description: "押した境目の糸を/消したり/×を/付け外ししたり/します。",
  },
];

export function PearlLoopHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PearlLoopHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="真珠に/糸を通して/1つの首飾りを/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            "黒い真珠では/糸を曲げます。/真珠のすぐ前と次のマスは/まっすぐ/通します。",
            "下の図は/なぞったり/押したりして/試せます。",
            blackRuleExamples,
            "pearl",
          )}
          {renderRule(
            "白い真珠では/糸を/まっすぐ/通します。/真珠のすぐ前か次のマスで/曲げます。",
            "前と次の両方で/曲げることも/できます。/黒い真珠も/白い真珠も/決まりに合うと/金の縁取りが/付きます。/縁取りが/付いても/答えと/同じ通し方とは/限りません。",
            whiteRuleExamples,
            "pearl",
          )}
          {renderRule(
            "全部の真珠を通る/1つの輪を/作ります。",
            "真珠の無いマスは/通らなくても/かまいません。",
            loopRuleExamples,
            "loop",
          )}
          {renderRule(
            "糸は/枝分かれさせずに/つなぎます。",
            "1つのマスから/出す糸は/2本までに/します。",
            branchRuleExamples,
            "loop",
          )}
          {renderRule(
            "輪に/つながっていない糸は/残さず/消します。",
            "全部の真珠を通る/輪ができても/ほかの糸が/残っていると/クリアできません。",
            [leftoverRuleExample],
            "loop",
          )}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="引き方">
            {renderOperation(
              "マスからマスへ/なぞると/糸を/引けます。",
              drawOperationExample,
              "どのマスからでも/引き始められます。/行き過ぎたら/離す前に/なぞった所を/戻ると/戻った分の糸が/消えます。",
            )}
            {renderOperation(
              "引いた糸の上から/糸の無いマスまで/なぞると/糸が/延びます。",
              extendOperationExample,
            )}
            {renderOperation(
              "引いた糸の上だけを/なぞると/なぞった分が/消えます。",
              eraseOperationExample,
            )}
            {renderOperation(
              "マスの境目を/通る糸を/押すと/そこの糸だけが/消えます。",
              removeOperationExample,
              "マスの真ん中を/押しても/何も/変わりません。",
            )}
            {renderOperation(
              "マスの境目のうち/糸の無い所を/押すと/×が付きます。/もう一度/押すと/×が消えます。",
              crossOperationExample,
              "糸を通さない所に/×を付けて/目印にできます。/×の上を/なぞると/×が/糸に/変わります。",
            )}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/最後に/なぞったり/押したりした所が/元に戻ります。`}
              note={`一度に/なぞった所は/何マスあっても/「${undo}」1回で/戻ります。/時間は/そのままで/「${undo}」の回数が/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection
            title="キーボードと右クリック"
            availability="fine-pointer"
          >
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
            </li>
          </HowToPlaySection>
        </>
      }
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${PEARL_LOOP_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${PEARL_LOOP_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text={`難しい問題ほど/長くなります。/輪の糸・/真珠・/${PEARL_LOOP_ROUND_PHRASES}回数・/${PEARL_LOOP_LINK_STALL_PHRASES}・/${PEARL_LOOP_LOOKAHEAD_LABEL}の多さで/決まります。`}
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」・/糸の引き直し`}
            text="何回/しても/点は/下がりません。/×を/付けても/同じです。"
          />
        </HowToPlaySection>
      }
    />
  );
}
