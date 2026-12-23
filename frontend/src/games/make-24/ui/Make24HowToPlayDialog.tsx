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
import pictogramSvg from "@/games/make-24/assets/pictogram.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { make24GuideExampleProblems } from "@/games/make-24/problem/guide-examples";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import {
  MAKE_24_SCORE_MAXIMUMS,
  MAKE_24_SPEED_ZERO_SCORE_RATIO,
} from "@/games/make-24/score";
import { make24Tutorial } from "@/games/make-24/tutorial/tutorial";
import {
  MAKE_24_CLEAR_SELECTION_KEY,
  MAKE_24_UNDO_KEY,
  type Make24ArrowKey,
  make24ArrowKeys,
  make24OperatorKeys,
} from "@/games/make-24/ui/board/keyboard-input";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { TouchableExample } from "@/games/make-24/ui/Make24HowToPlayDialog/TouchableExample";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type Make24HowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: MAKE_24_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const goalCards = make24Tutorial.goal().cards;

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `最初の/4つの数に/戻します。/時間と/「${undo}」の回数は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間と/「${undo}」の回数は/0に/戻ります。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const arrowKeyLabels = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
} as const satisfies Record<Make24ArrowKey, string>;

// Enter と Space は、数と記号がボタンなのでブラウザが受け、盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: make24ArrowKeys.map((key) => arrowKeyLabels[key]),
    description: "数と記号の間を/動きます。",
  },
  { keys: ["Enter", "Space"], description: "今いる数か記号を/押します。" },
  {
    keys: ["0〜9"],
    description:
      "1けたの数を/押します。/同じ数が/2つ以上あるときは/使えません。",
  },
  {
    keys: make24Operators.map((operator) => make24OperatorKeys[operator]),
    description: "記号を/押します。",
  },
  {
    keys: [MAKE_24_CLEAR_SELECTION_KEY],
    description: "選んだ数と記号を/外します。",
  },
  { keys: [MAKE_24_UNDO_KEY], description: `「${undo}」を/使います。` },
];

export function Make24HowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: Make24HowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="4つの数で/24を/作る/パズルです。"
      goal={
        <div inert className="w-72">
          <Make24Board
            label="ゴールの盤面"
            cards={goalCards}
            selection={null}
            operation={null}
            completed
            interactionDisabled
            onPressCard={ignoreFigurePress}
            onPressOperator={ignoreFigurePress}
          />
        </div>
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="4つの数を/全部/1回ずつ/使って/24に/します。"
            note="24に/なれば/どんな作り方でも/正解です。"
            examples={
              <TouchableExample
                numbers={make24GuideExampleProblems.target.numbers}
              />
            }
          />
          <HowToPlayRule
            text="引き算と/割り算は/押した順に/計算します。"
            examples={
              <TouchableExample
                numbers={make24GuideExampleProblems.order.numbers}
              />
            }
          />
          <HowToPlayRule
            text="途中の数は/マイナスや/分数に/なっても/かまいません。"
            note="0では/割れません。"
            examples={
              <TouchableExample
                numbers={make24GuideExampleProblems.value.numbers}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection
            title="計算の仕方"
            lead="数・記号・数の順に/押すと/2つの数が/1つに/なります。/できた数は/選んだままに/なるので/続けて記号を/押せます。/選んだ数か記号を/もう一度押すと/選ぶのを/やめます。"
          />
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の計算の前に/戻します。/その計算で/初めに押した数は/選んだままに/なります。`}
              note="時間は/戻りません。"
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
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${MAKE_24_SCORE_MAXIMUMS.speed}点`}
          lead={`基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${MAKE_24_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="使った回数では/点は下がりません。"
          />
        </HowToPlaySection>
      }
    />
  );
}
