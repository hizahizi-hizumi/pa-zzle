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
  bastingFigure,
  connectFigure,
  coverageFigures,
  cutFigures,
  drawFigure,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/HowToPlayFigure";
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
    text: `線を/全部消して/最初の盤面に/戻します。/時間・${LINE_CONNECT_REROUTE_LABEL}・/「${undo}」の回数は/そのままです。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・${LINE_CONNECT_REROUTE_LABEL}・/「${undo}」の回数も/0に/戻ります。`,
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
      "マスを/選びます。/線や/しつけ糸を/選んでいる間は、/その向きへ/1マス/延ばします。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "丸か線、/しつけ糸、/しつけ糸を/引き始める/空いたマスを/選びます。/もう一度押すと/選ぶのを/やめます。",
  },
];

const scoreItems = Object.entries(LINE_CONNECT_SCORE_MAXIMUMS) as [
  keyof typeof LINE_CONNECT_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${LINE_CONNECT_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${LINE_CONNECT_SCORE_MAXIMUMS.accuracy}点から/${LINE_CONNECT_REROUTE_LABEL}の分を/引きます。`,
} as const satisfies Record<keyof typeof LINE_CONNECT_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof LINE_CONNECT_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="マスや線が/多い問題ほど/長くなります。/先を/読む所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={LINE_CONNECT_REROUTE_LABEL}
        deduction={`1回 −${LINE_CONNECT_REROUTE_PENALTY}点`}
        text="つなぎ終えた線を/別の道筋で/つなぎ直すと/1回です。/つなぎ終える前に/変えた線は/数えません。"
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
            note="線は/縦と横に/進みます。/ほかの数字の/丸の上は/通れません。"
            arrangement="stacked"
            resettable={false}
            examples={<HowToPlayFigure figure={connectFigure} />}
          />
          <HowToPlayRule
            text="線は/交わりません。"
            note="ほかの線の上を/通ると/通られた線が/そこで/切れて/丸につながる側が/残ります。"
            resettable={false}
            examples={
              <>
                <HowToPlayFigure figure={cutFigures.before} caption="通る前" />
                <HowToPlayFigure
                  figure={cutFigures.after}
                  caption="2の線が切れた"
                />
              </>
            }
          />
          <HowToPlayRule
            text="全部つないで/すべてのマスを/埋めると/完成です。"
            resettable={false}
            examples={
              <>
                <HowToPlayFigure
                  figure={coverageFigures.leftover}
                  caption="マスが余っている"
                />
                <HowToPlayFigure
                  figure={coverageFigures.covered}
                  caption="完成"
                />
              </>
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
                text="丸か/引いた線の/途中から/なぞって/線を/引きます。/両方の丸から/引けます。"
                note="同じ数字の/線どうしが/触れると/つながります。/来た道を/なぞって戻ると/線が/縮みます。/丸か線を押して/選んでから/隣のマスを/押しても/1マス/延びます。"
                arrangement="stacked"
                resettable={false}
                examples={<HowToPlayFigure figure={drawFigure} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空いたマスから/なぞると、/どの数字の線か/決めていない/しつけ糸を/引けます。"
                note="丸か/引いた線の先と/つなげると、/その数字の/線になります。/押して選び、/もう一度押すと/外れます。/マスを/埋めたことには/なりません。"
                arrangement="stacked"
                resettable={false}
                examples={<HowToPlayFigure figure={bastingFigure} />}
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
