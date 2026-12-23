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
import pictogramSvg from "@/games/number-snake/assets/pictogram.svg?raw";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  NUMBER_SNAKE_SCORE_MAXIMUMS,
  NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO,
  NUMBER_SNAKE_WITHDRAWAL_PENALTY,
} from "@/games/number-snake/score";
import {
  type NumberSnakeArrowKeyMove,
  numberSnakeArrowKeys,
} from "@/games/number-snake/ui/board/keyboard-input";
import {
  fillFigures,
  linkFigures,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/HowToPlayFigure";
import { NUMBER_SNAKE_WITHDRAWAL_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type NumberSnakeHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: NUMBER_SNAKE_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const placeOperations = [
  "空いているマスを/押すと/選んでいる数字を/置けます。/置くと/次の数字に/進みます。",
  "続けて/なぞると/次の数字も/順に/置けます。/指を/戻すと/その分が/外れます。",
  "置きたい数字は/盤面の下に/並ぶ数字から/選びます。",
  "最初から/見えている数字を/押すと/その先の/まだ置いていない数字を/選べます。",
  "置いた数字を/押すと/外れます。",
] as const;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "時間と/回数は/そのままで/最初から見えている数字だけの/盤面に/戻します。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間と/回数も/0に戻して/同じ問題を/最初から/やり直します。",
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
} as const satisfies Record<NumberSnakeArrowKeyMove["key"], string>;

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面と/下の数字へ/進みます。" },
  {
    keys: numberSnakeArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。/下の数字は/←→で/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだマスか/数字を/押します。",
  },
];

const scoreLeads = {
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${NUMBER_SNAKE_SCORE_MAXIMUMS.accuracy}点から/引いていきます。/0点より/下には/なりません。`,
} as const satisfies Record<keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="置く数字が/多い問題と/先を読む所が/多い問題ほど/長くなります。"
    />
  ),
  accuracy: (
    <HowToPlayScoreRow
      measure={NUMBER_SNAKE_WITHDRAWAL_LABEL}
      deduction={`1回 −${NUMBER_SNAKE_WITHDRAWAL_PENALTY}点`}
      text={`置いた数字を/押すか/「${undo}」か/「${restart}」で/消した回数です。/置いた直後に/消したときは/数えません。`}
    />
  ),
} as const satisfies Record<keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS, unknown>;

const scoreItems = Object.entries(NUMBER_SNAKE_SCORE_MAXIMUMS) as [
  keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS,
  number,
][];

function ignorePress() {}

export function NumberSnakeHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NumberSnakeHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="数字を/順に/つないで/1本の道に/する/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="全部のマスに/1から/最後の数字までを/1つずつ/入れます。"
            resettable={false}
            examples={
              <>
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={fillFigures.start}
                      size="example"
                      label="始まりの盤面"
                    />
                  }
                  caption="始まり"
                />
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={fillFigures.filled}
                      size="example"
                      label="全部のマスに数字を入れた盤面"
                    />
                  }
                  caption="全部入れた"
                />
              </>
            }
          />
          <HowToPlayRule
            text="続く数字は/縦・横・斜めの/どれかで/隣り合わせます。"
            note="道は/斜めに/交わっても/かまいません。"
            resettable={false}
            examples={
              <>
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={linkFigures.connected}
                      size="example"
                      label="1と2と3が隣り合う図"
                    />
                  }
                  caption="隣り合うとつながる"
                />
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={linkFigures.separated}
                      size="example"
                      label="2が1と3から離れた図"
                    />
                  }
                  caption="離れると赤くなる"
                />
              </>
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="置き方">
            {placeOperations.map((text) => (
              <li key={text} className="text-body">
                <HowToPlayPhrases text={text} />
              </li>
            ))}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignorePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
              note="時間は/そのままです。"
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
          {scoreRows[item]}
        </HowToPlaySection>
      ))}
    />
  );
}
