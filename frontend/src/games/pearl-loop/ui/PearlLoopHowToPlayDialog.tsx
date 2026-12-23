import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { HowToPlayTransition } from "@/components/HowToPlayTransition";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/pearl-loop/assets/pictogram.svg?raw";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import {
  PEARL_LOOP_SCORE_MAXIMUMS,
  PEARL_LOOP_SPEED_ZERO_SCORE_RATIO,
} from "@/games/pearl-loop/score";
import {
  blackFigures,
  loopFigures,
  type PearlLoopRuleFigure,
  tapFigures,
  whiteFigures,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/HowToPlayFigure";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type PearlLoopHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: PEARL_LOOP_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

function renderRule(
  text: string,
  figures: readonly PearlLoopRuleFigure[],
  note?: string,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      resettable={false}
      examples={figures.map((figure) => (
        <HowToPlayExample
          key={figure.id}
          figure={
            <HowToPlayFigure
              figure={figure}
              size="example"
              label={figure.label}
            />
          }
          caption={
            <HowToPlayVerdict
              verdict={figure.verdict}
              labels={{ allowed: figure.label, disallowed: figure.label }}
            />
          }
        />
      ))}
    />
  );
}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "糸と×を/全部消して/何も無い盤面に/戻します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

export function PearlLoopHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: PearlLoopHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="真珠に/糸を通して、/1つの首飾りを/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule(
            "黒い真珠では曲がり、/すぐ前と次のマスは/まっすぐ通します。",
            blackFigures,
          )}
          {renderRule(
            "白い真珠は/まっすぐ通し、/すぐ前か次のマスで/曲がります。",
            whiteFigures,
            "前と次の/両方で/曲がっても/かまいません。",
          )}
          {renderRule(
            "全部の真珠を通る/輪を1つだけ/作ります。",
            loopFigures,
            "糸は/枝分かれも/交差も/しません。/真珠の無いマスは/通らなくても/かまいません。",
          )}
          <p className="text-body">
            決まりに合った真珠には金の輪が、決まりを破った所には赤い印が付きます。金の輪は、答えと同じ通し方だという印ではありません。
          </p>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="引き方">
            <li className="text-body">
              マスからマスへなぞると、糸を引けます。どのマスから始めてもかまいません。
            </li>
            <li className="text-body">
              引いた糸の上をなぞるか、糸を押すと消えます。糸の先へなぞり続ければ、消えずに延びます。
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスの境目を/押すと/×が付き、/もう一度押すと/消えます。"
                note="×は/糸を/通さないと/決めた所に/付ける印です。"
                arrangement="stacked"
                resettable={false}
                examples={
                  <HowToPlayTransition>
                    {tapFigures.map((figure) => (
                      <HowToPlayFigure
                        key={figure.label}
                        figure={figure}
                        size="example"
                        label={figure.label}
                      />
                    ))}
                  </HowToPlayTransition>
                }
              />
            </li>
            <li
              className={`text-body ${howToPlayAvailabilityClassNames["fine-pointer"]}`}
            >
              キーボードでは、矢印キーでマスを移り、Shift
              を押しながら矢印キーを押すと、その向きの境目が糸・×・空白の順に変わります。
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
              note="続けて/なぞった糸は/1回で/戻ります。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
        </>
      }
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${PEARL_LOOP_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${PEARL_LOOP_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text="輪が/長い問題、/真珠が/多い問題、/先まで/読む所が/多い問題ほど/長くなります。"
          />
          <HowToPlayScoreRow
            measure={`「${undo}」・/「${restart}」`}
            text="使った回数や/糸の/引き直しでは/点は下がりません。"
          />
        </HowToPlaySection>
      }
    />
  );
}
