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
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import { NUMBER_PYRAMID_UPPER_MEMO_LIMIT } from "@/games/number-pyramid/puzzle/state";
import {
  NUMBER_PYRAMID_CORRECTION_PENALTY,
  NUMBER_PYRAMID_SCORE_MAXIMUMS,
  NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO,
} from "@/games/number-pyramid/score";
import {
  NUMBER_PYRAMID_MEMO_KEY,
  NUMBER_PYRAMID_UNDO_KEY,
  type NumberPyramidArrowKeyMove,
  numberPyramidArrowKeys,
  numberPyramidEraseKeys,
} from "@/games/number-pyramid/ui/keyboard-input";
import { CorrectionFlows } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/CorrectionFlows";
import {
  changeOperationExample,
  distinctRuleExample,
  enterOperationExample,
  eraseMemoOperationExample,
  eraseOperationExample,
  fillRuleExample,
  hiddenMemoOperationExample,
  memoOperationExample,
  multiDigitMemoOperationExample,
  multiDigitOperationExample,
  sumRuleExample,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/TouchableExample";
import { numberPyramidGameIdentity } from "@/games/number-pyramid/ui/number-pyramid-game-identity";
import { numberPyramidGroundDesign } from "@/games/number-pyramid/ui/number-pyramid-ground-design";
import {
  ERASE_BUTTON_NAME,
  MEMO_BUTTON_NAME,
  MEMO_INPUT_LABEL,
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type NumberPyramidHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "入れた数も/メモも/全部消して/最初の盤面に/戻します。/時間と/入れ直しの回数は/0に戻らず/続きから/数えます。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間と/入れ直しの回数も/0に戻して/同じ問題を/最初から/やり直します。",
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
} as const satisfies Record<NumberPyramidArrowKeyMove["key"], string>;

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: numberPyramidArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["0〜9"],
    description: "選んだマスに/数を/入れます。",
  },
  {
    keys: numberPyramidEraseKeys,
    description: `${ERASE_BUTTON_NAME}と/同じです。`,
  },
  {
    keys: [NUMBER_PYRAMID_MEMO_KEY.toUpperCase()],
    description: `${MEMO_BUTTON_NAME}と/同じです。`,
  },
  {
    keys: ["Ctrl", NUMBER_PYRAMID_UNDO_KEY.toUpperCase()],
    description: `「${undo}」と/同じです。`,
  },
];

const scoreItems = Object.entries(NUMBER_PYRAMID_SCORE_MAXIMUMS) as [
  keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/点が/少しずつ/下がって/基準時間の${NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO}倍で/0点に/なります。`,
  accuracy: `入れ直しのたびに/${NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy}点から/引きます。/0点より下には/なりません。`,
} as const satisfies Record<keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS) {
  return item === "speed" ? (
    <HowToPlayScoreRow
      measure="基準時間"
      text="数字を/押す回数や/計算の回数が/多い問題ほど/長くなります。/どの数の組が/入るかを/考える所が/多い問題も/長くなります。"
    />
  ) : (
    <>
      <HowToPlayScoreRow
        measure="入れ直し"
        deduction={`1回 −${NUMBER_PYRAMID_CORRECTION_PENALTY}点`}
        text="一度/入れた数を/後で/消すか/変えると/画面の上の「入れ直し」が/増えます。/ほかのマスを/選ぶ前なら/1マスにつき/1回だけは/消しても/変えても/増えません。"
        figure={<CorrectionFlows />}
      />
      <HowToPlayScoreRow
        measure="まとめて1回に/なる直し"
        text="次の数を/入れるまでに/続けて/消した数は/いくつでも/1回です。/直した数に/合わせて/上のマスも/直したときと/いちばん下の段で/2マスの数を/入れ替えたときも/1回です。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・「${restart}」`}
        text={`「${undo}」で/数が/消えたときも/同じ数え方で/増えます。/「${restart}」では/数が/いくつ/消えても/1回だけ/増えます。`}
      />
    </>
  );
}

export function NumberPyramidHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NumberPyramidHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={numberPyramidGameIdentity}
      description="下の2マスを/足した数が/上のマスに/入るように/ピラミッドの空いたマスを/埋める/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="上のマスには/すぐ下の2マスを/足した数を/入れます。"
            note="上のマスと/すぐ下の2マスが/埋まって/足し算が/合っていないと/3マスとも/赤くなります。"
            arrangement={sumRuleExample.arrangement}
            examples={<TouchableExample example={sumRuleExample} rule="sum" />}
          />
          <HowToPlayRule
            text="いちばん下の段には/1〜9から/選んで/全部違う数を/入れます。"
            note="いちばん下の段に/同じ数が/あると/その数が/赤くなります。/答えと/違う数でも/それだけでは/赤くなりません。"
            arrangement={distinctRuleExample.arrangement}
            examples={
              <TouchableExample example={distinctRuleExample} rule="distinct" />
            }
          />
          <HowToPlayRule
            text="いちばん下の段を/全部/埋めると/下の2マスを/足した数で/上の空いたマスも/自動で/埋まります。"
            note="上のマスから/先に/入れても/かまいません。"
            arrangement={fillRuleExample.arrangement}
            examples={<TouchableExample example={fillRuleExample} />}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="入れ方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空いたマスを/押して/選びます。/盤面の下に/並んだ数字を/押すと/選んだマスに/数が/入ります。"
                note="最初からある数は/変えられません。"
                arrangement={enterOperationExample.arrangement}
                examples={<TouchableExample example={enterOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="2桁や3桁の数は/数字を/1つずつ/続けて/押すと/入ります。/12なら/1の次に/2を/押します。"
                arrangement={multiDigitOperationExample.arrangement}
                examples={
                  <TouchableExample example={multiDigitOperationExample} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="数を/入れたマスを/選んで/別の数字を/押すと/新しい数に/変わります。"
                arrangement={changeOperationExample.arrangement}
                examples={<TouchableExample example={changeOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`数を/入れたマスを/選んで/${ERASE_BUTTON_NAME}を/押すと/入れた数が/1桁ずつ/消えます。`}
                arrangement={eraseOperationExample.arrangement}
                examples={<TouchableExample example={eraseOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title={MEMO_INPUT_LABEL}
            lead={`${MEMO_BUTTON_NAME}を/押すと/メモを/書けます。/もう一度押すと/また/数を/入れられます。`}
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/選んで/数字を/押すと/入りそうな数を/小さく/書けます。"
                note="同じ数字を/もう一度押すと/そのメモが/消えます。/数の入ったマスには/メモを/書けないので/数字を/押せません。"
                arrangement={memoOperationExample.arrangement}
                examples={<TouchableExample example={memoOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="上のマスには/2桁や3桁のメモも/続けて/押して/書けます。/12と13なら/1・2・1・3と/押します。"
                note={`上のマスのメモは/1マスに/${NUMBER_PYRAMID_UPPER_MEMO_LIMIT}つまでです。/${NUMBER_PYRAMID_UPPER_MEMO_LIMIT}つ書いた後は/書いた数を/消す数字だけ/押せます。`}
                arrangement={multiDigitMemoOperationExample.arrangement}
                examples={
                  <TouchableExample example={multiDigitMemoOperationExample} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="メモを/書いたマスに/数を/入れると/メモは/隠れます。/数を/消すと/また/出てきます。"
                arrangement={hiddenMemoOperationExample.arrangement}
                examples={
                  <TouchableExample example={hiddenMemoOperationExample} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`メモを/書いたマスを/選んで/${ERASE_BUTTON_NAME}を/押すと/そのマスのメモが/全部/消えます。`}
                arrangement={eraseMemoOperationExample.arrangement}
                examples={
                  <TouchableExample example={eraseMemoOperationExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span
                  {...getPlaySceneAttributes(numberPyramidGroundDesign)}
                  aria-hidden="true"
                  inert
                  className="flex"
                >
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/盤面が/1つ前に/戻ります。/入れた数も/メモも/戻せます。`}
              note="時間と/入れ直しの回数は/戻りません。"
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
