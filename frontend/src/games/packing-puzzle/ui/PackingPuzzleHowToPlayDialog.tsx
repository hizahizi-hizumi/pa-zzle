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
  moveOperationExample,
  type PackingPuzzleHowToPlayExample,
  placementRuleExamples,
  placeOperationExample,
  returnOperationExample,
  turnOperationExample,
  turnRuleExamples,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";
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
    text: "すべてのピースを/始めの向きで/手元に/戻します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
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
      "ピースを/選びます。/Enterか/Spaceで/持ち上げたピースは/1マスずつ/動かせます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "選んだピースを/持ち上げます。/もう一度/押すと/動かした所に/置きます。",
  },
  {
    keys: ["R"],
    description:
      "手元のピースを/右に/90度/回します。/持ち上げたピースも/回せます。",
  },
  {
    keys: ["Delete", "Backspace"],
    description: "置いたピースを/手元に/戻します。",
  },
  { keys: ["Esc"], description: "持ち上げたピースを/動かすのを/やめます。" },
];

export function PackingPuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PackingPuzzleHowToPlayDialogProps) {
  const [openGap, roundCookieGap] = placementRuleExamples;
  const [turnedGap, flippedGap] = turnRuleExamples;
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={packingPuzzleGroundDesign}
      description="形の違うピースを/すべて使って/枠を/すき間なく/埋める/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="すべてのピースを/使って/丸いクッキー/以外のマスを/すき間なく/埋めると/完成です。"
            note="丸いクッキーは/始めから/枠に入っていて/動きません。"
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
            text="枠の中で/丸いクッキーにも/ほかのピースにも/重ならない所に/ピースを/置けます。"
            note="置けない所で/離すと/重なったマスや/枠から/はみ出したマスに/印が出ます。/ピースは/手元に/戻ります。"
            ground={<PackingPuzzleGround />}
            examples={
              <>
                <TouchableExample example={openGap} caption="placement" />
                <TouchableExample
                  example={roundCookieGap}
                  caption="placement"
                />
              </>
            }
          />
          <HowToPlayRule
            text="ピースを/裏返さずに/回して/すき間に/合わせます。"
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
              "手元のピースを/枠まで/運んで/離すと/置けます。",
              "指で/運ぶと/ピースは/指の少し上に/見えます。/ピースが/入るマスに/灰色の影が/出たら/離します。",
              placeOperationExample,
            )}
            {renderOperation(
              "置いたピースを/枠の中の/別の所へ/運んで/離すと/置き直せます。",
              undefined,
              moveOperationExample,
            )}
            {renderOperation(
              "置いたピースを/押すと/手元に/戻ります。/手元か/枠の外まで/運んで/離しても/戻ります。",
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
              text="ピースが/多い問題ほど/長くなります。/答えの向きまで/回す回数が/多い問題と/入るピースを/見つけにくい問題も/長くなります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title="点に入らないもの"
            lead={`ピースを/回すのも/置き直すのも/何回/しても/点は/下がりません。/「${PLAY_OPERATION_LABELS.restart}」を/使っても/下がりません。`}
          />
        </>
      }
    />
  );
}
