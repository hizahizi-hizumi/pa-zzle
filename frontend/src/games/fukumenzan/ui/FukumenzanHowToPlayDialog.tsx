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
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import { difficultyLevels } from "@/games/difficulty";
import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
import { getFukumenzanPoolSplitCount } from "@/games/fukumenzan/problem/problem-pool";
import {
  FUKUMENZAN_SCORE_MAXIMUMS,
  FUKUMENZAN_SPEED_ZERO_SCORE_RATIO,
} from "@/games/fukumenzan/score";
import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { EquationFigure } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/EquationFigure";
import {
  candidateFigure,
  candidateOperationExample,
  carryTwoRuleExample,
  differentLetterRuleExample,
  type FukumenzanHowToPlayExample,
  leadingZeroRuleExamples,
  miscalculationLineRuleExample,
  moveOperationExample,
  placeOperationExample,
  replaceOperationExample,
  returnOperationExample,
  sameLetterRuleExample,
  sumRuleExamples,
  usedCandidateOperationExample,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/GoalPlayback";
import { ignoreFigureEvent } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/static-input";
import { TouchableExample } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/TouchableExample";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";
import { fukumenzanPictogram } from "@/games/fukumenzan/ui/fukumenzan-pictogram";
import {
  MEMO_BUTTON_NAME,
  MEMO_INPUT_LABEL,
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type FukumenzanHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  /** 遊び方を閉じてチュートリアルを開く。開いた画面が渡す。 */
  onOpenTutorial?: () => void;
};

const game = { name: FUKUMENZAN_DISPLAY_NAME, pictogram: fukumenzanPictogram };

const { undo, restart } = PLAY_OPERATION_LABELS;

/** 基準時間に、数字を仮に置いて確かめる時間が加わるレベル。 */
const splitLevels = difficultyLevels
  .map(({ id }) => id)
  .filter((id) => getFukumenzanPoolSplitCount(id) > 0);

const panelGround = <FukumenzanGround />;

/** 形のルール。できる形とできない形を、どちらも触れる例にして対で並べる。 */
function renderPairRule(
  text: string,
  [allowed, disallowed]: readonly [
    FukumenzanHowToPlayExample,
    FukumenzanHowToPlayExample,
  ],
) {
  return (
    <HowToPlayRule
      text={text}
      ground={panelGround}
      examples={
        <>
          <TouchableExample example={allowed} />
          <TouchableExample example={disallowed} />
        </>
      }
    />
  );
}

/** ルール1つの、触れる例1つ。 */
function renderSingleRule(text: string, example: FukumenzanHowToPlayExample) {
  return (
    <HowToPlayRule
      text={text}
      arrangement="stacked"
      ground={panelGround}
      examples={<TouchableExample example={example} />}
    />
  );
}

/** 操作の例1つ。まとまりの見出しの下に、一文と触れる例を置く。 */
function renderOperation(text: string, example: FukumenzanHowToPlayExample) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        arrangement="stacked"
        ground={panelGround}
        examples={<TouchableExample example={example} />}
      />
    </li>
  );
}

// 何が残り何が0に戻るかは、本番の session に合わせる。盤面を戻すは経過時間と回数を引き継ぎ、リセットと別の問題は新しい
// プレイを始める。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `札を/全部外し/候補も/全部消して/「${MEMO_INPUT_LABEL}」を/オフにした/最初の式に/戻します。/時間と/「${undo}」の回数は/そのまま続きます。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/「${undo}」の回数も/0に戻して/同じ問題を/最初から/やり直します。/「${MEMO_INPUT_LABEL}」は/オフで/始まります。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: `同じレベルの別の問題に/替えます。/「${MEMO_INPUT_LABEL}」は/オフで/始まります。`,
  },
];

/** 結果画面と同じ順に、評価の項目を満点と並べる。 */
const scoreItems = Object.entries(FUKUMENZAN_SCORE_MAXIMUMS) as [
  keyof typeof FUKUMENZAN_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間が/1分なら/${FUKUMENZAN_SPEED_ZERO_SCORE_RATIO}分で/0点です。`,
} as const satisfies Record<keyof typeof FUKUMENZAN_SCORE_MAXIMUMS, string>;

/**
 * 遊び方。ルール・操作・採点のタブで、本番の式と札の列の部品で描いた触れる例と話し言葉の一文を並べる。
 * 例は本番の遷移で動き、先頭の0と計算違いの知らせとクリア演出を本番と同じに返す。
 */
export function FukumenzanHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: FukumenzanHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={fukumenzanGroundDesign}
      description="文字に/0〜9の数字を/入れて/足し算を/正しい式に/する/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderSingleRule(
            "同じ文字には/同じ数字を/入れます。",
            sameLetterRuleExample,
          )}
          {renderSingleRule(
            "札は/0〜9が/1枚ずつしか/ないので/違う文字には/違う数字が/入ります。",
            differentLetterRuleExample,
          )}
          {renderPairRule(
            "2桁以上の数は/いちばん左に/1〜9のどれかを/入れます。",
            leadingZeroRuleExamples,
          )}
          {renderPairRule(
            "どの桁も/上の数字と/右の桁からの繰り上がりを/足した数の一の位が/答えの数字に/なるように/します。/いちばん左の桁からは/繰り上がりません。",
            sumRuleExamples,
          )}
          {renderSingleRule(
            "3つの数の足し算では/2繰り上がることも/あります。",
            carryTwoRuleExample,
          )}
          {renderSingleRule(
            "足し算が/合わない桁は/数字が/赤くなり/答えの下に/赤い線が/出ます。/知らせは/一の位から/すき間なく/埋まっている桁にだけ/出ます。",
            miscalculationLineRuleExample,
          )}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="札の入れ方">
            {renderOperation(
              "札と文字の/どちらを/先に/押しても/札が/入ります。/札を/文字へ/運んでも/入ります。",
              placeOperationExample,
            )}
            {renderOperation(
              "札の入った文字に/別の札を/入れると/前の札は/元の所へ/戻ります。",
              replaceOperationExample,
            )}
            {renderOperation(
              `札の入った文字から/別の文字へ/札を/運ぶと/札が/移ります。/${MEMO_BUTTON_NAME}で/「${MEMO_INPUT_LABEL}」を/オンにしていても/移ります。/押すだけでは/移らず、/押した文字が/選ばれます。`,
              moveOperationExample,
            )}
            {renderOperation(
              "札の入った文字を/押してから/札の並びの/淡い数字を/押すと/札が/元の所へ/戻ります。/札の並びへ/運んでも/戻ります。",
              returnOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="メモの書き方">
            {renderOperation(
              `${MEMO_BUTTON_NAME}で/「${MEMO_INPUT_LABEL}」を/オンにして/文字と/札を/押すと/その文字に/入るかもしれない/数字を/候補として/書けます。/同じ札を/もう一度/押すと/消えます。/「${MEMO_INPUT_LABEL}」が/オンの間は/札の数字が/小さく/なり、/書いた数字の/札は/色が/濃く/なります。`,
              candidateOperationExample,
            )}
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`候補は/その文字の/全部の場所に/出て、/「${MEMO_INPUT_LABEL}」を/オフにしても/残ります。/ほかの文字に/入っている数字の/候補は/淡く/描かれます。/文字に/札を/入れると/候補は/隠れます。`}
                arrangement="stacked"
                resettable={false}
                ground={panelGround}
                examples={
                  <HowToPlayExample
                    figure={
                      <EquationFigure
                        figure={candidateFigure}
                        label="D に 8 を入れ U に 0 と 2 と 8 の候補を書いた式。U の2つの場所に候補が出て 8 は淡く描いてある"
                      />
                    }
                  />
                }
              />
            </li>
            {renderOperation(
              `「${MEMO_INPUT_LABEL}」が/オンなら/ほかの文字に/入っている数字も/札の並びの/淡い数字を/押して/書いたり/消したり/できます。`,
              usedCandidateOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span
                  aria-hidden="true"
                  inert
                  className="flex"
                  {...getPlaySceneAttributes(fukumenzanGroundDesign)}
                >
                  <UndoButton disabled={false} onUndo={ignoreFigureEvent} />
                </span>
              }
              text={`「${undo}」を/押すと/最後に/動かした札か/書いたり/消したりした/候補が/元に/戻ります。`}
              note={`時間は/止まりません。/「${undo}」の回数が/増えます。/「${restart}」を/選ぶと/それより前の手には/戻れません。`}
            />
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
          <HowToPlayScoreRow
            measure="基準時間"
            text={`文字の種類が/多いほど/式が/長いほど/長く/なります。/レベル${splitLevels.join("・")}は/数字を/仮に/置いて/確かめる/時間も/加わります。`}
          />
          <HowToPlayScoreRow
            measure="操作の回数"
            text={`「${undo}」・「${restart}」・/札の入れ直し・候補の書き消しは/何回/しても/点は/下がりません。`}
          />
        </HowToPlaySection>
      ))}
    />
  );
}
