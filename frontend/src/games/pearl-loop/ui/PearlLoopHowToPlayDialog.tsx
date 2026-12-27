import type { ReactNode } from "react";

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
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import {
  PEARL_LOOP_SCORE_MAXIMUMS,
  PEARL_LOOP_SPEED_ZERO_SCORE_RATIO,
} from "@/games/pearl-loop/score";
import { PEARL_LOOP_CROSS_INPUT_LABEL } from "@/games/pearl-loop/ui/input-labels";
import type { PearlLoopExampleRule } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/example-board";
import {
  blackRuleExamples,
  branchRuleExamples,
  cycleOperationExample,
  drawOperationExample,
  extendOperationExample,
  leftoverRuleExample,
  loopRuleExamples,
  type PearlLoopHowToPlayExample,
  whiteRuleExamples,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";
import { TouchableCrossInputExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/TouchableCrossInputExample";
import { TouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/TouchableExample";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";
import { pearlLoopPictogram } from "@/games/pearl-loop/ui/pearl-loop-pictogram";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type PearlLoopHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: PEARL_LOOP_DISPLAY_NAME, pictogram: pearlLoopPictogram };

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

function renderOperation(text: string, example: ReactNode, note: string) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        examples={example}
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

const crossInputKeyNote = `「${PEARL_LOOP_CROSS_INPUT_LABEL}」が/オンの間は/×を/付け外しします。`;

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面のマスに/移ります。" },
  { keys: ["↑", "↓", "←", "→"], description: "隣のマスに/移ります。" },
  {
    keys: ["Shift", "↑", "↓", "←", "→"],
    description: `矢印の向きの/隣のマスとの間が/押すたびに/糸・×・空白の順に/変わります。/${crossInputKeyNote}`,
  },
  {
    keys: ["右クリック"],
    description: `マスとマスの間が/押すたびに/×・糸・空白の順に/変わります。/${crossInputKeyNote}`,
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
      groundDesign={pearlLoopGroundDesign}
      description="真珠を/糸でつないで/1つの輪を/作る/パズルです。"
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
            "前と次の両方で/曲げることも/できます。/黒い真珠も/白い真珠も/決まりに合うと/縁取りが/付きます。/縁取りが/付いても/答えと/同じ通し方とは/限りません。",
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
            "マスに/入った糸は/隣のマス1つだけへ/延ばします。",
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
              <TouchableExample example={drawOperationExample} />,
              "どのマスからでも/引き始められます。/離さずに/来た道を/戻ると/今引いた糸が/消えます。",
            )}
            {renderOperation(
              "引いた糸の上から/糸の無いマスまで/なぞると/糸が/延びます。",
              <TouchableExample example={extendOperationExample} />,
              "引いた糸の上を/なぞっても/糸は/消えません。",
            )}
            {renderOperation(
              "マスとマスの間を/押すと/糸を/引けます。/押すたびに/糸・×・空白の順に/変わります。",
              <TouchableExample example={cycleOperationExample} />,
              "糸を通さない所に/×を付けて/目印にできます。/×の所も/なぞると/糸に/変わります。/×を/付けなくても/クリアできます。/マスの真ん中を/押しても/何も/変わりません。",
            )}
            {renderOperation(
              `盤面の下の/×の/ボタンで/「${PEARL_LOOP_CROSS_INPUT_LABEL}」を/オンにして/マスとマスの間を/押すと/×を/付けられます。/同じ所を/もう一度/押すと/消えます。`,
              <TouchableCrossInputExample />,
              "オンの間は/なぞると/空白の所に/続けて/×を/付けられます。/糸は/なぞっても/そのままで/押すと/×に/変わります。",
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
            text="難しい問題ほど/長くなります。"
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
