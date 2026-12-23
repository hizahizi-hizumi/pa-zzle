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
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/fleet-puzzle/assets/pictogram.svg?raw";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  FLEET_PUZZLE_SCORE_MAXIMUMS,
  FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/fleet-puzzle/score";
import {
  type FleetPuzzleArrowKeyMove,
  fleetPuzzleArrowKeys,
} from "@/games/fleet-puzzle/ui/board/keyboard-input";
import {
  apartFigures,
  clueFigures,
  goalFigure,
  shapeFigures,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type FleetPuzzleHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: FLEET_PUZZLE_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "最初から/見えている/マスだけの/盤面に/戻します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間は/0に/戻ります。",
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
} as const satisfies Record<FleetPuzzleArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスと数字がボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: fleetPuzzleArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスか/数字を/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだマスか/数字を/押します。",
  },
];

function renderExample(view: FleetPuzzleBoardView, caption: string) {
  return (
    <HowToPlayExample
      key={caption}
      figure={
        <HowToPlayFigure
          view={view}
          size="example"
          label={caption.replaceAll("/", "")}
        />
      }
      caption={<HowToPlayPhrases text={caption} />}
    />
  );
}

export function FleetPuzzleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: FleetPuzzleHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="海に/隠れた船を/数字から/推理して/全部/見つける/パズルです。"
      goal={
        <HowToPlayFigure view={goalFigure} size="goal" label="ゴールの盤面" />
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="数字は/その行や列に/ある/船のマスの/数です。"
            resettable={false}
            examples={[
              renderExample(clueFigures.exact, "数字どおり"),
              renderExample(clueFigures.over, "下の行が/多い"),
            ]}
          />
          <HowToPlayRule
            text="船は/縦か横に/まっすぐで/斜めにも/くっつきません。"
            note="船の/長さと/数は/盤面の下の/一覧の/とおりです。"
            resettable={false}
            examples={[
              renderExample(apartFigures.apart, "離れている"),
              renderExample(apartFigures.touching, "くっついている"),
            ]}
          />
          <HowToPlayRule
            text="最初から/見えている/船は/形も/手がかりです。"
            resettable={false}
            examples={[
              renderExample(shapeFigures.end, "船の左端"),
              renderExample(shapeFigures.middle, "船の途中"),
            ]}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="見つけ方">
            <li>
              <HowToPlayPhrases text="マスは/押すたびに/船・海・空白の順に/変わります。" />
            </li>
            <li>
              <HowToPlayPhrases text="なぞると/始めたマスと/同じものが/まっすぐ/続きます。/空白からは/船です。" />
            </li>
            <li>
              <HowToPlayPhrases text="置いた船や/海の/続きを/なぞると/空白に/戻ります。" />
            </li>
            <li>
              <HowToPlayPhrases text="船の数が/合った数字を/押すと/残りの空白が/海に/なります。" />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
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
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${FLEET_PUZZLE_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text="最初は/見えていない/マスが/多い問題ほど/長くなります。"
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="使った回数では/点は下がりません。"
          />
        </HowToPlaySection>
      }
    />
  );
}
