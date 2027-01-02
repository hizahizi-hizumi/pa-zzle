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
import {
  PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY,
  PEG_SOLITAIRE_SCORE_MAXIMUMS,
  PEG_SOLITAIRE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/peg-solitaire/score";
import {
  connectedExample,
  dragExample,
  jumpRuleExample,
  pressExample,
  strandedExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/GoalPlayback";
import { StuckNoticeFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/StuckNoticeFigure";
import { TouchableExample } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/TouchableExample";
import { pegSolitaireGameIdentity } from "@/games/peg-solitaire/ui/peg-solitaire-game-identity";
import { PEG_SOLITAIRE_RETRACTED_JUMP_LABEL } from "@/games/peg-solitaire/ui/score-vocabulary";
import { PEG_SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/peg-solitaire/ui/stuck-notice";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type PegSolitaireHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間は/そのままで/最初の並びに/戻します。/戻した手の数だけ/${PEG_SOLITAIRE_RETRACTED_JUMP_LABEL}が/増えます。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/${PEG_SOLITAIRE_RETRACTED_JUMP_LABEL}の数も/0に戻して/同じ問題を/最初から/やり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

// Tab と Enter・Space は、盤面の穴がボタンなのでブラウザが受ける。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  { keys: ["↑", "↓", "←", "→"], description: "穴から穴へ/移ります。" },
  {
    keys: ["Enter", "Space"],
    description:
      "ペグの上で/押すと/そのペグを/選びます。/空いた穴の上で/押すと/選んだペグを/跳ばします。",
  },
];

const scoreItems = Object.entries(PEG_SOLITAIRE_SCORE_MAXIMUMS) as [
  keyof typeof PEG_SOLITAIRE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  stability: `${PEG_SOLITAIRE_SCORE_MAXIMUMS.stability}点から/${PEG_SOLITAIRE_RETRACTED_JUMP_LABEL}の分を/引きます。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${PEG_SOLITAIRE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof PEG_SOLITAIRE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  stability: (
    <HowToPlayScoreRow
      measure={PEG_SOLITAIRE_RETRACTED_JUMP_LABEL}
      deduction={`1手 −${PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY}点`}
      text={`「${undo}」は/1手と/数えます。/「${restart}」は/最初の並びまで/戻した手を/すべて/数えます。`}
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="ペグが/多い問題ほど/長くなります。/先の並びを/たくさん/考える問題も/長くなります。"
    />
  ),
} as const satisfies Record<
  keyof typeof PEG_SOLITAIRE_SCORE_MAXIMUMS,
  ReactNode
>;

function ignoreFigurePress() {}

export function PegSolitaireHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PegSolitaireHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={pegSolitaireGameIdentity}
      description="ペグを/跳ばして/減らしていき/最後の1つに/する/パズルです。/どの穴に/残っても/完成です。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="ペグは/隣のペグを/縦か横に/跳び越えて/2つ先の空いた穴へ/跳べます。"
            note="跳び越された/ペグは/消えます。"
            arrangement="stacked"
            examples={
              <TouchableExample example={jumpRuleExample} judges="target" />
            }
          />
          <HowToPlaySection title="解き方のコツ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="隣り合うペグが/無くなると/跳べなくなります。"
                note="跳ばした後の盤面全体を/見て/離れたペグを/増やさない手を/選びます。"
                arrangement="stacked"
                examples={
                  <>
                    <TouchableExample
                      example={connectedExample}
                      judges="ending"
                    />
                    <TouchableExample
                      example={strandedExample}
                      judges="ending"
                    />
                  </>
                }
              />
            </li>
          </HowToPlaySection>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="跳ばし方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="ペグを/押してから/2つ先の空いた穴を/押して/跳ばします。"
                note="選んだペグを/もう一度/押すと/選ぶ前に/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={pressExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="ペグを/押さえたまま/2つ先の空いた穴まで/動かして/離しても/跳ばせます。"
                arrangement="stacked"
                examples={<TouchableExample example={dragExample} />}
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
              text={`「${undo}」を/押すと/直前の1手を/取り消します。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection
            title={PEG_SOLITAIRE_STUCK_NOTICE_LABEL}
            lead={`跳べるペグが/無くなると/盤面の下に/知らせが/出ます。/「${undo}」で/1手ずつ/取り消すか/「${restart}」で/最初の並びに/戻して/続けます。`}
          >
            <li>
              <StuckNoticeFigure />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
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
          {scoreRows[item]}
        </HowToPlaySection>
      ))}
    />
  );
}
