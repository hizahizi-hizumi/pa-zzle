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
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import type { HitofudePuzzleExtensionRejection } from "@/games/hitofude-puzzle/puzzle/transitions";
import {
  HITOFUDE_PUZZLE_BACKTRACK_PENALTY,
  HITOFUDE_PUZZLE_SCORE_MAXIMUMS,
  HITOFUDE_PUZZLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/hitofude-puzzle/score";
import { BacktrackExamples } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/BacktrackExamples";
import {
  allCellsRuleExamples,
  backtrackFlows,
  extendOperationExample,
  type HitofudePuzzleHowToPlayExample,
  type HitofudePuzzleHowToPlayExamplePair,
  holeRuleExample,
  onceRuleExample,
  rewindOperationExample,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/TouchableExample";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";
import { hitofudePuzzlePictogram } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-pictogram";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type HitofudePuzzleHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = {
  name: HITOFUDE_PUZZLE_DISPLAY_NAME,
  pictogram: hitofudePuzzlePictogram,
};

const { undo, restart } = PLAY_OPERATION_LABELS;

type MoveRule = Extract<HitofudePuzzleExtensionRejection, "visited" | "hole">;

function renderShapeRule(
  text: string,
  examples: HitofudePuzzleHowToPlayExamplePair,
) {
  return (
    <HowToPlayRule
      text={text}
      examples={examples.map((example) => (
        <TouchableExample
          key={example.path.join(",")}
          example={example}
          caption={{ kind: "shape" }}
        />
      ))}
    />
  );
}

function renderMoveRule(
  text: string,
  example: HitofudePuzzleHowToPlayExample,
  rule: MoveRule,
) {
  return (
    <HowToPlayRule
      text={text}
      arrangement="stacked"
      examples={
        <TouchableExample example={example} caption={{ kind: "move", rule }} />
      }
    />
  );
}

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間・引き直し・/「${undo}」の回数は/そのままで/最初の盤面に/戻します。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間・引き直し・/「${undo}」の回数も/0に戻して/同じ問題を/最初からやり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: ["↑", "↓", "←", "→"],
    description: "道を/その向きへ/1マス/延ばします。/来た向きなら/縮めます。",
  },
  { keys: ["Tab"], description: "白い丸のマスを/選びます。" },
  {
    keys: ["Shift", "↑", "↓", "←", "→"],
    description: "ほかのマスを/選びます。",
  },
  { keys: ["Enter", "Space"], description: "選んだマスを/押します。" },
];

const scoreItems = Object.entries(HITOFUDE_PUZZLE_SCORE_MAXIMUMS) as [
  keyof typeof HITOFUDE_PUZZLE_SCORE_MAXIMUMS,
  number,
][];

const accuracyZeroBacktracks = Math.ceil(
  HITOFUDE_PUZZLE_SCORE_MAXIMUMS.accuracy / HITOFUDE_PUZZLE_BACKTRACK_PENALTY,
);

// 一文は、すぐ下の数えるものの行（1回ごとの減点）と同じことを言わず、どこで0点になるかを言う。
const scoreLeads = {
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${HITOFUDE_PUZZLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `引き直し/${accuracyZeroBacktracks}回で/0点です。`,
} as const satisfies Record<
  keyof typeof HITOFUDE_PUZZLE_SCORE_MAXIMUMS,
  string
>;

function renderScoreRows(item: keyof typeof HITOFUDE_PUZZLE_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // 先読みは、結果画面の注記と同じく、試しに数手先までたどって向きを決める所として言う。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="通るマス・/分かれ道・/試しに/先まで/たどって/向きを決める所が/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure="引き直し"
        deduction={`1回 −${HITOFUDE_PUZZLE_BACKTRACK_PENALTY}点`}
        text="道を戻して/前と違うマスへ/引くと/1回です。/離さずに/行ったり来たりした分と/通れずに止まった分は/数えません。"
        figure={
          <BacktrackExamples
            examples={[
              { flow: backtrackFlows.same, caption: "戻して同じマスへ引く" },
              {
                flow: backtrackFlows.different,
                caption: "戻して違うマスへ引く",
              },
              {
                flow: backtrackFlows.undo,
                caption: `違う道へ/引いてから/「${undo}」で戻す`,
              },
            ]}
          />
        }
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        // 違う道へ引いてから待ったで戻すと引き直しに数えることは、すぐ上の流れの図だけで見せ、ここでは繰り返さない。
        text="使った回数では/点は下がりません。"
      />
    </>
  );
}

export function HitofudePuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: HitofudePuzzleHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={hitofudePuzzleGroundDesign}
      description="穴をよけて/すべてのマスを/1回ずつ/通る道を/1本引く/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderMoveRule(
            "同じマスは/2回通れません。",
            onceRuleExample,
            "visited",
          )}
          {renderShapeRule(
            "すべてのマスを/通れば/完成です。",
            allCellsRuleExamples,
          )}
          {renderMoveRule("穴は/通れません。", holeRuleExample, "hole")}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="引き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="白い丸から/隣のマスへ/なぞって/道を延ばします。/来た道を/なぞって戻ると/道が縮みます。"
                arrangement="stacked"
                examples={<TouchableExample example={extendOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="道の途中の/マスを押すと/道が/そこまで/縮みます。/離さずに/なぞれば/そこから/引き直せます。"
                arrangement="stacked"
                examples={<TouchableExample example={rewindOperationExample} />}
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
              text={`「${undo}」で/最後に/動かした道を/元に戻します。`}
              // 待ったで戻した道を引き直しに数えることは点に関わるので、採点のタブの流れの図だけで見せる。
              note={`時間は/そのままで/「${undo}」の回数が/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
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
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}
