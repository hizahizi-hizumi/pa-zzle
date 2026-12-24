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
  pressPlacedShipExamples,
  secondaryPressExample,
  straightExamples,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/GoalPlayback";
import { RetractionCountFlows } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/RetractionCountFlows";
import {
  type FleetPuzzleExampleCaption,
  TouchableExample,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableExample";
import { TouchableSelectMarkExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableSelectMarkExample";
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
    text: `置いた船と/付けた海を/消して/最初の盤面に/戻します。/消えた船は/${FLEET_PUZZLE_RETRACTED_SHIP_LABEL}に/数えます。/時間と/「${undo}」の回数は/戻りません。`,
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
  { keys: ["Tab"], description: "盤面と/「船」「海」の間を/移ります。" },
  {
    keys: fleetPuzzleArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスか/数字を/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだ/マス・数字・/「船」「海」を/押します。",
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
    // 考える所の呼び名は、結果画面の採点基準の式に合わせる。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="最初は/見えていない/マスが/多い問題ほど/長くなります。/船の形・/一覧の残りの船・/先の手まで/考えないと/決まらない所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={FLEET_PUZZLE_RETRACTED_SHIP_LABEL}
        deduction={`1回 −${FLEET_PUZZLE_RETRACTED_SHIP_PENALTY}点`}
        // 数え方は、本番の session に合わせる。
        text={`船を/置いて/ほかのマスを/変えた後に/その船が/1マスでも/消えるか/海に/替わると/1隻につき/1回と/数えます。/「${restart}」では/置いてすぐの船も/数えます。`}
        figure={<RetractionCountFlows />}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」・/海`}
        text="押した回数や/付けた海の数では/点は/下がりません。/下がるのは/置き直しに/なったときだけです。"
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
      key={[...example.rows, example.selectedMark].join("/")}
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
            text="船のマスは/縦か横に/まっすぐ/並んでいます。"
            examples={renderRuleExamples("straight", straightExamples)}
            ground={ground}
          />
          <HowToPlayRule
            text="船どうしは/縦にも/横にも/斜めにも/離れています。"
            examples={renderRuleExamples("apart", apartExamples)}
            ground={ground}
          />
          <HowToPlayRule
            text="最初から/見えている/船の形で/どちらへ/続くかが/分かります。/四角は/船の途中で/縦か横の両側へ/続きます。"
            note="最初から/見えている/マスは/海の色が/濃く/なっています。/押しても/変わりません。"
            examples={renderExamples([
              [givenExamples.leftEnd, { kind: "fact", text: "右へ続く" }],
              [givenExamples.rightEnd, { kind: "fact", text: "左へ続く" }],
              [givenExamples.middle, { kind: "fact", text: "両側へ続く" }],
              [givenExamples.single, { kind: "fact", text: "1マスの船" }],
            ])}
            ground={ground}
          />
          <HowToPlayRule
            text="置いた船は/両端の先に/もう船が/続かなくなると/船の形に/変わります。"
            note="両端の先が/海に/なるか/行や列の数字が/合ったときです。/それまでは/色が淡く/点が/付いています。"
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
                text="盤面の下で/「船」か/「海」を/選んで/マスを/押すと/選んだ物を/置けます。"
                note="海は/船が無いと/決めた/マスに/付ける/印です。/付けなくても/クリアできます。"
                arrangement="stacked"
                examples={<TouchableSelectMarkExample />}
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="置いた船は/「船」を/選んで/押すと/空白に/戻り/「海」を/選んで/押すと/海に/替わります。"
                note="付けた海も/同じように/空白に/戻したり/船に/替えたり/できます。"
                examples={renderExamples([
                  [
                    pressPlacedShipExamples.ship,
                    {
                      kind: "fact",
                      text: "「船」で押す",
                      doneText: "空白に戻った",
                    },
                  ],
                  [
                    pressPlacedShipExamples.water,
                    {
                      kind: "fact",
                      text: "「海」で押す",
                      doneText: "海に替わった",
                    },
                  ],
                ])}
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/なぞると/通った空白に/選んだ物を/並べて/置けます。"
                note="なぞり始めの/マスは/選んだ物に/替わります。/途中に/ある/船や海は/変わりません。"
                examples={renderExamples([
                  [
                    extendExamples.ship,
                    { kind: "fact", text: "「船」でなぞる" },
                  ],
                  [
                    extendExamples.water,
                    { kind: "fact", text: "「海」でなぞる" },
                  ],
                ])}
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="置いた船が/並んだ所を/「船」を/選んで/なぞると/空白に/戻ります。/付けた海は/「海」を/選んで/なぞります。"
                note="なぞり始めのとなりが/空白か/最初から/見えているマスなら/消えずに/続きます。"
                examples={renderExamples([
                  [
                    eraseExamples.ship,
                    {
                      kind: "fact",
                      text: "「船」でなぞる",
                      doneText: "空白に戻った",
                    },
                  ],
                  [
                    eraseExamples.water,
                    {
                      kind: "fact",
                      text: "「海」でなぞる",
                      doneText: "空白に戻った",
                    },
                  ],
                ])}
                ground={ground}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="右クリックすると/「船」を/選んでいても/海を/置けます。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={secondaryPressExample}
                    caption={{
                      kind: "fact",
                      text: "「船」を選んだまま",
                      doneText: "海になった",
                    }}
                  />
                }
                ground={ground}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="船のマスの数が/合った数字を/押すと/その行や列の残りの空白が/海に/なります。"
                note="押せる数字には/淡い丸が/付きます。"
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
              text={`「${undo}」を/押すと/1つ前の盤面に/戻ります。`}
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
