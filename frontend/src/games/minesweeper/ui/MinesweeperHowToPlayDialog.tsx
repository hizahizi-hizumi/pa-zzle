import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { MINESWEEPER_DISPLAY_NAME } from "@/games/minesweeper/display-name";
import {
  MINESWEEPER_MISTAKE_PENALTY,
  MINESWEEPER_SCORE_MAXIMUMS,
  MINESWEEPER_SPEED_ZERO_SCORE_RATIO,
} from "@/games/minesweeper/score";
import { createMinesweeperExampleBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import {
  chordOperationExample,
  completionRuleExample,
  flagOperationExample,
  mineCountRuleExample,
  numberRuleExample,
  revealOperationExample,
  settledNumberExample,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/GoalPlayback";
import { HowToPlayBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard";
import { MistakeCountFlows } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/MistakeCountFlows";
import { TouchableExample } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/TouchableExample";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";
import { minesweeperPictogram } from "@/games/minesweeper/ui/minesweeper-pictogram";
import { SCORE_ITEM_LABELS } from "@/games/play-vocabulary";

type MinesweeperHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = {
  name: MINESWEEPER_DISPLAY_NAME,
  pictogram: minesweeperPictogram,
};

const steppedMineMeasure = "踏んだ地雷";

const flagCellFigure = createMinesweeperExampleBoard(["f"]);

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間と/ミスも/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const scoreItems = Object.entries(MINESWEEPER_SCORE_MAXIMUMS) as [
  keyof typeof MINESWEEPER_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  // 何を数えて何点引くかは直後の行が言うので、引いていく元と下限だけを言う。
  accuracy: `${MINESWEEPER_SCORE_MAXIMUMS.accuracy}点から/引いていきます。/0点より/下には/なりません。`,
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${MINESWEEPER_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof MINESWEEPER_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof MINESWEEPER_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="地雷が/多い問題ほど/長くなります。/すべて/開くまでに/要る/手数が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <HowToPlayScoreRow
      measure={steppedMineMeasure}
      deduction={`1個 −${MINESWEEPER_MISTAKE_PENALTY}点`}
      text="上の「ミス」に/出る数です。/1回/押して/2個/踏むと/2個と/数えます。"
      figure={<MistakeCountFlows measure={steppedMineMeasure} />}
    />
  );
}

export function MinesweeperHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: MinesweeperHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={minesweeperGroundDesign}
      description="数字を/手がかりに/地雷ではない/マスを/すべて/開く/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="数字の/周りの8マスには/その数だけ/地雷があります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={numberRuleExample}
                caption="candidates"
              />
            }
          />
          <HowToPlayRule
            text="地雷が/全部で/いくつかは/盤の下の/「地雷」に/出ます。/数字と/この数だけで/推測しなくても/どのマスも/地雷か/どうかが/分かります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={mineCountRuleExample}
                caption="candidates"
                showsMineCount
              />
            }
          />
          <HowToPlayRule
            text="地雷を/踏んでも/続けられます。/地雷ではない/マスが/すべて/開けば/完成です。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={completionRuleExample}
                caption="completion"
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="開き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを押すと/開きます。/周りに/地雷が/なければ/周りの/マスも/続けて/開きます。"
                arrangement="stacked"
                examples={<TouchableExample example={revealOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="数字の/周りに/同じ数だけ/旗を/置いて/「開く」で/その数字を/押すと/残りの/マスが/まとめて/開きます。/旗の/場所が/違うと/地雷を/踏みます。"
                arrangement="stacked"
                examples={<TouchableExample example={chordOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="旗">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="盤の下の/「旗」に/切り替えて/マスを押すか/マスを/長押しすると/旗を/置けます。/もう一度/同じように/押すと/外せます。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={flagOperationExample}
                    showsModeToggle
                  />
                }
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="右クリックでも/旗を/置いたり/外したり/できます。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={flagOperationExample}
                    hintPress="secondary-press"
                  />
                }
              />
            </li>
            <HowToPlayOperationRow
              visual={
                <span className="flex [--minesweeper-figure-cell:32px]">
                  <HowToPlayBoard example={flagCellFigure} size="inherited" />
                </span>
              }
              text="旗は/目印として/自由に/置けます。/違う所に/置いても/ミスには/なりません。"
              note="旗の/マスは/押しても/開きません。/置いた数は/盤の下の/「旗」に/出ます。"
            />
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="旗と/踏んだ/地雷が/数字と/同じ数に/なり/周りに/ほかの/閉じた/マスが/なくなると/数字が/薄く/なります。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={settledNumberExample}
                    showsModeToggle
                    initialMode="flag"
                  />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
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
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}
