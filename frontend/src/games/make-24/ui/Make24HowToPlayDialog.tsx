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
import pictogramSvg from "@/games/make-24/assets/pictogram-showcase.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import {
  MAKE_24_SCORE_MAXIMUMS,
  MAKE_24_SPEED_ZERO_SCORE_RATIO,
} from "@/games/make-24/score";
import {
  MAKE_24_CLEAR_SELECTION_KEY,
  MAKE_24_UNDO_KEY,
  type Make24ArrowKey,
  make24ArrowKeys,
  make24OperatorKeys,
} from "@/games/make-24/ui/board/keyboard-input";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import {
  type Make24HowToPlayExample,
  orderExamples,
  pressExample,
  targetExample,
  valueExamples,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/make-24/ui/Make24HowToPlayDialog/GoalPlayback";
import { StuckFigure } from "@/games/make-24/ui/Make24HowToPlayDialog/StuckFigure";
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

const panelGround = <Make24Ground />;

function ignoreFigurePress() {}

function renderExamples(examples: readonly Make24HowToPlayExample[]) {
  return examples.map((example) => (
    <TouchableExample key={example.label} example={example} />
  ));
}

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
      description="4つの数を/計算して/24を/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="4つの数を/全部/1回ずつ/使って/24を/作ります。"
            note="24に/なれば/どんな作り方でも/正解です。"
            ground={panelGround}
            examples={<TouchableExample example={targetExample} />}
          />
          <HowToPlayRule
            text="引き算と/割り算は/押した順に/計算します。"
            arrangement="stacked"
            ground={panelGround}
            examples={renderExamples(orderExamples)}
          />
          <HowToPlayRule
            text="途中の数は/マイナスや/分数に/なっても/かまいません。"
            arrangement="stacked"
            ground={panelGround}
            examples={renderExamples(valueExamples)}
          />
          <HowToPlayRule
            text="0で/割る計算は/できません。"
            note="0を/足す・引く・掛ける計算は/できます。"
            ground={panelGround}
            examples={<TouchableExample example={zeroExample} />}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="計算の仕方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="数・記号・数の順に/押すと/2つの数が/1つに/なります。/できた数は/選んだままに/なるので/続けて記号を/押せます。"
                note="選んだ数か記号を/もう一度/押すと/選ぶのを/やめます。"
                ground={panelGround}
                examples={<TouchableExample example={pressExample} />}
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
              text={`「${undo}」で/最後の計算を/取り消します。/続けて/押せば/最初の/4つの数まで/戻せます。`}
              note={`取り消した計算で/先に押した数は/選んだままに/なります。/時間は/戻りません。/「${undo}」の回数が/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="24に/ならなかったとき">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`最後に/残った数が/24で/なければ/「${undo}」が/光ります。/戻して/別の計算を/試せます。`}
                note="途中で/24を/作れなくなっても/知らせは/出ません。/思いつかなければ/いつでも/戻せます。"
                resettable={false}
                ground={panelGround}
                examples={<StuckFigure />}
              />
            </li>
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
            measure="基準時間"
            text="24の作り方に/気づきにくい/問題ほど/長く/なります。"
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="何回/使っても/点は/下がりません。"
          />
        </HowToPlaySection>
      }
    />
  );
}
