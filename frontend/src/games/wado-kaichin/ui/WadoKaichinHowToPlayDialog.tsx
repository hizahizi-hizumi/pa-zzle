import type { ReactNode } from "react";
import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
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
import { ERASE_BUTTON_NAME, SCORE_ITEM_LABELS } from "@/games/play-vocabulary";
import { wadoKaichinPlaces } from "@/games/wado-kaichin/puzzle/rules";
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
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["A", "〜", "Z"], description: "読みを/ローマ字で/打ちます。" },
  { keys: ["Backspace"], description: "読みの/最後の文字を/消します。" },
  {
    keys: ["←", "→", "↑", "↓"],
    description: "並んだ漢字から/1つを/選びます。",
  },
  {
    keys: ["Enter"],
    description: "選んだ漢字を/真ん中に/入れます。",
  },
];

const scrollKanjiCount = wadoKaichinGuideDictionary.listKanjiByReading(
  scrollOperationExample.reading,
).length;

function renderThickArrowCount(words: readonly string[] | null): ReactNode {
  const thickCount = words?.length ?? 0;
  return (
    <HowToPlayCaptionLayers
      layers={[...wadoKaichinPlaces.keys(), wadoKaichinPlaces.length].map(
        (count) => ({
          id: String(count),
          shown: count === thickCount,
          content: count === 0 ? "太い矢印は無い" : `太い矢印は${count}本`,
        }),
      )}
    />
  );
}

function renderMadeWords(words: readonly string[] | null): ReactNode {
  return words === null || words.length === 0
    ? "熟語は無い"
    : `熟語は${words.join("・")}`;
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
      description="まわりの/4つの漢字の/どれとも/熟語になる漢字を/硬貨の真ん中に/入れる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="矢印の向きに/読んで/4つとも/2字の熟語に/なる漢字を/入れます。"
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
            text="熟語に/なった所の/矢印だけが/太く/なります。/ほかの漢字を/押すと/何度でも/入れ替えられます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={arrowRuleExample}
                renderCaption={renderThickArrowCount}
              />
            }
          />
          <HowToPlayRule
            text="「今年」のように/訓で読む言葉も/熟語に/数えます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={nativeReadingRuleExample}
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
                  : "上の段で/「か」などの/行を/押してから/下の段の/文字を/押して/漢字の読みを/打ちます。"
              }/並んだ漢字を/押すと/真ん中に/入ります。`,
              placeOperationExample,
              {
                note: "漢字を/入れた後に/文字のキーを/押すと/新しい読みを/打てます。",
              },
            )}
            {renderOperation(
              "送りがなの/付く読みは/「いきる」のように/最後まで/打つと/その漢字が/並びます。",
              okuriganaOperationExample,
            )}
            {renderOperation(
              "「゛゜小」を/押すと/最後に/打った文字が/「が」「ぱ」や/小さい「ょ」などに/変わります。",
              changeFormOperationExample,
              {
                note: "押すたびに/「は」「ば」「ぱ」と/順に/変わります。",
              },
            )}
            {renderOperation(
              `読みに/合う漢字が/無いと/「漢字なし」と/出ます。/${ERASE_BUTTON_NAME}を/押すと/最後に/打った文字が/消えます。`,
              eraseOperationExample,
            )}
            {renderOperation(
              "漢字が/多い読みでは/漢字の並びを/上へ/動かすと/続きが/見えます。",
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
            lead={`基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="答えを/思いつきにくい/問題ほど/長く/なります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.accuracy}
            value={`${WADO_KAICHIN_SCORE_MAXIMUMS.accuracy}点`}
            lead="満点から/合わなかった字の/分を/引きます。/0点までしか/下がりません。"
          >
            <HowToPlayScoreRow
              measure={WADO_KAICHIN_MISMATCHED_KANJI_LABEL}
              deduction={`1個 −${WADO_KAICHIN_MISMATCHED_KANJI_PENALTY}点`}
              text="入れても/4つとも/熟語に/ならなかった漢字を/数えます。/同じ漢字を/もう一度/入れても/増えません。"
              figure={<RepeatedKanjiFigure />}
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}
