import type { ReactNode } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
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
import { useWideScreen } from "@/components/wide-screen";
import {
  CHANGE_KANA_FORM_INPUT_LABEL,
  ERASE_BUTTON_NAME,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import {
  WADO_KAICHIN_MISMATCHED_KANJI_PENALTY,
  WADO_KAICHIN_SCORE_MAXIMUMS,
  WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO,
} from "@/games/wado-kaichin/score";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import { WADO_KAICHIN_MISMATCHED_KANJI_LABEL } from "@/games/wado-kaichin/ui/score-vocabulary";
import { listMadeWords } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-board";
import {
  arrowRuleExample,
  changeFormOperationExample,
  doubledKanjiRuleExample,
  eraseOperationExample,
  missingWordRuleExample,
  nativeReadingRuleExample,
  okuriganaOperationExample,
  placeOperationExample,
  scrollOperationExample,
  solvedFigure,
  type WadoKaichinHowToPlayExample,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { FigureCoin } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/FigureCoin";
import { GoalPlayback } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/GoalPlayback";
import { MadeWords } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/MadeWords";
import { RepeatedKanjiFigure } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/RepeatedKanjiFigure";
import { TouchableExample } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/TouchableExample";
import { WordsVerdict } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/WordsVerdict";
import { wadoKaichinGameIdentity } from "@/games/wado-kaichin/ui/wado-kaichin-game-identity";

type WadoKaichinHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.replay,
    text: "入れた漢字を/消して/同じ問題を/最初から/やり直します。/時間と/合わなかった字の数も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["A", "〜", "Z"], description: "読みを/ローマ字で/打ちます。" },
  { keys: ["Backspace"], description: "最後に/打った文字を/消します。" },
  {
    keys: ["←", "→", "↑", "↓"],
    description: "並んだ漢字から/1つを/選びます。",
  },
  {
    keys: ["Enter"],
    description:
      "漢字を/選んでいないときは/最初の漢字を/選びます。/選んでいるときは/その漢字を/真ん中に/入れます。",
  },
];

const scrollKanjiCount = wadoKaichinGuideDictionary.listKanjiByReading(
  scrollOperationExample.reading,
).length;

function renderMadeWords(words: readonly string[]): ReactNode {
  return <MadeWords words={words} />;
}

function renderOperation(
  text: string,
  example: WadoKaichinHowToPlayExample,
  { note, caption }: { note?: string; caption?: ReactNode } = {},
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        examples={
          <TouchableExample example={example} renderCaption={() => caption} />
        }
      />
    </li>
  );
}

export function WadoKaichinHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: WadoKaichinHowToPlayDialogProps) {
  const wide = useWideScreen();
  return (
    <HowToPlayOverlay
      open={open}
      game={wadoKaichinGameIdentity}
      description="まわりの4つの漢字/すべてと/熟語になる漢字を/硬貨の真ん中に/入れる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="真ん中に/漢字を/1つ/入れて/まわりの4つの漢字と/2字の熟語を/4つ/作ります。/どの熟語も/矢印の向きに/読みます。"
            note="4つとも/熟語になれば/どの漢字でも/クリアです。"
            arrangement="stacked"
            examples={
              <>
                <HowToPlayExample
                  figure={<FigureCoin {...solvedFigure} />}
                  caption={
                    <WordsVerdict
                      words={listMadeWords(
                        solvedFigure.surroundings,
                        solvedFigure.center,
                        wadoKaichinGuideDictionary,
                      )}
                    />
                  }
                />
                <TouchableExample
                  example={missingWordRuleExample}
                  renderCaption={(words) => <WordsVerdict words={words} />}
                />
              </>
            }
          />
          <HowToPlayRule
            text="熟語になった/2つの漢字の間の矢印が/太く/なります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={arrowRuleExample}
                renderCaption={renderMadeWords}
              />
            }
          />
          <HowToPlayRule
            text="「人物」のような/音読みの熟語だけでなく/「夏物（なつもの）」のような/訓読みの熟語も/作れます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={nativeReadingRuleExample}
                renderCaption={renderMadeWords}
              />
            }
          />
          <HowToPlayRule
            text="「人人」のように/同じ漢字を/重ねても/熟語は/作れません。"
            note="辞書にある言葉でも/あまり/使われないと/熟語に/数えないことが/あります。/そのときは/矢印が/太く/なりません。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={doubledKanjiRuleExample}
                renderCaption={renderMadeWords}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="漢字の入れ方">
            {renderOperation(
              `${
                wide
                  ? "文字のキーを/押して/漢字の読みを/打ちます。"
                  : "上の段で/「な」などの行を/押してから/下の段の文字を/押して/漢字の読みを/打ちます。"
              }/その読みの漢字が/並ぶので/1つを/押して/真ん中に/入れます。`,
              placeOperationExample,
              {
                note: "漢字は/何度でも/入れ替えられます。/入れた後に/次の文字を/打つと/前の読みが/消えて/新しい読みに/なります。",
              },
            )}
            {renderOperation(
              "送りがなの付く言葉は/送りがなまで/打ちます。/「うごく」と/打つと/「動く」の「動」が/並びます。",
              okuriganaOperationExample,
              {
                note: "「うご」までだと/その読みの漢字が/無いので/「漢字なし」と/出ます。/並ぶ漢字は/常用漢字だけです。",
              },
            )}
            {renderOperation(
              `「${CHANGE_KANA_FORM_INPUT_LABEL}」を/押すと/最後に/打った文字が/「が」「ぱ」や/小さい「ょ」などに/変わります。`,
              changeFormOperationExample,
              {
                note: "押すたびに/「は」「ば」「ぱ」と/順に/変わります。",
              },
            )}
            {renderOperation(
              `${ERASE_BUTTON_NAME}を/押すと/最後に/打った文字が/消えます。`,
              eraseOperationExample,
              {
                note: "漢字を/入れた後に/押すと/前の読みの最後の文字だけが/消えて/残った読みの続きを/打てます。/真ん中の漢字は/消えません。",
              },
            )}
            {renderOperation(
              "漢字が/多い読みでは/並んだ漢字を/スクロールすると/続きが/見えます。",
              scrollOperationExample,
              {
                caption: `「${scrollOperationExample.reading}」と読む漢字は${scrollKanjiCount}字`,
              },
            )}
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
        </>
      }
      scoring={
        <>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${WADO_KAICHIN_SCORE_MAXIMUMS.speed}点`}
            lead={`問題ごとの基準時間/以内なら/満点です。/超えると/点が/下がります。/基準時間の${WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="答えを/思いつきにくい/問題ほど/長く/なります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.accuracy}
            value={`${WADO_KAICHIN_SCORE_MAXIMUMS.accuracy}点`}
            lead={`${WADO_KAICHIN_SCORE_MAXIMUMS.accuracy}点から/${WADO_KAICHIN_MISMATCHED_KANJI_LABEL}の分を/引きます。/0点より/下には/なりません。`}
          >
            <HowToPlayScoreRow
              measure={WADO_KAICHIN_MISMATCHED_KANJI_LABEL}
              deduction={`1個 −${WADO_KAICHIN_MISMATCHED_KANJI_PENALTY}点`}
              text="入れても/熟語が/4つ/そろわなかった漢字を/数えます。/同じ漢字を/もう一度/入れても/増えません。"
              figure={<RepeatedKanjiFigure />}
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}
