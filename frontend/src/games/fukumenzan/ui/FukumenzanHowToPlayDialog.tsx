import { Undo2 } from "lucide-react";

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
import { PlayActionButton } from "@/components/PlayActionButton";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { difficultyLevels } from "@/games/difficulty";
import pictogramSvg from "@/games/fukumenzan/assets/pictogram.svg?raw";
import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
import { getFukumenzanPoolSplitCount } from "@/games/fukumenzan/problem/problem-pool";
import {
  FUKUMENZAN_SCORE_MAXIMUMS,
  FUKUMENZAN_SPEED_ZERO_SCORE_RATIO,
} from "@/games/fukumenzan/score";
import { EquationFigure } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/EquationFigure";
import {
  candidateCountFigure,
  carryTwoRuleExample,
  crossedCardPlaceOperationExample,
  crossOperationExample,
  crossShownOperationExample,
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
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/GoalPlayback";
import { PanelGround } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/PanelGround";
import { ignoreFigureEvent } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/static-input";
import { TouchableExample } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/TouchableExample";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { FUKUMENZAN_INPUT_LABELS } from "@/games/fukumenzan/ui/input-labels";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type FukumenzanHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  /** 遊び方を閉じてチュートリアルを開く。開いた画面が渡す。 */
  onOpenTutorial?: () => void;
};

const game = { name: FUKUMENZAN_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;
const { notes } = FUKUMENZAN_INPUT_LABELS;

/** 基準時間に、数字を仮に置いて確かめる時間が加わるレベル。 */
const splitLevels = difficultyLevels
  .map(({ id }) => id)
  .filter((id) => getFukumenzanPoolSplitCount(id) > 0);

/** 例と図を並べる面に敷く地。式のマスは地を透かして描くので、面そのものを本番と同じ方眼の紙にする。 */
const panelGround = <PanelGround />;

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

// 何が残り何が0に戻るかは、本番の session に合わせる。盤面を戻すは経過時間と回数を引き継ぎ、別の問題は新しいプレイを始める。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `札と×を/全部外して/「${notes}」を/オフにした/最初の式に/戻します。/時間と/「${undo}」の回数は/そのまま続きます。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: `同じレベルの別の問題に/替えます。/「${notes}」は/オフで/始まります。`,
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
            "足し算が/合わない桁には/答えの下に/赤い線が/出ます。/線は一の位から/すき間なく/埋まっている桁にだけ/出ます。",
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
              `「${notes}」が/オフなら/札の入った文字を/押してから/別の文字を/押すと/札が/移ります。/札を/別の文字へ/運ぶと/「${notes}」が/オンでも/移ります。`,
              moveOperationExample,
            )}
            {renderOperation(
              "札の入った文字を/押してから/点線の枠を/押すと/札が/元の所へ/戻ります。/札の並びへ/運んでも/戻ります。",
              returnOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="×の付け方">
            {renderOperation(
              `「${notes}」を/オンにして/文字と/札を/押すと/その文字に/入らないと/思う札に/×を/付けられます。/同じ札を/もう一度/押すと/外れます。`,
              crossOperationExample,
            )}
            {renderOperation(
              "×は/文字ごとに/付くので/その文字を/選んでいる間だけ/札に/出ます。/同じ文字を/もう一度/押すか/何もない所を/押すと/選ぶ前に/戻ります。",
              crossShownOperationExample,
            )}
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空の文字に/×を/付けると/文字の右上の点線の丸に/10から/その文字に付けた×の数を/引いた数が/出ます。/ほかの文字に/札が/入っても/この数は/減りません。"
                arrangement="stacked"
                resettable={false}
                ground={panelGround}
                examples={
                  <HowToPlayExample
                    figure={
                      <EquationFigure
                        figure={candidateCountFigure}
                        selectedLetter="U"
                        label="D に 8 を入れ U を選んで 2〜7 と 9 に × を付けた式。U の右上に 3"
                      />
                    }
                  />
                }
              />
            </li>
            {renderOperation(
              `「${notes}」が/オフなら/×を/付けた札も/文字に/入ります。`,
              crossedCardPlaceOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                // 本番の待ったのボタンそのままの、押しても何も起きない静止の図。
                <span aria-hidden="true" inert className="flex">
                  <PlayActionButton
                    icon={<Undo2 />}
                    tone={fukumenzanToneClassNames.playAction}
                    label={undo}
                    onClick={ignoreFigureEvent}
                  />
                </span>
              }
              text={`「${undo}」を/押すと/最後に/動かした札か/付け外しした×が/元に/戻ります。`}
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
            text={`「${undo}」・「${restart}」・/札の入れ直し・×の付け外しは/何回/しても/点は/下がりません。`}
          />
        </HowToPlaySection>
      ))}
    />
  );
}
