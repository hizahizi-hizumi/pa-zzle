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
import pictogramSvg from "@/games/fleet-puzzle/assets/pictogram.svg?raw";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import {
  FLEET_PUZZLE_RETRACTED_SHIP_PENALTY,
  FLEET_PUZZLE_SCORE_MAXIMUMS,
  FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/fleet-puzzle/score";
import {
  type FleetPuzzleArrowKeyMove,
  fleetPuzzleArrowKeys,
} from "@/games/fleet-puzzle/ui/board/keyboard-input";
import { FleetPuzzleGround } from "@/games/fleet-puzzle/ui/FleetPuzzleGround";
import {
  apartExamples,
  clueExamples,
  eraseExamples,
  extendExamples,
  type FleetPuzzleHowToPlayExample,
  fleetExamples,
  formingExample,
  givenExamples,
  lineExamples,
  straightExamples,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/GoalPlayback";
import { RetractionCountFlows } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/RetractionCountFlows";
import { TouchableCycleExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableCycleExample";
import {
  type FleetPuzzleExampleCaption,
  TouchableExample,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableExample";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";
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

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `最初から/見えている/マスだけの/盤面に/戻して/置いていた船を/${FLEET_PUZZLE_RETRACTED_SHIP_LABEL}に/加えます。/時間と/「${undo}」の回数は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・/${FLEET_PUZZLE_RETRACTED_SHIP_LABEL}・/「${undo}」の回数は/0に/戻ります。`,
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

const scoreItems = Object.entries(FLEET_PUZZLE_SCORE_MAXIMUMS) as [
  keyof typeof FLEET_PUZZLE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  // 何を数えて何点引くかは直後の行が言うので、引いていく元と下限だけを言う。
  accuracy: `${FLEET_PUZZLE_SCORE_MAXIMUMS.accuracy}点から/${FLEET_PUZZLE_RETRACTED_SHIP_LABEL}の分を/引きます。/0点より/下には/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof FLEET_PUZZLE_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof FLEET_PUZZLE_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // 見直す・先を読む所の呼び名は、結果画面の採点基準の式に合わせる。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="最初は/見えていない/マスが/多い問題ほど/長くなります。/形と/残りの船を/見直す所や/先を/読む所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={FLEET_PUZZLE_RETRACTED_SHIP_LABEL}
        deduction={`1回 −${FLEET_PUZZLE_RETRACTED_SHIP_PENALTY}点`}
        // 数え方は、本番の session に合わせる。
        text={`船を/置いて/ほかのマスか/「${restart}」を/押した後に/その船が/消えると/1回と/数えます。/1隻は/何マス/消しても/1回です。/ほかのマスを/押す前に/続けて押すか/「${undo}」で/消せば/数えません。`}
        figure={<RetractionCountFlows />}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」・/海`}
        text="使った回数や/付けた数では/点は下がりません。"
      />
    </>
  );
}

type ExampleWithCaption = readonly [
  FleetPuzzleHowToPlayExample,
  FleetPuzzleExampleCaption,
];

function renderExamples(examples: readonly ExampleWithCaption[]) {
  return examples.map(([example, caption]) => (
    <TouchableExample
      key={example.rows.join("/")}
      example={example}
      caption={caption}
    />
  ));
}

const ground = <FleetPuzzleGround />;

function renderRuleExamples(
  rule: Extract<FleetPuzzleExampleCaption, { kind: "rule" }>["rule"],
  examples: readonly FleetPuzzleHowToPlayExample[],
) {
  return renderExamples(
    examples.map((example) => [example, { kind: "rule", rule }]),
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
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="左と上の数字には/その行や列に/ある/船のマスの数が/書かれています。"
            examples={renderRuleExamples("clue", clueExamples)}
            ground={ground}
          />
          <HowToPlayRule
            text="盤面の下の一覧に/ある船を/全部/見つけます。"
            note="見つけた船には/一覧で/印が/付きます。"
            examples={renderRuleExamples("fleet", fleetExamples)}
            ground={ground}
          />
          <HowToPlayRule
            text="船は/縦か横に/まっすぐ/並んでいます。"
            examples={renderRuleExamples("straight", straightExamples)}
            ground={ground}
          />
          <HowToPlayRule
            text="船どうしは/縦にも/横にも/斜めにも/離れています。"
            examples={renderRuleExamples("apart", apartExamples)}
            ground={ground}
          />
          <HowToPlayRule
            text="最初から/見えている/船の/形で/どちらへ/続くかが/分かります。"
            note="最初から/見えている/マスは/海の色が/濃く/押しても/変わりません。"
            examples={renderExamples([
              [givenExamples.end, { kind: "fact", text: "右へ続く" }],
              [givenExamples.middle, { kind: "fact", text: "両側へ続く" }],
              [givenExamples.single, { kind: "fact", text: "1マスの船" }],
            ])}
            ground={ground}
          />
          <HowToPlayRule
            text="自分で/置いた船は/両端が/決まると/船の形に/変わります。"
            note="決まるまでは/点の付いた/淡い四角で/見えます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={formingExample}
                caption={{ kind: "forming" }}
              />
            }
            ground={ground}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="見つけ方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスは/押すたびに/船・海・空白の順に/変わります。"
                note="海は/船が/無いと/決めた/マスの/印です。/付けなくても/クリアできます。"
                arrangement="stacked"
                examples={<TouchableCycleExample />}
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="なぞると/始めたマスと/同じものが/まっすぐ/続きます。"
                examples={renderExamples([
                  [extendExamples.ship, { kind: "fact", text: "空白からは船" }],
                  [extendExamples.water, { kind: "fact", text: "海からは海" }],
                ])}
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="続けて/置いた船や海を/なぞると/空白に/戻ります。"
                examples={renderExamples([
                  [
                    eraseExamples.ship,
                    {
                      kind: "fact",
                      text: "続いた船",
                      emptiedText: "空白に戻った",
                    },
                  ],
                  [
                    eraseExamples.water,
                    {
                      kind: "fact",
                      text: "続いた海",
                      emptiedText: "空白に戻った",
                    },
                  ],
                ])}
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="船の数が/合った数字を/押すと/その行や列の/残りの空白が/海に/なります。"
                note="押せる数字には/色が/付きます。"
                examples={renderExamples(
                  lineExamples.map((example) => [
                    example,
                    { kind: "line", line: example.move.line },
                  ]),
                )}
                ground={ground}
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
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
              note={`時間は/戻らず/「${undo}」の回数が/1回/増えます。`}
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
