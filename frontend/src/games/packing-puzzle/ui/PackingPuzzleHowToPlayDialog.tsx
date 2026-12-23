import { Hand, Move, RotateCw } from "lucide-react";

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
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import pictogramSvg from "@/games/packing-puzzle/assets/pictogram.svg?raw";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import {
  PACKING_PUZZLE_SCORE_MAXIMUMS,
  PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/packing-puzzle/score";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import { BoardFigure } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/BoardFigure";
import {
  emptyFigureState,
  filledFigureState,
  flippedFigurePieceShape,
  turnedFigurePieceShape,
  unfinishedFigureState,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { PieceTurnFigure } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/PieceTurnFigure";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type PackingPuzzleHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: PACKING_PUZZLE_DISPLAY_NAME, pictogramSvg };

const fillLabels = { allowed: "完成", disallowed: "未完成" };
const turnLabels = { allowed: "回す", disallowed: "裏返す" };

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "ピースを/全部/手元に/戻し/向きも/始めに/戻します。/時間は/そのまま/続きます。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/替えます。",
  },
];

export function PackingPuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PackingPuzzleHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="形の違うピースを/枠に/すき間なく/詰め込む/パズルです。"
      goal={
        <BoardFigure
          label="ゴールの盤面"
          puzzleState={filledFigureState}
          size="goal"
        />
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="全部のピースが/枠に/すき間なく/入ると/完成です。"
            resettable={false}
            ground={<PackingPuzzleGround />}
            examples={
              <>
                <HowToPlayExample
                  figure={
                    <BoardFigure
                      label="全部のピースが入った枠"
                      puzzleState={filledFigureState}
                      size="example"
                    />
                  }
                  caption={
                    <HowToPlayVerdict verdict="allowed" labels={fillLabels} />
                  }
                />
                <HowToPlayExample
                  figure={
                    <BoardFigure
                      label="すき間が残っている枠"
                      puzzleState={unfinishedFigureState}
                      size="example"
                    />
                  }
                  caption={
                    <HowToPlayVerdict
                      verdict="incomplete"
                      labels={fillLabels}
                    />
                  }
                />
              </>
            }
          />
          <HowToPlayRule
            text="ピースを/置けるのは/白い所だけです。"
            note="枠の/欠けや穴と/ほかのピースの上には/置けません。"
            arrangement="stacked"
            resettable={false}
            ground={<PackingPuzzleGround />}
            examples={
              <HowToPlayExample
                figure={
                  <BoardFigure
                    label="欠けと穴のある空の枠"
                    puzzleState={emptyFigureState}
                    size="example"
                  />
                }
              />
            }
          />
          <HowToPlayRule
            text="ピースは/90度ずつ/回せますが/裏返せません。"
            resettable={false}
            ground={<PackingPuzzleGround />}
            examples={
              <>
                <HowToPlayExample
                  figure={
                    <PieceTurnFigure
                      label="回したピース"
                      turnedShape={turnedFigurePieceShape}
                    />
                  }
                  caption={
                    <HowToPlayVerdict verdict="allowed" labels={turnLabels} />
                  }
                />
                <HowToPlayExample
                  figure={
                    <PieceTurnFigure
                      label="裏返したピース"
                      turnedShape={flippedFigurePieceShape}
                    />
                  }
                  caption={
                    <HowToPlayVerdict
                      verdict="disallowed"
                      labels={turnLabels}
                    />
                  }
                />
              </>
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="ピースの動かし方">
            <HowToPlayOperationRow
              visual={<RotateCw aria-hidden="true" className="size-6" />}
              text="手元のピースを/押すと/右回りに/90度/回ります。"
            />
            <HowToPlayOperationRow
              visual={<Move aria-hidden="true" className="size-6" />}
              text="ピースを/枠へ/運ぶと/置けます。/置いたピースも/運んで/動かせます。"
              note="重なる所や/はみ出す所で/離すと/手元に/戻ります。"
            />
            <HowToPlayOperationRow
              visual={<Hand aria-hidden="true" className="size-6" />}
              text="置いたピースを/押すと/手元に/戻ります。"
              note="向きを/変えるときは/手元に/戻してから/押します。"
            />
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
        </>
      }
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${PACKING_PUZZLE_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間が/1分なら/${PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO}分で/0点です。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text="ピースが/多いほど/回す回数が/多いほど/長く/なります。"
          />
          <HowToPlayScoreRow
            measure="操作の回数"
            text={`ピースの置き直しや/回した回数、/「${PLAY_OPERATION_LABELS.restart}」では/点は/下がりません。`}
          />
        </HowToPlaySection>
      }
    />
  );
}
