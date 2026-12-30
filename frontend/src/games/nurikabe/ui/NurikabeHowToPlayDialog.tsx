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
  NURIKABE_SCORE_MAXIMUMS,
  NURIKABE_SEA_ERASURE_PENALTY,
  NURIKABE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/nurikabe/score";
import { NURIKABE_CONSECUTIVE_PRESS_MS } from "@/games/nurikabe/session/session";
import { NURIKABE_ISLAND_INPUT_LABEL } from "@/games/nurikabe/ui/input-labels";
import type { NurikabeExampleRule } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import {
  clueCellRuleExample,
  connectedSeaRuleExamples,
  islandSizeRuleExamples,
  type NurikabeHowToPlayExamplePair,
  numberlessIslandRuleExamples,
  seaBlockRuleExamples,
  singleClueRuleExamples,
  traceOperationExample,
  undecidedMistakeExamples,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/GoalPlayback";
import { SeaErasureExamples } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/SeaErasureExamples";
import { seaErasureFlows } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/sea-erasure-flow";
import { TouchableAlternationExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableAlternationExample";
import { TouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableExample";
import { TouchableIslandInputExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableIslandInputExample";
import { nurikabeGameIdentity } from "@/games/nurikabe/ui/nurikabe-game-identity";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type NurikabeHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { undo, restart } = PLAY_OPERATION_LABELS;

const consecutivePressSeconds = NURIKABE_CONSECUTIVE_PRESS_MS / 1_000;

/** 画面の上に出る数を指すとき。 */
const seaErasure = `「${NURIKABE_SEA_ERASURE_LABEL}」`;

type RuleText = { text: string; note?: string };

function renderRule(
  { text, note }: RuleText,
  rule: NurikabeExampleRule,
  examples: NurikabeHowToPlayExamplePair,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      examples={examples.map((example) => (
        <TouchableExample
          key={example.rows.join("/")}
          example={example}
          caption={{ kind: "rule", rule }}
        />
      ))}
    />
  );
}

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `数字だけの盤面に/戻します。/塗っていた/壁のマスの数だけ/${seaErasure}が/増えます。`,
    note: `時間は/そのままです。/戻した盤面は/「${undo}」では/取り消せません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/${seaErasure}を/0に戻して/同じ問題を/最初から/やり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  { keys: ["↑", "↓", "←", "→"], description: "マスを/選びます。" },
  {
    keys: ["Enter", "Space"],
    description: `選んだマスに/壁を/塗ります。/もう一度/押すと/消えます。/「${NURIKABE_ISLAND_INPUT_LABEL}」が/オンの間は/庭の印を/付け外しします。`,
  },
];

const scoreItems = Object.entries(NURIKABE_SCORE_MAXIMUMS) as [
  keyof typeof NURIKABE_SCORE_MAXIMUMS,
  number,
][];

const accuracyZeroSeaErasures = Math.ceil(
  NURIKABE_SCORE_MAXIMUMS.accuracy / NURIKABE_SEA_ERASURE_PENALTY,
);

const scoreLeads = {
  accuracy: `${seaErasure}が/増えるほど/下がります。/${accuracyZeroSeaErasures}マスで/0点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${NURIKABE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof NURIKABE_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof NURIKABE_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="塗る壁が/多い問題ほど/長くなります。/壁か庭かを/考えて/決める所や/盤面を/広く/見渡して/決める所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={NURIKABE_SEA_ERASURE_LABEL}
        deduction={`1マス −${NURIKABE_SEA_ERASURE_PENALTY}点`}
        text={`塗った壁を/庭の印か/空白に/変えると/数えます。/押して/塗った壁を/${consecutivePressSeconds}秒以内に/もう一度/押して/消したマスと/「${undo}」で/壁に/戻したマスは/数えません。`}
        figure={
          <SeaErasureExamples
            examples={[
              {
                flow: seaErasureFlows.pressSoon,
                caption: `${consecutivePressSeconds}秒以内に/もう一度/押して/消す`,
              },
              {
                flow: seaErasureFlows.pressLater,
                caption: `${consecutivePressSeconds}秒を/過ぎてから/押して/消す`,
              },
              {
                flow: seaErasureFlows.undo,
                caption: `「${undo}」で/壁を/空白に戻す`,
              },
            ]}
          />
        }
      />
      <HowToPlayScoreRow
        measure={`「${restart}」`}
        text={`数字だけの盤面に/戻すと/塗っていた/壁のマスの数だけ/${seaErasure}が/増えます。`}
      />
    </>
  );
}

export function NurikabeHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NurikabeHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={nurikabeGameIdentity}
      description="数字と/同じ数のマスを/庭として/残して/ほかのマスに/壁を塗る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            {
              text: "数字のマスも/入れて/数字と/同じ数のマスを/縦か横に/つなげて/庭として/残します。",
              note: "庭として/残すマスには/庭の印を/付けられます。/数字と/同じ数のマスを/壁で囲むと/数字が/薄く/なります。",
            },
            "islandSize",
            islandSizeRuleExamples,
          )}
          {renderRule(
            {
              text: "どの庭にも/数字が/1つだけ/入るように/壁で区切ります。",
            },
            "singleClue",
            singleClueRuleExamples,
          )}
          {renderRule(
            { text: "数字の無い庭が/残らないように/壁を塗ります。" },
            "numberlessIsland",
            numberlessIslandRuleExamples,
          )}
          {renderRule(
            { text: "すべての壁を/縦か横に/つなげて/1つに/します。" },
            "connectedSea",
            connectedSeaRuleExamples,
          )}
          {renderRule(
            { text: "壁が/2×2の四角に/ならないように/塗ります。" },
            "seaBlock",
            seaBlockRuleExamples,
          )}
          {renderRule(
            {
              text: "ルールに/合わない形が/できた所は/赤くなります。",
              note: "空白に/壁を塗れば/直る所は/赤くなりません。/赤い所が/無くても/間違っていることが/あります。",
            },
            "islandSize",
            undecidedMistakeExamples,
          )}
          <HowToPlayRule
            text="数字のマスは/変えられません。"
            note="数字のマスから/なぞっても/ほかのマスは/変わりません。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={clueCellRuleExample}
                caption={{ kind: "clueCell" }}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="塗り方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/押すと/壁を/塗れます。/もう一度/押すと/消えます。"
                arrangement="stacked"
                examples={<TouchableAlternationExample button="primary" />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`壁を/塗らないマスには/庭の印を/付けておけます。/盤面の下の/点の/ボタンで/「${NURIKABE_ISLAND_INPUT_LABEL}」を/オンにして/マスを/押します。`}
                note="付けた印は/オンでも/オフでも/押すと/消えます。/オンの間は/なぞると/通った空白に/続けて/庭の印を/付けられます。/壁を/押すと/庭の印に/変わります。/庭の印を/付けなくても/完成できます。"
                arrangement="stacked"
                examples={<TouchableIslandInputExample />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/押したまま/なぞると/通った空白に/まとめて/壁を塗れます。"
                note="壁や/庭の印から/なぞっても/通った空白に/壁を塗れます。/通った壁と/庭の印は/そのまま/残ります。"
                arrangement="stacked"
                examples={<TouchableExample example={traceOperationExample} />}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/右クリックすると/庭の印を/付けられます。/庭の印や/壁のマスでは/消えます。"
                note={`右ボタンを/押したまま/なぞると/通った空白に/続けて/庭の印を/付けられます。/「${NURIKABE_ISLAND_INPUT_LABEL}」が/オンの間は/右クリックでも/庭の印を/付け外しします。`}
                arrangement="stacked"
                examples={<TouchableAlternationExample button="secondary" />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="やり直し"
            lead={`塗った壁を/庭の印か/空白に/変えると/画面の上の${seaErasure}が/増えます。`}
          >
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/最後に/変えたマスが/元に戻ります。/なぞって/変えたマスは/まとめて/戻ります。`}
              note={`時間は/そのままです。/塗った壁を/取り消すと/${seaErasure}が/増えます。/庭の印や/空白を/壁に/戻すと/${seaErasure}が/減ります。`}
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
