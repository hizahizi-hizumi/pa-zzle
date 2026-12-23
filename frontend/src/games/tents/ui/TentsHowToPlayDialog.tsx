import { HowToPlayExample } from "@/components/HowToPlayExample";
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
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import pictogramSvg from "@/games/tents/assets/pictogram.svg?raw";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import {
  TENTS_CHAINED_REMOVED_TENT_PENALTY,
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
  TENTS_SPEED_ZERO_SCORE_RATIO,
} from "@/games/tents/score";
import type { TentsBoardView } from "@/games/tents/session/session";
import {
  TENTS_EMPTY_CELL_NAME,
  tentsPlacementNames,
} from "@/games/tents/ui/board/accessible-name";
import {
  type TentsArrowKeyMove,
  tentsArrowKeys,
  tentsPlacementKeys,
} from "@/games/tents/ui/board/keyboard-input";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import { CellFigure } from "@/games/tents/ui/TentsHowToPlayDialog/CellFigure";
import {
  adjacencyFigures,
  countFigures,
  spacingFigures,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tents/ui/TentsHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";

type TentsHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: TENTS_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

function renderBoardExample(caption: string, board: TentsBoardView) {
  return (
    <HowToPlayExample
      figure={<HowToPlayFigure board={board} size="example" label={caption} />}
      caption={caption}
    />
  );
}

const forwardCycle = ["tent", "grass", null] as const;
const backwardCycle = ["grass", "tent", null] as const;

function renderCycleExamples(placements: readonly TentsPlacement[]) {
  return placements.map(function renderPlacement(placement) {
    const label =
      placement === null
        ? TENTS_EMPTY_CELL_NAME
        : tentsPlacementNames[placement];
    return (
      <HowToPlayExample
        key={label}
        figure={<CellFigure placement={placement} label={label} />}
        caption={label}
      />
    );
  });
}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `何も置いていない/盤面に/戻して/張っていたテントを/${TENTS_REMOVED_TENT_LABEL}に/加えます。/時間と/「${undo}」の回数は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・/${TENTS_REMOVED_TENT_LABEL}・/「${undo}」の回数は/0に/戻ります。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const arrowKeyLabels = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
} as const satisfies Record<TentsArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: tentsArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだマスを/テント・草・空き地の順に/変えます。",
  },
  {
    keys: tentsPlacementKeys
      .filter(({ placement }) => placement === null)
      .map(({ key }) => key),
    description: "選んだマスを/空き地に/します。",
  },
];

const scoreItems = Object.entries(TENTS_SCORE_MAXIMUMS) as [
  keyof typeof TENTS_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${TENTS_SCORE_MAXIMUMS.accuracy}点から/${TENTS_REMOVED_TENT_LABEL}の分を/引きます。/0点より/下には/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${TENTS_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof TENTS_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof TENTS_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="木や、/立ち止まって/読む所が/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={TENTS_REMOVED_TENT_LABEL}
        deduction={`1個 −${TENTS_REMOVED_TENT_PENALTY}点`}
        // 数え方は、本番の session に合わせる。
        text={`テントを/張って/ほかのマスか/「${restart}」を/押した後に/そのテントが/消えると/1個と/数えます。/「${undo}」で/消えても/同じです。/ほかのマスを/押す前に/続けて押すか/「${undo}」で/直せば/数えません。`}
      />
      <HowToPlayScoreRow
        measure="続けて/外した/2個目から"
        deduction={`1個 −${TENTS_CHAINED_REMOVED_TENT_PENALTY}点`}
        text="間に/新しいテントを/張らずに/外した分です。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使った回数では/点は/下がりません。"
      />
    </>
  );
}

export function TentsHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: TentsHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="木1本に/つき/1つずつ/テントを/張る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            resettable={false}
            text="どの木にも/上下左右の/どこかに/その木の/テントを/1つ/張ります。"
            note="テントが/ほかの木に/接しても/かまいません。"
            examples={
              <>
                {renderBoardExample("木の隣", adjacencyFigures.adjacent)}
                {renderBoardExample(
                  "隣に木が無いと赤くなる",
                  adjacencyFigures.diagonal,
                )}
              </>
            }
          />
          <HowToPlayRule
            resettable={false}
            text="テントどうしは/斜めにも/くっつけません。"
            examples={
              <>
                {renderBoardExample("離れている", spacingFigures.apart)}
                {renderBoardExample(
                  "くっつくと赤くなる",
                  spacingFigures.touching,
                )}
              </>
            }
          />
          <HowToPlayRule
            resettable={false}
            text="外の数字は/その行や列に/張る/テントの数です。"
            // 0 は最初からちょうどなので、解いている間に薄くするのは 1 以上の数字だけ（盤面の数字と同じ）。
            note="0以外の数字は/数が/そろうと/薄く/なります。"
            examples={
              <>
                {renderBoardExample("数字どおり", countFigures.exact)}
                {renderBoardExample("多すぎると赤くなる", countFigures.over)}
              </>
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="張り方">
            <li>
              <HowToPlayRule
                resettable={false}
                headingLevel={4}
                text="空き地を/押すたびに/テント・草・空き地の順に/変わります。"
                note="草は/テントを/張らないと/決めた/マスの/メモです。"
                examples={renderCycleExamples(forwardCycle)}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                resettable={false}
                headingLevel={4}
                text="右クリックでは/逆の順に/変わります。"
                examples={renderCycleExamples(backwardCycle)}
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
              text={`「${undo}」で/1手前の盤面に/戻します。`}
              note={`同じマスを/続けて押した分は/まとめて/1手です。/時間は/戻らず/「${undo}」の回数が/1回/増えます。`}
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
