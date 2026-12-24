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
} from "@/games/make-24/ui/board/keyboard-input";
import { make24OperatorKeys } from "@/games/make-24/ui/formula/formula-keys";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import {
  chainExample,
  type Make24HowToPlayExample,
  orderExamples,
  pressExample,
  reselectExample,
  stuckExample,
  targetExample,
  valueExamples,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/make-24/ui/Make24HowToPlayDialog/GoalPlayback";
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
    text: `時間は/そのままで/最初の/4つの数に/戻します。/戻す前の/計算は/「${undo}」でも/取り戻せません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間も/回数も/0に/戻して/同じ問題を/最初から/やり直します。`,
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
    description: "枠を/隣の数や記号へ/動かします。",
  },
  { keys: ["Enter", "Space"], description: "枠の付いた/数か記号を/押します。" },
  {
    keys: ["0〜9"],
    description:
      "キーの数字と/同じ数を/押します。/10以上の数・/マイナスの数・/分数と、/同じ数が/2つ以上/あるときは/矢印キーと/Enterで/押します。",
  },
  {
    keys: make24Operators.map((operator) => make24OperatorKeys[operator]),
    description: "記号を/押します。",
  },
  {
    keys: [MAKE_24_CLEAR_SELECTION_KEY],
    description: "数や記号を/選ぶのを/やめます。",
  },
  { keys: [MAKE_24_UNDO_KEY], description: `「${undo}」を/押します。` },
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
      description="4つの数を/全部/使って/24を/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="4つの数を/全部/1回ずつ/使って/24を/作ります。"
            note="作り方が/何通りか/あるときは/どれで/作っても/正解です。"
            ground={panelGround}
            examples={<TouchableExample example={targetExample} />}
          />
          <HowToPlayRule
            text="引き算と/割り算は/押す順で/答えが/変わります。"
            arrangement="stacked"
            ground={panelGround}
            examples={renderExamples(orderExamples)}
          />
          <HowToPlayRule
            text="計算の途中で/数が/マイナスや/分数に/なっても/かまいません。"
            arrangement="stacked"
            ground={panelGround}
            examples={renderExamples(valueExamples)}
          />
          <HowToPlayRule
            text="0で/割る計算は/できません。"
            note="0を/足す・引く・掛ける計算は/できます。/0を/ほかの数で/割る計算も/できます。"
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
                text="数・記号・数の順に/押すと/2つの数を/計算して/1つに/します。"
                ground={panelGround}
                examples={<TouchableExample example={pressExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="計算して/できた数は/選んだままに/なります。/続けて/記号を/押せます。"
                ground={panelGround}
                examples={<TouchableExample example={chainExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="記号を/選ぶ前なら/別の数を/押して/選び直せます。/記号は/別の記号を/押すと/選び直せます。"
                note="自分で/選んだ数や記号を/もう一度/押すと/選ぶのを/やめます。"
                ground={panelGround}
                examples={<TouchableExample example={reselectExample} />}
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
              note={`取り消した計算の/1つ目の数は/選んだままに/なります。/続けて/記号を/押せます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="24に/ならなかったとき">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`最後に/残った数が/24で/なければ/「${undo}」が/光ります。/「${undo}」で/戻すと/別の計算を/試せます。`}
                note={`途中で/作り方を/思いつかないときも/「${undo}」で/戻せます。/24を/作れなくなっていても/途中では/「${undo}」は/光りません。`}
                ground={panelGround}
                examples={<TouchableExample example={stuckExample} />}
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
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${MAKE_24_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text="24の作り方を/思いつきにくい/問題ほど/長く/なります。/最初の計算で/24を/作れなくなりやすい/問題も/長く/なります。"
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="何回/使っても/点は/下がりません。/使った回数は/結果の/「採点内訳」に/出ます。"
          />
        </HowToPlaySection>
      }
    />
  );
}
