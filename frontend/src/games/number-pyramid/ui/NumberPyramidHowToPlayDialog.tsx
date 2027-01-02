import { Eraser } from "lucide-react";
import type { ReactNode } from "react";

import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { MemoButton } from "@/components/MemoButton";
import { PlayRoundButton } from "@/components/PlayRoundButton";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import {
  NUMBER_PYRAMID_CORRECTION_PENALTY,
  NUMBER_PYRAMID_SCORE_MAXIMUMS,
  NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO,
} from "@/games/number-pyramid/score";
import { PyramidFigure } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/PyramidFigure";
import { numberPyramidGameIdentity } from "@/games/number-pyramid/ui/number-pyramid-game-identity";
import { numberPyramidGroundDesign } from "@/games/number-pyramid/ui/number-pyramid-ground-design";
import {
  ERASE_INPUT_LABEL,
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type NumberPyramidHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const EXAMPLE_CELL_SIZE = "3.5rem";
const GOAL_CELL_SIZE = "3.75rem";

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "最初の盤面に/戻します。/時間は/戻りません。",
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

function ignorePress() {}

const buttonOperations: readonly {
  name: string;
  button: ReactNode;
  text: string;
}[] = [
  {
    name: "undo",
    button: <UndoButton disabled={false} onUndo={ignorePress} />,
    text: `「${PLAY_OPERATION_LABELS.undo}」で/1つ前に/戻します。`,
  },
  {
    name: "erase",
    button: (
      <PlayRoundButton
        icon={Eraser}
        accessibleName={ERASE_INPUT_LABEL}
        onClick={ignorePress}
      />
    ),
    text: "選んだマスの数を/1桁ずつ/消します。",
  },
  {
    name: "memo",
    button: <MemoButton active={false} onToggle={ignorePress} />,
    text: "オンにすると/入りそうな数を/小さく/書けます。/同じ数を/もう一度/書くと/消えます。",
  },
];

const scoreItems = Object.entries(NUMBER_PYRAMID_SCORE_MAXIMUMS) as [
  keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy}点から/入れ直し/1回ごとに/${NUMBER_PYRAMID_CORRECTION_PENALTY}点/下がります。`,
} as const satisfies Record<keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS, string>;

const scoreRows = {
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="空いたマスが/多い問題ほど/長くなります。"
    />
  ),
  accuracy: (
    <HowToPlayScoreRow
      measure="入れ直し"
      text="入れて/ほかのマスを/選んだ後で/その数を/消すか/変えると/数えます。"
    />
  ),
} as const satisfies Record<
  keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS,
  ReactNode
>;

export function NumberPyramidHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NumberPyramidHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={numberPyramidGameIdentity}
      description="空いたマスに/数を/入れて/足し算の/ピラミッドを/完成させる/パズルです。"
      goal={
        <div className="bg-play-ground p-3">
          <PyramidFigure
            label="ゴールの盤面"
            rows={[".", "12 .", ". . 5", "5 3 1 4"]}
            clueRows={[".", "12 .", ". . 5", "5 3 . ."]}
            cellSize={GOAL_CELL_SIZE}
          />
        </div>
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="上のマスの数は/すぐ下の2マスを/足した数です。/合わない所は/赤くなります。"
            resettable={false}
            examples={
              <>
                <PyramidFigure
                  label="5と3の上に8。足し算が合っている"
                  rows={["8", "5 3"]}
                  clueRows={[".", "5 3"]}
                  cellSize={EXAMPLE_CELL_SIZE}
                />
                <PyramidFigure
                  label="5と3の上に7。足し算が合っていない"
                  rows={["7", "5 3"]}
                  clueRows={[".", "5 3"]}
                  cellSize={EXAMPLE_CELL_SIZE}
                />
              </>
            }
          />
          <HowToPlayRule
            text="いちばん下の段には/1〜9が/入ります。/同じ数は/2回/使えません。"
            resettable={false}
            examples={
              <PyramidFigure
                label="いちばん下の段で4が重なり、2つとも赤くなっている"
                rows={[".", ". .", "4 1 4"]}
                clueRows={[".", ". .", "4 1 ."]}
                cellSize={EXAMPLE_CELL_SIZE}
              />
            }
          />
          <HowToPlayRule
            text="いちばん下の段が/全部/入ると/残りのマスは/自動で/埋まります。"
            resettable={false}
            examples={
              <PyramidFigure
                label="いちばん下の段から、上の段が全部埋まっている"
                rows={[".", ". .", "4 1 3"]}
                clueRows={[".", ". .", "4 1 ."]}
                cellSize={EXAMPLE_CELL_SIZE}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection
            title="入れ方"
            lead="マスを/選んで/数字を/押します。/2桁以上の数は/続けて/押します。/入れた数は/別の数を/押すと/変わります。"
          />
          <HowToPlaySection title="ボタン">
            {buttonOperations.map(({ name, button, text }) => (
              <HowToPlayOperationRow
                key={name}
                visual={
                  <span
                    aria-hidden="true"
                    inert
                    className="flex"
                    {...getPlaySceneAttributes(numberPyramidGroundDesign)}
                  >
                    {button}
                  </span>
                }
                text={text}
              />
            ))}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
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
