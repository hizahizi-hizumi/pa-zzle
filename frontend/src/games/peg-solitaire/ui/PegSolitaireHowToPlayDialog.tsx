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
  dragExample,
  goalRuleExample,
  jumpRuleExample,
  strandedExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/GoalPlayback";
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
    text: "始めの並びに/戻します。/時間は/戻りません。",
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

// Tab と Enter・Space は、盤面の穴がボタンなのでブラウザが受ける。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  { keys: ["↑", "↓", "←", "→"], description: "穴を/移ります。" },
  {
    keys: ["Enter", "Space"],
    description: "ペグを/選びます。/空いた穴では/選んだペグを/跳ばします。",
  },
];

const scoreItems = Object.entries(PEG_SOLITAIRE_SCORE_MAXIMUMS) as [
  keyof typeof PEG_SOLITAIRE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  stability: `${PEG_SOLITAIRE_SCORE_MAXIMUMS.stability}点から/1手/取り消すごとに/${PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY}点/下がります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${PEG_SOLITAIRE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof PEG_SOLITAIRE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  stability: (
    <HowToPlayScoreRow
      measure={PEG_SOLITAIRE_RETRACTED_JUMP_LABEL}
      text={`「${undo}」で/取り消した手と/「${restart}」で/なくなった手を/数えます。`}
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="ペグが/多い問題と/先の並びを/たくさん/見比べる問題ほど/長くなります。"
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
      description="ペグを/跳ばして/消していき/最後の/1つに/する/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="ペグは/縦か横に/隣のペグを/1つ/跳び越えて/その先の/空いた穴へ/移ります。"
            note="跳び越された/ペグは/消えます。/斜めには/跳べません。"
            arrangement="stacked"
            examples={<TouchableExample example={jumpRuleExample} />}
          />
          <HowToPlayRule
            text="最後の/1つに/なったら/完成です。"
            note="どの穴に/残っても/かまいません。"
            arrangement="stacked"
            examples={<TouchableExample example={goalRuleExample} judged />}
          />
          <HowToPlaySection title="解き方のコツ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="離れたペグが/残ると/跳べなくなります。"
                arrangement="stacked"
                examples={<TouchableExample example={strandedExample} judged />}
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
                text="ペグを/押して/選んでから/跳ぶ先の穴を/押します。"
                note="選んだペグを/もう一度/押すと/選ぶのを/やめます。"
                arrangement="stacked"
                examples={<TouchableExample example={jumpRuleExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="ペグを/跳ぶ先の穴まで/引っ張っても/跳ばせます。"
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
              text="最後に/跳ばした/1手を/取り消します。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection
            title={PEG_SOLITAIRE_STUCK_NOTICE_LABEL}
            lead={`どのペグも/跳べなくなると/盤面の下に/出ます。/「${undo}」で/何手か/取り消すか/「${restart}」を/押すと/続けられます。`}
          />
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
