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
  pressLineOperationExample,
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
    text: `最初の盤面に/戻します。/時間・${LINE_CONNECT_REROUTE_LABEL}の回数・/「${undo}」の回数は/そのまま/残ります。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・${LINE_CONNECT_REROUTE_LABEL}の回数・/「${undo}」の回数も/0に/戻ります。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: ["↑", "↓", "←", "→"],
    description:
      "隣のマスに/移ります。/どこかを/選んでいる間は/押した向きへ/1マス/引きます。/来た道を/戻る向きなら/1マス/縮みます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "今いるマスを/押します。/選んだ丸か線で/もう一度押すと/選ぶのを/やめます。",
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
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${LINE_CONNECT_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${LINE_CONNECT_REROUTE_LABEL}/${accuracyZeroReroutes}回で/0点です。`,
} as const satisfies Record<keyof typeof LINE_CONNECT_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof LINE_CONNECT_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="マスや線が/多い問題ほど/長くなります。/先まで考えて/引く所が/多い問題でも/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={LINE_CONNECT_REROUTE_LABEL}
        deduction={`1回 −${LINE_CONNECT_REROUTE_PENALTY}点`}
        text="つなぎ終えた線を/別の道筋で/つなぎ直すたびに/1回と/数えます。/2本/つなぎ直すと/2回です。/つなぎ終える前なら/何度/道筋を/変えても/数えません。"
        figure={
          <RerouteExamples
            examples={[
              { flow: rerouteFlows.same, caption: "同じ道筋でつなぎ直す" },
              { flow: rerouteFlows.different, caption: "別の道筋でつなぎ直す" },
              {
                flow: rerouteFlows.undo,
                caption: `「${undo}」で/消してから/別の道筋でつなぐ`,
              },
            ]}
          />
        }
      />
      <HowToPlayScoreRow
        measure="切れた線・/消した線"
        text={`ほかの線に/切られた線や/「${undo}」・「${restart}」で/消した線も/別の道筋で/つなぎ直すと/1回です。`}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="何回使っても/点は/下がりません。"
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
      description="同じ数字の丸どうしを/線でつないで/すべてのマスを/埋める/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="同じ数字の丸どうしを/線でつなぎます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={connectRuleExample}
                caption="connect"
              />
            }
          />
          <HowToPlayRule
            text="同じ数字の丸どうしを/すべてつないで/空いたマスが/なくなると/完成です。"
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
            text="線どうしが/交わらないように/引きます。/ほかの線を/なぞって横切ると/その線が/切れます。"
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
                text="同じ数字なら/両方の丸から/線を引けます。/片方の線の先端から/もう片方の線の先端まで/なぞると/つながります。"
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
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="ほかの線を/押すと/その線を/選びます。/横切るときは/押さずに/なぞって/引きます。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={pressLineOperationExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="しつけ糸"
            lead="どの数字の線が/通るか/迷う所に/道筋を/残しておけます。/引いただけでは/マスは/埋まりません。/得点も/変わりません。"
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空いたマスから/なぞると/しつけ糸を/引けます。"
                note="空いたマスを/押して/選んでから/隣のマスを/1つずつ/押しても/引けます。/線のあるマスには/引けません。"
                arrangement="stacked"
                examples={
                  <TouchableExample
                    example={bastingExamples.draw}
                    // 空いたマスが引き始めになるので、盤面のどこから指を動かしても引けるようにする。
                    touchScrollLock="board"
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="線の先端から/しつけ糸の端まで/なぞると/しつけ糸も/その線と/同じ数字の線に/なります。"
                note="しつけ糸の端から/丸まで/なぞっても/その数字の線に/なります。/端で/離さずに/しつけ糸の上を/なぞり続けると/なぞったマスで/しつけ糸が/切れます。"
                arrangement="stacked"
                examples={<TouchableExample example={bastingExamples.join} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="しつけ糸を/押して/選んでから/もう一度押すと/消えます。"
                note="引いた直後のしつけ糸は/もう選ばれているので/1回押すだけで/消えます。"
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
              text={`「${undo}」を/押すと/1つ前の盤面に/戻ります。`}
              note={`かかった時間と/${LINE_CONNECT_REROUTE_LABEL}の回数は/戻りません。/「${undo}」の回数が/1回/増えます。`}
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
