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
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import pictogramSvg from "@/games/skyscrapers/assets/pictogram.svg?raw";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import {
  SKYSCRAPERS_RETRACTION_PENALTY,
  SKYSCRAPERS_SCORE_MAXIMUMS,
  SKYSCRAPERS_SPEED_ZERO_SCORE_RATIO,
} from "@/games/skyscrapers/score";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import { CityScene } from "@/games/skyscrapers/ui/board/CityScene";
import { ClueSign } from "@/games/skyscrapers/ui/board/ClueSign";
import {
  SKYSCRAPERS_MEMO_KEY,
  type SkyscrapersArrowKeyMove,
  skyscrapersArrowKeys,
  skyscrapersClearKeys,
} from "@/games/skyscrapers/ui/board/keyboard-input";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import {
  type SkyscrapersRowExample,
  uniqueExamples,
  viewExamples,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/GoalPlayback";
import { RowFigure } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/RowFigure";
import { SkyscrapersMemoToggle } from "@/games/skyscrapers/ui/SkyscrapersMemoToggle";
import {
  SKYSCRAPERS_RETRACTION_LABEL,
  SKYSCRAPERS_RETRACTION_UNIT,
} from "@/games/skyscrapers/ui/score-vocabulary";

type SkyscrapersHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: SKYSCRAPERS_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const builtLotCitySize = 4;
const builtLot: SkyscrapersLotView = {
  height: 3,
  memo: [],
  duplicated: false,
  visibleFromViewpoint: false,
};

function ignoreFigurePress() {}

function renderExamples(
  examples: Record<"allowed" | "disallowed", SkyscrapersRowExample>,
  labels: HowToPlayVerdictLabels,
) {
  return (["allowed", "disallowed"] as const).map((verdict) => (
    <HowToPlayExample
      key={verdict}
      figure={<RowFigure example={examples[verdict]} />}
      caption={<HowToPlayVerdict verdict={verdict} labels={labels} />}
    />
  ));
}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `何も建っていない/街に/戻し、/${SKYSCRAPERS_RETRACTION_LABEL}に/数えます。/時間は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間と/${SKYSCRAPERS_RETRACTION_LABEL}は/0に/戻ります。`,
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
} as const satisfies Record<SkyscrapersArrowKeyMove["key"], string>;

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: skyscrapersArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  { keys: ["1", "2", "3"], description: "その高さの/ビルを/建てます。" },
  {
    keys: skyscrapersClearKeys,
    description: "選んだマスの/ビルかメモを/消します。",
  },
  {
    keys: [SKYSCRAPERS_MEMO_KEY.toUpperCase()],
    description: "メモに/切り替えます。",
  },
];

const scoreItems = Object.entries(SKYSCRAPERS_SCORE_MAXIMUMS) as [
  keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${SKYSCRAPERS_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${SKYSCRAPERS_SCORE_MAXIMUMS.accuracy}点から/${SKYSCRAPERS_RETRACTION_LABEL}の分を/引きます。/0点より/下には/なりません。`,
} as const satisfies Record<keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="建てるビルが/多い問題ほど/長くなります。/並びを/読む所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={SKYSCRAPERS_RETRACTION_LABEL}
        deduction={`1${SKYSCRAPERS_RETRACTION_UNIT} −${SKYSCRAPERS_RETRACTION_PENALTY}点`}
        text={`ほかのマスを/選んだ後で、/建てたビルを/消すか/別の高さに/変えると/1回です。/「${undo}」や/「${restart}」で/消えても/数えます。/何も建てずに/続けて消した/ビルは/まとめて/1回です。/元の高さに/戻す分は/数えません。`}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使った回数では/点は下がりません。"
      />
    </>
  );
}

export function SkyscrapersHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: SkyscrapersHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="外の数字を/手がかりに/街に/ビルを/建てる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="外の数字は/そこから見える/ビルの数です。"
            note="高いビルの/後ろに/隠れた/低いビルは/見えません。/数字の無い所は/何棟見えても/かまいません。"
            resettable={false}
            examples={renderExamples(viewExamples, {
              allowed: "2棟見える",
              disallowed: "3棟見える",
            })}
          />
          <HowToPlayRule
            text="どの行にも/どの列にも/同じ高さの/ビルは/1つずつです。"
            resettable={false}
            examples={renderExamples(uniqueExamples, {
              allowed: "全部違う高さ",
              disallowed: "同じ高さが並ぶ",
            })}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="建て方">
            <HowToPlayOperationRow
              visual={
                <span
                  aria-hidden="true"
                  className="relative block size-12 font-sans"
                  style={cityColorStyle}
                >
                  <CityScene
                    size={builtLotCitySize}
                    rowCount={1}
                    columnCount={1}
                    lots={[builtLot]}
                  />
                </span>
              }
              text="マスを/選んでから/下の/高さを/押すと/ビルが/建ちます。"
              note="同じ高さを/もう一度/押すと/消えます。"
            />
            <HowToPlayOperationRow
              visual={
                <span
                  aria-hidden="true"
                  className="flex size-12 items-center justify-center bg-(--city-mat) font-sans"
                  style={cityColorStyle}
                >
                  <ClueSign side="left" clue={3} state="open" viewed />
                </span>
              }
              text="外の数字を/押すと/今そこから/見えるビルが/光ります。"
              note="もう一度/押すと/消えます。"
            />
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <SkyscrapersMemoToggle
                    active={false}
                    disabled={false}
                    onToggle={ignoreFigurePress}
                  />
                </span>
              }
              text="オンの間は/押した高さを/空き地に/候補として/書けます。"
            />
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の街に/戻します。`}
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
