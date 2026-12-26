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
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import pictogramSvg from "@/games/tsume-shogi/assets/pictogram.svg?raw";
import { TSUME_SHOGI_DISPLAY_NAME } from "@/games/tsume-shogi/display-name";
import {
  countTsumeShogiWrongChecksToZeroAccuracy,
  TSUME_SHOGI_SCORE_MAXIMUMS,
  TSUME_SHOGI_SPEED_ZERO_SCORE_RATIO,
  TSUME_SHOGI_WRONG_CHECK_PENALTY,
} from "@/games/tsume-shogi/score";
import { TsumeShogiPieceDefs } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceDefs";
import {
  checkRuleExample,
  doublePawnRuleExamples,
  dropOperationExample,
  forcedPromotionRuleExamples,
  interpositionExample,
  mateCountExample,
  mateRuleExample,
  moveOperationExample,
  pawnDropMateRuleExamples,
  promotionOperationExample,
  type TsumeShogiHowToPlayExample,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/GoalPlayback";
import { PieceMovementChart } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/PieceMovementChart";
import { PromotionFigure } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/PromotionFigure";
import { TouchableExample } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/TouchableExample";
import { WrongCheckFlows } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/WrongCheckFlows";
import { tsumeShogiGroundDesign } from "@/games/tsume-shogi/ui/tsume-shogi-ground-design";

type TsumeShogiHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: TSUME_SHOGI_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function renderSingleExample(
  text: string,
  example: TsumeShogiHowToPlayExample,
  headingLevel?: 4,
) {
  return (
    <HowToPlayRule
      text={text}
      headingLevel={headingLevel}
      arrangement="stacked"
      examples={<TouchableExample example={example} />}
    />
  );
}

function renderPairRule(
  text: string,
  [allowed, disallowed]: readonly [
    TsumeShogiHowToPlayExample,
    TsumeShogiHowToPlayExample,
  ],
) {
  return (
    <HowToPlayRule
      text={text}
      examples={
        <>
          <TouchableExample example={allowed} />
          <TouchableExample example={disallowed} />
        </>
      }
    />
  );
}

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "時間は/戻さずに/最初の盤面から/指し直します。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/ほかの詰将棋に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: ["Esc"],
    description: "駒や/「成」「不成」を/選ぶのをやめます。",
  },
];

const scoreItems = Object.entries(TSUME_SHOGI_SCORE_MAXIMUMS) as [
  keyof typeof TSUME_SHOGI_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `誤王手/${countTsumeShogiWrongChecksToZeroAccuracy()}回で/0点です。`,
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/少しずつ/下がって/基準時間の/${TSUME_SHOGI_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof TSUME_SHOGI_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof TSUME_SHOGI_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="手数・/最初に/かけられる/王手・/詰みそうで/詰まない/王手が/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure="誤王手"
        deduction={`1回 −${TSUME_SHOGI_WRONG_CHECK_PENALTY}点`}
        text="まだ/詰ませられる/盤面から/残りの手数では/詰まない/王手を/かけると/1回です。"
        figure={<WrongCheckFlows />}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使っても/指せない手を/試しても/点は/下がりません。"
      />
    </>
  );
}

export function TsumeShogiHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: TsumeShogiHowToPlayDialogProps) {
  return (
    <TsumeShogiPieceDefs>
      <HowToPlayOverlay
        open={open}
        game={game}
        groundDesign={tsumeShogiGroundDesign}
        description="手前向きの/攻方の駒で/逆向きの/玉方の玉に/王手を/かけ続けて/詰ませる/パズルです。"
        goal={<GoalPlayback />}
        onClose={onClose}
        onOpenTutorial={onOpenTutorial}
        rules={
          <>
            {renderSingleExample(
              "次に/玉を取れる手（王手）/だけを/指せます。",
              checkRuleExample,
            )}
            {renderSingleExample(
              "「3手詰」なら/玉方の手も/入れて/3手で/詰ませます。",
              mateCountExample,
            )}
            {renderSingleExample(
              "玉の/逃げ道を/ふさぐ/王手で/詰ませます。",
              mateRuleExample,
            )}
            {renderSingleExample(
              "玉方は/盤の上にも/攻方の持駒にも/無い駒を/全部/持っています。",
              interpositionExample,
            )}
            <HowToPlayRule
              text="駒は/図の/向きへ/動けます。/成った銀・桂馬・香車・歩は/金と/同じように/動きます。"
              arrangement="stacked"
              examples={<PieceMovementChart />}
            />
            <HowToPlayRule
              text="上の3段から/動くか/上の3段へ/動くと/成れます。"
              arrangement="stacked"
              examples={<PromotionFigure />}
            />
            {renderPairRule(
              "歩は/攻方の歩が/無い/縦の列にだけ/打てます。",
              doublePawnRuleExamples,
            )}
            {renderPairRule(
              "歩を打って/王手を/かけられるのは/その手で/詰まない/ときだけです。",
              pawnDropMateRuleExamples,
            )}
            {renderPairRule(
              "上の2段へ/動く桂馬と/いちばん上の段へ/動く香車・歩は/必ず成ります。/打つときは/それより下の段に/打ちます。",
              forcedPromotionRuleExamples,
            )}
          </>
        }
        operations={
          <>
            <HowToPlaySection title="指し方">
              <li>
                {renderSingleExample(
                  "動かす駒を/押して選んでから/行き先の升を/押します。/選んだ駒を/もう一度押すと/選ぶのをやめます。",
                  moveOperationExample,
                  4,
                )}
              </li>
              <li>
                {renderSingleExample(
                  "持駒を/押して選んでから/打つ升を/押します。/取った駒も/持駒に/なります。",
                  dropOperationExample,
                  4,
                )}
              </li>
              <li>
                {renderSingleExample(
                  "成っても/成らなくても/王手になるときは/「成」か/「不成」を/選びます。",
                  promotionOperationExample,
                  4,
                )}
              </li>
            </HowToPlaySection>
            <HowToPlaySection title="やり直し">
              <HowToPlayOperationRow
                visual={
                  <span aria-hidden="true" inert className="flex">
                    <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                  </span>
                }
                text={`「${undo}」で/最後の/王手と/玉方の手を/取り消します。/詰まない王手の/後では/その王手の/前まで/一度に戻ります。`}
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
    </TsumeShogiPieceDefs>
  );
}
