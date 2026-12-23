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
import pictogramSvg from "@/games/line-connect/assets/pictogram.svg?raw";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import {
  LINE_CONNECT_REROUTE_PENALTY,
  LINE_CONNECT_SCORE_MAXIMUMS,
  LINE_CONNECT_SPEED_ZERO_SCORE_RATIO,
} from "@/games/line-connect/score";
import {
  bastingExamples,
  connectRuleExample,
  coverageRuleExamples,
  crossingRuleExample,
  drawOperationExample,
  joinOperationExample,
  redrawOperationExample,
  rerouteFlows,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/GoalPlayback";
import { RerouteExamples } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/RerouteExamples";
import { TouchableExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type LineConnectHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: LINE_CONNECT_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間・${LINE_CONNECT_REROUTE_LABEL}・/「${undo}」の回数は/そのままで/最初の盤面に/戻します。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間・${LINE_CONNECT_REROUTE_LABEL}・/「${undo}」の回数も/0に戻して/同じ問題を/最初からやり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: ["↑", "↓", "←", "→"],
    description:
      "マスを/移ります。/丸か線を/選んでいる間は/その向きへ/1マス/延ばします。/来た向きなら/縮めます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "移ったマスを/押して/選びます。/もう一度押すと/選ぶのを/やめます。",
  },
];

const scoreItems = Object.entries(LINE_CONNECT_SCORE_MAXIMUMS) as [
  keyof typeof LINE_CONNECT_SCORE_MAXIMUMS,
  number,
][];

const accuracyZeroReroutes = Math.ceil(
  LINE_CONNECT_SCORE_MAXIMUMS.accuracy / LINE_CONNECT_REROUTE_PENALTY,
);

// 一文は、すぐ下の数えるものの行（1回ごとの減点）と同じことを言わず、どこで0点になるかを言う。
const scoreLeads = {
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${LINE_CONNECT_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${LINE_CONNECT_REROUTE_LABEL}/${accuracyZeroReroutes}回で/0点です。`,
} as const satisfies Record<keyof typeof LINE_CONNECT_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof LINE_CONNECT_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="マス・線・/先を読む所が/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={LINE_CONNECT_REROUTE_LABEL}
        deduction={`1回 −${LINE_CONNECT_REROUTE_PENALTY}点`}
        text="つなぎ終えた線を/別の道筋で/つなぎ直すと/1本につき/1回です。/つなぎ終える前なら/何度変えても/数えません。"
        figure={
          <RerouteExamples
            examples={[
              { flow: rerouteFlows.same, caption: "同じ道筋でつなぎ直す" },
              { flow: rerouteFlows.different, caption: "別の道筋でつなぎ直す" },
              {
                flow: rerouteFlows.undo,
                caption: `別の道筋で/つないでから/「${undo}」で戻す`,
              },
            ]}
          />
        }
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使った回数では/点は下がりません。"
      />
    </>
  );
}

export function LineConnectHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: LineConnectHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="同じ数字の/丸どうしを/線でつないで/すべてのマスを/埋める/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="同じ数字の/丸どうしを/線でつなぎます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={connectRuleExample}
                caption="connect"
              />
            }
          />
          <HowToPlayRule
            text="丸を/全部つないで/すべてのマスを/線で埋めると/完成です。"
            examples={
              <>
                <TouchableExample
                  example={coverageRuleExamples.covered}
                  caption="coverage"
                />
                <TouchableExample
                  example={coverageRuleExamples.uncovered}
                  caption="coverage"
                />
              </>
            }
          />
          <HowToPlayRule
            text="線どうしは/交わりません。/なぞって/横切ると/横切られた線が/切れます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={crossingRuleExample}
                caption="crossing"
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="引き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="丸から/縦か横に/なぞって/線を引きます。/来た道を/なぞって戻ると/線が縮みます。"
                note="丸を/押して/選んでから/隣のマスを/1つずつ/押しても/引けます。"
                arrangement="stacked"
                examples={<TouchableExample example={drawOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="両方の丸から/引けます。/線の先を/もう一方の線の先まで/進めると/つながります。"
                arrangement="stacked"
                examples={<TouchableExample example={joinOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="引いた線の途中から/なぞると/そこから先の道筋を/変えられます。"
                arrangement="stacked"
                examples={<TouchableExample example={redrawOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="しつけ糸">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空いたマスから/なぞると/しつけ糸を/引けます。/数字を/決めずに/道筋を/試せる糸です。"
                note="マスを/埋めたことには/なりません。/線のあるマスは/通れません。/点にも/関係しません。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={bastingExamples.draw}
                    touchScrollLock="board"
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="線の先と/しつけ糸の端を/つなぐと/しつけ糸が/その数字の線に/なります。"
                note="端で/離さずに/通り抜けると/しつけ糸は/通ったマスで/切れます。"
                arrangement="stacked"
                examples={<TouchableExample example={bastingExamples.join} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="しつけ糸を/押すと/選べます。/もう一度押すと/しつけ糸が/消えます。"
                note="引いた直後は/選ばれているので/1回押すと/消えます。"
                arrangement="stacked"
                examples={<TouchableExample example={bastingExamples.remove} />}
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
              note={`時間は/そのままで/「${undo}」の回数が/増えます。`}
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
