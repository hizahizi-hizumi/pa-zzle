import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import pictogramSvg from "@/games/packing-puzzle/assets/pictogram.svg?raw";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import {
  PACKING_PUZZLE_SCORE_MAXIMUMS,
  PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/packing-puzzle/score";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import {
  completionRuleExample,
  type PackingPuzzleHowToPlayExample,
  placementRuleExamples,
  placeOperationExample,
  returnOperationExample,
  turnOperationExample,
  turnRuleExamples,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample";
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

function renderOperation(
  text: string,
  note: string | undefined,
  example: PackingPuzzleHowToPlayExample,
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        ground={<PackingPuzzleGround />}
        examples={<TouchableExample example={example} />}
      />
    </li>
  );
}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "置いたピースを/すべて/手元に/戻して/向きも/始めに/戻します。/時間は/そのままです。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: ["↑", "↓", "←", "→"],
    description:
      "ピースを/選びます。/持ち上げている間は/ピースを/1マスずつ/動かします。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "選んだピースを/持ち上げます。/もう一度/押すと/その場所に/置きます。",
  },
  {
    keys: ["R"],
    description:
      "手元のピースを/右に/90度/回します。/持ち上げている間も/回せます。",
  },
  {
    keys: ["Delete", "Backspace"],
    description: "置いたピースを/手元に/戻します。",
  },
  { keys: ["Esc"], description: "持ち上げたピースを/元の場所に/戻します。" },
];

export function PackingPuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PackingPuzzleHowToPlayDialogProps) {
  const [openGap, chocolateGap] = placementRuleExamples;
  const [turnedGap, flippedGap] = turnRuleExamples;
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="形の違うピースを/すべて使って/枠を/すき間なく/埋める/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="ピースを/すべて/枠に入れて/すき間を/なくすと/完成です。"
            arrangement="stacked"
            ground={<PackingPuzzleGround />}
            examples={
              <TouchableExample
                example={completionRuleExample}
                caption="completion"
              />
            }
          />
          <HowToPlayRule
            text="ピースは/チョコや/ほかのピースに/重ならず/枠からも/はみ出さない所に/置けます。"
            note="置けない所で/離すと/つかえたマスに/印が出て/元の場所に/戻ります。"
            ground={<PackingPuzzleGround />}
            examples={
              <>
                <TouchableExample example={openGap} caption="placement" />
                <TouchableExample example={chocolateGap} caption="placement" />
              </>
            }
          />
          <HowToPlayRule
            text="ピースは/裏返さずに/回すだけで/すき間に/合わせます。"
            ground={<PackingPuzzleGround />}
            examples={
              <>
                <TouchableExample example={turnedGap} caption="turn" />
                <TouchableExample example={flippedGap} caption="turn" />
              </>
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="ピースの動かし方">
            {renderOperation(
              "手元のピースを/押すと/右に/90度/回ります。",
              undefined,
              turnOperationExample,
            )}
            {renderOperation(
              "ピースを/枠まで/運んで/離すと/置けます。/置いたピースも/運んで/動かせます。",
              "指で運ぶと/ピースは/指の上に/浮きます。/置ける所に/来ると/入るマスに/濃い影が/出ます。",
              placeOperationExample,
            )}
            {renderOperation(
              "置いたピースを/押すと/手元に/戻ります。",
              "向きを/変えるときは/手元に/戻してから/もう一度/押して/回します。",
              returnOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
            </li>
          </HowToPlaySection>
        </>
      }
      scoring={
        <>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${PACKING_PUZZLE_SCORE_MAXIMUMS.speed}点`}
            lead={`問題ごとの/基準時間以内なら/満点です。/超えると/点が/下がります。/基準時間の/${PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO}倍かかると/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="ピースや/回す回数が/多い問題と/入るピースを/見つけにくい/問題ほど/長くなります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title="点に入らないもの"
            lead={`置き直し・/回した回数・/「${PLAY_OPERATION_LABELS.restart}」は/何回でも/点は/下がりません。`}
          />
        </>
      }
    />
  );
}
